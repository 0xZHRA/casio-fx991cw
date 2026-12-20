(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});

  let ctx = null;
  let noiseBuf = null;

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.008);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
      }
      return ctx;
    } catch {
      return null;
    }
  }

  CW.audio = {
    click(enabled, heavy) {
      if (!enabled) return;
      const c = ensureCtx();
      if (!c || !noiseBuf) return;
      try {
        const now = c.currentTime;
        const src = c.createBufferSource();
        src.buffer = noiseBuf;

        const filter = c.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(heavy ? 1150 : 1850, now);
        filter.Q.setValueAtTime(1.4, now);

        const gain = c.createGain();
        gain.gain.setValueAtTime(heavy ? 0.16 : 0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.008);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        src.start(now);
      } catch {
        // Ignore audio errors
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
