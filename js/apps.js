(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});
  const M = CW.math;
  const C = CW.complex;
  const AST = CW.ast;
  const MAT = CW.matrix;
  const VCT = CW.vector;

  const APPS = (CW.apps = {});

  // Spreadsheet cell helpers (A1..E45)
  const COLS = ['A', 'B', 'C', 'D', 'E'];
  APPS.COLS = COLS;
  APPS.SHEET_ROWS = 45;

  function cellKey(colIdx, rowIdx) {
    return COLS[colIdx] + (rowIdx + 1);
  }
  APPS.cellKey = cellKey;

  function parseCellRef(ref) {
    const m = /^([A-E])(\d{1,2})$/i.exec(String(ref).trim());
    if (!m) return null;
    const c = COLS.indexOf(m[1].toUpperCase());
    const r = parseInt(m[2], 10) - 1;
    if (c < 0 || r < 0 || r >= APPS.SHEET_ROWS) return null;
    return { c, r, key: cellKey(c, r) };
  }

  function expandRange(a, b) {
    const ra = parseCellRef(a), rb = parseCellRef(b);
    if (!ra || !rb) return [];
    const c0 = Math.min(ra.c, rb.c), c1 = Math.max(ra.c, rb.c);
    const r0 = Math.min(ra.r, rb.r), r1 = Math.max(ra.r, rb.r);
    const out = [];
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) out.push(cellKey(c, r));
    }
    return out;
  }

  APPS.evalSpreadsheet = function (cells, settings, visiting = new Set(), memo = Object.create(null)) {
    function evalCell(key) {
      if (key in memo) return memo[key];
      const raw = cells[key];
      if (raw === undefined || raw === null || String(raw).trim() === '') return null;
      const s = String(raw).trim();
      if (!s.startsWith('=')) {
        const num = Number(s);
        if (Number.isFinite(num)) { memo[key] = num; return num; }
        // Allow simple constant/expression without '='
        try {
          const val = C.re(AST.evaluateBox(AST.parseStringToBox(s), { mode: 'calculate', settings }));
          memo[key] = Number.isFinite(val) ? val : NaN;
          return memo[key];
        } catch {
          return NaN;
        }
      }
      if (visiting.has(key)) throw new CW.CalcError('Circular ERROR');
      visiting.add(key);
      try {
        let expr = s.slice(1).trim();
        // Expand range aggregates: Sum(A1:A5), Mean(...), Min(...), Max(...)
        expr = expr.replace(/\b(Sum|Mean|Min|Max)\(\s*([A-E]\d{1,2})\s*:\s*([A-E]\d{1,2})\s*\)/gi, (_, fn, r1, r2) => {
          const vals = expandRange(r1, r2).map(k => evalCell(k)).filter(v => v !== null && Number.isFinite(v));
          if (!vals.length) return '0';
          const low = fn.toLowerCase();
          if (low === 'sum') return String(vals.reduce((a, b) => a + b, 0));
          if (low === 'mean') return String(vals.reduce((a, b) => a + b, 0) / vals.length);
          if (low === 'min') return String(Math.min(...vals));
          if (low === 'max') return String(Math.max(...vals));
          return '0';
        });
        // Replace single cell refs (avoid replacing hex or function names)
        expr = expr.replace(/\b([A-E]\d{1,2})\b/gi, (match) => {
          const ref = parseCellRef(match);
          if (!ref) return match;
          const v = evalCell(ref.key);
          return (v === null || !Number.isFinite(v)) ? '0' : `(${v})`;
        });
        const val = C.re(AST.evaluateBox(AST.parseStringToBox(expr), { mode: 'calculate', settings }));
        memo[key] = Number.isFinite(val) ? M.cleanZero(val) : NaN;
        return memo[key];
      } catch (e) {
        if (e && e.title === 'Circular ERROR') throw e;
        memo[key] = NaN;
        return NaN;
      } finally {
        visiting.delete(key);
      }
    }

    const out = Object.create(null);
    for (const k of Object.keys(cells)) {
      if (String(cells[k]).trim() !== '') {
        try { out[k] = evalCell(k); } catch { out[k] = 'CIRC'; }
      }
    }
    return out;
  };

  // Shift relative cell references when Fill Formula is used
  APPS.shiftFormula = function (formula, dRow, dCol) {
    if (!String(formula).startsWith('=')) return formula;
    return formula.replace(/\b([A-E])(\d{1,2})\b/gi, (_, col, row) => {
      const nc = COLS.indexOf(col.toUpperCase()) + dCol;
      const nr = parseInt(row, 10) + dRow;
      if (nc < 0 || nc >= COLS.length || nr < 1 || nr > APPS.SHEET_ROWS) return col + row;
      return COLS[nc] + nr;
    });
  };

  // Render Matrix or Vector as scrollable LCD grid
  APPS.renderMatrixGrid = function (title, matOrVct, row, col, settings, editBuf, isEditing) {
    const isMat = MAT.is(matOrVct);
    const rows = isMat ? matOrVct.rows : matOrVct.dim;
    const cols = isMat ? matOrVct.cols : 1;
    const maxVisRows = 3;
    const maxVisCols = 3;
    const rStart = Math.max(0, Math.min(rows - maxVisRows, row - 1));
    const cStart = Math.max(0, Math.min(cols - maxVisCols, col - 1));
    const rEnd = Math.min(rows, rStart + maxVisRows);
    const cEnd = Math.min(cols, cStart + maxVisCols);

    let head = `<tr><th style="width:24px"></th>`;
    for (let c = cStart; c < cEnd; c++) head += `<th>${isMat ? (c + 1) : 'Val'}</th>`;
    head += `</tr>`;

    let body = '';
    for (let r = rStart; r < rEnd; r++) {
      body += `<tr><td class="row-hdr">${r + 1}</td>`;
      for (let c = cStart; c < cEnd; c++) {
        const val = isMat ? matOrVct.d[r][c] : matOrVct.d[r];
        const sel = (r === row && c === col) ? ' selected' : '';
        const disp = M.formatDecimalPlain(val, settings);
        body += `<td class="${sel}" data-cell-r="${r}" data-cell-c="${c}">${M.escHtml(disp)}</td>`;
      }
      body += `</tr>`;
    }

    const curVal = isMat ? matOrVct.d[row][col] : matOrVct.d[row];
    const barLbl = isMat ? `[${row + 1},${col + 1}]` : `[${row + 1}]`;
    const barVal = isEditing ? M.escHtml(editBuf) + '<span class="m-cursor"></span>' : M.escHtml(M.formatDecimalPlain(curVal, settings));
    return `
      <div class="lcd-grid-wrap">
        <div class="lcd-menu-header"><span>${M.escHtml(title)}</span><span>${isMat ? `${rows}×${cols}` : `${rows}D`}</span></div>
        <div style="flex:1;overflow:hidden"><table class="lcd-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>
        <div class="lcd-entry-bar"><span class="eb-lbl">${barLbl}</span><span class="eb-val">${barVal}</span></div>
      </div>`;
  };

  // Render generic menu list with 4-tone inverted selection & scrollbar
  APPS.renderMenuList = function (title, items, selectedIdx, rightHint = '', maxVis = 4) {
    const n = items.length;
    const sel = Math.max(0, Math.min(n - 1, selectedIdx));
    let start = Math.max(0, sel - Math.floor(maxVis / 2));
    if (start + maxVis > n) start = Math.max(0, n - maxVis);
    const vis = items.slice(start, start + maxVis);

    const rowsHtml = vis.map((it, idx) => {
      const realIdx = start + idx;
      const cls = realIdx === sel ? ' selected' : '';
      const sub = it.sub ? `<span class="mi-sub">${M.escHtml(it.sub)}</span>` : '';
      const dot = it.active ? `<span class="mi-dot">◆</span>` : (it.arrow ? `<span class="mi-dot">▸</span>` : '');
      return `<div class="lcd-menu-item${cls}" data-menu-idx="${realIdx}"><span>${M.escHtml(it.label)}${dot}</span>${sub}</div>`;
    }).join('');

    let railHtml = '';
    if (n > maxVis) {
      const thumbPct = Math.max(18, (maxVis / n) * 100);
      const topPct = (start / (n - maxVis)) * (100 - thumbPct);
      railHtml = `<div class="lcd-menu-rail"><div class="lcd-menu-thumb" style="height:${thumbPct}%;top:${topPct}%"></div></div>`;
    }

    return `
      <div class="lcd-menu">
        <div class="lcd-menu-header"><span>${M.escHtml(title)}</span><span>${M.escHtml(rightHint)}</span></div>
        <div class="lcd-menu-body">
          <div class="lcd-menu-list">${rowsHtml}</div>
          ${railHtml}
        </div>
      </div>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);
