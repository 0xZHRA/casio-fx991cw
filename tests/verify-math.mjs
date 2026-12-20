import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const sandbox = {
  console,
  Math,
  Number,
  Object,
  Array,
  String,
  Boolean,
  Set,
  RegExp,
  Date,
  Uint8Array,
  Int8Array,
  TextEncoder,
  parseFloat,
  parseInt,
  isFinite,
  isNaN
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const file of ['js/constants.js', 'js/math-core.js', 'js/ast.js', 'js/apps.js']) {
  const code = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
}

const CW = sandbox.CasioCW;
const M = CW.math;
const C = CW.complex;
const AST = CW.ast;
const MAT = CW.matrix;
const VCT = CW.vector;
const BN = CW.basen;
const APPS = CW.apps;

const degSettings = Object.assign({}, CW.DEFAULT_SETTINGS, { angleUnit: 'Deg' });
const radSettings = Object.assign({}, CW.DEFAULT_SETTINGS, { angleUnit: 'Rad' });

const ev = (expr, mode = 'calculate', settings = degSettings, extra = {}) =>
  AST.evaluateBox(AST.parseStringToBox(expr), Object.assign({ mode, settings }, extra));

const approx = (a, b, tol = 1e-7, msg = '') => {
  assert.ok(Math.abs(a - b) <= tol, `${msg}: expected ${b}, got ${a}`);
};

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('✓', name);
}

// 1. Exact fractions, surds, π, trig dust cleanup
test('Exact arithmetic & fractions', () => {
  assert.equal(M.formatResult(ev('1/2+1/3'), degSettings).text, '5/6');
  assert.equal(M.formatResult(ev('3/2'), degSettings, 'mixed').text, '1 1/2');
  approx(ev('0.1+0.2'), 0.3, 1e-12);
  assert.equal(M.formatResult(ev('sqrt(8)'), degSettings).text, '2√2');
  assert.equal(M.formatResult(ev('sin(45)'), degSettings).text, '√2/2');
  assert.equal(M.formatResult(ev('cos(30)'), degSettings).text, '√3/2');
  assert.equal(ev('cos(90)'), 0);
  assert.equal(ev('sin(π)', 'calculate', radSettings), 0);
  assert.equal(M.formatResult(ev('12'), degSettings, 'prime').text, '2^2×3');
  assert.equal(M.formatResult(ev('1.5'), degSettings, 'sexa').text, '1°30′0″');
});

// 2. Unary minus precedence
test('Unary minus & implicit multiplication', () => {
  assert.equal(ev('-2^2'), -4);
  assert.equal(ev('(-2)^2'), 4);
  assert.equal(ev('2(3+4)'), 14);
  approx(ev('2π'), 2 * Math.PI, 1e-12);
  approx(ev('2sin(30)'), 1, 1e-12);
});

// 3. EE Phasors & Complex Numbers
test('EE complex / phasor operations', () => {
  const z1 = ev('10∠30 × 5∠-45', 'complex');
  approx(C.abs(z1), 50, 1e-9, 'magnitude');
  approx(C.arg(z1, 'Deg'), -15, 1e-9, 'angle');

  const p1 = ev('2∠45', 'complex');
  assert.equal(M.formatResult(p1, degSettings, 'rect').text, '√2+√2i');
  assert.equal(M.formatResult(ev('√(2)+√(2)i', 'complex'), degSettings, 'polar').text, '2∠45');

  // Parallel impedance: Z1 = 100, Z2 = j100 -> 50 + j50 = 70.71∠45
  const zp = ev('(100×100i)/(100+100i)', 'complex');
  approx(zp.re, 50, 1e-9);
  approx(zp.im, 50, 1e-9);

  // (1+i)^4 + (1-i)^2 = -4 - 2i (official Casio manual example!)
  const z3 = ev('(1+i)^4+(1-i)^2', 'complex');
  approx(z3.re, -4, 1e-9);
  approx(z3.im, -2, 1e-9);
});

// 4. SI Engineering Symbols (EE RC cutoff frequency)
test('SI engineering symbols & RC cutoff', () => {
  const fc = ev('1/(2π×1k×100n)');
  approx(fc, 1591.5494309, 1e-5, 'RC cutoff Hz');
  approx(ev('10k×47u'), 0.47, 1e-12);
  approx(ev('4.7M×2p'), 9.4e-6, 1e-15);
  const eng = M.formatResult(0.0047, degSettings, 'eng');
  assert.equal(eng.text, '4.7×10^-3');
});

// 5. CODATA 2018 Scientific Constants
test('CODATA 2018 constants (47 total)', () => {
  const total = CW.SCI_CONSTANTS.reduce((s, g) => s + g.items.length, 0);
  assert.equal(total, 47, 'Must have all 47 Casio constants');
  const z0 = Math.sqrt(CW.CONST_MAP['μ₀'] / CW.CONST_MAP['ε₀']);
  approx(z0, CW.CONST_MAP['Z₀'], 1e-5, 'Z0 = sqrt(mu0/eps0)');
  approx(1 / Math.sqrt(CW.CONST_MAP['μ₀'] * CW.CONST_MAP['ε₀']), CW.CONST_MAP['c'], 1, 'c = 1/sqrt(mu0*eps0)');
});

