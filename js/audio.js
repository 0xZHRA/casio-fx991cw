(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});

  let ctx = null;
  let master = null;
  let tapBuf = null;
  let domeBuf = null;

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      // Master limiter for crisp, punchy clicks with zero clipping on rapid typing
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(10, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.001, ctx.currentTime);
      comp.release.setValueAtTime(0.04, ctx.currentTime);
      master = ctx.createGain();
      master.gain.setValueAtTime(0.9, ctx.currentTime);
      master.connect(comp);
      comp.connect(ctx.destination);

      // 3ms crisp plastic finger-tap transient noise buffer
      const tapLen = Math.max(16, Math.floor(ctx.sampleRate * 0.004));
      tapBuf = ctx.createBuffer(1, tapLen, ctx.sampleRate);
      const td = tapBuf.getChannelData(0);
      for (let i = 0; i < tapLen; i++) {
        td[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / tapLen, 2.4);
      }

      // 12ms silicone-dome buckle noise buffer
      const domeLen = Math.max(32, Math.floor(ctx.sampleRate * 0.012));
      domeBuf = ctx.createBuffer(1, domeLen, ctx.sampleRate);
      const dd = domeBuf.getChannelData(0);
      for (let i = 0; i < domeLen; i++) {
        const env = Math.exp(-i / (domeLen * 0.24));
        dd[i] = (Math.random() * 2 - 1) * env;
      }
      return ctx;
    } catch {
      return null;
    }
  }

  // Per-key physical acoustic profiles (tuned to ABS keycap mass & Casio dome stiffness)
  const PROFILES = {
    exe: {
      tapFreq: 2600, tapGain: 0.14,
      domeFreq: 1350, domeQ: 1.9, domeGain: 0.26,
      bodyF0: 360, bodyF1: 118, bodyDur: 0.022, bodyGain: 0.20,
      upFreq: 1850, upBody: 520, upGain: 0.11
    },
    num: {
      tapFreq: 3100, tapGain: 0.12,
      domeFreq: 1650, domeQ: 2.0, domeGain: 0.22,
      bodyF0: 440, bodyF1: 155, bodyDur: 0.017, bodyGain: 0.16,
      upFreq: 2250, upBody: 620, upGain: 0.095
    },
    shift: {
      tapFreq: 4200, tapGain: 0.13,
      domeFreq: 2450, domeQ: 2.6, domeGain: 0.20,
      bodyF0: 660, bodyF1: 240, bodyDur: 0.014, bodyGain: 0.11,
      upFreq: 3000, upBody: 880, upGain: 0.085
    },
    sci: {
      tapFreq: 3700, tapGain: 0.11,
      domeFreq: 2150, domeQ: 2.2, domeGain: 0.19,
      bodyF0: 560, bodyF1: 195, bodyDur: 0.013, bodyGain: 0.12,
      upFreq: 2650, upBody: 740, upGain: 0.08
    },
    nav: {
      tapFreq: 2300, tapGain: 0.09,
      domeFreq: 1220, domeQ: 1.6, domeGain: 0.17,
      bodyF0: 310, bodyF1: 112, bodyDur: 0.015, bodyGain: 0.12,
      upFreq: 1680, upBody: 460, upGain: 0.07
    },
    on: {
      tapFreq: 1900, tapGain: 0.12,
      domeFreq: 980, domeQ: 1.8, domeGain: 0.24,
      bodyF0: 270, bodyF1: 88, bodyDur: 0.024, bodyGain: 0.21,
      upFreq: 1450, upBody: 400, upGain: 0.085
    }
  };

  function getKeyProfile(key) {
    if (!key) return PROFILES.num;
    if (key === 'EXE' || key === 'AC' || key === 'DEL') return PROFILES.exe;
    if (key === 'SHIFT') return PROFILES.shift;
    if (key === 'ON') return PROFILES.on;
    if (['UP', 'DOWN', 'LEFT', 'RIGHT', 'OK', 'PGUP', 'PGDN', 'HOME', 'SETTINGS', 'BACK'].includes(key)) return PROFILES.nav;
    if (['VAR_X', 'FRAC', 'SQRT', 'POW', 'SQR', 'LOG_BASE', 'ANS', 'SIN', 'COS', 'TAN', 'LPAREN', 'RPAREN', 'VARIABLE', 'FUNCTION', 'CATALOG', 'TOOLS'].includes(key)) return PROFILES.sci;
    return PROFILES.num;
  }

  function jitter() {
    return 0.96 + Math.random() * 0.08;
  }

  function playDown(enabled, key) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c || !master || !tapBuf || !domeBuf) return;
    try {
      const p = getKeyProfile(key);
      const j = jitter();
      const now = c.currentTime;

      // Layer 1: Crisp plastic finger-tap transient (high-pass)
      const tapSrc = c.createBufferSource();
      tapSrc.buffer = tapBuf;
      const tapFilter = c.createBiquadFilter();
      tapFilter.type = 'highpass';
      tapFilter.frequency.setValueAtTime(p.tapFreq * j, now);
      const tapGain = c.createGain();
      tapGain.gain.setValueAtTime(p.tapGain, now);
      tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.004);
      tapSrc.connect(tapFilter);
      tapFilter.connect(tapGain);
      tapGain.connect(master);
      tapSrc.start(now);

      // Layer 2: Resonant silicone-dome snap (band-pass)
      const domeSrc = c.createBufferSource();
      domeSrc.buffer = domeBuf;
      const domeFilter = c.createBiquadFilter();
      domeFilter.type = 'bandpass';
      domeFilter.frequency.setValueAtTime(p.domeFreq * j, now);
      domeFilter.Q.setValueAtTime(p.domeQ, now);
      const domeGain = c.createGain();
      domeGain.gain.setValueAtTime(p.domeGain, now + 0.0005);
      domeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
      domeSrc.connect(domeFilter);
      domeFilter.connect(domeGain);
      domeGain.connect(master);
      domeSrc.start(now);

      // Layer 3: Pitched ABS chassis body thock (triangle -> exponential pitch drop)
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.bodyF0 * j, now);
      osc.frequency.exponentialRampToValueAtTime(p.bodyF1 * j, now + p.bodyDur);
      const bodyGain = c.createGain();
      bodyGain.gain.setValueAtTime(p.bodyGain, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + p.bodyDur);
      osc.connect(bodyGain);
      bodyGain.connect(master);
      osc.start(now);
      osc.stop(now + p.bodyDur + 0.003);
    } catch {}
  }

  function playUp(enabled, key) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c || !master || !tapBuf) return;
    try {
      const p = getKeyProfile(key);
      const j = jitter();
      const now = c.currentTime;

      // Lighter, higher-pitched top-out release tick
      const src = c.createBufferSource();
      src.buffer = tapBuf;
      const flt = c.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(p.upFreq * j, now);
      flt.Q.setValueAtTime(2.3, now);
      const g = c.createGain();
      g.gain.setValueAtTime(p.upGain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.0055);
      src.connect(flt);
      flt.connect(g);
      g.connect(master);
      src.start(now);

      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.upBody * j, now);
      osc.frequency.exponentialRampToValueAtTime(p.upBody * 0.62 * j, now + 0.008);
      const og = c.createGain();
      og.gain.setValueAtTime(p.upGain * 0.52, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.008);
      osc.connect(og);
      og.connect(master);
      osc.start(now);
      osc.stop(now + 0.01);
    } catch {}
  }

  function playError(enabled) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c || !master) return;
    try {
      const now = c.currentTime;
      for (const offset of [0, 0.07]) {
        const osc = c.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195, now + offset);
        osc.frequency.exponentialRampToValueAtTime(125, now + offset + 0.045);
        const g = c.createGain();
        g.gain.setValueAtTime(0.11, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.048);
        osc.connect(g);
        g.connect(master);
        osc.start(now + offset);
        osc.stop(now + offset + 0.05);
      }
    } catch {}
  }

  CW.audio = {
    down: playDown,
    up: playUp,
    error: playError,
    // Backwards-compatible alias
    click(enabled, heavy) {
      playDown(enabled, heavy ? 'EXE' : 'num');
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
