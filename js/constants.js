(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});

  // 13 Official Casio fx-991CW HOME Apps in exact order
  CW.HOME_APPS = [
    {
      id: 'calculate',
      name: 'Calculate',
      short: '',
      icon: `<svg viewBox="0 0 44 24" fill="currentColor"><rect x="11" y="2" width="22" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="14" y="5" width="16" height="5" fill="currentColor"/><rect x="14" y="13" width="3" height="2.5"/><rect x="20.5" y="13" width="3" height="2.5"/><rect x="27" y="13" width="3" height="2.5"/><rect x="14" y="17" width="3" height="2.5"/><rect x="20.5" y="17" width="3" height="2.5"/><rect x="27" y="17" width="3" height="2.5"/></svg>`
    },
    {
      id: 'statistics',
      name: 'Statistics',
      short: 'STAT',
      icon: `<svg viewBox="0 0 44 24" fill="currentColor"><path d="M9 20h26M11 20V4" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="14" y="12" width="4" height="8"/><rect x="20" y="7" width="4" height="13"/><rect x="26" y="14" width="4" height="6"/><rect x="31" y="9" width="3" height="11"/></svg>`
    },
    {
      id: 'distribution',
      name: 'Distribution',
      short: 'DIST',
      icon: `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor"><path d="M5 19h34" stroke-width="1.6"/><path d="M6 18c5 0 8-2 10-7s3.5-8 6-8 4 3 6 8 5 7 10 7" stroke-width="2"/><path d="M18 19v-8M22 19V3M26 19v-8" stroke-width="1.2" stroke-dasharray="1.5 1.5"/></svg>`
    },
    {
      id: 'spreadsheet',
      name: 'Spreadsheet',
      short: 'SHEET',
      icon: `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor"><rect x="7" y="3" width="30" height="18" stroke-width="1.8"/><path d="M7 9h30M7 15h30M15 3v18M26 3v18" stroke-width="1.5"/><rect x="8.5" y="4.5" width="5" height="3" fill="currentColor"/><rect x="16.5" y="10.5" width="8" height="3" fill="currentColor"/></svg>`
    },
    {
      id: 'table',
      name: 'Table',
      short: 'TABLE',
      icon: `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor"><rect x="8" y="3" width="12" height="18" stroke-width="1.8"/><rect x="24" y="3" width="12" height="18" stroke-width="1.8"/><path d="M8 9h12M8 15h12M24 9h12M24 15h12" stroke-width="1.5"/><rect x="10" y="4.5" width="8" height="3" fill="currentColor"/><rect x="26" y="4.5" width="8" height="3" fill="currentColor"/></svg>`
    },
    {
      id: 'equation',
      name: 'Equation',
      short: 'EQN',
      icon: `<svg viewBox="0 0 44 24" fill="currentColor"><text x="22" y="16.5" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="13.5" font-weight="900" letter-spacing="-0.5">xy=0</text></svg>`
    },
    {
      id: 'inequality',
      name: 'Inequality',
      short: 'INEQ',
      icon: `<svg viewBox="0 0 44 24" fill="currentColor"><text x="22" y="16.5" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="13.5" font-weight="900" letter-spacing="-0.5">xy&gt;0</text></svg>`
    },
    {
      id: 'complex',
      name: 'Complex',
      short: 'CMPLX',
      icon: `<svg viewBox="0 0 44 24" fill="currentColor"><rect x="10" y="3" width="12" height="18" fill="currentColor"/><text x="16" y="17" text-anchor="middle" fill="#c8d2c6" font-family="Times New Roman,serif" font-style="italic" font-weight="900" font-size="16">i</text><path d="M25 18h10M25 18l9-12" stroke="currentColor" stroke-width="2.1" fill="none"/><path d="M30 18a5 5 0 0 0-2-4" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>`
    },
    {
      id: 'basen',
      name: 'Base-N',
      short: 'BASE',
      icon: `<svg viewBox="0 0 44 24" fill="currentColor"><text x="10" y="12" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="10">2</text><text x="18" y="16" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="10">8</text><text x="27" y="11" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="9.5">10</text><text x="35" y="17" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="9.5">16</text></svg>`
    },
    {
      id: 'matrix',
      name: 'Matrix',
      short: 'MAT',
      icon: `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor"><path d="M12 4H8v16h4M32 4h4v16h-4" stroke-width="2"/><rect x="13" y="6" width="4" height="3" fill="currentColor"/><rect x="20" y="6" width="4" height="3" fill="currentColor"/><rect x="27" y="6" width="4" height="3" fill="currentColor"/><rect x="13" y="11" width="4" height="3" fill="currentColor"/><rect x="20" y="11" width="4" height="3" fill="currentColor"/><rect x="27" y="11" width="4" height="3" fill="currentColor"/><rect x="13" y="16" width="4" height="3" fill="currentColor"/><rect x="20" y="16" width="4" height="3" fill="currentColor"/><rect x="27" y="16" width="4" height="3" fill="currentColor"/></svg>`
    },
    {
      id: 'vector',
      name: 'Vector',
      short: 'VCT',
      icon: `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor"><path d="M12 4v15h22" stroke-width="1.6"/><path d="M12 19L30 6" stroke-width="2.3"/><path d="M24 6h6v6" stroke-width="2"/><circle cx="12" cy="19" r="2" fill="currentColor"/></svg>`
    },
    {
      id: 'ratio',
      name: 'Ratio',
      short: 'RATIO',
      icon: `<svg viewBox="0 0 44 24" fill="currentColor"><text x="22" y="16.5" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="13.5" font-weight="900">a:b</text></svg>`
    },
    {
      id: 'mathbox',
      name: 'Math Box',
      short: 'MBOX',
      icon: `<svg viewBox="0 0 44 24" fill="none" stroke="currentColor"><rect x="11" y="3" width="12" height="12" rx="1.5" stroke-width="1.8"/><circle cx="14.5" cy="6.5" r="1.1" fill="currentColor"/><circle cx="17" cy="9" r="1.1" fill="currentColor"/><circle cx="19.5" cy="11.5" r="1.1" fill="currentColor"/><rect x="21" y="9" width="12" height="12" rx="1.5" fill="currentColor" stroke-width="1.4"/><circle cx="24.5" cy="12.5" r="1.2" fill="#c8d2c6"/><circle cx="29.5" cy="17.5" r="1.2" fill="#c8d2c6"/></svg>`
    }
  ];

  // 11 Engineering Symbols (exact Casio fx-991CW values)
  CW.ENG_SYMBOLS = [
    { label: 'm (10⁻³)', tok: 'm', power: -3, factor: 1e-3 },
    { label: 'μ (10⁻⁶)', tok: 'μ', power: -6, factor: 1e-6 },
    { label: 'n (10⁻⁹)', tok: 'n', power: -9, factor: 1e-9 },
    { label: 'p (10⁻¹²)', tok: 'p', power: -12, factor: 1e-12 },
    { label: 'f (10⁻¹⁵)', tok: 'f', power: -15, factor: 1e-15 },
    { label: 'k (10³)', tok: 'k', power: 3, factor: 1e3 },
    { label: 'M (10⁶)', tok: 'M', power: 6, factor: 1e6 },
    { label: 'G (10⁹)', tok: 'G', power: 9, factor: 1e9 },
    { label: 'T (10¹²)', tok: 'T', power: 12, factor: 1e12 },
    { label: 'P (10¹⁵)', tok: 'P', power: 15, factor: 1e15 },
    { label: 'E (10¹⁸)', tok: 'E', power: 18, factor: 1e18 }
  ];
  CW.ENG_MAP = Object.create(null);
  CW.ENG_SYMBOLS.forEach(s => { CW.ENG_MAP[s.tok] = s.factor; });

  // All 47 CODATA 2018 Scientific Constants (exact Casio 6 categories)
  CW.SCI_CONSTANTS = [
    {
      cat: 'Universal',
      items: [
        { sym: 'h', name: 'Planck constant', value: 6.62607015e-34, unit: 'J·s' },
        { sym: 'ħ', name: 'Reduced Planck', value: 1.054571817e-34, unit: 'J·s' },
        { sym: 'c', name: 'Speed of light', value: 299792458, unit: 'm/s' },
        { sym: 'ε₀', name: 'Vacuum permittivity', value: 8.8541878128e-12, unit: 'F/m' },
        { sym: 'μ₀', name: 'Vacuum permeability', value: 1.25663706212e-6, unit: 'H/m' },
        { sym: 'Z₀', name: 'Impedance of vacuum', value: 376.730313668, unit: 'Ω' },
        { sym: 'G', name: 'Gravitational const', value: 6.67430e-11, unit: 'm³/kg·s²' },
        { sym: 'lP', name: 'Planck length', value: 1.616255e-35, unit: 'm' },
        { sym: 'tP', name: 'Planck time', value: 5.391247e-44, unit: 's' }
      ]
    },
    {
      cat: 'Electromagnetic',
      items: [
        { sym: 'μN', name: 'Nuclear magneton', value: 5.0507837461e-27, unit: 'J/T' },
        { sym: 'μB', name: 'Bohr magneton', value: 9.2740100783e-24, unit: 'J/T' },
        { sym: 'eᶜ', name: 'Elementary charge', value: 1.602176634e-19, unit: 'C' },
        { sym: 'Φ₀', name: 'Magnetic flux quant', value: 2.067833848e-15, unit: 'Wb' },
        { sym: 'G₀', name: 'Conductance quantum', value: 7.748091729e-5, unit: 'S' },
        { sym: 'KJ', name: 'Josephson constant', value: 483597.8484e9, unit: 'Hz/V' },
        { sym: 'RK', name: 'von Klitzing const', value: 25812.80745, unit: 'Ω' }
      ]
    },
    {
      cat: 'Atomic&Nuclear',
      items: [
        { sym: 'mp', name: 'Proton mass', value: 1.67262192369e-27, unit: 'kg' },
        { sym: 'mn', name: 'Neutron mass', value: 1.67492749804e-27, unit: 'kg' },
        { sym: 'me', name: 'Electron mass', value: 9.1093837015e-31, unit: 'kg' },
        { sym: 'mμ', name: 'Muon mass', value: 1.883531627e-28, unit: 'kg' },
        { sym: 'a₀', name: 'Bohr radius', value: 5.29177210903e-11, unit: 'm' },
        { sym: 'α', name: 'Fine-structure', value: 7.2973525693e-3, unit: '' },
        { sym: 're', name: 'Classical e⁻ radius', value: 2.8179403262e-15, unit: 'm' },
        { sym: 'λC', name: 'Compton wavelength', value: 2.42631023867e-12, unit: 'm' },
        { sym: 'γp', name: 'Proton gyromag', value: 2.6752218744e8, unit: 's⁻¹T⁻¹' },
        { sym: 'λCp', name: 'Proton Compton λ', value: 1.32140985539e-15, unit: 'm' },
        { sym: 'λCn', name: 'Neutron Compton λ', value: 1.31959090581e-15, unit: 'm' },
        { sym: 'R∞', name: 'Rydberg constant', value: 10973731.568160, unit: 'm⁻¹' },
        { sym: 'μp', name: 'Proton mag moment', value: 1.41060679736e-26, unit: 'J/T' },
        { sym: 'μe', name: 'Electron mag moment', value: -9.2847647043e-24, unit: 'J/T' },
        { sym: 'μn', name: 'Neutron mag moment', value: -9.6623651e-27, unit: 'J/T' },
        { sym: 'μμ', name: 'Muon mag moment', value: -4.49044830e-26, unit: 'J/T' },
        { sym: 'mτ', name: 'Tau mass', value: 3.16754e-27, unit: 'kg' }
      ]
    },
    {
      cat: 'Physico-Chem',
      items: [
        { sym: 'mu', name: 'Atomic mass const', value: 1.66053906660e-27, unit: 'kg' },
        { sym: 'Fᶜ', name: 'Faraday constant', value: 96485.33212, unit: 'C/mol' },
        { sym: 'NA', name: 'Avogadro constant', value: 6.02214076e23, unit: 'mol⁻¹' },
        { sym: 'kB', name: 'Boltzmann constant', value: 1.380649e-23, unit: 'J/K' },
        { sym: 'Vm', name: 'Molar volume', value: 0.02271095464, unit: 'm³/mol' },
        { sym: 'Rᶜ', name: 'Molar gas constant', value: 8.314462618, unit: 'J/mol·K' },
        { sym: 'c1', name: 'First rad constant', value: 3.741771852e-16, unit: 'W·m²' },
        { sym: 'c2', name: 'Second rad constant', value: 1.438776877e-2, unit: 'm·K' },
        { sym: 'σ', name: 'Stefan-Boltzmann', value: 5.670374419e-8, unit: 'W/m²K⁴' }
      ]
    },
    {
      cat: 'Adopted Values',
      items: [
        { sym: 'gn', name: 'Std acceleration', value: 9.80665, unit: 'm/s²' },
        { sym: 'atm', name: 'Std atmosphere', value: 101325, unit: 'Pa' },
        { sym: 'RK-90', name: 'Conv von Klitzing', value: 25812.807, unit: 'Ω' },
        { sym: 'KJ-90', name: 'Conv Josephson', value: 483597.9e9, unit: 'Hz/V' }
      ]
    },
    {
      cat: 'Other',
      items: [
        { sym: 't₀', name: 'Celsius temp offset', value: 273.15, unit: 'K' }
      ]
    }
  ];

  // Lookup map for all constants
  CW.CONST_MAP = Object.create(null);
  CW.SCI_CONSTANTS.forEach(group => {
    group.items.forEach(item => { CW.CONST_MAP[item.sym] = item.value; });
  });

  // 40 Official Casio Unit Conversions
  CW.UNIT_CONVERSIONS = [
    {
      cat: 'Length',
      items: [
        { label: 'in→cm', fn: x => x * 2.54 },
        { label: 'cm→in', fn: x => x / 2.54 },
        { label: 'ft→m', fn: x => x * 0.3048 },
        { label: 'm→ft', fn: x => x / 0.3048 },
        { label: 'yd→m', fn: x => x * 0.9144 },
        { label: 'm→yd', fn: x => x / 0.9144 },
        { label: 'mile→km', fn: x => x * 1.609344 },
        { label: 'km→mile', fn: x => x / 1.609344 },
        { label: 'n mile→m', fn: x => x * 1852 },
        { label: 'm→n mile', fn: x => x / 1852 },
        { label: 'pc→km', fn: x => x * 3.08567758149e13 },
        { label: 'km→pc', fn: x => x / 3.08567758149e13 }
      ]
    },
    {
      cat: 'Area',
      items: [
        { label: 'acre→m²', fn: x => x * 4046.8564224 },
        { label: 'm²→acre', fn: x => x / 4046.8564224 }
      ]
    },
    {
      cat: 'Volume',
      items: [
        { label: 'gal(US)→L', fn: x => x * 3.785411784 },
        { label: 'L→gal(US)', fn: x => x / 3.785411784 },
        { label: 'gal(UK)→L', fn: x => x * 4.54609 },
        { label: 'L→gal(UK)', fn: x => x / 4.54609 }
      ]
    },
    {
      cat: 'Mass',
      items: [
        { label: 'oz→g', fn: x => x * 28.349523125 },
        { label: 'g→oz', fn: x => x / 28.349523125 },
        { label: 'lb→kg', fn: x => x * 0.45359237 },
        { label: 'kg→lb', fn: x => x / 0.45359237 }
      ]
    },
    {
      cat: 'Velocity',
      items: [
        { label: 'km/h→m/s', fn: x => x / 3.6 },
        { label: 'm/s→km/h', fn: x => x * 3.6 }
      ]
    },
    {
      cat: 'Pressure',
      items: [
        { label: 'atm→Pa', fn: x => x * 101325 },
        { label: 'Pa→atm', fn: x => x / 101325 },
        { label: 'mmHg→Pa', fn: x => x * 133.322368421 },
        { label: 'Pa→mmHg', fn: x => x / 133.322368421 },
        { label: 'kgf/cm²→Pa', fn: x => x * 98066.5 },
        { label: 'Pa→kgf/cm²', fn: x => x / 98066.5 },
        { label: 'lbf/in²→kPa', fn: x => x * 6.89475729317 },
        { label: 'kPa→lbf/in²', fn: x => x / 6.89475729317 }
      ]
    },
    {
      cat: 'Energy',
      items: [
        { label: 'kgf·m→J', fn: x => x * 9.80665 },
        { label: 'J→kgf·m', fn: x => x / 9.80665 },
        { label: 'cal→J', fn: x => x * 4.184 },
        { label: 'J→cal', fn: x => x / 4.184 }
      ]
    },
    {
      cat: 'Power',
      items: [
        { label: 'hp→kW', fn: x => x * 0.74569987158 },
        { label: 'kW→hp', fn: x => x / 0.74569987158 }
      ]
    },
    {
      cat: 'Temperature',
      items: [
        { label: '°F→°C', fn: x => (x - 32) * 5 / 9 },
        { label: '°C→°F', fn: x => x * 9 / 5 + 32 }
      ]
    }
  ];

  CW.UNIT_CONV_MAP = Object.create(null);
  CW.UNIT_CONVERSIONS.forEach(g => {
    g.items.forEach(it => { CW.UNIT_CONV_MAP[it.label] = it.fn; });
  });

  // Default Settings (matches official Casio fx-991CW initial defaults ◆)
  CW.DEFAULT_SETTINGS = {
    inputOutput: 'MathI/MathO', // 'MathI/MathO' | 'MathI/DecimalO' | 'LineI/LineO' | 'LineI/DecimalO'
    angleUnit: 'Deg',           // 'Deg' | 'Rad' | 'Grad'
    numberFormat: 'Norm 1',     // 'Norm 1' | 'Norm 2' | 'Fix 0'..'Fix 9' | 'Sci 0'..'Sci 9'
    engSymbol: 'Off',           // 'Off' | 'On'
    fractionResult: 'Improp',   // 'Improp' | 'Mixed'
    complexResult: 'a+bi',      // 'a+bi' | 'r∠θ'
    decimalMark: 'Dot',         // 'Dot' | 'Comma'
    digitSeparator: 'Off',      // 'Off' | 'On'
    contrast: 5,                // 1..9
    clickSound: 'Quiet',        // 'Quiet' | 'Loud' | 'Off'
    view: 'Full',               // 'Full' | 'Compact' | 'Wide'
    multiLineFont: 'Normal'     // 'Normal' | 'Small'
  };

  CW.VAR_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'x', 'y', 'z'];

  // Shared context-aware CATALOG builder
  CW.buildCatalog = function (appId) {
    const common = [
      {
        label: 'Func Analysis',
        items: [
          { label: 'Derivative(d/dx)', action: { type: 'node', kind: 'deriv' } },
          { label: 'Integration(∫)', action: { type: 'node', kind: 'integral' } },
          { label: 'Summation(Σ)', action: { type: 'node', kind: 'sum' } },
          { label: 'Product(Π)', action: { type: 'node', kind: 'prod' } },
          { label: 'log_a(b)', action: { type: 'node', kind: 'logbase' } },
          { label: 'log(', action: { type: 'tok', val: 'log(', cls: 'fn' } },
          { label: 'ln(', action: { type: 'tok', val: 'ln(', cls: 'fn' } },
          { label: '10^(■)', action: { type: 'pow10' } },
          { label: 'e^(■)', action: { type: 'powe' } }
        ]
      },
      {
        label: 'Probability',
        items: [
          { label: '%', action: { type: 'tok', val: '%', cls: 'op' } },
          { label: 'Factorial(!)', action: { type: 'tok', val: '!', cls: 'op' } },
          { label: 'Permutation(P)', action: { type: 'tok', val: 'P', cls: 'op' } },
          { label: 'Combination(C)', action: { type: 'tok', val: 'C', cls: 'op' } },
          { label: 'Ran#', action: { type: 'tok', val: 'Ran#', cls: 'fn' } },
          { label: 'RanInt#(', action: { type: 'tok', val: 'RanInt#(', cls: 'fn' } }
        ]
      },
      {
        label: 'Numeric Calc',
        items: [
          { label: 'Absolute Value', action: { type: 'node', kind: 'abs' } },
          { label: 'Rnd(', action: { type: 'tok', val: 'Rnd(', cls: 'fn' } },
          { label: 'Int(', action: { type: 'tok', val: 'Int(', cls: 'fn' } },
          { label: 'Intg(', action: { type: 'tok', val: 'Intg(', cls: 'fn' } },
          { label: 'GCD(', action: { type: 'tok', val: 'GCD(', cls: 'fn' } },
          { label: 'LCM(', action: { type: 'tok', val: 'LCM(', cls: 'fn' } },
          { label: 'Mod(', action: { type: 'tok', val: 'Mod(', cls: 'fn' } },
          { label: 'Prime Factor', action: { type: 'format', fmt: 'prime' } }
        ]
      },
      {
        label: 'Angle/Coord/Sexa',
        items: [
          { label: 'Degree (°)', action: { type: 'tok', val: '°', cls: 'op' } },
          { label: 'Radian (r)', action: { type: 'tok', val: 'ʳ', cls: 'op' } },
          { label: 'Gradian (g)', action: { type: 'tok', val: 'ᵍ', cls: 'op' } },
          { label: 'Pol(', action: { type: 'tok', val: 'Pol(', cls: 'fn' } },
          { label: 'Rec(', action: { type: 'tok', val: 'Rec(', cls: 'fn' } }
        ]
      },
      {
        label: 'Hyperbolic/Trig',
        items: [
          { label: 'sinh(', action: { type: 'tok', val: 'sinh(', cls: 'fn' } },
          { label: 'cosh(', action: { type: 'tok', val: 'cosh(', cls: 'fn' } },
          { label: 'tanh(', action: { type: 'tok', val: 'tanh(', cls: 'fn' } },
          { label: 'sinh⁻¹(', action: { type: 'tok', val: 'sinh⁻¹(', cls: 'fn' } },
          { label: 'cosh⁻¹(', action: { type: 'tok', val: 'cosh⁻¹(', cls: 'fn' } },
          { label: 'tanh⁻¹(', action: { type: 'tok', val: 'tanh⁻¹(', cls: 'fn' } },
          { label: 'sin(', action: { type: 'tok', val: 'sin(', cls: 'fn' } },
          { label: 'cos(', action: { type: 'tok', val: 'cos(', cls: 'fn' } },
          { label: 'tan(', action: { type: 'tok', val: 'tan(', cls: 'fn' } },
          { label: 'sin⁻¹(', action: { type: 'tok', val: 'sin⁻¹(', cls: 'fn' } },
          { label: 'cos⁻¹(', action: { type: 'tok', val: 'cos⁻¹(', cls: 'fn' } },
          { label: 'tan⁻¹(', action: { type: 'tok', val: 'tan⁻¹(', cls: 'fn' } }
        ]
      },
      {
        label: 'Eng Symbol',
        items: CW.ENG_SYMBOLS.map(s => ({
          label: s.label,
          action: { type: 'tok', val: s.tok, cls: 'eng' }
        }))
      },
      {
        label: 'Sci Constants',
        children: CW.SCI_CONSTANTS.map(g => ({
          label: g.cat,
          items: g.items.map(c => ({
            label: `${c.sym} (${c.name})`,
            sub: c.unit,
            action: { type: 'tok', val: c.sym, cls: 'const' }
          }))
        }))
      },
      {
        label: 'Unit Conversions',
        children: CW.UNIT_CONVERSIONS.map(g => ({
          label: g.cat,
          items: g.items.map(u => ({
            label: u.label,
            action: { type: 'tok', val: u.label, cls: 'conv' }
          }))
        }))
      },
      {
        label: 'Other',
        items: [
          { label: 'π', action: { type: 'tok', val: 'π', cls: 'var' } },
          { label: 'e', action: { type: 'tok', val: 'e', cls: 'var' } },
          { label: 'Multi-Stmt (:)', action: { type: 'tok', val: ':', cls: 'op' } },
          { label: 'Comma (,)', action: { type: 'tok', val: ',', cls: 'op' } },
          { label: 'Equal (=)', action: { type: 'tok', val: '=', cls: 'op' } }
        ]
      }
    ];

    if (appId === 'basen') {
      return [
        {
          label: 'Logic Operation',
          items: [
            { label: 'and', action: { type: 'tok', val: ' and ', cls: 'op' } },
            { label: 'or', action: { type: 'tok', val: ' or ', cls: 'op' } },
            { label: 'xor', action: { type: 'tok', val: ' xor ', cls: 'op' } },
            { label: 'xnor', action: { type: 'tok', val: ' xnor ', cls: 'op' } },
            { label: 'Not(', action: { type: 'tok', val: 'Not(', cls: 'fn' } },
            { label: 'Neg(', action: { type: 'tok', val: 'Neg(', cls: 'fn' } }
          ]
        },
        {
          label: 'Number Base',
          items: [
            { label: 'Dec (d)', action: { type: 'tok', val: 'd', cls: 'eng' } },
            { label: 'Hex (h)', action: { type: 'tok', val: 'h', cls: 'eng' } },
            { label: 'Bin (b)', action: { type: 'tok', val: 'b', cls: 'eng' } },
            { label: 'Oct (o)', action: { type: 'tok', val: 'o', cls: 'eng' } }
          ]
        }
      ];
    }

    const extra = [];
    if (appId === 'complex') {
      extra.push({
        label: 'Complex',
        items: [
          { label: 'i (Imaginary)', action: { type: 'tok', val: 'i', cls: 'var' } },
          { label: '∠ (Angle)', action: { type: 'tok', val: '∠', cls: 'op' } },
          { label: 'Argument (Arg)', action: { type: 'tok', val: 'Arg(', cls: 'fn' } },
          { label: 'Conjugate (Conjg)', action: { type: 'tok', val: 'Conjg(', cls: 'fn' } },
          { label: 'Real Part (ReP)', action: { type: 'tok', val: 'ReP(', cls: 'fn' } },
          { label: 'Imag Part (ImP)', action: { type: 'tok', val: 'ImP(', cls: 'fn' } },
          { label: '▶r∠θ (Polar)', action: { type: 'format', fmt: 'polar' } },
          { label: '▶a+bi (Rect)', action: { type: 'format', fmt: 'rect' } }
        ]
      });
    } else if (appId === 'matrix') {
      extra.push({
        label: 'Matrix',
        items: [
          { label: 'MatA', action: { type: 'tok', val: 'MatA', cls: 'fn' } },
          { label: 'MatB', action: { type: 'tok', val: 'MatB', cls: 'fn' } },
          { label: 'MatC', action: { type: 'tok', val: 'MatC', cls: 'fn' } },
          { label: 'MatD', action: { type: 'tok', val: 'MatD', cls: 'fn' } },
          { label: 'MatAns', action: { type: 'tok', val: 'MatAns', cls: 'fn' } },
          { label: 'Determinant', action: { type: 'tok', val: 'Det(', cls: 'fn' } },
          { label: 'Transposition', action: { type: 'tok', val: 'Trn(', cls: 'fn' } },
          { label: 'Identity', action: { type: 'tok', val: 'Identity(', cls: 'fn' } },
          { label: 'Ref', action: { type: 'tok', val: 'Ref(', cls: 'fn' } },
          { label: 'Rref', action: { type: 'tok', val: 'Rref(', cls: 'fn' } }
        ]
      });
    } else if (appId === 'vector') {
      extra.push({
        label: 'Vector',
        items: [
          { label: 'VctA', action: { type: 'tok', val: 'VctA', cls: 'fn' } },
          { label: 'VctB', action: { type: 'tok', val: 'VctB', cls: 'fn' } },
          { label: 'VctC', action: { type: 'tok', val: 'VctC', cls: 'fn' } },
          { label: 'VctD', action: { type: 'tok', val: 'VctD', cls: 'fn' } },
          { label: 'VctAns', action: { type: 'tok', val: 'VctAns', cls: 'fn' } },
          { label: 'Dot Product', action: { type: 'tok', val: '•', cls: 'op' } },
          { label: 'Cross Product (×)', action: { type: 'tok', val: '×', cls: 'op' } },
          { label: 'Angle(', action: { type: 'tok', val: 'Angle(', cls: 'fn' } },
          { label: 'UnitV(', action: { type: 'tok', val: 'UnitV(', cls: 'fn' } }
        ]
      });
    } else if (appId === 'statistics') {
      extra.push({
        label: 'Statistics',
        items: [
          { label: 'Show 1-Var Results', action: { type: 'statAction', cmd: 'results' } },
          { label: 'Show Reg Results', action: { type: 'statAction', cmd: 'reg' } },
          { label: 'x̄ (Mean)', action: { type: 'statVar', key: 'xbar' } },
          { label: 'Σx', action: { type: 'statVar', key: 'sumX' } },
          { label: 'σx', action: { type: 'statVar', key: 'sigmaX' } },
          { label: 'sx', action: { type: 'statVar', key: 'sX' } },
          { label: 'n', action: { type: 'statVar', key: 'n' } }
        ]
      });
    } else if (appId === 'spreadsheet') {
      extra.push({
        label: 'Spreadsheet',
        items: [
          { label: 'Sum(', action: { type: 'sheetInsert', val: 'Sum(' } },
          { label: 'Mean(', action: { type: 'sheetInsert', val: 'Mean(' } },
          { label: 'Min(', action: { type: 'sheetInsert', val: 'Min(' } },
          { label: 'Max(', action: { type: 'sheetInsert', val: 'Max(' } },
          { label: 'Range (:)', action: { type: 'sheetInsert', val: ':' } }
        ]
      });
    }
    return extra.concat(common);
  };
})(typeof window !== 'undefined' ? window : globalThis);
