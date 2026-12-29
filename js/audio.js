(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});

  // Soft rubber-dome taps: a short, low-passed puff with no sharp click, kept very quiet.
  const LEVEL = 0.04;
  let ctx = null;
  let puff = null;

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const n = Math.floor(ctx.sampleRate * 0.03);
      puff = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = puff.getChannelData(0);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        d[i] = (Math.random() * 2 - 1) * Math.min(1, t / 0.08) * Math.pow(1 - t, 3);
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function tap(level, freq) {
    const c = ensureCtx();
    if (!c || !puff) return;
    try {
      const src = c.createBufferSource();
      src.buffer = puff;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = freq * (0.94 + Math.random() * 0.12);
      const g = c.createGain();
      g.gain.value = level;
      src.connect(lp).connect(g).connect(c.destination);
      src.start();
    } catch {}
  }

  const BIG = new Set(['EXE', 'AC', 'DEL']);

  CW.audio = {
    down(enabled, key) { if (enabled) tap(LEVEL, BIG.has(key) ? 620 : 780); },
    up(enabled) { if (enabled) tap(LEVEL * 0.2, 1000); },
    error(enabled) { if (enabled) tap(LEVEL * 1.2, 380); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
