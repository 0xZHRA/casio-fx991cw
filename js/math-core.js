(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});

  const M = (CW.math = {});

  // Typed Casio Error
  class CalcError extends Error {
    constructor(title, msg) {
      super(title);
      this.name = 'CalcError';
      this.title = title;
      this.detail = msg || '';
    }
  }
  CW.CalcError = CalcError;

  // Numeric hygiene helpers
  const EPS_ZERO = 1e-13;
  function cleanZero(x, tol = EPS_ZERO) {
    if (!Number.isFinite(x)) return x;
    return Math.abs(x) < tol ? 0 : x;
  }
  function roundSig(x, sig = 12) {
    if (!Number.isFinite(x) || x === 0) return x;
    const p = Number(x.toPrecision(sig));
    return Math.abs(p) < 1e-100 ? 0 : p;
  }
  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) { const t = b; b = a % b; a = t; }
    return a || 1;
  }
  function lcm(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    if (a === 0 || b === 0) return 0;
    return (a / gcd(a, b)) * b;
  }
  M.cleanZero = cleanZero;
  M.roundSig = roundSig;
  M.gcd = gcd;
  M.lcm = lcm;

  // Angle conversions
  function angleScale(unit) {
    if (unit === 'Deg') return Math.PI / 180;
    if (unit === 'Grad') return Math.PI / 200;
    return 1;
  }
  function toRad(val, unit) { return val * angleScale(unit); }
  function fromRad(rad, unit) { return rad / angleScale(unit); }
  function wrapAngleRad(rad) {
    let r = rad % (2 * Math.PI);
    if (r <= -Math.PI) r += 2 * Math.PI;
    if (r > Math.PI) r -= 2 * Math.PI;
    if (Math.abs(r + Math.PI) < 1e-12) r = Math.PI;
    return cleanZero(r, 1e-13);
  }
  M.toRad = toRad;
  M.fromRad = fromRad;
  M.wrapAngleRad = wrapAngleRad;

  // Exact Trig Helpers (prevents cos(90°)=6.12e-17)
  M.sinReal = (x, unit) => {
    if (unit === 'Deg') {
      const m = ((x % 360) + 360) % 360;
      if (m === 0 || m === 180) return 0;
      if (m === 90) return 1;
      if (m === 270) return -1;
      if (m === 30 || m === 150) return 0.5;
      if (m === 210 || m === 330) return -0.5;
    } else if (unit === 'Grad') {
      const m = ((x % 400) + 400) % 400;
      if (m === 0 || m === 200) return 0;
      if (m === 100) return 1;
      if (m === 300) return -1;
    }
    return cleanZero(Math.sin(toRad(x, unit)), 1e-13);
  };
  M.cosReal = (x, unit) => {
    if (unit === 'Deg') {
      const m = ((x % 360) + 360) % 360;
      if (m === 90 || m === 270) return 0;
      if (m === 0) return 1;
      if (m === 180) return -1;
      if (m === 60 || m === 300) return 0.5;
      if (m === 120 || m === 240) return -0.5;
    } else if (unit === 'Grad') {
      const m = ((x % 400) + 400) % 400;
      if (m === 100 || m === 300) return 0;
      if (m === 0) return 1;
      if (m === 200) return -1;
    }
    return cleanZero(Math.cos(toRad(x, unit)), 1e-13);
  };
  M.tanReal = (x, unit) => {
    const c = M.cosReal(x, unit);
    if (Math.abs(c) < 1e-14) throw new CalcError('Math ERROR', 'tan undefined');
    if (unit === 'Deg') {
      const m = ((x % 180) + 180) % 180;
      if (m === 45) return 1;
      if (m === 135) return -1;
    }
    return cleanZero(M.sinReal(x, unit) / c, 1e-13);
  };

  // ==================== COMPLEX / PHASOR ENGINE ====================
  const C = (CW.complex = {
    make(re, im = 0) {
      return { __t: 'c', re: cleanZero(re, 1e-14), im: cleanZero(im, 1e-14) };
    },
    is(v) { return Boolean(v && typeof v === 'object' && v.__t === 'c'); },
    of(v) { return C.is(v) ? v : C.make(Number(v), 0); },
    isReal(v) { return !C.is(v) || Math.abs(v.im) < 1e-12; },
    re(v) { return C.is(v) ? v.re : Number(v); },
    im(v) { return C.is(v) ? v.im : 0; },
    fromPolar(r, ang, unit) {
      const re = r * M.cosReal(ang, unit);
      const im = r * M.sinReal(ang, unit);
      return C.make(re, im);
    },
    abs(z) { z = C.of(z); return Math.hypot(z.re, z.im); },
    arg(z, unit) {
      z = C.of(z);
      if (z.re === 0 && z.im === 0) throw new CalcError('Math ERROR', 'Arg(0) undefined');
      return cleanZero(fromRad(wrapAngleRad(Math.atan2(z.im, z.re)), unit), 1e-12);
    },
    conj(z) { z = C.of(z); return C.make(z.re, -z.im); },
    add(a, b) { a = C.of(a); b = C.of(b); return C.make(a.re + b.re, a.im + b.im); },
    sub(a, b) { a = C.of(a); b = C.of(b); return C.make(a.re - b.re, a.im - b.im); },
    neg(a) { a = C.of(a); return C.make(-a.re, -a.im); },
    mul(a, b) {
      a = C.of(a); b = C.of(b);
      return C.make(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
    },
    div(a, b) {
      a = C.of(a); b = C.of(b);
      const den = b.re * b.re + b.im * b.im;
      if (den === 0) throw new CalcError('Math ERROR', 'Division by zero');
      // Smith's formula avoids overflow
      if (Math.abs(b.re) >= Math.abs(b.im)) {
        const r = b.im / b.re;
        const d = b.re + b.im * r;
        return C.make((a.re + a.im * r) / d, (a.im - a.re * r) / d);
      } else {
        const r = b.re / b.im;
        const d = b.im + b.re * r;
        return C.make((a.re * r + a.im) / d, (a.im * r - a.re) / d);
      }
    },
    exp(z) {
      z = C.of(z);
      const er = Math.exp(z.re);
      return C.make(er * Math.cos(z.im), er * Math.sin(z.im));
    },
    ln(z) {
      z = C.of(z);
      const r = Math.hypot(z.re, z.im);
      if (r === 0) throw new CalcError('Math ERROR', 'ln(0)');
      return C.make(Math.log(r), Math.atan2(z.im, z.re));
    },
    log10(z) { return C.div(C.ln(z), C.make(Math.LN10, 0)); },
    sqrt(z) {
      z = C.of(z);
      if (z.re === 0 && z.im === 0) return C.make(0, 0);
      if (z.im === 0 && z.re >= 0) return C.make(Math.sqrt(z.re), 0);
      if (z.im === 0 && z.re < 0) return C.make(0, Math.sqrt(-z.re));
      const r = Math.hypot(z.re, z.im);
      const re = Math.sqrt((r + z.re) / 2);
      const im = Math.sign(z.im) * Math.sqrt((r - z.re) / 2);
      return C.make(re, im);
    },
    pow(a, b) {
      a = C.of(a); b = C.of(b);
      if (a.re === 0 && a.im === 0) {
        if (b.re > 0 && b.im === 0) return C.make(0, 0);
        throw new CalcError('Math ERROR', '0^0 or negative power');
      }
      // Fast integer exponentiation by squaring (exact for (1+i)^4, etc.)
      if (Math.abs(b.im) < 1e-14 && Number.isInteger(b.re) && Math.abs(b.re) < 1e10) {
        let n = b.re;
        let base = a;
        if (n < 0) { base = C.div(C.make(1, 0), base); n = -n; }
        let res = C.make(1, 0);
        while (n > 0) {
          if (n & 1) res = C.mul(res, base);
          n = Math.floor(n / 2);
          if (n > 0) base = C.mul(base, base);
        }
        return res;
      }
      return C.exp(C.mul(b, C.ln(a)));
    },
    sin(z) {
      z = C.of(z);
      return C.make(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
    },
    cos(z) {
      z = C.of(z);
      return C.make(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
    },
    tan(z) { return C.div(C.sin(z), C.cos(z)); },
    sinh(z) {
      z = C.of(z);
      return C.make(Math.sinh(z.re) * Math.cos(z.im), Math.cosh(z.re) * Math.sin(z.im));
    },
    cosh(z) {
      z = C.of(z);
      return C.make(Math.cosh(z.re) * Math.cos(z.im), Math.sinh(z.re) * Math.sin(z.im));
    },
    tanh(z) { return C.div(C.sinh(z), C.cosh(z)); },
    asin(z) {
      z = C.of(z);
      const i = C.make(0, 1);
      return C.mul(C.neg(i), C.ln(C.add(C.mul(i, z), C.sqrt(C.sub(C.make(1, 0), C.mul(z, z))))));
    },
    acos(z) {
      return C.sub(C.make(Math.PI / 2, 0), C.asin(z));
    },
    atan(z) {
      const i = C.make(0, 1);
      return C.mul(C.make(0, -0.5), C.ln(C.div(C.add(i, z), C.sub(i, z))));
    }
  });

  // ==================== LANCZOS GAMMA & FACTORIAL ====================
  const LANCZOS_G = 7;
  const LANCZOS_P = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  function gamma(z) {
    if (z < 0.5) {
      const s = Math.sin(Math.PI * z);
      if (Math.abs(s) < 1e-15) throw new CalcError('Math ERROR', 'Pole of gamma');
      return Math.PI / (s * gamma(1 - z));
    }
    z -= 1;
    let x = LANCZOS_P[0];
    for (let i = 1; i < LANCZOS_P.length; i++) x += LANCZOS_P[i] / (z + i);
    const t = z + LANCZOS_G + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }
  M.gamma = gamma;
  M.factorial = function (x) {
    if (!Number.isFinite(x)) throw new CalcError('Math ERROR');
    if (x < 0 && Number.isInteger(x)) throw new CalcError('Math ERROR');
    if (x > 170) throw new CalcError('Math ERROR', 'Overflow');
    if (Number.isInteger(x) && x >= 0) {
      let r = 1;
      for (let i = 2; i <= x; i++) r *= i;
      return r;
    }
    return gamma(x + 1);
  };
  M.nPr = function (n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
      throw new CalcError('Math ERROR');
    }
    let res = 1;
    for (let i = 0; i < r; i++) res *= (n - i);
    if (!Number.isFinite(res)) throw new CalcError('Math ERROR');
    return res;
  };
  M.nCr = function (n, r) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
      throw new CalcError('Math ERROR');
    }
    r = Math.min(r, n - r);
    let res = 1;
    for (let i = 1; i <= r; i++) res = (res * (n - r + i)) / i;
    return Math.round(res);
  };

  // ==================== EXACT RATIONAL / SURD / π RECOGNIZER ====================
  function toRational(x, maxDen = 9999, tol = 1e-11) {
    if (!Number.isFinite(x)) return null;
    if (Math.abs(x) > 1e10) return null;
    const sign = x < 0 ? -1 : 1;
    let ax = Math.abs(x);
    if (ax < tol) return { n: 0, d: 1 };
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let b = ax;
    for (let iter = 0; iter < 40; iter++) {
      const a = Math.floor(b);
      const h = a * h1 + h2;
      const k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h;
      k2 = k1; k1 = k;
      if (Math.abs(ax - h1 / k1) <= tol * Math.max(1, ax)) {
        const g = gcd(h1, k1);
        return { n: sign * (h1 / g), d: k1 / g };
      }
      const rem = b - a;
      if (rem < 1e-14) break;
      b = 1 / rem;
    }
    return null;
  }
  M.toRational = toRational;

  function simplifySqrtInt(n) {
    let out = 1, inside = n;
    for (let i = 2; i * i <= inside; i++) {
      while (inside % (i * i) === 0) {
        inside /= i * i;
        out *= i;
      }
    }
    return { out, inside };
  }

  // Returns structured exact representation: { kind: 'rat'|'pi'|'surd'|'comb', ... } or null
  const SURD_BASES = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30, 31, 33, 34, 35, 37, 38, 39, 41, 42, 43, 46, 47, 51, 53, 55, 57, 58, 59, 61, 62, 65, 66, 67, 69, 70, 71, 73, 74, 77, 78, 79, 82, 83, 85, 86, 87, 89, 91, 93, 94, 95, 97];
  function recognizeExact(x) {
    if (!Number.isFinite(x)) return null;
    if (Math.abs(x) < 1e-13) return { kind: 'rat', n: 0, d: 1 };
    if (Math.abs(x) > 1e7) return null;

    // 1. Rational p/q
    const r = toRational(x, 9999, 1e-11);
    if (r) return { kind: 'rat', n: r.n, d: r.d };

    // 2. Rational multiple of pi
    const rp = toRational(x / Math.PI, 360, 1e-11);
    if (rp && rp.n !== 0) return { kind: 'pi', n: rp.n, d: rp.d };

    // 3. Single surd (a/d)*sqrt(b) via x^2 rational check first
    const r2 = toRational(x * x, 10000, 1e-10);
    if (r2 && r2.n > 0 && r2.d > 0) {
      const sign = x < 0 ? -1 : 1;
      const sn = simplifySqrtInt(r2.n);
      const sd = simplifySqrtInt(r2.d);
      // rationalize denominator: (sn*sqrt(sn.in))/(sd*sqrt(sd.in)) = (sn*sqrt(sn.in*sd.in))/(sd*sd.in)
      const rad = sn.inside * sd.inside;
      const sr = simplifySqrtInt(rad);
      const numCoeff = sn.out * sr.out;
      const denCoeff = sd.out * sd.inside;
      const g = gcd(numCoeff, denCoeff);
      const nc = sign * (numCoeff / g);
      const dc = denCoeff / g;
      if (sr.inside <= 999 && dc <= 120 && Math.abs(nc) <= 500) {
        if (sr.inside === 1) return { kind: 'rat', n: nc, d: dc };
        return { kind: 'surd', a: nc, b: sr.inside, d: dc };
      }
    }

    // 4. Combination (p + q*sqrt(b))/d for small b, d (e.g. (√6+√2)/4? wait handle a+b√c)
    for (const d of [1, 2, 3, 4, 6, 8, 12]) {
      const xd = x * d;
      for (const b of [2, 3, 5, 6, 7, 10]) {
        const sb = Math.sqrt(b);
        for (let q = -8; q <= 8; q++) {
          if (q === 0) continue;
          const pFloat = xd - q * sb;
          const p = Math.round(pFloat);
          if (p === 0 || Math.abs(p) > 24) continue;
          if (Math.abs(pFloat - p) < 1e-11) {
            const g = gcd(gcd(Math.abs(p), Math.abs(q)), d);
            return { kind: 'comb', p: p / g, q: q / g, b, d: d / g };
          }
        }
      }
    }
    return null;
  }
  M.recognizeExact = recognizeExact;

  // Prime Factorization (trial division up to 10^10)
  M.primeFactorize = function (n) {
    if (!Number.isInteger(n) || Math.abs(n) < 2 || Math.abs(n) > 1e10) return null;
    const neg = n < 0;
    let v = Math.abs(n);
    const factors = [];
    let d = 2;
    while (d * d <= v) {
      let count = 0;
      while (v % d === 0) { v /= d; count++; }
      if (count > 0) factors.push({ p: d, e: count });
      d = d === 2 ? 3 : d + 2;
    }
    if (v > 1) factors.push({ p: v, e: 1 });
    return { neg, factors };
  };

  // ==================== RESULT FORMATTERS (TEXT + HTML) ====================
  function applyDecSep(str, settings) {
    if (!settings) return str;
    if (settings.digitSeparator === 'On') {
      const parts = str.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      str = parts.join('.');
    }
    if (settings.decimalMark === 'Comma') {
      str = str.replace(/,/g, '\u2009').replace('.', ',');
    }
    return str;
  }

  function formatDecimalPlain(x, settings, engShift = null) {
    if (!Number.isFinite(x)) {
      if (Number.isNaN(x)) return 'Math ERROR';
      return x > 0 ? '∞' : '−∞';
    }
    x = cleanZero(x, 1e-13);
    if (x === 0) {
      if (settings && settings.numberFormat && settings.numberFormat.startsWith('Fix ')) {
        const dp = parseInt(settings.numberFormat.slice(4), 10);
        return dp > 0 ? '0' + (settings.decimalMark === 'Comma' ? ',' : '.') + '0'.repeat(dp) : '0';
      }
      if (settings && settings.numberFormat && settings.numberFormat.startsWith('Sci ')) {
        const sf = parseInt(settings.numberFormat.slice(4), 10);
        const dig = sf === 0 ? 9 : sf - 1;
        const m = dig > 0 ? '0.' + '0'.repeat(dig) : '0';
        return applyDecSep(m, settings) + '×10⁰';
      }
      return '0';
    }

    // Engineer Symbol mode (or explicit engShift)
    if (engShift !== null) {
      const exp = engShift;
      const mant = roundSig(x / Math.pow(10, exp), 10);
      const ms = trimNumStr(mant, 10);
      return `${applyDecSep(ms, settings)}×10^${exp}`;
    }

    if (settings && settings.engSymbol === 'On') {
      const absX = Math.abs(x);
      const exp3 = Math.floor(Math.log10(absX) / 3) * 3;
      const syms = { '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'μ', '-3': 'm', '0': '', '3': 'k', '6': 'M', '9': 'G', '12': 'T', '15': 'P', '18': 'E' };
      if (syms[String(exp3)] !== undefined) {
        const mant = roundSig(x / Math.pow(10, exp3), 10);
        return applyDecSep(trimNumStr(mant, 10), settings) + syms[String(exp3)];
      }
    }

    const fmt = (settings && settings.numberFormat) || 'Norm 1';
    if (fmt.startsWith('Fix ')) {
      const dp = parseInt(fmt.slice(4), 10);
      if (Math.abs(x) >= 1e10) {
        const exp = Math.floor(Math.log10(Math.abs(x)));
        const mant = x / Math.pow(10, exp);
        return `${applyDecSep(mant.toFixed(Math.min(9, Math.max(0, dp))), settings)}×10^${exp}`;
      }
      let s = x.toFixed(dp);
      if (s.startsWith('-0') && parseFloat(s) === 0) s = s.slice(1);
      return applyDecSep(s.replace('-', '−'), settings);
    }
    if (fmt.startsWith('Sci ')) {
      const sf = parseInt(fmt.slice(4), 10);
      const sig = sf === 0 ? 10 : sf;
      const exp = Math.floor(Math.log10(Math.abs(x)));
      const mant = x / Math.pow(10, exp);
      const mStr = mant.toFixed(Math.max(0, sig - 1)).replace('-', '−');
      return `${applyDecSep(mStr, settings)}×10^${exp}`;
    }

    // Norm 1 (sci when < 1e-2 or >= 1e10) / Norm 2 (sci when < 1e-9 or >= 1e10)
    const minExp = fmt === 'Norm 2' ? -9 : -2;
    const absX = Math.abs(x);
    const rx = roundSig(x, 10);
    if (absX < Math.pow(10, minExp) || absX >= 1e10) {
      const exp = Math.floor(Math.log10(Math.abs(rx)));
      const mant = roundSig(rx / Math.pow(10, exp), 10);
      return `${applyDecSep(trimNumStr(mant, 10), settings)}×10^${exp}`;
    }
    return applyDecSep(trimNumStr(rx, 10), settings);
  }

  function trimNumStr(x, sig = 10) {
    if (!Number.isFinite(x)) return String(x);
    if (x === 0) return '0';
    let s = roundSig(x, sig).toPrecision(sig);
    if (s.includes('e') || s.includes('E')) {
      const num = Number(s);
      if (Math.abs(num) >= 1e-9 && Math.abs(num) < 1e10) {
        s = num.toFixed(12).replace(/\.?0+$/, '');
      }
    } else if (s.includes('.')) {
      s = s.replace(/\.?0+$/, '');
    }
    if (s === '-0') s = '0';
    return s.replace('-', '−');
  }

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderDecHtml(str) {
    return escHtml(str).replace(/×10\^(−?\-?\d+)/g, (_, e) => `×10<sup>${e.replace('-', '−')}</sup>`);
  }

  function renderExactHtml(ex, settings) {
    if (!ex) return null;
    if (ex.kind === 'rat') {
      if (ex.d === 1) return escHtml(String(ex.n).replace('-', '−'));
      const neg = ex.n < 0;
      const an = Math.abs(ex.n);
      if (settings && settings.fractionResult === 'Mixed' && an > ex.d) {
        const w = Math.floor(an / ex.d);
        const rem = an % ex.d;
        return `${neg ? '−' : ''}${w}<span class="m-frac"><span class="m-frac-num">${rem}</span><span class="m-frac-bar"></span><span class="m-frac-den">${ex.d}</span></span>`;
      }
      return `${neg ? '−' : ''}<span class="m-frac"><span class="m-frac-num">${an}</span><span class="m-frac-bar"></span><span class="m-frac-den">${ex.d}</span></span>`;
    }
    if (ex.kind === 'pi') {
      const neg = ex.n < 0;
      const an = Math.abs(ex.n);
      const top = an === 1 ? 'π' : `${an}π`;
      if (ex.d === 1) return `${neg ? '−' : ''}${top}`;
      return `${neg ? '−' : ''}<span class="m-frac"><span class="m-frac-num">${top}</span><span class="m-frac-bar"></span><span class="m-frac-den">${ex.d}</span></span>`;
    }
    if (ex.kind === 'surd') {
      const neg = ex.a < 0;
      const aa = Math.abs(ex.a);
      const top = `${aa === 1 ? '' : aa}√${ex.b}`;
      if (ex.d === 1) return `${neg ? '−' : ''}${top}`;
      return `${neg ? '−' : ''}<span class="m-frac"><span class="m-frac-num">${top}</span><span class="m-frac-bar"></span><span class="m-frac-den">${ex.d}</span></span>`;
    }
    if (ex.kind === 'comb') {
      const qabs = Math.abs(ex.q);
      const qstr = `${ex.q < 0 ? '−' : '+'}${qabs === 1 ? '' : qabs}√${ex.b}`;
      const num = `${String(ex.p).replace('-', '−')}${qstr}`;
      if (ex.d === 1) return num;
      return `<span class="m-frac"><span class="m-frac-num">${num}</span><span class="m-frac-bar"></span><span class="m-frac-den">${ex.d}</span></span>`;
    }
    return null;
  }

  function renderExactText(ex, settings) {
    if (!ex) return null;
    if (ex.kind === 'rat') {
      if (ex.d === 1) return String(ex.n);
      if (settings && settings.fractionResult === 'Mixed' && Math.abs(ex.n) > ex.d) {
        const neg = ex.n < 0 ? '-' : '';
        const an = Math.abs(ex.n);
        return `${neg}${Math.floor(an / ex.d)} ${an % ex.d}/${ex.d}`;
      }
      return `${ex.n}/${ex.d}`;
    }
    if (ex.kind === 'pi') {
      const neg = ex.n < 0 ? '-' : '';
      const an = Math.abs(ex.n);
      const top = an === 1 ? 'π' : `${an}π`;
      return ex.d === 1 ? `${neg}${top}` : `${neg}${top}/${ex.d}`;
    }
    if (ex.kind === 'surd') {
      const neg = ex.a < 0 ? '-' : '';
      const aa = Math.abs(ex.a);
      const top = `${aa === 1 ? '' : aa}√${ex.b}`;
      return ex.d === 1 ? `${neg}${top}` : `${neg}${top}/${ex.d}`;
    }
    if (ex.kind === 'comb') {
      const qs = `${ex.q < 0 ? '-' : '+'}${Math.abs(ex.q) === 1 ? '' : Math.abs(ex.q)}√${ex.b}`;
      return ex.d === 1 ? `${ex.p}${qs}` : `(${ex.p}${qs})/${ex.d}`;
    }
    return null;
  }

  M.formatSexagesimal = function (x) {
    const neg = x < 0;
    let ax = Math.abs(x);
    let d = Math.floor(ax + 1e-12);
    let mFull = (ax - d) * 60;
    let m = Math.floor(mFull + 1e-12);
    let s = roundSig((mFull - m) * 60, 4);
    if (s >= 60) { s -= 60; m++; }
    if (m >= 60) { m -= 60; d++; }
    const sStr = Number.isInteger(s) ? String(s) : s.toFixed(2).replace(/\.?0+$/, '');
    return `${neg ? '−' : ''}${d}°${m}′${sStr}″`;
  };

  // Master result formatter: returns { html, text, chip }
  M.formatResult = function (val, settings, modeOverride = null, engShift = null) {
    const io = settings ? settings.inputOutput : 'MathI/MathO';
    const wantMathO = modeOverride === 'standard' || modeOverride === 'improper' || modeOverride === 'mixed' ||
      ((!modeOverride || modeOverride === 'rect' || modeOverride === 'polar') && io === 'MathI/MathO');
    const localSettings = Object.assign({}, settings);
    if (modeOverride === 'improper') localSettings.fractionResult = 'Improp';
    if (modeOverride === 'mixed') localSettings.fractionResult = 'Mixed';

    // Special Pol/Rec object
    if (val && val.__t === 'pol') {
      const rTxt = formatDecimalPlain(val.r, settings);
      const tTxt = formatDecimalPlain(val.theta, settings);
      return {
        html: `<span style="font-size:0.78em">r=${renderDecHtml(rTxt)}, θ=${renderDecHtml(tTxt)}</span>`,
        text: `r=${rTxt}, θ=${tTxt}`,
        chip: 'Pol'
      };
    }
    if (val && val.__t === 'rec') {
      const xTxt = formatDecimalPlain(val.x, settings);
      const yTxt = formatDecimalPlain(val.y, settings);
      return {
        html: `<span style="font-size:0.78em">x=${renderDecHtml(xTxt)}, y=${renderDecHtml(yTxt)}</span>`,
        text: `x=${xTxt}, y=${yTxt}`,
        chip: 'Rec'
      };
    }

    // Complex value
    if (C.is(val)) {
      const isPolar = modeOverride === 'polar' ||
        (modeOverride !== 'rect' && modeOverride !== 'decimal' && modeOverride !== 'standard' && settings && settings.complexResult === 'r∠θ');
      if (isPolar) {
        if (Math.abs(val.re) < 1e-13 && Math.abs(val.im) < 1e-13) {
          return { html: '0', text: '0', chip: 'r∠θ' };
        }
        const r = C.abs(val);
        const th = C.arg(val, settings ? settings.angleUnit : 'Deg');
        const rEx = wantMathO ? recognizeExact(r) : null;
        const tEx = wantMathO && settings.angleUnit === 'Rad' ? recognizeExact(th) : null;
        const rH = rEx ? renderExactHtml(rEx, localSettings) : renderDecHtml(formatDecimalPlain(r, settings));
        const tH = tEx && tEx.kind === 'pi' ? renderExactHtml(tEx, localSettings) : renderDecHtml(formatDecimalPlain(th, settings));
        const rT = rEx ? renderExactText(rEx, localSettings) : formatDecimalPlain(r, settings);
        const tT = tEx && tEx.kind === 'pi' ? renderExactText(tEx, localSettings) : formatDecimalPlain(th, settings);
        return { html: `${rH}∠${tH}`, text: `${rT}∠${tT}`, chip: 'r∠θ' };
      }

      // Rectangular a+bi
      const re = cleanZero(val.re, 1e-12);
      const im = cleanZero(val.im, 1e-12);
      if (im === 0) {
        return M.formatResult(re, settings, modeOverride === 'rect' ? null : modeOverride, engShift);
      }
      const fmtPart = (num) => {
        if (wantMathO && engShift === null && modeOverride !== 'decimal' && modeOverride !== 'eng') {
          const ex = recognizeExact(num);
          if (ex && ex.kind !== 'comb') return { h: renderExactHtml(ex, localSettings), t: renderExactText(ex, localSettings) };
        }
        const d = formatDecimalPlain(num, settings, engShift);
        return { h: renderDecHtml(d), t: d };
      };
      if (re === 0) {
        const aim = Math.abs(im);
        if (Math.abs(aim - 1) < 1e-12) {
          return { html: im < 0 ? '−<i>i</i>' : '<i>i</i>', text: im < 0 ? '-i' : 'i', chip: modeOverride === 'rect' ? 'a+bi' : '' };
        }
        const p = fmtPart(im);
        return { html: `${p.h}<i>i</i>`, text: `${p.t}i`, chip: modeOverride === 'rect' ? 'a+bi' : '' };
      }
      const pRe = fmtPart(re);
      const signH = im < 0 ? '−' : '+';
      const signT = im < 0 ? '-' : '+';
      const aim = Math.abs(im);
      if (Math.abs(aim - 1) < 1e-12) {
        return { html: `${pRe.h}${signH}<i>i</i>`, text: `${pRe.t}${signT}i`, chip: modeOverride === 'rect' ? 'a+bi' : '' };
      }
      const pIm = fmtPart(aim);
      return { html: `${pRe.h}${signH}${pIm.h}<i>i</i>`, text: `${pRe.t}${signT}${pIm.t}i`, chip: modeOverride === 'rect' ? 'a+bi' : '' };
    }

    // Real scalar
    const x = Number(val);
    if (!Number.isFinite(x)) throw new CalcError('Math ERROR', 'Infinite / NaN');

    if (modeOverride === 'prime') {
      const pf = M.primeFactorize(cleanZero(x) === Math.round(x) ? Math.round(x) : x);
      if (!pf) return M.formatResult(x, settings, 'decimal');
      const h = (pf.neg ? '−' : '') + pf.factors.map(f => f.e > 1 ? `${f.p}<sup>${f.e}</sup>` : `${f.p}`).join('×');
      const t = (pf.neg ? '-' : '') + pf.factors.map(f => f.e > 1 ? `${f.p}^${f.e}` : `${f.p}`).join('×');
      return { html: h, text: t, chip: 'FACT' };
    }

    if (modeOverride === 'sexa') {
      const s = M.formatSexagesimal(x);
      return { html: escHtml(s), text: s, chip: 'DMS' };
    }

    if (modeOverride === 'eng' || engShift !== null) {
      const exp = engShift !== null ? engShift : (x === 0 ? 0 : Math.floor(Math.log10(Math.abs(x)) / 3) * 3);
      const t = formatDecimalPlain(x, settings, exp);
      return { html: renderDecHtml(t), text: t, chip: 'ENG', engExp: exp };
    }

    if (wantMathO && settings.engSymbol !== 'On') {
      const ex = recognizeExact(x);
      if (ex) {
        const h = renderExactHtml(ex, localSettings);
        const t = renderExactText(ex, localSettings);
        return { html: h, text: t, chip: modeOverride === 'mixed' ? 'a b/c' : (modeOverride === 'improper' ? 'b/c' : '') };
      }
    }

    const d = formatDecimalPlain(x, settings);
    return { html: renderDecHtml(d), text: d, chip: '' };
  };

  M.formatDecimalPlain = formatDecimalPlain;
  M.trimNumStr = trimNumStr;
  M.escHtml = escHtml;

  // ==================== NUMERICAL CALCULUS ====================
  // 15-point Gauss-Kronrod rule (G7, K15)
  const GK_X = [
    0.9914553711208126, 0.9491079123427585, 0.8648644233597691,
    0.7415311855993945, 0.5860872354376911, 0.4058451513773972,
    0.2077849550078985, 0.0
  ];
  const GK_WK = [
    0.02293532201052922, 0.06309209262997856, 0.1047900103222502,
    0.1406532597155259, 0.1690047266392679, 0.1903505780647854,
    0.2044329400752989, 0.2094821410847278
  ];
  const GK_WG = [0.1294849661688697, 0.2797053914892766, 0.3818300505051189, 0.4179591836734694];

  M.integrate = function (fn, a, b, tol = 1e-8) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) throw new CalcError('Math ERROR');
    if (a === b) return 0;
    const sign = a > b ? -1 : 1;
    if (sign < 0) { const t = a; a = b; b = t; }
    let evals = 0;

    function gk15(l, r) {
      const m = 0.5 * (l + r);
      const h = 0.5 * (r - l);
      const f0 = fn(m);
      evals++;
      let sumK = GK_WK[7] * f0;
      let sumG = GK_WG[3] * f0;
      for (let i = 0; i < 7; i++) {
        const dx = h * GK_X[i];
        const fSum = fn(m - dx) + fn(m + dx);
        evals += 2;
        sumK += GK_WK[i] * fSum;
        if (i % 2 === 1) sumG += GK_WG[(i - 1) / 2] * fSum;
      }
      const resK = sumK * h;
      const resG = sumG * h;
      return { val: resK, err: Math.abs(resK - resG) };
    }

    function adapt(l, r, t, depth) {
      const { val, err } = gk15(l, r);
      if (evals > 12000 || depth <= 0 || err <= t * Math.max(1, Math.abs(val))) return val;
      const m = 0.5 * (l + r);
      return adapt(l, m, t * 0.7, depth - 1) + adapt(m, r, t * 0.7, depth - 1);
    }

    const total = sign * adapt(a, b, tol, 11);
    if (!Number.isFinite(total)) throw new CalcError('Math ERROR');
    return cleanZero(total, 1e-12);
  };

  // Richardson-extrapolated central difference derivative
  M.derivative = function (fn, x0) {
    if (!Number.isFinite(x0)) throw new CalcError('Math ERROR');
    const h = Math.max(1e-5, Math.abs(x0) * 1e-5);
    const d1 = (fn(x0 + h) - fn(x0 - h)) / (2 * h);
    const d2 = (fn(x0 + h / 2) - fn(x0 - h / 2)) / h;
    const res = (4 * d2 - d1) / 3;
    if (!Number.isFinite(res)) throw new CalcError('Math ERROR');
    return cleanZero(res, 1e-10);
  };

  M.summation = function (fn, a, b) {
    const start = Math.round(a), end = Math.round(b);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end - start > 100000) throw new CalcError('Math ERROR');
    if (start > end) return 0;
    let s = 0;
    for (let k = start; k <= end; k++) s += fn(k);
    return cleanZero(s, 1e-13);
  };

  M.product = function (fn, a, b) {
    const start = Math.round(a), end = Math.round(b);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end - start > 100000) throw new CalcError('Math ERROR');
    if (start > end) return 1;
    let p = 1;
    for (let k = start; k <= end; k++) p *= fn(k);
    return cleanZero(p, 1e-13);
  };

  // ==================== MATRIX ENGINE (1..4 x 1..4) ====================
  const MAT = (CW.matrix = {
    make(rows, cols, data) {
      const m = [];
      for (let i = 0; i < rows; i++) {
        const row = [];
        for (let j = 0; j < cols; j++) row.push(data && data[i] ? Number(data[i][j] || 0) : 0);
        m.push(row);
      }
      return { __t: 'mat', rows, cols, d: m };
    },
    is(v) { return Boolean(v && v.__t === 'mat'); },
    clone(a) { return MAT.make(a.rows, a.cols, a.d.map(r => r.slice())); },
    identity(n) {
      const m = MAT.make(n, n);
      for (let i = 0; i < n; i++) m.d[i][i] = 1;
      return m;
    },
    add(a, b) {
      if (a.rows !== b.rows || a.cols !== b.cols) throw new CalcError('Dimension ERROR');
      return MAT.make(a.rows, a.cols, a.d.map((r, i) => r.map((v, j) => cleanZero(v + b.d[i][j]))));
    },
    sub(a, b) {
      if (a.rows !== b.rows || a.cols !== b.cols) throw new CalcError('Dimension ERROR');
      return MAT.make(a.rows, a.cols, a.d.map((r, i) => r.map((v, j) => cleanZero(v - b.d[i][j]))));
    },
    scale(a, s) {
      return MAT.make(a.rows, a.cols, a.d.map(r => r.map(v => cleanZero(v * s))));
    },
    mul(a, b) {
      if (a.cols !== b.rows) throw new CalcError('Dimension ERROR');
      const m = MAT.make(a.rows, b.cols);
      for (let i = 0; i < a.rows; i++) {
        for (let j = 0; j < b.cols; j++) {
          let sum = 0;
          for (let k = 0; k < a.cols; k++) sum += a.d[i][k] * b.d[k][j];
          m.d[i][j] = cleanZero(sum);
        }
      }
      return m;
    },
    trn(a) {
      const m = MAT.make(a.cols, a.rows);
      for (let i = 0; i < a.rows; i++)
        for (let j = 0; j < a.cols; j++) m.d[j][i] = a.d[i][j];
      return m;
    },
    det(a) {
      if (a.rows !== a.cols) throw new CalcError('Dimension ERROR');
      const n = a.rows;
      const g = a.d.map(r => r.slice());
      let det = 1;
      for (let col = 0; col < n; col++) {
        let piv = col;
        for (let r = col + 1; r < n; r++) if (Math.abs(g[r][col]) > Math.abs(g[piv][col])) piv = r;
        if (Math.abs(g[piv][col]) < 1e-13) return 0;
        if (piv !== col) { [g[col], g[piv]] = [g[piv], g[col]]; det = -det; }
        det *= g[col][col];
        for (let r = col + 1; r < n; r++) {
          const f = g[r][col] / g[col][col];
          for (let c = col; c < n; c++) g[r][c] -= f * g[col][c];
        }
      }
      return cleanZero(det, 1e-11);
    },
    inv(a) {
      if (a.rows !== a.cols) throw new CalcError('Dimension ERROR');
      const n = a.rows;
      const aug = a.d.map((r, i) => {
        const row = r.slice();
        for (let j = 0; j < n; j++) row.push(i === j ? 1 : 0);
        return row;
      });
      for (let col = 0; col < n; col++) {
        let piv = col;
        for (let r = col + 1; r < n; r++) if (Math.abs(aug[r][col]) > Math.abs(aug[piv][col])) piv = r;
        if (Math.abs(aug[piv][col]) < 1e-13) throw new CalcError('Math ERROR', 'Singular matrix');
        if (piv !== col) [aug[col], aug[piv]] = [aug[piv], aug[col]];
        const div = aug[col][col];
        for (let c = 0; c < 2 * n; c++) aug[col][c] /= div;
        for (let r = 0; r < n; r++) {
          if (r === col) continue;
          const f = aug[r][col];
          for (let c = 0; c < 2 * n; c++) aug[r][c] -= f * aug[col][c];
        }
      }
      return MAT.make(n, n, aug.map(r => r.slice(n).map(v => cleanZero(v, 1e-12))));
    },
    pow(a, n) {
      if (a.rows !== a.cols || !Number.isInteger(n)) throw new CalcError('Dimension ERROR');
      if (n === -1) return MAT.inv(a);
      if (n === 0) return MAT.identity(a.rows);
      let base = n < 0 ? MAT.inv(a) : MAT.clone(a);
      let e = Math.abs(n);
      let res = MAT.identity(a.rows);
      while (e > 0) {
        if (e & 1) res = MAT.mul(res, base);
        e = Math.floor(e / 2);
        if (e > 0) base = MAT.mul(base, base);
      }
      return res;
    },
    ref(a, reduced = false) {
      const m = a.rows, n = a.cols;
      const g = a.d.map(r => r.slice());
      let r = 0;
      for (let c = 0; c < n && r < m; c++) {
        let piv = r;
        for (let i = r + 1; i < m; i++) if (Math.abs(g[i][c]) > Math.abs(g[piv][c])) piv = i;
        if (Math.abs(g[piv][c]) < 1e-12) continue;
        [g[r], g[piv]] = [g[piv], g[r]];
        const div = g[r][c];
        for (let j = c; j < n; j++) g[r][j] /= div;
        for (let i = reduced ? 0 : r + 1; i < m; i++) {
          if (i === r) continue;
          const f = g[i][c];
          for (let j = c; j < n; j++) g[i][j] -= f * g[r][j];
        }
        r++;
      }
      return MAT.make(m, n, g.map(row => row.map(v => cleanZero(v, 1e-12))));
    },
    abs(a) {
      return MAT.make(a.rows, a.cols, a.d.map(r => r.map(v => Math.abs(v))));
    }
  });

  // ==================== VECTOR ENGINE (2D / 3D) ====================
  const VCT = (CW.vector = {
    make(dim, data) {
      const arr = [];
      for (let i = 0; i < dim; i++) arr.push(Number((data && data[i]) || 0));
      return { __t: 'vct', dim, d: arr };
    },
    is(v) { return Boolean(v && v.__t === 'vct'); },
    add(a, b) {
      if (a.dim !== b.dim) throw new CalcError('Dimension ERROR');
      return VCT.make(a.dim, a.d.map((v, i) => cleanZero(v + b.d[i])));
    },
    sub(a, b) {
      if (a.dim !== b.dim) throw new CalcError('Dimension ERROR');
      return VCT.make(a.dim, a.d.map((v, i) => cleanZero(v - b.d[i])));
    },
    scale(a, s) { return VCT.make(a.dim, a.d.map(v => cleanZero(v * s))); },
    dot(a, b) {
      if (a.dim !== b.dim) throw new CalcError('Dimension ERROR');
      return cleanZero(a.d.reduce((s, v, i) => s + v * b.d[i], 0));
    },
    cross(a, b) {
      if (a.dim !== b.dim) throw new CalcError('Dimension ERROR');
      const ax = a.d[0] || 0, ay = a.d[1] || 0, az = a.d[2] || 0;
      const bx = b.d[0] || 0, by = b.d[1] || 0, bz = b.d[2] || 0;
      if (a.dim === 2) {
        return VCT.make(3, [0, 0, cleanZero(ax * by - ay * bx)]);
      }
      return VCT.make(3, [
        cleanZero(ay * bz - az * by),
        cleanZero(az * bx - ax * bz),
        cleanZero(ax * by - ay * bx)
      ]);
    },
    abs(a) { return Math.hypot(...a.d); },
    unit(a) {
      const m = VCT.abs(a);
      if (m === 0) throw new CalcError('Math ERROR');
      return VCT.scale(a, 1 / m);
    },
    angle(a, b, unit) {
      const ma = VCT.abs(a), mb = VCT.abs(b);
      if (ma === 0 || mb === 0) throw new CalcError('Math ERROR');
      const cs = Math.max(-1, Math.min(1, VCT.dot(a, b) / (ma * mb)));
      return cleanZero(fromRad(Math.acos(cs), unit), 1e-12);
    }
  });

  // ==================== EQUATION & POLYNOMIAL SOLVERS ====================
  M.solveLinearSystem = function (A, b) {
    const n = b.length;
    const aug = A.map((r, i) => r.slice().concat([b[i]]));
    let r = 0;
    const pivCols = [];
    for (let c = 0; c < n && r < n; c++) {
      let piv = r;
      for (let i = r + 1; i < n; i++) if (Math.abs(aug[i][c]) > Math.abs(aug[piv][c])) piv = i;
      if (Math.abs(aug[piv][c]) < 1e-12) continue;
      [aug[r], aug[piv]] = [aug[piv], aug[r]];
      const div = aug[r][c];
      for (let j = c; j <= n; j++) aug[r][j] /= div;
      for (let i = 0; i < n; i++) {
        if (i === r) continue;
        const f = aug[i][c];
        for (let j = c; j <= n; j++) aug[i][j] -= f * aug[r][j];
      }
      pivCols.push(c);
      r++;
    }
    for (let i = r; i < n; i++) {
      if (Math.abs(aug[i][n]) > 1e-9) return { status: 'none' };
    }
    if (pivCols.length < n) return { status: 'infinite' };
    const x = aug.map(row => cleanZero(row[n], 1e-11));
    return { status: 'unique', values: x };
  };

  // Polynomial root finder (exact deg 1-2, Aberth-Ehrlich + Newton polishing deg 3-4)
  M.solvePolynomial = function (coeffs) {
    // Strip leading zero coefficients
    let c = coeffs.slice();
    while (c.length > 1 && Math.abs(c[0]) < 1e-14) c.shift();
    const deg = c.length - 1;
    if (deg <= 0) return { roots: [], vertex: null };

    if (deg === 1) {
      return { roots: [C.make(-c[1] / c[0], 0)], vertex: null };
    }
    if (deg === 2) {
      const [a, b, d] = c;
      const disc = b * b - 4 * a * d;
      const vx = cleanZero(-b / (2 * a));
      const vy = cleanZero(a * vx * vx + b * vx + d);
      let roots;
      if (disc >= -1e-13) {
        const sd = Math.sqrt(Math.max(0, disc));
        roots = [C.make((-b + sd) / (2 * a), 0), C.make((-b - sd) / (2 * a), 0)];
      } else {
        const re = -b / (2 * a);
        const im = Math.sqrt(-disc) / Math.abs(2 * a);
        roots = [C.make(re, im), C.make(re, -im)];
      }
      return { roots, vertex: { kind: a > 0 ? 'Min' : 'Max', x: vx, y: vy } };
    }

    // Normalize monic
    const lead = c[0];
    const p = c.map(v => v / lead);
    const evalP = (z) => {
      let res = C.make(p[0], 0);
      for (let i = 1; i <= deg; i++) res = C.add(C.mul(res, z), C.make(p[i], 0));
      return res;
    };
    const evalDP = (z) => {
      let res = C.make(p[0] * deg, 0);
      for (let i = 1; i < deg; i++) res = C.add(C.mul(res, z), C.make(p[i] * (deg - i), 0));
      return res;
    };

    // Cauchy radius bound + asymmetric circle seeds
    const R = 1 + Math.max(...p.slice(1).map(Math.abs));
    const roots = [];
    for (let k = 0; k < deg; k++) {
      const ang = (2 * Math.PI * k) / deg + 0.1234567;
      roots.push(C.make(R * 0.5 * Math.cos(ang), R * 0.5 * Math.sin(ang)));
    }
    for (let iter = 0; iter < 200; iter++) {
      let maxStep = 0;
      for (let k = 0; k < deg; k++) {
        const zk = roots[k];
        const pz = evalP(zk);
        const dpz = evalDP(zk);
        if (C.abs(pz) < 1e-15) continue;
        let w = C.abs(dpz) > 1e-15 ? C.div(pz, dpz) : C.make(1e-4, 1e-4);
        let sum = C.make(0, 0);
        for (let j = 0; j < deg; j++) {
          if (j === k) continue;
          const diff = C.sub(zk, roots[j]);
          if (C.abs(diff) > 1e-15) sum = C.add(sum, C.div(C.make(1, 0), diff));
        }
        const denom = C.sub(C.make(1, 0), C.mul(w, sum));
        const step = C.abs(denom) > 1e-15 ? C.div(w, denom) : w;
        roots[k] = C.sub(zk, step);
        maxStep = Math.max(maxStep, C.abs(step));
      }
      if (maxStep < 1e-14) break;
    }

    // Polish and snap tiny imaginary dust
    const cleaned = roots.map(z => {
      const im = Math.abs(z.im) < 1e-8 ? 0 : cleanZero(z.im, 1e-11);
      return C.make(cleanZero(z.re, 1e-11), im);
    });
    // Sort real first descending, then complex by re desc, im desc
    cleaned.sort((a, b) => {
      const ar = a.im === 0, br = b.im === 0;
      if (ar !== br) return ar ? -1 : 1;
      if (Math.abs(a.re - b.re) > 1e-8) return b.re - a.re;
      return b.im - a.im;
    });
    return { roots: cleaned, vertex: null };
  };

  // Polynomial Inequality Solver (op: '<'|'>'|'<='|'>=')
  M.solveInequality = function (coeffs, op) {
    const evalPoly = x => coeffs.reduce((acc, a) => acc * x + a, 0);
    const { roots } = M.solvePolynomial(coeffs);
    const realRoots = [];
    roots.forEach(z => {
      if (Math.abs(z.im) < 1e-7) {
        if (!realRoots.some(r => Math.abs(r - z.re) < 1e-7)) realRoots.push(cleanZero(z.re, 1e-10));
      }
    });
    realRoots.sort((a, b) => a - b);
    const strict = op === '<' || op === '>';
    const wantPos = op === '>' || op === '>=';
    const check = (y) => wantPos ? y > 0 : y < 0;

    const testPoints = [];
    if (realRoots.length === 0) {
      return check(evalPoly(0)) ? 'All Real Numbers' : 'No Solution';
    }
    testPoints.push(realRoots[0] - 1);
    for (let i = 0; i < realRoots.length - 1; i++) testPoints.push(0.5 * (realRoots[i] + realRoots[i + 1]));
    testPoints.push(realRoots[realRoots.length - 1] + 1);

    const fmtR = r => trimNumStr(r, 6);
    const sym = strict ? '<' : '≤';
    const rsym = strict ? '>' : '≥';
    const parts = [];
    for (let i = 0; i < testPoints.length; i++) {
      if (check(evalPoly(testPoints[i]))) {
        if (i === 0) parts.push(`x ${sym} ${fmtR(realRoots[0])}`);
        else if (i === testPoints.length - 1) parts.push(`x ${rsym} ${fmtR(realRoots[realRoots.length - 1])}`);
        else parts.push(`${fmtR(realRoots[i - 1])} ${sym} x ${sym} ${fmtR(realRoots[i])}`);
      }
    }
    if (parts.length === 0 && !strict) {
      return realRoots.map(r => `x = ${fmtR(r)}`).join(', ');
    }
    return parts.length ? parts.join(' , ') : 'No Solution';
  };

  // General Numerical Equation Solver (damped Newton + secant/bracket fallback)
  M.solveEquation = function (gFn, guess = 1) {
    let x = Number.isFinite(guess) ? guess : 1;
    for (let iter = 0; iter < 80; iter++) {
      let fx;
      try { fx = gFn(x); } catch { fx = NaN; }
      if (!Number.isFinite(fx)) { x += 0.137; continue; }
      if (Math.abs(fx) < 1e-12) return { x: cleanZero(x, 1e-12), residual: cleanZero(fx, 1e-13) };
      const h = Math.max(1e-7, Math.abs(x) * 1e-7);
      let fp;
      try { fp = (gFn(x + h) - gFn(x - h)) / (2 * h); } catch { fp = NaN; }
      if (!Number.isFinite(fp) || Math.abs(fp) < 1e-13) { x += 0.25; continue; }
      let step = fx / fp;
      if (Math.abs(step) > 1e6) step = Math.sign(step) * 1e6;
      // Backtracking line search
      let alpha = 1;
      let nextX = x - alpha * step;
      for (let bt = 0; bt < 8; bt++) {
        try {
          const nfx = gFn(nextX);
          if (Number.isFinite(nfx) && Math.abs(nfx) < Math.abs(fx)) break;
        } catch {}
        alpha *= 0.5;
        nextX = x - alpha * step;
      }
      if (Math.abs(nextX - x) < 1e-13 * Math.max(1, Math.abs(x))) {
        const res = gFn(nextX);
        if (Math.abs(res) < 1e-6) return { x: cleanZero(nextX, 1e-12), residual: cleanZero(res, 1e-13) };
      }
      x = nextX;
    }
    const finalRes = (() => { try { return gFn(x); } catch { return NaN; } })();
    if (Number.isFinite(finalRes) && Math.abs(finalRes) < 1e-5) {
      return { x: cleanZero(x, 1e-12), residual: cleanZero(finalRes, 1e-13) };
    }
    throw new CalcError("Can't Solve", 'Try another guess');
  };

  // ==================== BASE-N (32-BIT SIGNED INT32) ====================
  CW.basen = {
    toInt32(n) { return (Number(n) | 0); },
    format(val, base) {
      const i = val | 0;
      if (base === 10) return String(i).replace('-', '−');
      const u = i >>> 0;
      if (base === 16) {
        const h = u.toString(16).toUpperCase().padStart(8, '0');
        return h;
      }
      if (base === 8) return u.toString(8).padStart(11, '0');
      if (base === 2) {
        const b = u.toString(2).padStart(16, '0');
        const trimmed = b.length > 16 ? b.slice(-32) : b;
        return trimmed.replace(/(.{4})(?=.)/g, '$1 ');
      }
      return String(i);
    },
    formatShort(val, base) {
      const i = val | 0;
      if (base === 10) return String(i);
      const u = i >>> 0;
      if (base === 16) return u.toString(16).toUpperCase();
      if (base === 8) return u.toString(8);
      if (base === 2) return u.toString(2);
      return String(i);
    }
  };

  // ==================== STATISTICS & ALL 7 REGRESSIONS ====================
  M.compute1Var = function (rows) {
    const pts = [];
    for (const r of rows) {
      const x = Number(r.x);
      const f = r.f === undefined || r.f === '' ? 1 : Number(r.f);
      if (Number.isFinite(x) && Number.isFinite(f) && f > 0) pts.push({ x, f });
    }
    if (!pts.length) return null;
    let n = 0, sumX = 0, sumX2 = 0, sumX3 = 0, sumX4 = 0;
    let min = Infinity, max = -Infinity;
    for (const p of pts) {
      n += p.f;
      sumX += p.f * p.x;
      sumX2 += p.f * p.x * p.x;
      sumX3 += p.f * Math.pow(p.x, 3);
      sumX4 += p.f * Math.pow(p.x, 4);
      if (p.x < min) min = p.x;
      if (p.x > max) max = p.x;
    }
    const xbar = sumX / n;
    let vSum = 0;
    for (const p of pts) vSum += p.f * (p.x - xbar) * (p.x - xbar);
    const varPop = vSum / n;
    const varSamp = n > 1 ? vSum / (n - 1) : NaN;
    // Quartiles (weighted expansion if small)
    let Q1 = NaN, Med = NaN, Q3 = NaN;
    const sorted = pts.slice().sort((a, b) => a.x - b.x);
    const totalInt = Math.round(n);
    if (totalInt <= 5000 && Math.abs(n - totalInt) < 1e-9) {
      const arr = [];
      for (const p of sorted) for (let i = 0; i < Math.round(p.f); i++) arr.push(p.x);
      const med = (sub) => {
        const m = sub.length;
        if (!m) return NaN;
        return m % 2 ? sub[(m - 1) / 2] : 0.5 * (sub[m / 2 - 1] + sub[m / 2]);
      };
      Med = med(arr);
      const half = Math.floor(arr.length / 2);
      Q1 = med(arr.slice(0, half));
      Q3 = med(arr.slice(arr.length % 2 ? half + 1 : half));
    }
    return {
      n, xbar, sumX, sumX2, sumX3, sumX4,
      sigma2X: varPop, sigmaX: Math.sqrt(varPop),
      s2X: varSamp, sX: Math.sqrt(varSamp),
      min, Q1, Med, Q3, max
    };
  };

  M.computeRegression = function (rows, type) {
    // types: 'linear'|'quad'|'log'|'eexp'|'abexp'|'pwr'|'inv'
    const pts = [];
    for (const r of rows) {
      const x = Number(r.x), y = Number(r.y);
      const f = r.f === undefined || r.f === '' ? 1 : Number(r.f);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(f) && f > 0) pts.push({ x, y, f });
    }
    if (pts.length < 2) return null;

    if (type === 'quad') {
      if (pts.length < 3) return null;
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0, sy = 0, sxy = 0, sx2y = 0;
      for (const p of pts) {
        const x = p.x, y = p.y, f = p.f;
        s0 += f; s1 += f * x; s2 += f * x * x; s3 += f * x ** 3; s4 += f * x ** 4;
        sy += f * y; sxy += f * x * y; sx2y += f * x * x * y;
      }
      const sol = M.solveLinearSystem(
        [[s0, s1, s2], [s1, s2, s3], [s2, s3, s4]],
        [sy, sxy, sx2y]
      );
      if (sol.status !== 'unique') return null;
      const [a, b, c] = sol.values;
      const ybar = sy / s0;
      let ssRes = 0, ssTot = 0;
      for (const p of pts) {
        const yh = a + b * p.x + c * p.x * p.x;
        ssRes += p.f * (p.y - yh) ** 2;
        ssTot += p.f * (p.y - ybar) ** 2;
      }
      const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
      return { type, a, b, c, r2, formula: 'y = a+bx+cx²' };
    }

    const tx = x => (type === 'log' || type === 'pwr') ? Math.log(x) : (type === 'inv' ? 1 / x : x);
    const ty = y => (type === 'eexp' || type === 'abexp' || type === 'pwr') ? Math.log(y) : y;
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (const p of pts) {
      const X = tx(p.x), Y = ty(p.y);
      if (!Number.isFinite(X) || !Number.isFinite(Y)) return null;
      n += p.f; sx += p.f * X; sy += p.f * Y;
      sxx += p.f * X * X; syy += p.f * Y * Y; sxy += p.f * X * Y;
    }
    const den = n * sxx - sx * sx;
    if (Math.abs(den) < 1e-14) return null;
    const B = (n * sxy - sx * sy) / den;
    const A = (sy - B * sx) / n;
    const rDen = Math.sqrt(Math.max(0, (n * sxx - sx * sx) * (n * syy - sy * sy)));
    const r = rDen > 1e-14 ? (n * sxy - sx * sy) / rDen : 0;

    let a = A, b = B, formula = 'y = a+bx';
    if (type === 'eexp') { a = Math.exp(A); b = B; formula = 'y = a·e^(bx)'; }
    else if (type === 'abexp') { a = Math.exp(A); b = Math.exp(B); formula = 'y = a·b^x'; }
    else if (type === 'pwr') { a = Math.exp(A); b = B; formula = 'y = a·x^b'; }
    else if (type === 'log') { formula = 'y = a+b·ln(x)'; }
    else if (type === 'inv') { formula = 'y = a+b/x'; }
    return { type, a: cleanZero(a), b: cleanZero(b), r: cleanZero(r), r2: cleanZero(r * r), formula };
  };

  // ==================== PROBABILITY DISTRIBUTIONS ====================
  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return sign * y;
  }
  function stdNormCDF(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
  function stdNormPDF(z) { return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI); }

  // Peter J. Acklam's Inverse Normal CDF approximation
  function invStdNorm(p) {
    if (p <= 0 || p >= 1) throw new CalcError('Math ERROR', 'Area must be in (0,1)');
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const plow = 0.02425, phigh = 1 - plow;
    let q, r;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
    }
    if (p <= phigh) {
      q = p - 0.5; r = q * q;
      return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
  }

  M.dist = {
    normalPD(x, sigma, mu) {
      if (sigma <= 0) throw new CalcError('Math ERROR');
      return stdNormPDF((x - mu) / sigma) / sigma;
    },
    normalCD(lo, hi, sigma, mu) {
      if (sigma <= 0) throw new CalcError('Math ERROR');
      if (lo > hi) return 0;
      return stdNormCDF((hi - mu) / sigma) - stdNormCDF((lo - mu) / sigma);
    },
    invNormal(area, sigma, mu, tail = 'Left') {
      if (sigma <= 0 || area <= 0 || area >= 1) throw new CalcError('Math ERROR');
      if (tail === 'Left') return mu + sigma * invStdNorm(area);
      if (tail === 'Right') return mu + sigma * invStdNorm(1 - area);
      const z = invStdNorm(0.5 + area / 2);
      return { low: mu - sigma * z, high: mu + sigma * z };
    },
    binomialPD(x, N, p) {
      if (!Number.isInteger(x) || !Number.isInteger(N) || N < 0 || x < 0 || x > N || p < 0 || p > 1) throw new CalcError('Math ERROR');
      if (p === 0) return x === 0 ? 1 : 0;
      if (p === 1) return x === N ? 1 : 0;
      return M.nCr(N, x) * Math.pow(p, x) * Math.pow(1 - p, N - x);
    },
    binomialCD(x, N, p) {
      let s = 0;
      for (let k = 0; k <= Math.min(Math.floor(x), N); k++) s += M.dist.binomialPD(k, N, p);
      return Math.min(1, s);
    },
    poissonPD(x, lam) {
      if (!Number.isInteger(x) || x < 0 || lam <= 0) throw new CalcError('Math ERROR');
      return Math.exp(-lam + x * Math.log(lam) - Math.log(M.factorial(x)));
    },
    poissonCD(x, lam) {
      let s = 0;
      for (let k = 0; k <= Math.floor(x); k++) s += M.dist.poissonPD(k, lam);
      return Math.min(1, s);
    }
  };

  // ==================== COMPACT PURE-JS QR CODE ENCODER (Byte Mode, v1-v4, ECC-L) ====================
  CW.qr = (function () {
    const VERSIONS = [
      null,
      { size: 21, dataBytes: 19, ecBytes: 7, align: [] },
      { size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
      { size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
      { size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] }
    ];
    const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    let v = 1;
    for (let i = 0; i < 255; i++) { EXP[i] = v; LOG[v] = i; v <<= 1; if (v & 256) v ^= 0x11d; }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

    function polyMul(p, q) {
      const r = new Uint8Array(p.length + q.length - 1);
      for (let i = 0; i < p.length; i++)
        for (let j = 0; j < q.length; j++) r[i + j] ^= gfMul(p[i], q[j]);
      return r;
    }
    function rsEC(data, ecLen) {
      let gen = new Uint8Array([1]);
      for (let i = 0; i < ecLen; i++) gen = polyMul(gen, new Uint8Array([1, EXP[i]]));
      const buf = new Uint8Array(data.length + ecLen);
      buf.set(data);
      for (let i = 0; i < data.length; i++) {
        const f = buf[i];
        if (f !== 0) for (let j = 0; j < gen.length; j++) buf[i + j] ^= gfMul(gen[j], f);
      }
      return buf.slice(data.length);
    }

    function encode(text) {
      const bytes = Array.from(new TextEncoder().encode(String(text || '').slice(0, 76)));
      let ver = 1;
      while (ver <= 4 && bytes.length + 2 > VERSIONS[ver].dataBytes) ver++;
      if (ver > 4) ver = 4;
      const spec = VERSIONS[ver];
      const maxLen = spec.dataBytes - 2;
      const payload = bytes.slice(0, maxLen);

      const bits = [];
      const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
      push(0b0100, 4); // Byte mode
      push(payload.length, 8);
      for (const b of payload) push(b, 8);
      push(0, Math.min(4, spec.dataBytes * 8 - bits.length));
      while (bits.length % 8 !== 0) bits.push(0);
      const data = new Uint8Array(spec.dataBytes);
      for (let i = 0; i < bits.length / 8; i++) {
        let byte = 0;
        for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
        data[i] = byte;
      }
      const pads = [0xEC, 0x11];
      for (let i = bits.length / 8, k = 0; i < spec.dataBytes; i++, k++) data[i] = pads[k % 2];
      const ec = rsEC(data, spec.ecBytes);
      const stream = [];
      for (const b of data) for (let i = 7; i >= 0; i--) stream.push((b >> i) & 1);
      for (const b of ec) for (let i = 7; i >= 0; i--) stream.push((b >> i) & 1);

      const N = spec.size;
      const grid = Array.from({ length: N }, () => new Int8Array(N).fill(-1));
      const func = Array.from({ length: N }, () => new Uint8Array(N));
      const setF = (r, c, val) => { if (r >= 0 && r < N && c >= 0 && c < N) { grid[r][c] = val; func[r][c] = 1; } };

      const finder = (r0, c0) => {
        for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setF(r0 + r, c0 + c, inBox && (border || center) ? 1 : 0);
        }
      };
      finder(0, 0); finder(0, N - 7); finder(N - 7, 0);

      for (const ar of spec.align) for (const ac of spec.align) {
        if ((ar < 9 && ac < 9) || (ar < 9 && ac > N - 10) || (ar > N - 10 && ac < 9)) continue;
        for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
          setF(ar + r, ac + c, (Math.max(Math.abs(r), Math.abs(c)) === 2 || (r === 0 && c === 0)) ? 1 : 0);
        }
      }
      for (let i = 8; i < N - 8; i++) { setF(6, i, i % 2 === 0 ? 1 : 0); setF(i, 6, i % 2 === 0 ? 1 : 0); }
      setF(N - 8, 8, 1);

      // Reserve format info
      for (let i = 0; i < 9; i++) {
        if (!func[8][i]) setF(8, i, 0);
        if (!func[i][8]) setF(i, 8, 0);
      }
      for (let i = 0; i < 8; i++) {
        if (!func[8][N - 1 - i]) setF(8, N - 1 - i, 0);
        if (!func[N - 1 - i][8]) setF(N - 1 - i, 8, 0);
      }

      // Data placement
      let idx = 0, up = true;
      for (let c = N - 1; c > 0; c -= 2) {
        if (c === 6) c--;
        for (let step = 0; step < N; step++) {
          const r = up ? N - 1 - step : step;
          for (let dx = 0; dx < 2; dx++) {
            const cc = c - dx;
            if (!func[r][cc]) {
              const bit = idx < stream.length ? stream[idx++] : 0;
              const mask = ((r + cc) % 2 === 0) ? 1 : 0; // mask 0
              grid[r][cc] = bit ^ mask;
            }
          }
        }
        up = !up;
      }

      // Format bits for ECC-L (01) + mask 0 (000) -> BCH = 0x77C4
      const fmt = 0x77C4;
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >> (14 - i)) & 1;
        if (i < 6) grid[8][i] = bit;
        else if (i === 6) grid[8][7] = bit;
        else if (i === 7) grid[8][8] = bit;
        else if (i === 8) grid[7][8] = bit;
        else grid[14 - i][8] = bit;

        if (i < 8) grid[N - 1 - i][8] = bit;
        else grid[8][N - 15 + i] = bit;
      }
      return { size: N, grid };
    }

    function drawToCanvas(canvas, text) {
      const qr = encode(text);
      const scale = 3;
      const q = 2;
      canvas.width = (qr.size + q * 2) * scale;
      canvas.height = (qr.size + q * 2) * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#d9e6de';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#0f1713';
      for (let r = 0; r < qr.size; r++) {
        for (let c = 0; c < qr.size; c++) {
          if (qr.grid[r][c] === 1) ctx.fillRect((c + q) * scale, (r + q) * scale, scale, scale);
        }
      }
    }
    return { encode, drawToCanvas };
  })();
})(typeof window !== 'undefined' ? window : globalThis);