// 6. Numerical Calculus
test('Integration, derivative, summation, product', () => {
  approx(M.integrate(x => x * x, 0, 3), 9, 1e-8);
  approx(M.integrate(x => Math.sin(x), 0, Math.PI), 2, 1e-8);
  approx(M.derivative(x => x ** 3, 2), 12, 1e-6);
  assert.equal(M.summation(k => k, 1, 100), 5050);
  assert.equal(M.product(k => k, 1, 5), 120);
  assert.equal(M.nPr(5, 2), 20);
  assert.equal(M.nCr(10, 3), 120);
  assert.equal(M.factorial(6), 720);
});

// 7. Linear System, Polynomials (real + complex RLC poles), Inequality, Solver
test('Equations, polynomials, inequalities & solver', () => {
  const lin = M.solveLinearSystem(
    [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]],
    [8, -11, -3]
  );
  assert.equal(lin.status, 'unique');
  approx(lin.values[0], 2, 1e-9);
  approx(lin.values[1], 3, 1e-9);
  approx(lin.values[2], -1, 1e-9);

  // RLC characteristic equation s^2 + 2s + 5 = 0 -> -1 ± 2i
  const quad = M.solvePolynomial([1, 2, 5]);
  approx(quad.roots[0].re, -1, 1e-9);
  approx(Math.abs(quad.roots[0].im), 2, 1e-9);

  // Cubic x^3 - 6x^2 + 11x - 6 = 0 -> 3, 2, 1
  const cub = M.solvePolynomial([1, -6, 11, -6]);
  approx(cub.roots[0].re, 3, 1e-8);
  approx(cub.roots[1].re, 2, 1e-8);
  approx(cub.roots[2].re, 1, 1e-8);

  // Quartic (x-1)(x-2)(x^2+1)=0
  const quart = M.solvePolynomial([1, -3, 3, -3, 2]);
  assert.equal(quart.roots.length, 4);
  approx(quart.roots[0].re, 2, 1e-7);
  approx(quart.roots[1].re, 1, 1e-7);
  approx(Math.abs(quart.roots[2].im), 1, 1e-7);

  // Inequality x^2 - 3x + 2 > 0
  assert.equal(M.solveInequality([1, -3, 2], '>'), 'x < 1 , x > 2');

  // Numerical Solver cos(x) = x -> Dottie number 0.7390851332
  const dottie = M.solveEquation(x => Math.cos(x) - x, 0.5);
  approx(dottie.x, 0.7390851332, 1e-8);
});

// 8. Matrix & Vector
test('Matrix (3x3) & Vector (3D)', () => {
  const A = MAT.make(3, 3, [[1, 2, 3], [0, 1, 4], [5, 6, 0]]);
  approx(MAT.det(A), 1, 1e-9);
  const invA = MAT.inv(A);
  const prod = MAT.mul(A, invA);
  approx(prod.d[0][0], 1, 1e-9);
  approx(prod.d[1][1], 1, 1e-9);
  approx(prod.d[2][2], 1, 1e-9);
  approx(prod.d[0][1], 0, 1e-9);
  assert.equal(MAT.trn(A).d[1][0], 2);

  const v1 = VCT.make(3, [1, 0, 0]);
  const v2 = VCT.make(3, [0, 1, 0]);
  assert.deepEqual(Array.from(VCT.cross(v1, v2).d), [0, 0, 1]);
  assert.equal(VCT.dot(v1, v2), 0);
  approx(VCT.angle(v1, v2, 'Deg'), 90, 1e-9);
});

// 9. Base-N 32-bit two's complement
test('Base-N conversions & bitwise ops', () => {
  assert.equal(ev('FF and 0F', 'basen', degSettings, { base: 16 }), 15);
  assert.equal(ev('1010 or 0101', 'basen', degSettings, { base: 2 }), 15);
  assert.equal(ev('Not(0)', 'basen', degSettings, { base: 10 }), -1);
  assert.equal(BN.format(-1, 16), 'FFFFFFFF');
  assert.equal(ev('h10+d5+b10', 'basen', degSettings, { base: 10 }), 23);
});

// 10. Statistics, Regressions, Distributions, Spreadsheet, QR
test('Statistics, Distributions, Spreadsheet & QR', () => {
  const s1 = M.compute1Var([{ x: 2 }, { x: 4 }, { x: 4 }, { x: 4 }, { x: 5 }, { x: 5 }, { x: 7 }, { x: 9 }]);
  approx(s1.xbar, 5, 1e-10);
  approx(s1.sigmaX, 2, 1e-10);
  approx(s1.Med, 4.5, 1e-10);

  const reg = M.computeRegression([{ x: 1, y: 3 }, { x: 2, y: 5 }, { x: 3, y: 7 }], 'linear');
  approx(reg.a, 1, 1e-9);
  approx(reg.b, 2, 1e-9);
  approx(reg.r, 1, 1e-9);

  approx(M.dist.normalCD(-1, 1, 1, 0), 0.682689, 1e-4);
  approx(M.dist.invNormal(0.975, 1, 0, 'Left'), 1.959964, 1e-4);
  approx(M.dist.binomialPD(2, 4, 0.5), 0.375, 1e-9);
  approx(M.dist.poissonPD(0, 2), Math.exp(-2), 1e-9);

  const sheet = APPS.evalSpreadsheet({ A1: '10', A2: '20', A3: '30', A4: '=Sum(A1:A3)', A5: '=Mean(A1:A3)' }, degSettings);
  assert.equal(sheet.A4, 60);
  assert.equal(sheet.A5, 20);

  const qr = CW.qr.encode('fx-991CW: 5/6');
  assert.equal(qr.size, 21);
});

console.log(`\nALL ${passed} TEST GROUPS PASSED!`);
