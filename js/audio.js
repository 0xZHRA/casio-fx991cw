(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});

  // Key sounds are built the way the real ones happen: the fingertip meets the cap, the rubber
  // dome gives way, the cap lands on the board a few milliseconds later, and the hollow plastic
  // case rings briefly. Letting go is a lighter tick as the cap springs back to its stop.
  const LEVELS = { Quiet: 0.045, Loud: 0.16 };
  const TAKES = 6; // slightly different recordings of each key type, so repeats don't sound copied

  // Resonances of the cap and case: frequency (Hz), ring time (s), strength
  const MODES = [
    [250, 0.0085, 0.42], [540, 0.0070, 0.55], [1020, 0.0054, 0.70],
    [1780, 0.0038, 0.66], [2900, 0.0025, 0.48], [4500, 0.0014, 0.26]
  ];
  const TYPES = {
    big: { tune: 1.0, travel: 0.0065, tick: 0.30 },   // number pad
    small: { tune: 1.17, travel: 0.0055, tick: 0.34 }, // round function and arrow keys
    heavy: { tune: 0.90, travel: 0.0072, tick: 0.26 }  // EXE, AC, DEL
  };
  const HEAVY = new Set(['EXE', 'AC', 'DEL']);
  const SMALL = new Set(['ON', 'HOME', 'SETTINGS', 'BACK', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'OK', 'PGUP', 'PGDN', 'SHIFT',
    'VARIABLE', 'FUNCTION', 'CATALOG', 'TOOLS', 'VAR_X', 'FRAC', 'SQRT', 'POW', 'SQR', 'LOG_BASE', 'ANS', 'SIN', 'COS', 'TAN', 'LPAREN', 'RPAREN']);

  let ctx = null;
  let bank = null;
  const last = {};
  const vary = amt => 1 + (Math.random() * 2 - 1) * amt;

  // Adds one contact between two pieces of plastic at time t0.
  function hit(d, sr, t0, strength, tune, brightness) {
    const start = Math.floor(t0 * sr);
    for (const [f, ring, g] of MODES) {
      const w = 2 * Math.PI * f * tune * vary(0.035) / sr;
      const tau = ring * vary(0.12) * sr;
      const a = strength * g * vary(0.2) * (f > 1000 ? brightness : 1);
      const n = Math.min(d.length - start, Math.ceil(tau * 7));
      for (let i = 0; i < n; i++) d[start + i] += a * Math.sin(w * i) * Math.exp(-i / tau);
    }
    // the scrape of contact itself: a very short burst with the harsh top end removed
    const n = Math.min(d.length - start, Math.floor(0.007 * sr));
    const k = 1 - Math.exp(-2 * Math.PI * 4200 / sr);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      lp += k * ((Math.random() * 2 - 1) - lp);
      d[start + i] += lp * strength * 0.9 * brightness * Math.min(1, i / (0.0003 * sr)) * Math.exp(-i / (0.0013 * sr));
    }
  }

  function record(type, release) {
    const sr = ctx.sampleRate;
    const buf = ctx.createBuffer(1, Math.floor(sr * 0.13), sr);
    const d = buf.getChannelData(0);
    if (release) {
      hit(d, sr, 0, 0.42 * vary(0.12), type.tune * 1.28, 0.8);
    } else {
      hit(d, sr, 0, type.tick * vary(0.15), type.tune * 1.2, 1.0);
      hit(d, sr, type.travel * vary(0.12), 1.0, type.tune, 0.75);
      // the desk and case answer softly underneath
      const n = Math.floor(sr * 0.09), k = 1 - Math.exp(-2 * Math.PI * 420 / sr), s0 = Math.floor(type.travel * sr);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        lp += k * ((Math.random() * 2 - 1) - lp);
        d[s0 + i] += lp * 0.30 * Math.min(1, i / (0.002 * sr)) * Math.exp(-i / (0.016 * sr));
      }
    }
    // same loudness for every take, and a clean fade to silence
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v));
    const g = (release ? 0.30 : 1) / (peak || 1), fade = Math.floor(sr * 0.02);
    for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, (d.length - i) / fade);
    return buf;
  }

  function ensure() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC({ latencyHint: 'interactive' });
        bank = {};
        for (const name in TYPES) {
          bank[name] = {
            down: Array.from({ length: TAKES }, () => record(TYPES[name], false)),
            up: Array.from({ length: TAKES }, () => record(TYPES[name], true))
          };
        }
      } catch {
        ctx = null;
      }
    }
    return ctx;
  }

  function play(mode, key, part, level = 1) {
    const vol = LEVELS[mode];
    if (!vol || !ensure()) return;
    const name = HEAVY.has(key) ? 'heavy' : SMALL.has(key) ? 'small' : 'big';
    const go = () => {
      try {
        const takes = bank[name][part], id = name + part;
        let i = Math.floor(Math.random() * takes.length);
        if (i === last[id]) i = (i + 1) % takes.length;
        last[id] = i;
        const src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = takes[i];
        src.playbackRate.value = vary(0.02);
        g.gain.value = vol * level * vary(0.12);
        src.connect(g);
        g.connect(ctx.destination);
        src.start();
      } catch {}
    };
    // Phones keep audio asleep until a touch; wake it first instead of queueing a late sound.
    if (ctx.state === 'suspended') ctx.resume().then(go).catch(() => {});
    else go();
  }

  // mode is the Key Sound setting: 'Quiet', 'Loud' or 'Off'
  CW.audio = {
    down(mode, key) { play(mode, key, 'down'); },
    up(mode, key) { play(mode, key, 'up'); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
