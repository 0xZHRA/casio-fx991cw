// Shared layout for the renderer and the page.
// t: 3 number key, 4 function key, 5 navigation key, 6 SHIFT, 7 ON. len: half length of a pill's straight part.
const MODEL = (() => {
  const C = [668, 801, 934, 1067, 1200, 1333];
  const N = [675, 838.5, 1001.5, 1164, 1326.5], R = [1412, 1549, 1685, 1821.5];
  const keys = [
    { k: 'ON', x: 668, y: 786, r: 35, t: 7 },
    { k: 'HOME', x: 801, y: 792, r: 43.5, t: 5 },
    { k: 'SETTINGS', x: 668, y: 909.4, r: 43.5, t: 5 },
    { k: 'BACK', x: 801, y: 909.4, r: 43.5, t: 5 },
    { k: 'UP', x: 1067, y: 792, r: 43.5, t: 5 },
    { k: 'LEFT', x: 933, y: 909.4, r: 43.5, t: 5 },
    { k: 'OK', x: 1067, y: 909.4, r: 43.5, t: 5 },
    { k: 'RIGHT', x: 1200, y: 909.4, r: 43.5, t: 5 },
    { k: 'DOWN', x: 1067, y: 1026, r: 43.5, t: 5 },
    // one rocker, two buttons on the page
    { k: 'ROCKER', x: 1333, y: 850.5, r: 43.5, t: 5, len: 59 },
    { k: 'SHIFT', x: C[0], y: 1049, r: 43.5, t: 6 }
  ];
  ['VARIABLE', 'FUNCTION', null, 'CATALOG', 'TOOLS'].forEach((k, i) => k && keys.push({ k, x: C[i + 1], y: 1049, r: 43.5, t: 4 }));
  ['VAR_X', 'FRAC', 'SQRT', 'POW', 'SQR', 'LOG_BASE'].forEach((k, i) => keys.push({ k, x: C[i], y: 1167, r: 43.5, t: 4 }));
  ['ANS', 'SIN', 'COS', 'TAN', 'LPAREN', 'RPAREN'].forEach((k, i) => keys.push({ k, x: C[i], y: 1283.5, r: 43.5, t: 4 }));
  [['7', '8', '9', 'DEL', 'AC'], ['4', '5', '6', 'MUL', 'DIV'], ['1', '2', '3', 'ADD', 'SUB'], ['0', 'DOT', 'EXP', 'FORMAT', 'EXE']]
    .forEach((row, j) => row.forEach((k, i) => keys.push({ k, x: N[i], y: R[j], r: 55.5, t: 3 })));
  return { x0: 440, y0: -50, w: 1120, h: 2140, lcd: { x: 640, y: 331, w: 721, h: 290 }, solar: { x: 953, y: 104, w: 399, h: 176 }, keys };
})();
if (typeof module !== 'undefined') module.exports = MODEL;
