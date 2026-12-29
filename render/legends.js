// Draws every printed or engraved mark. Red = white paint, green = gold paint, blue = engraving.
function drawLegends(S) {
  const cv = document.createElement('canvas'); cv.width = Math.round(MODEL.w * S); cv.height = Math.round(MODEL.h * S);
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.scale(S, S); g.translate(-MODEL.x0, -MODEL.y0); g.lineJoin = 'round'; g.lineCap = 'round';
  const W = '#f00', G = '#0f0', E = '#00f';
  const DIN = 'Bahnschrift', UI = "'Segoe UI'", SER = "'Cambria Math'";
  const K = Object.fromEntries(MODEL.keys.map(k => [k.k, k]));
  // Text placed by the middle of its capitals, optionally squeezed to a width.
  function txt(s, x, y, size, col, font, { w, weight = 400, it = '', al = 'center', sp = 0, sx = 1 } = {}) {
    g.save(); if (font === DIN) weight = 600; g.font = `${it} ${weight} ${size}px ${font}`; g.fontStretch = font === DIN ? 'condensed' : 'normal'; g.letterSpacing = sp + 'px'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const m = g.measureText(s), bw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft; if (w) sx = w / bw;
    const ref = g.measureText('H').actualBoundingBoxAscent;
    let ox = al === 'center' ? x - bw * sx / 2 : al === 'right' ? x - bw * sx : x;
    g.translate(ox, y + ref / 2); g.scale(sx, 1); g.fillStyle = col; g.fillText(s, m.actualBoundingBoxLeft, 0); g.restore();
  }
  function line(col, w, pts, close, cap) { g.save(); if (cap) { g.lineCap = cap; g.lineJoin = 'miter'; } g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); if (close) g.closePath(); g.stroke(); g.restore(); }
  const box = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const obox = (col, lw, x, y, w, h) => { g.save(); g.lineJoin = 'miter'; g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw); g.restore(); };

  // Brand
  txt('CASIO', 646, 184, 48, W, "'Swis721 Ex BT'", { weight: 700, w: 186, al: 'left' });
  txt('fx-991CW', 651, 243, 29, W, "'Swis721 BT'", { weight: 700, w: 152, al: 'left', sp: 1 });
  // CLASSWIZ, thin and widely spaced
  txt('CLASSWIZ', 1344, 654, 40, W, DIN + ', sans-serif', { weight: 300, al: 'right', w: 221, sp: 9 });

  // White names above the keys
  const lab = (s, k, y, w, c = W) => txt(s, K[k].x, y, 28.5, c, DIN, { w });
  lab('ON', 'ON', 727, 30); lab('HOME', 'HOME', 727, 60); lab('SETTINGS', 'SETTINGS', 843, 101);
  lab('SHIFT', 'SHIFT', 984, 63, G); lab('VARIABLE', 'VARIABLE', 984, 101); lab('FUNCTION', 'FUNCTION', 984, 104);
  lab('CATALOG', 'CATALOG', 984, 90); lab('TOOLS', 'TOOLS', 984, 68);

  // Engraved navigation marks
  const at = (k, f) => { g.save(); g.translate(K[k].x, K[k].y); f(); g.restore(); };
  at('ON', () => { g.fillStyle = E; g.beginPath(); g.roundRect(-6.5, -33, 13, 25, 3); g.fill(); });
  at('HOME', () => line(E, 5.2, [[-20, -3], [0, -21], [20, -3], [20, 17], [-20, 17]], true));
  at('SETTINGS', () => { for (const [y, x] of [[-15, 10], [0, -10], [15, 6]]) { line(E, 5, [[-24, y], [24, y]]); line(E, 6.5, [[x, y - 5], [x, y + 5]]); } });
  at('BACK', () => { line(E, 5.4, [[-12, -18], [-22, -9], [-12, 0]]); g.strokeStyle = E; g.lineWidth = 5.4; g.beginPath(); g.moveTo(-21, -9); g.lineTo(9, -9); g.arc(9, 3.5, 12.5, -Math.PI / 2, Math.PI / 2); g.lineTo(-10, 16); g.stroke(); });
  at('UP', () => line(E, 6, [[-15, 13], [0, -15], [15, 13]])); at('DOWN', () => line(E, 6, [[-15, -13], [0, 15], [15, -13]]));
  at('LEFT', () => line(E, 6, [[13, -15], [-15, 0], [13, 15]])); at('RIGHT', () => line(E, 6, [[-13, -15], [15, 0], [-13, 15]]));
  txt('OK', K.OK.x, K.OK.y, 53, E, DIN, { w: 55 });
  at('ROCKER', () => { for (const y of [-68, -46]) line(E, 6, [[-19, y + 8], [0, y - 9], [19, y + 8]]); for (const y of [46, 68]) line(E, 6, [[-19, y - 8], [0, y + 9], [19, y - 8]]); });
  at('SHIFT', () => line(E, 3.4, [[0, -26], [18, -5], [9, -5], [9, 24], [-9, 24], [-9, -5], [-18, -5]], true));

  // Menu row
  at('VARIABLE', () => { line(W, 3.2, [[-31, -9], [-16, -9]]); line(W, 3.2, [[-21, -14.5], [-15.5, -9], [-21, -3.5]]); line(W, 3.2, [[-16, 7], [-31, 7]]); line(W, 3.2, [[-26, 1.5], [-31.5, 7], [-26, 12.5]]);
    line(W, 3.2, [[-10, -9], [-10, -17], [29, -17], [29, 16], [-10, 16], [-10, 9]], false, 'butt'); });
  txt('x', K.VARIABLE.x + 10, K.VARIABLE.y - 4, 38, W, SER, { it: 'italic' });
  txt('f', K.FUNCTION.x - 20, K.FUNCTION.y - 1, 48, W, UI, { weight: 500 }); txt('(', K.FUNCTION.x - 7, K.FUNCTION.y + 5, 28, W, UI); txt('x', K.FUNCTION.x + 9, K.FUNCTION.y + 2, 32, W, SER, { it: 'italic' }); txt(')', K.FUNCTION.x + 26, K.FUNCTION.y + 5, 28, W, UI);
  at('CATALOG', () => { line(W, 3.4, [[0, -8], [0, 21]]); line(W, 3.4, [[0, -8], [-25, -15], [-25, 13], [0, 21], [25, 13], [25, -15]], true); });
  at('TOOLS', () => { g.strokeStyle = W; g.lineWidth = 3.4; for (const x of [-20, 0, 20]) { g.beginPath(); g.arc(x, 0, 6.6, 0, 7); g.stroke(); } });

  // Function rows
  txt('x', K.VAR_X.x, K.VAR_X.y - 7, 62, W, SER, { it: 'italic' });
  at('FRAC', () => { box(W, -12, -21, 24, 14); box(W, -20, -2, 40, 4); obox(W, 3.6, -12, 7, 24, 15); });
  at('SQRT', () => { line(W, 4, [[-24, 2], [-19, 0], [-12, 16], [-2, -15], [23, -15]], false, 'butt'); box(W, 1, -5, 20, 20); });
  at('POW', () => { box(W, -18, -7, 27, 27); obox(W, 3.2, 14, -22, 13, 14); });
  at('SQR', () => box(W, -18, -7, 27, 27)); txt('2', K.SQR.x + 20, K.SQR.y - 14, 28, W, DIN);
  txt('log', K.LOG_BASE.x - 14, K.LOG_BASE.y, 36, W, DIN, { w: 36 }); at('LOG_BASE', () => { box(W, 7, 1, 11, 11); obox(W, 2.8, 20, -13, 13, 25); });
  for (const [k, s, w] of [['ANS', 'Ans', 52], ['SIN', 'sin', 42], ['COS', 'cos', 51], ['TAN', 'tan', 48]]) txt(s, K[k].x, K[k].y, 39, W, DIN, { w });
  txt('(', K.LPAREN.x - 1, K.LPAREN.y + 2, 42, W, DIN); txt(')', K.RPAREN.x + 1, K.RPAREN.y + 2, 42, W, DIN);

  // Number pad
  for (const d of '0123456789') txt(d, K[d].x, K[d].y, 71, W, UI, { weight: 400 });
  at('DEL', () => { g.fillStyle = W; g.beginPath(); g.moveTo(-38, 0); g.lineTo(-18, -21); g.lineTo(29, -21); g.lineTo(29, 21); g.lineTo(-18, 21); g.fill(); line('#000', 6.4, [[-7, -12], [16, 12]], false, 'butt'); line('#000', 6.4, [[16, -12], [-7, 12]], false, 'butt'); });
  txt('AC', K.AC.x, K.AC.y, 62, W, DIN, { w: 62 }); txt('EXE', K.EXE.x, K.EXE.y, 55, W, DIN, { w: 68 });
  at('MUL', () => { line(W, 6.4, [[-16, -16], [16, 16]], false, 'butt'); line(W, 6.4, [[16, -16], [-16, 16]], false, 'butt'); });
  at('DIV', () => { box(W, -23.5, -3, 47, 6); g.fillStyle = W; for (const y of [-18, 18]) { g.beginPath(); g.arc(0, y, 5.6, 0, 7); g.fill(); } });
  at('ADD', () => { box(W, -23.5, -3, 47, 6); box(W, -3, -23.5, 6, 47); }); at('SUB', () => box(W, -23.5, -3, 47, 6));
  at('DOT', () => { g.fillStyle = W; g.beginPath(); g.arc(0, 19, 7, 0, 7); g.fill(); });
  txt('×10', K.EXP.x - 7, K.EXP.y + 6, 50, W, DIN, { w: 66 }); at('EXP', () => box(W, 27, -30, 13, 13));
  txt('FORMAT', K.FORMAT.x, K.FORMAT.y, 41, W, DIN, { w: 94 });
  at('FORMAT', () => { g.strokeStyle = W; g.lineWidth = 3.4; g.lineCap = 'butt'; g.beginPath(); g.arc(0, 0, 38, Math.PI * 1.20, Math.PI * 1.76); g.stroke(); g.beginPath(); g.arc(0, 0, 38, Math.PI * .20, Math.PI * .76); g.stroke();
    for (const s of [1, -1]) line(W, 3.4, [[s * 15, s * -27], [s * 29, s * -24.5], [s * 29.5, s * -39]], false, 'butt'); });

  // Gold SHIFT marks with their small corner tick
  const tick = k => { const n = K[k].t === 3, x = K[k].x - (n ? 63 : 56), y = K[k].y - (n ? 48 : 38); line(G, 2.7, [[x, y], [x, y + 21], [x + 12, y + 21]], false, 'butt'); return [x - 1, y - 15, n]; };
  const go = (k, s, o = {}) => { const [x, y] = tick(k); txt(s, x + (o.dx || 0), y + (o.dy || 0), o.size || 28, G, o.font || DIN, o); };
  go('VAR_X', 'QR', { dx: 0 });
  { const [x, y] = tick('FRAC'); box(G, x - 23, y - 3, 14, 9); obox(G, 2.4, x + 3, y - 13, 15, 10); box(G, x - 3, y - .5, 27, 2.6); obox(G, 2.4, x + 3, y + 4, 15, 10); }
  { const [x, y] = tick('SQRT'); box(G, x - 25, y - 14, 11, 11); line(G, 2.7, [[x - 14, y + 3], [x - 10, y + 1], [x - 5, y + 11], [x + 1, y - 9], [x + 11, y - 9]], false, 'butt'); obox(G, 2.4, x + 1, y - 3, 11, 14); }
  { const [x, y] = tick('POW'); box(G, x - 17, y - 2, 14, 14); txt('−1', x + 11, y - 7, 20, G, DIN); }
  go('SQR', 'log', { dx: -2 }); go('LOG_BASE', 'ln', { dx: -1 });
  for (const [k, s] of [['SIN', 'sin'], ['COS', 'cos'], ['TAN', 'tan']]) { const [x, y] = tick(k); txt(s, x - 7, y, 28, G, DIN); txt('−1', x + 21, y - 7, 20, G, DIN); }
  { const [x, y] = tick('LPAREN'); box(G, x - 11, y - 6, 22, 3); box(G, x - 11, y + 3, 22, 3); }
  { const [x, y] = tick('RPAREN'); g.fillStyle = G; g.beginPath(); g.moveTo(x - 4, y - 8); g.lineTo(x + 5, y - 8); g.lineTo(x + 5, y + 1); g.lineTo(x, y + 10); g.lineTo(x - 5, y + 10); g.lineTo(x - 1, y + 1); g.lineTo(x - 4, y + 1); g.fill(); }
  for (const [k, s] of [['7', 'π'], ['8', 'e'], ['9', 'i'], ['0', 'x'], ['DOT', 'y'], ['EXP', 'z']]) go(k, s, { font: SER, it: 'italic', size: 34, dy: -2, weight: 700 });
  for (const [k, s] of [['DEL', 'INS'], ['AC', 'OFF'], ['4', 'A'], ['5', 'B'], ['6', 'C'], ['1', 'D'], ['2', 'E'], ['3', 'F'], ['SUB', '(−)']]) go(k, s);
  { const [x, y] = tick('ADD'); g.strokeStyle = G; g.lineWidth = 3; g.beginPath(); g.arc(x - 21, y - 1, 4.6, 0, 7); g.stroke(); for (const d of [-3, 11, 19]) line(G, 3.6, [[x + d + 2, y - 7], [x + d - 1, y + 3]], false, 'butt'); }
  go('EXE', '≈', { font: UI, weight: 600, size: 32 });
  return cv;
}
