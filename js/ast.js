(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});
  const M = CW.math;
  const C = CW.complex;
  const MAT = CW.matrix;
  const VCT = CW.vector;
  const CalcError = CW.CalcError;

  // ==================== AST NODE CONSTRUCTORS ====================
  function makeBox(items = []) { return { type: 'box', items }; }
  function tok(val, cls = '') { return { type: 'tok', val, cls }; }

  const SLOT_ORDER = {
    frac: ['num', 'den'],
    mixedfrac: ['whole', 'num', 'den'],
    sqrt: ['body'],
    nthroot: ['idx', 'body'],
    sup: ['exp'],
    logbase: ['base', 'arg'],
    abs: ['body'],
    deriv: ['expr', 'at'],
    integral: ['lower', 'upper', 'expr'],
    sum: ['expr', 'lower', 'upper'],
    prod: ['expr', 'lower', 'upper']
  };

  function makeNode(kind) {
    const slots = {};
    (SLOT_ORDER[kind] || []).forEach(s => { slots[s] = makeBox(); });
    return { type: kind, slots };
  }

  function cloneAST(node) {
    if (!node) return node;
    if (node.type === 'box') return { type: 'box', items: node.items.map(cloneAST) };
    if (node.type === 'tok') return { type: 'tok', val: node.val, cls: node.cls };
    const slots = {};
    for (const k of Object.keys(node.slots)) slots[k] = cloneAST(node.slots[k]);
    return { type: node.type, slots };
  }

  // ==================== CURSOR & TREE NAVIGATION ====================
  // cursor: { path: [ {idx, slot}, ... ], index }
  function getBoxAt(rootBox, path) {
    let cur = rootBox;
    for (const step of path) {
      const n = cur.items[step.idx];
      if (!n || !n.slots || !n.slots[step.slot]) return cur;
      cur = n.slots[step.slot];
    }
    return cur;
  }

  function samePath(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i].idx !== b[i].idx || a[i].slot !== b[i].slot) return false;
    }
    return true;
  }

  function isAtomTok(node) {
    if (!node) return false;
    if (node.type !== 'tok') return node.type !== 'sup';
    return /^[0-9.A-Fa-fx-zπei]$/.test(node.val) || node.val === 'Ans';
  }

  // Smart insert of a token or structural node at cursor
  function insertAt(rootBox, cursor, node, overwrite = false) {
    const box = getBoxAt(rootBox, cursor.path);
    if (node.type === 'tok') {
      if (overwrite && cursor.index < box.items.length && box.items[cursor.index].type === 'tok') {
        box.items[cursor.index] = node;
      } else {
        box.items.splice(cursor.index, 0, node);
      }
      cursor.index++;
      return;
    }

    // Smart auto-capture previous atom for fraction
    if (node.type === 'frac' && cursor.index > 0) {
      const captured = [];
      let i = cursor.index - 1;
      const prev = box.items[i];
      if (prev.type === 'tok' && prev.val === ')') {
        let depth = 0;
        while (i >= 0) {
          const it = box.items[i];
          captured.unshift(it);
          if (it.type === 'tok' && it.val === ')') depth++;
          else if (it.type === 'tok' && (it.val === '(' || it.val.endsWith('('))) {
            depth--;
            if (depth === 0) break;
          }
          i--;
        }
        box.items.splice(i, cursor.index - i, node);
        node.slots.num.items = captured;
        cursor.path = cursor.path.concat([{ idx: i, slot: 'den' }]);
        cursor.index = 0;
        return;
      } else if (isAtomTok(prev)) {
        while (i >= 0 && box.items[i].type === 'tok' && /^[0-9.]$/.test(box.items[i].val)) {
          captured.unshift(box.items[i]);
          i--;
        }
        if (captured.length === 0) {
          captured.push(box.items[i]);
          i--;
        }
        const start = i + 1;
        box.items.splice(start, cursor.index - start, node);
        node.slots.num.items = captured;
        cursor.path = cursor.path.concat([{ idx: start, slot: 'den' }]);
        cursor.index = 0;
        return;
      }
    }

    const idx = cursor.index;
    box.items.splice(idx, 0, node);
    const slots = SLOT_ORDER[node.type];
    if (slots && slots.length) {
      cursor.path = cursor.path.concat([{ idx, slot: slots[0] }]);
      cursor.index = 0;
    } else {
      cursor.index++;
    }
  }

  function deleteLeft(rootBox, cursor) {
    const box = getBoxAt(rootBox, cursor.path);
    if (cursor.index > 0) {
      const target = box.items[cursor.index - 1];
      if (target.type !== 'tok' && target.slots) {
        // Enter last slot or unwrap if empty
        const slots = SLOT_ORDER[target.type];
        const allEmpty = slots.every(s => target.slots[s].items.length === 0);
        if (allEmpty) {
          box.items.splice(cursor.index - 1, 1);
          cursor.index--;
        } else {
          const last = slots[slots.length - 1];
          cursor.path = cursor.path.concat([{ idx: cursor.index - 1, slot: last }]);
          cursor.index = target.slots[last].items.length;
        }
      } else {
        box.items.splice(cursor.index - 1, 1);
        cursor.index--;
      }
      return;
    }
    // At start of a slot: jump out to parent or unwrap node
    if (cursor.path.length > 0) {
      const lastStep = cursor.path[cursor.path.length - 1];
      const parentPath = cursor.path.slice(0, -1);
      const parentBox = getBoxAt(rootBox, parentPath);
      const node = parentBox.items[lastStep.idx];
      const slots = SLOT_ORDER[node.type];
      const sPos = slots.indexOf(lastStep.slot);
      if (sPos > 0) {
        const prevSlot = slots[sPos - 1];
        cursor.path = parentPath.concat([{ idx: lastStep.idx, slot: prevSlot }]);
        cursor.index = node.slots[prevSlot].items.length;
      } else {
        // Unwrap node keeping non-empty contents
        const kept = [];
        slots.forEach(s => kept.push(...node.slots[s].items));
        parentBox.items.splice(lastStep.idx, 1, ...kept);
        cursor.path = parentPath;
        cursor.index = lastStep.idx;
      }
    }
  }

  function moveLeft(rootBox, cursor) {
    const box = getBoxAt(rootBox, cursor.path);
    if (cursor.index > 0) {
      const prev = box.items[cursor.index - 1];
      if (prev.type !== 'tok' && prev.slots) {
        const slots = SLOT_ORDER[prev.type];
        const last = slots[slots.length - 1];
        cursor.path = cursor.path.concat([{ idx: cursor.index - 1, slot: last }]);
        cursor.index = prev.slots[last].items.length;
      } else {
        cursor.index--;
      }
      return true;
    }
    if (cursor.path.length > 0) {
      const lastStep = cursor.path[cursor.path.length - 1];
      const parentPath = cursor.path.slice(0, -1);
      const parentBox = getBoxAt(rootBox, parentPath);
      const node = parentBox.items[lastStep.idx];
      const slots = SLOT_ORDER[node.type];
      const sPos = slots.indexOf(lastStep.slot);
      if (sPos > 0) {
        const prevSlot = slots[sPos - 1];
        cursor.path = parentPath.concat([{ idx: lastStep.idx, slot: prevSlot }]);
        cursor.index = node.slots[prevSlot].items.length;
      } else {
        cursor.path = parentPath;
        cursor.index = lastStep.idx;
      }
      return true;
    }
    return false;
  }

  function moveRight(rootBox, cursor) {
    const box = getBoxAt(rootBox, cursor.path);
    if (cursor.index < box.items.length) {
      const next = box.items[cursor.index];
      if (next.type !== 'tok' && next.slots) {
        const slots = SLOT_ORDER[next.type];
        cursor.path = cursor.path.concat([{ idx: cursor.index, slot: slots[0] }]);
        cursor.index = 0;
      } else {
        cursor.index++;
      }
      return true;
    }
    if (cursor.path.length > 0) {
      const lastStep = cursor.path[cursor.path.length - 1];
      const parentPath = cursor.path.slice(0, -1);
      const parentBox = getBoxAt(rootBox, parentPath);
      const node = parentBox.items[lastStep.idx];
      const slots = SLOT_ORDER[node.type];
      const sPos = slots.indexOf(lastStep.slot);
      if (sPos < slots.length - 1) {
        const nextSlot = slots[sPos + 1];
        cursor.path = parentPath.concat([{ idx: lastStep.idx, slot: nextSlot }]);
        cursor.index = 0;
      } else {
        cursor.path = parentPath;
        cursor.index = lastStep.idx + 1;
      }
      return true;
    }
    return false;
  }

  function moveVertical(rootBox, cursor, dir) {
    // dir: -1 up, +1 down
    for (let depth = cursor.path.length - 1; depth >= 0; depth--) {
      const step = cursor.path[depth];
      const parentPath = cursor.path.slice(0, depth);
      const parentBox = getBoxAt(rootBox, parentPath);
      const node = parentBox.items[step.idx];
      if (!node || !node.slots) continue;
      let targetSlot = null;
      if (node.type === 'frac' || node.type === 'mixedfrac') {
        if (dir === 1 && step.slot === 'num') targetSlot = 'den';
        if (dir === -1 && step.slot === 'den') targetSlot = 'num';
      } else if (node.type === 'integral') {
        if (dir === -1 && step.slot === 'lower') targetSlot = 'upper';
        if (dir === 1 && step.slot === 'upper') targetSlot = 'lower';
      } else if (node.type === 'sum' || node.type === 'prod') {
        if (dir === -1 && step.slot === 'lower') targetSlot = 'upper';
        if (dir === 1 && step.slot === 'upper') targetSlot = 'lower';
      } else if (node.type === 'logbase') {
        if (dir === -1 && step.slot === 'base') targetSlot = 'arg';
        if (dir === 1 && step.slot === 'arg') targetSlot = 'base';
      } else if (node.type === 'nthroot') {
        if (dir === 1 && step.slot === 'idx') targetSlot = 'body';
        if (dir === -1 && step.slot === 'body') targetSlot = 'idx';
      }
      if (targetSlot) {
        cursor.path = parentPath.concat([{ idx: step.idx, slot: targetSlot }]);
        cursor.index = Math.min(cursor.index, node.slots[targetSlot].items.length);
        return true;
      }
    }
    return false;
  }

  // ==================== 2D HTML/SVG RENDERER ====================
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderBox(box, cursor, curPath, overwrite, showCursor) {
    const isCurHere = showCursor && cursor && samePath(cursor.path, curPath);
    if (box.items.length === 0) {
      if (curPath.length === 0) {
        return isCurHere ? `<span class="m-cursor${overwrite ? ' overwrite' : ''}" data-cursor="1"></span>` : '';
      }
      return `<span class="m-box empty-slot${isCurHere ? ' focused' : ''}">${isCurHere ? `<span class="m-cursor${overwrite ? ' overwrite' : ''}" data-cursor="1"></span>` : ''}</span>`;
    }
    let html = '';
    for (let i = 0; i < box.items.length; i++) {
      if (isCurHere && cursor.index === i) {
        html += `<span class="m-cursor${overwrite ? ' overwrite' : ''}" data-cursor="1"></span>`;
      }
      const n = box.items[i];
      if (n.type === 'tok') {
        const cls = n.cls ? ` m-tok-${n.cls}` : '';
        const disp = n.val === '*' ? '×' : (n.val === '/' ? '÷' : (n.val === '-' ? '−' : n.val));
        html += `<span class="m-tok${cls}">${esc(disp)}</span>`;
      } else {
        const sub = (slot) => renderBox(n.slots[slot], cursor, curPath.concat([{ idx: i, slot }]), overwrite, showCursor);
        if (n.type === 'frac') {
          html += `<span class="m-frac"><span class="m-frac-num">${sub('num')}</span><span class="m-frac-bar"></span><span class="m-frac-den">${sub('den')}</span></span>`;
        } else if (n.type === 'mixedfrac') {
          html += `<span class="m-mixed">${sub('whole')}<span class="m-frac"><span class="m-frac-num">${sub('num')}</span><span class="m-frac-bar"></span><span class="m-frac-den">${sub('den')}</span></span></span>`;
        } else if (n.type === 'sqrt') {
          html += `<span class="m-sqrt"><span class="m-sqrt-rad"><svg viewBox="0 0 10 24" preserveAspectRatio="none"><path d="M0.5 14 L2.8 14 L5.5 22 L9.5 1" fill="none" stroke="currentColor" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg></span><span class="m-sqrt-body">${sub('body')}</span></span>`;
        } else if (n.type === 'nthroot') {
          html += `<span class="m-sqrt"><span class="m-sqrt-idx">${sub('idx')}</span><span class="m-sqrt-rad"><svg viewBox="0 0 10 24" preserveAspectRatio="none"><path d="M0.5 14 L2.8 14 L5.5 22 L9.5 1" fill="none" stroke="currentColor" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg></span><span class="m-sqrt-body">${sub('body')}</span></span>`;
        } else if (n.type === 'sup') {
          html += `<span class="m-sup">${sub('exp')}</span>`;
        } else if (n.type === 'logbase') {
          html += `<span class="m-logb">log<span class="m-logb-sub">${sub('base')}</span>(${sub('arg')})</span>`;
        } else if (n.type === 'abs') {
          html += `<span class="m-abs">${sub('body')}</span>`;
        } else if (n.type === 'deriv') {
          html += `<span class="m-deriv"><span class="m-frac"><span class="m-frac-num">d</span><span class="m-frac-bar"></span><span class="m-frac-den">dx</span></span>(${sub('expr')})<span class="m-deriv-at">x=${sub('at')}</span></span>`;
        } else if (n.type === 'integral') {
          html += `<span class="m-bigop"><span class="m-bigop-stack"><span class="m-bigop-bound">${sub('upper')}</span><span class="m-bigop-sym">∫</span><span class="m-bigop-bound">${sub('lower')}</span></span><span>${sub('expr')}</span></span>`;
        } else if (n.type === 'sum' || n.type === 'prod') {
          const sym = n.type === 'sum' ? 'Σ' : 'Π';
          html += `<span class="m-bigop"><span class="m-bigop-stack"><span class="m-bigop-bound">${sub('upper')}</span><span class="m-bigop-sym">${sym}</span><span class="m-bigop-bound">x=${sub('lower')}</span></span><span>(${sub('expr')})</span></span>`;
        }
      }
    }
    if (isCurHere && cursor.index === box.items.length) {
      html += `<span class="m-cursor${overwrite ? ' overwrite' : ''}" data-cursor="1"></span>`;
    }
    return html;
  }

  function boxToText(box) {
    let out = '';
    for (const n of box.items) {
      if (n.type === 'tok') out += n.val;
      else if (n.type === 'frac') out += `(${boxToText(n.slots.num)})/(${boxToText(n.slots.den)})`;
      else if (n.type === 'mixedfrac') out += `(${boxToText(n.slots.whole)}+(${boxToText(n.slots.num)})/(${boxToText(n.slots.den)}))`;
      else if (n.type === 'sqrt') out += `√(${boxToText(n.slots.body)})`;
      else if (n.type === 'nthroot') out += `root(${boxToText(n.slots.idx)},${boxToText(n.slots.body)})`;
      else if (n.type === 'sup') out += `^(${boxToText(n.slots.exp)})`;
      else if (n.type === 'logbase') out += `log_${boxToText(n.slots.base)}(${boxToText(n.slots.arg)})`;
      else if (n.type === 'abs') out += `|${boxToText(n.slots.body)}|`;
      else if (n.type === 'deriv') out += `d/dx(${boxToText(n.slots.expr)})|x=${boxToText(n.slots.at)}`;
      else if (n.type === 'integral') out += `∫(${boxToText(n.slots.expr)},${boxToText(n.slots.lower)},${boxToText(n.slots.upper)})`;
      else if (n.type === 'sum') out += `Σ(${boxToText(n.slots.expr)},${boxToText(n.slots.lower)},${boxToText(n.slots.upper)})`;
      else if (n.type === 'prod') out += `Π(${boxToText(n.slots.expr)},${boxToText(n.slots.lower)},${boxToText(n.slots.upper)})`;
    }
    return out;
  }

  // ==================== AST COMPILER & RECURSIVE-DESCENT EVALUATOR ====================
  // Converts a Box AST directly into a typed token stream for exact evaluation
  function tokenizeBox(box) {
    const out = [];
    const items = box.items;
    let i = 0;
    while (i < items.length) {
      const n = items[i];
      if (n.type !== 'tok') {
        out.push({ t: 'node', node: n });
        i++;
        continue;
      }
      const v = n.val;
      // Numeric literal chunking
      if (/^[0-9.]$/.test(v)) {
        let s = '';
        while (i < items.length && items[i].type === 'tok' && /^[0-9.]$/.test(items[i].val)) {
          s += items[i].val;
          i++;
        }
        if ((s.match(/\./g) || []).length > 1) throw new CalcError('Syntax ERROR');
        if (s === '.') throw new CalcError('Syntax ERROR');
        out.push({ t: 'num', val: parseFloat(s), raw: s });
        continue;
      }
      if (v === '×10') {
        out.push({ t: 'pow10' });
        i++; continue;
      }
      if (v === '°' && n.cls === 'op') {
        out.push({ t: 'postfix', op: '°' });
        i++; continue;
      }
      if (v === 'ʳ' || v === 'ᵍ' || v === '!' || v === '%') {
        out.push({ t: 'postfix', op: v });
        i++; continue;
      }
      if (n.cls === 'eng' && CW.ENG_MAP[v] !== undefined) {
        out.push({ t: 'eng', sym: v, factor: CW.ENG_MAP[v] });
        i++; continue;
      }
      if (n.cls === 'eng' && /^[dhbo]$/.test(v)) {
        out.push({ t: 'basepfx', base: v });
        i++; continue;
      }
      if (n.cls === 'conv' && CW.UNIT_CONV_MAP[v]) {
        out.push({ t: 'conv', sym: v });
        i++; continue;
      }
      if (n.cls === 'const' && CW.CONST_MAP[v] !== undefined) {
        out.push({ t: 'const', sym: v, val: CW.CONST_MAP[v] });
        i++; continue;
      }
      if (v === ' ' || v === '') { i++; continue; }
      const tv = v.trim();
      if (tv === 'and' || tv === 'or' || tv === 'xor' || tv === 'xnor') {
        out.push({ t: 'op', op: tv });
        i++; continue;
      }
      if (tv.endsWith('(') && tv.length > 1) {
        out.push({ t: 'fn', name: tv.slice(0, -1) });
        i++; continue;
      }
      if (['+', '−', '-', '×', '*', '÷', '/', '∠', '•', '^', ',', ':', '='].includes(tv)) {
        const normOp = tv === '*' ? '×' : (tv === '/' ? '÷' : (tv === '-' ? '−' : tv));
        out.push({ t: 'op', op: normOp });
        i++; continue;
      }
      if (tv === '(' || tv === ')') {
        out.push({ t: 'paren', ch: tv });
        i++; continue;
      }
      if (tv === 'P' || tv === 'C') {
        out.push({ t: 'op', op: tv });
        i++; continue;
      }
      // Special tokens: Ans, MatA..D, MatAns, VctA..D, VctAns, Ran#, f(, g(, variables, π, e, i
      out.push({ t: 'ident', name: tv });
      i++;
    }
    return out;
  }

  // Determines whether token sequence uses complex math
  function tokenCanEndExpr(tk) {
    if (!tk) return false;
    return tk.t === 'num' || tk.t === 'const' || tk.t === 'ident' || tk.t === 'eng' ||
      tk.t === 'conv' || tk.t === 'postfix' || (tk.t === 'paren' && tk.ch === ')') ||
      tk.t === 'node';
  }
  function tokenCanStartImplicitMul(tk) {
    if (!tk) return false;
    if (tk.t === 'node') return tk.node.type !== 'sup';
    return tk.t === 'num' || tk.t === 'const' || tk.t === 'ident' || tk.t === 'fn' ||
      (tk.t === 'paren' && tk.ch === '(');
  }

  // Helper to evaluate a plain string (used for Spreadsheet/Solver/Tests)
  function parseStringToBox(str) {
    const b = makeBox();
    const s = String(str || '').trim();
    let i = 0;
    const fns = [
      'sinh⁻¹(', 'cosh⁻¹(', 'tanh⁻¹(', 'sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(',
      'asin(', 'acos(', 'atan(', 'asinh(', 'acosh(', 'atanh(',
      'sinh(', 'cosh(', 'tanh(', 'sin(', 'cos(', 'tan(',
      'sqrt(', 'log(', 'ln(', 'abs(', 'Abs(', 'Arg(', 'Conjg(', 'ReP(', 'ImP(',
      'Det(', 'Trn(', 'Identity(', 'Ref(', 'Rref(', 'UnitV(', 'Angle(',
      'Pol(', 'Rec(', 'Rnd(', 'Intg(', 'Int(', 'GCD(', 'LCM(', 'Mod(', 'RanInt#(',
      'Not(', 'Neg(', 'f(', 'g('
    ];
    const idents = ['MatAns', 'VctAns', 'MatA', 'MatB', 'MatC', 'MatD', 'VctA', 'VctB', 'VctC', 'VctD', 'Ans', 'Ran#'];
    const consts = Object.keys(CW.CONST_MAP).sort((a, b) => b.length - a.length);
    const convs = Object.keys(CW.UNIT_CONV_MAP).sort((a, b) => b.length - a.length);
    const words = ['xnor', 'xor', 'and', 'or'];

    while (i < s.length) {
      if (s[i] === ' ') { i++; continue; }
      let matched = false;
      // Check multi-char tokens
      if (s.startsWith('×10^', i)) {
        b.items.push(tok('×10', 'pow10'));
        const sup = makeNode('sup');
        i += 4;
        let expStr = '';
        if (s[i] === '-') { expStr += '-'; i++; }
        while (i < s.length && /[0-9]/.test(s[i])) expStr += s[i++];
        for (const ch of expStr) sup.slots.exp.items.push(tok(ch));
        b.items.push(sup);
        continue;
      }
      for (const fn of fns) {
        if (s.startsWith(fn, i)) {
          let name = fn;
          if (fn === 'sqrt(') {
            i += fn.length;
            const inner = extractBalanced(s, i);
            const node = makeNode('sqrt');
            node.slots.body = parseStringToBox(inner.text);
            b.items.push(node);
            i = inner.end;
            matched = true; break;
          }
          if (fn === 'abs(' || fn === 'Abs(') {
            i += fn.length;
            const inner = extractBalanced(s, i);
            const node = makeNode('abs');
            node.slots.body = parseStringToBox(inner.text);
            b.items.push(node);
            i = inner.end;
            matched = true; break;
          }
          if (fn === 'asin(') name = 'sin⁻¹(';
          if (fn === 'acos(') name = 'cos⁻¹(';
          if (fn === 'atan(') name = 'tan⁻¹(';
          if (fn === 'asinh(') name = 'sinh⁻¹(';
          if (fn === 'acosh(') name = 'cosh⁻¹(';
          if (fn === 'atanh(') name = 'tanh⁻¹(';
          b.items.push(tok(name, 'fn'));
          i += fn.length; matched = true; break;
        }
      }
      if (matched) continue;
      for (const id of idents) {
        if (s.startsWith(id, i)) { b.items.push(tok(id, 'fn')); i += id.length; matched = true; break; }
      }
      if (matched) continue;
      for (const cv of convs) {
        if (s.startsWith(cv, i)) { b.items.push(tok(cv, 'conv')); i += cv.length; matched = true; break; }
      }
      if (matched) continue;
      for (const w of words) {
        if (s.startsWith(w, i) && !/[a-zA-Z]/.test(s[i + w.length] || '')) {
          b.items.push(tok(' ' + w + ' ', 'op')); i += w.length; matched = true; break;
        }
      }
      if (matched) continue;
      if (s[i] === '√' && s[i + 1] === '(') {
        i += 2;
        const inner = extractBalanced(s, i);
        const node = makeNode('sqrt');
        node.slots.body = parseStringToBox(inner.text);
        b.items.push(node);
        i = inner.end; continue;
      }
      if (s[i] === '^') {
        i++;
        const node = makeNode('sup');
        if (s[i] === '(') {
          i++;
          const inner = extractBalanced(s, i);
          node.slots.exp = parseStringToBox(inner.text);
          i = inner.end;
        } else {
          let es = '';
          if (s[i] === '-' || s[i] === '−') { es += '−'; i++; }
          while (i < s.length && /[0-9.]/.test(s[i])) es += s[i++];
          for (const ch of es) node.slots.exp.items.push(tok(ch));
        }
        b.items.push(node); continue;
      }
      // Single-char constants check (skip 1-char conflicts with variables A-F,x,y,z,e,i)
      for (const cs of consts) {
        if (cs.length >= 2 && s.startsWith(cs, i)) {
          b.items.push(tok(cs, 'const')); i += cs.length; matched = true; break;
        }
      }
      if (matched) continue;
      const ch = s[i];
      if (['h', 'ħ', 'c', 'G', 'σ'].includes(ch) && !/[a-zA-Z0-9]/.test(s[i + 1] || '')) {
        b.items.push(tok(ch, 'const')); i++; continue;
      }
      if (CW.ENG_MAP[ch] !== undefined && !/[a-zA-Z]/.test(s[i + 1] || '') && i > 0 && /[0-9.)]/.test(s[i - 1])) {
        b.items.push(tok(ch, 'eng')); i++; continue;
      }
      if (ch === 'u' && i > 0 && /[0-9.)]/.test(s[i - 1]) && !/[a-zA-Z]/.test(s[i + 1] || '')) {
        b.items.push(tok('μ', 'eng')); i++; continue;
      }
      if (ch === '<' || ch === '@') {
        b.items.push(tok('∠', 'op')); i++; continue;
      }
      if (ch === 'π' || ch === 'e' || ch === 'i' || /^[A-Fx-z]$/.test(ch)) {
        b.items.push(tok(ch, 'var')); i++; continue;
      }
      if (['+', '−', '-', '×', '*', '÷', '/', '•', '!', '%', '°', ',', ':', '=', 'P', 'C', '∠'].includes(ch)) {
        b.items.push(tok(ch, 'op')); i++; continue;
      }
      b.items.push(tok(ch, ''));
      i++;
    }
    return b;
  }

  function extractBalanced(s, start) {
    let depth = 1, i = start;
    while (i < s.length && depth > 0) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') depth--;
      i++;
    }
    return { text: s.slice(start, depth === 0 ? i - 1 : i), end: i };
  }

  // ==================== MAIN EVALUATOR ====================
  function evaluateBox(rootBox, env) {
    const mode = env.mode || 'calculate'; // 'calculate' | 'complex' | 'matrix' | 'vector' | 'basen'
    const angleUnit = (env.settings && env.settings.angleUnit) || 'Deg';
    const vars = env.vars || {};
    const ans = env.ans !== undefined ? env.ans : 0;
    const funcs = env.funcs || { f: null, g: null };
    const mats = env.mats || {};
    const vcts = env.vcts || {};
    const base = env.base || 10;
    const allowComplex = mode === 'complex';
    const depth = env._depth || 0;
    if (depth > 16) throw new CalcError('Circular ERROR');

    if (mode === 'basen') {
      return evalBaseN(rootBox, base, ans);
    }

    const tokens = tokenizeBox(rootBox);
    if (tokens.length === 0) throw new CalcError('Syntax ERROR');

    // Handle multi-statement ':' — evaluate each, return last
    let segStart = 0;
    let lastVal = 0;
    for (let k = 0; k <= tokens.length; k++) {
      if (k === tokens.length || (tokens[k].t === 'op' && tokens[k].op === ':')) {
        const seg = tokens.slice(segStart, k);
        if (seg.length === 0) {
          if (k === tokens.length && segStart === 0) throw new CalcError('Syntax ERROR');
          segStart = k + 1;
          continue;
        }
        lastVal = evalTokenSlice(seg);
        segStart = k + 1;
      }
    }
    return lastVal;

    function evalTokenSlice(tks) {
      let pos = 0;
      const peek = () => tks[pos] || null;
      const consume = () => tks[pos++];

      // Promotion helpers
      function binAdd(a, b) {
        if (MAT.is(a) && MAT.is(b)) return MAT.add(a, b);
        if (VCT.is(a) && VCT.is(b)) return VCT.add(a, b);
        if (MAT.is(a) || MAT.is(b) || VCT.is(a) || VCT.is(b)) throw new CalcError('Syntax ERROR');
        if (C.is(a) || C.is(b)) return C.add(a, b);
        return M.cleanZero(a + b);
      }
      function binSub(a, b) {
        if (MAT.is(a) && MAT.is(b)) return MAT.sub(a, b);
        if (VCT.is(a) && VCT.is(b)) return VCT.sub(a, b);
        if (MAT.is(a) || MAT.is(b) || VCT.is(a) || VCT.is(b)) throw new CalcError('Syntax ERROR');
        if (C.is(a) || C.is(b)) return C.sub(a, b);
        return M.cleanZero(a - b);
      }
      function binMul(a, b) {
        if (MAT.is(a) && MAT.is(b)) return MAT.mul(a, b);
        if (MAT.is(a) && typeof b === 'number') return MAT.scale(a, b);
        if (typeof a === 'number' && MAT.is(b)) return MAT.scale(b, a);
        if (VCT.is(a) && VCT.is(b)) return VCT.cross(a, b);
        if (VCT.is(a) && typeof b === 'number') return VCT.scale(a, b);
        if (typeof a === 'number' && VCT.is(b)) return VCT.scale(b, a);
        if (MAT.is(a) || MAT.is(b) || VCT.is(a) || VCT.is(b)) throw new CalcError('Syntax ERROR');
        if (C.is(a) || C.is(b)) return C.mul(a, b);
        return M.cleanZero(a * b);
      }
      function binDiv(a, b) {
        if (MAT.is(a) && typeof b === 'number') {
          if (b === 0) throw new CalcError('Math ERROR');
          return MAT.scale(a, 1 / b);
        }
        if (VCT.is(a) && typeof b === 'number') {
          if (b === 0) throw new CalcError('Math ERROR');
          return VCT.scale(a, 1 / b);
        }
        if (MAT.is(a) || MAT.is(b) || VCT.is(a) || VCT.is(b)) throw new CalcError('Syntax ERROR');
        if (C.is(a) || C.is(b)) return C.div(a, b);
        if (b === 0) throw new CalcError('Math ERROR', 'Division by zero');
        return M.cleanZero(a / b);
      }
      function binPow(a, b) {
        if (MAT.is(a)) {
          if (typeof b !== 'number' || !Number.isInteger(b)) throw new CalcError('Math ERROR');
          return MAT.pow(a, b);
        }
        if (VCT.is(a) || VCT.is(b)) throw new CalcError('Syntax ERROR');
        if (C.is(a) || C.is(b)) return C.pow(a, b);
        if (a < 0 && !Number.isInteger(b)) {
          if (allowComplex) return C.pow(C.make(a, 0), C.make(b, 0));
          throw new CalcError('Math ERROR');
        }
        if (a === 0 && b <= 0) throw new CalcError('Math ERROR');
        const r = Math.pow(a, b);
        if (!Number.isFinite(r)) throw new CalcError('Math ERROR');
        return M.cleanZero(r);
      }

      // Check equality (for Verify/Solver edge cases)
      function parseExpr() { return parseAddSub(); }

      function parseAddSub() {
        let left = parseMulDiv();
        while (true) {
          const tk = peek();
          if (tk && tk.t === 'op' && (tk.op === '+' || tk.op === '−')) {
            consume();
            const right = parseMulDiv();
            left = tk.op === '+' ? binAdd(left, right) : binSub(left, right);
          } else break;
        }
        return left;
      }

      function parseMulDiv() {
        let left = parseUnary();
        while (true) {
          const tk = peek();
          if (tk && tk.t === 'op' && (tk.op === '×' || tk.op === '÷' || tk.op === '•')) {
            consume();
            const right = parseUnary();
            if (tk.op === '•') {
              if (!VCT.is(left) || !VCT.is(right)) throw new CalcError('Syntax ERROR');
              left = VCT.dot(left, right);
            } else {
              left = tk.op === '×' ? binMul(left, right) : binDiv(left, right);
            }
          } else if (tk && tk.t === 'op' && (tk.op === 'P' || tk.op === 'C')) {
            consume();
            const right = parseUnary();
            left = tk.op === 'P' ? M.nPr(Number(left), Number(right)) : M.nCr(Number(left), Number(right));
          } else if (tokenCanStartImplicitMul(tk)) {
            const right = parseUnary();
            left = binMul(left, right);
          } else break;
        }
        return left;
      }

      function parseUnary() {
        const tk = peek();
        if (tk && tk.t === 'op' && tk.op === '−') {
          consume();
          const v = parseUnary();
          if (MAT.is(v)) return MAT.scale(v, -1);
          if (VCT.is(v)) return VCT.scale(v, -1);
          if (C.is(v)) return C.neg(v);
          return v === 0 ? 0 : -v;
        }
        if (tk && tk.t === 'op' && tk.op === '+') {
          consume();
          return parseUnary();
        }
        return parsePolar();
      }

      function parsePolar() {
        let left = parsePower();
        const tk = peek();
        if (tk && tk.t === 'op' && tk.op === '∠') {
          consume();
          const ang = parseUnary();
          if (typeof left !== 'number' && !C.isReal(left)) throw new CalcError('Math ERROR');
          if (typeof ang !== 'number' && !C.isReal(ang)) throw new CalcError('Math ERROR');
          left = C.fromPolar(C.re(left), C.re(ang), angleUnit);
        }
        return left;
      }

      function parsePower() {
        let left = parsePostfix();
        const tk = peek();
        if (tk && tk.t === 'op' && tk.op === '^') {
          consume();
          const right = parseUnary();
          left = binPow(left, right);
        }
        return left;
      }

      function parsePostfix() {
        let left = parsePrimary();
        while (true) {
          const tk = peek();
          if (!tk) break;
          if (tk.t === 'node' && tk.node.type === 'sup') {
            consume();
            const expVal = evaluateBox(tk.node.slots.exp, Object.assign({}, env, { _depth: depth + 1 }));
            left = binPow(left, expVal);
          } else if (tk.t === 'pow10') {
            consume();
            // Handle 2×10^3 (sup node) or 2×10³
            const nxt = peek();
            let expVal;
            if (nxt && nxt.t === 'node' && nxt.node.type === 'sup') {
              consume();
              expVal = evaluateBox(nxt.node.slots.exp, Object.assign({}, env, { _depth: depth + 1 }));
            } else {
              expVal = parseUnary();
            }
            left = binMul(left, Math.pow(10, C.re(expVal)));
          } else if (tk.t === 'eng') {
            consume();
            left = binMul(left, tk.factor);
          } else if (tk.t === 'conv') {
            consume();
            const fn = CW.UNIT_CONV_MAP[tk.sym];
            left = M.cleanZero(fn(C.re(left)));
          } else if (tk.t === 'postfix') {
            consume();
            if (tk.op === '!') left = M.factorial(C.re(left));
            else if (tk.op === '%') left = binDiv(left, 100);
            else if (tk.op === '°') {
              // Convert explicit degrees to current angle unit
              const deg = C.re(left);
              left = angleUnit === 'Rad' ? (deg * Math.PI / 180) : (angleUnit === 'Grad' ? (deg * 10 / 9) : deg);
            } else if (tk.op === 'ʳ') {
              const rad = C.re(left);
              left = angleUnit === 'Deg' ? (rad * 180 / Math.PI) : (angleUnit === 'Grad' ? (rad * 200 / Math.PI) : rad);
            } else if (tk.op === 'ᵍ') {
              const grad = C.re(left);
              left = angleUnit === 'Deg' ? (grad * 0.9) : (angleUnit === 'Rad' ? (grad * Math.PI / 200) : grad);
            }
          } else break;
        }
        return left;
      }

      function parseArgList() {
        const args = [];
        const tk = peek();
        if (tk && tk.t === 'paren' && tk.ch === ')') {
          consume();
          return args;
        }
        args.push(parseExpr());
        while (peek() && peek().t === 'op' && peek().op === ',') {
          consume();
          args.push(parseExpr());
        }
        if (peek() && peek().t === 'paren' && peek().ch === ')') consume();
        return args;
      }

      function parsePrimary() {
        const tk = peek();
        if (!tk) throw new CalcError('Syntax ERROR');

        if (tk.t === 'num') { consume(); return tk.val; }
        if (tk.t === 'const') { consume(); return tk.val; }

        if (tk.t === 'paren' && tk.ch === '(') {
          consume();
          const val = parseExpr();
          if (peek() && peek().t === 'paren' && peek().ch === ')') consume();
          return val;
        }

        if (tk.t === 'node') {
          consume();
          const nd = tk.node;
          if (nd.type === 'frac') {
            const num = evaluateBox(nd.slots.num, Object.assign({}, env, { _depth: depth + 1 }));
            const den = evaluateBox(nd.slots.den, Object.assign({}, env, { _depth: depth + 1 }));
            return binDiv(num, den);
          }
          if (nd.type === 'mixedfrac') {
            const w = evaluateBox(nd.slots.whole, Object.assign({}, env, { _depth: depth + 1 }));
            const num = evaluateBox(nd.slots.num, Object.assign({}, env, { _depth: depth + 1 }));
            const den = evaluateBox(nd.slots.den, Object.assign({}, env, { _depth: depth + 1 }));
            const f = binDiv(num, den);
            return (C.re(w) < 0) ? binSub(w, f) : binAdd(w, f);
          }
          if (nd.type === 'sqrt') {
            const body = evaluateBox(nd.slots.body, Object.assign({}, env, { _depth: depth + 1 }));
            if (C.is(body)) return C.sqrt(body);
            if (body < 0) {
              if (allowComplex) return C.sqrt(C.make(body, 0));
              throw new CalcError('Math ERROR');
            }
            return M.cleanZero(Math.sqrt(body));
          }
          if (nd.type === 'nthroot') {
            const idx = C.re(evaluateBox(nd.slots.idx, Object.assign({}, env, { _depth: depth + 1 })));
            const body = evaluateBox(nd.slots.body, Object.assign({}, env, { _depth: depth + 1 }));
            if (idx === 0) throw new CalcError('Math ERROR');
            if (C.is(body)) return C.pow(body, C.make(1 / idx, 0));
            if (body < 0) {
              if (Number.isInteger(idx) && Math.abs(idx) % 2 === 1) return -Math.pow(-body, 1 / idx);
              if (allowComplex) return C.pow(C.make(body, 0), C.make(1 / idx, 0));
              throw new CalcError('Math ERROR');
            }
            return M.cleanZero(Math.pow(body, 1 / idx));
          }
          if (nd.type === 'logbase') {
            const baseVal = evaluateBox(nd.slots.base, Object.assign({}, env, { _depth: depth + 1 }));
            const argVal = evaluateBox(nd.slots.arg, Object.assign({}, env, { _depth: depth + 1 }));
            if (C.is(baseVal) || C.is(argVal)) return C.div(C.ln(argVal), C.ln(baseVal));
            if (baseVal <= 0 || baseVal === 1 || argVal <= 0) throw new CalcError('Math ERROR');
            return M.cleanZero(Math.log(argVal) / Math.log(baseVal));
          }
          if (nd.type === 'abs') {
            const v = evaluateBox(nd.slots.body, Object.assign({}, env, { _depth: depth + 1 }));
            if (C.is(v)) return C.abs(v);
            if (MAT.is(v)) return MAT.abs(v);
            if (VCT.is(v)) return VCT.abs(v);
            return Math.abs(v);
          }
          if (nd.type === 'deriv') {
            const x0 = C.re(evaluateBox(nd.slots.at, Object.assign({}, env, { _depth: depth + 1 })));
            const fn = (xv) => C.re(evaluateBox(nd.slots.expr, Object.assign({}, env, {
              vars: Object.assign({}, vars, { x: xv }),
              mode: 'calculate',
              _depth: depth + 1
            })));
            return M.derivative(fn, x0);
          }
          if (nd.type === 'integral') {
            const lo = C.re(evaluateBox(nd.slots.lower, Object.assign({}, env, { _depth: depth + 1 })));
            const hi = C.re(evaluateBox(nd.slots.upper, Object.assign({}, env, { _depth: depth + 1 })));
            const fn = (xv) => C.re(evaluateBox(nd.slots.expr, Object.assign({}, env, {
              vars: Object.assign({}, vars, { x: xv }),
              mode: 'calculate',
              _depth: depth + 1
            })));
            return M.integrate(fn, lo, hi);
          }
          if (nd.type === 'sum' || nd.type === 'prod') {
            const lo = C.re(evaluateBox(nd.slots.lower, Object.assign({}, env, { _depth: depth + 1 })));
            const hi = C.re(evaluateBox(nd.slots.upper, Object.assign({}, env, { _depth: depth + 1 })));
            const fn = (xv) => C.re(evaluateBox(nd.slots.expr, Object.assign({}, env, {
              vars: Object.assign({}, vars, { x: xv }),
              mode: 'calculate',
              _depth: depth + 1
            })));
            return nd.type === 'sum' ? M.summation(fn, lo, hi) : M.product(fn, lo, hi);
          }
          throw new CalcError('Syntax ERROR');
        }

        if (tk.t === 'fn') {
          consume();
          const args = parseArgList();
          return callFunction(tk.name, args);
        }

        if (tk.t === 'ident') {
          consume();
          const name = tk.name;
          if (name === 'π') return Math.PI;
          if (name === 'e') return Math.E;
          if (name === 'i') return C.make(0, 1);
          if (name === 'Ans') return ans;
          if (name === 'Ran#') return Number(Math.random().toFixed(3));
          if (name === 'MatAns' || /^Mat[A-D]$/.test(name)) {
            const m = mats[name];
            if (!m) throw new CalcError('Dimension ERROR');
            return m;
          }
          if (name === 'VctAns' || /^Vct[A-D]$/.test(name)) {
            const v = vcts[name];
            if (!v) throw new CalcError('Dimension ERROR');
            return v;
          }
          if (vars[name] !== undefined) return vars[name];
          throw new CalcError('Syntax ERROR');
        }

        throw new CalcError('Syntax ERROR');
      }

      function callFunction(name, args) {
        const a0 = args[0];
        const r0 = C.re(a0);
        if (args.length === 0) throw new CalcError('Argument ERROR');

        // User-defined f(x) / g(x)
        if ((name === 'f' || name === 'g') && funcs[name]) {
          return evaluateBox(funcs[name], Object.assign({}, env, {
            vars: Object.assign({}, vars, { x: a0 }),
            _depth: depth + 1
          }));
        }

        // Trig & Hyperbolic
        if (name === 'sin') return C.is(a0) ? C.sin(a0) : M.sinReal(r0, angleUnit);
        if (name === 'cos') return C.is(a0) ? C.cos(a0) : M.cosReal(r0, angleUnit);
        if (name === 'tan') return C.is(a0) ? C.tan(a0) : M.tanReal(r0, angleUnit);
        if (name === 'sin⁻¹') {
          if (C.is(a0)) return C.asin(a0);
          if (Math.abs(r0) > 1) throw new CalcError('Math ERROR');
          return M.cleanZero(M.fromRad(Math.asin(r0), angleUnit), 1e-12);
        }
        if (name === 'cos⁻¹') {
          if (C.is(a0)) return C.acos(a0);
          if (Math.abs(r0) > 1) throw new CalcError('Math ERROR');
          return M.cleanZero(M.fromRad(Math.acos(r0), angleUnit), 1e-12);
        }
        if (name === 'tan⁻¹') {
          if (C.is(a0)) return C.atan(a0);
          return M.cleanZero(M.fromRad(Math.atan(r0), angleUnit), 1e-12);
        }
        if (name === 'sinh') return C.is(a0) ? C.sinh(a0) : M.cleanZero(Math.sinh(r0));
        if (name === 'cosh') return C.is(a0) ? C.cosh(a0) : M.cleanZero(Math.cosh(r0));
        if (name === 'tanh') return C.is(a0) ? C.tanh(a0) : M.cleanZero(Math.tanh(r0));
        if (name === 'sinh⁻¹') return M.cleanZero(Math.asinh(r0));
        if (name === 'cosh⁻¹') { if (r0 < 1) throw new CalcError('Math ERROR'); return M.cleanZero(Math.acosh(r0)); }
        if (name === 'tanh⁻¹') { if (Math.abs(r0) >= 1) throw new CalcError('Math ERROR'); return M.cleanZero(Math.atanh(r0)); }

        // Logs
        if (name === 'log') {
          if (C.is(a0)) return C.log10(a0);
          if (r0 <= 0) throw new CalcError('Math ERROR');
          return M.cleanZero(Math.log10(r0));
        }
        if (name === 'ln') {
          if (C.is(a0)) return C.ln(a0);
          if (r0 <= 0) throw new CalcError('Math ERROR');
          return M.cleanZero(Math.log(r0));
        }

        // Complex functions
        if (name === 'Arg') return C.arg(a0, angleUnit);
        if (name === 'Conjg') return C.conj(a0);
        if (name === 'ReP') return C.re(a0);
        if (name === 'ImP') return C.im(a0);
        if (name === 'Abs' || name === 'abs') {
          if (C.is(a0)) return C.abs(a0);
          if (MAT.is(a0)) return MAT.abs(a0);
          if (VCT.is(a0)) return VCT.abs(a0);
          return Math.abs(r0);
        }

        // Matrix & Vector functions
        if (name === 'Det') return MAT.det(a0);
        if (name === 'Trn') return MAT.trn(a0);
        if (name === 'Identity') {
          const k = Math.round(r0);
          if (k < 1 || k > 4) throw new CalcError('Dimension ERROR');
          return MAT.identity(k);
        }
        if (name === 'Ref') return MAT.ref(a0, false);
        if (name === 'Rref') return MAT.ref(a0, true);
        if (name === 'UnitV') return VCT.unit(a0);
        if (name === 'Angle') {
          if (args.length < 2) throw new CalcError('Argument ERROR');
          return VCT.angle(a0, args[1], angleUnit);
        }

        // Numeric & Coordinate
        if (name === 'Pol') {
          if (args.length < 2) throw new CalcError('Argument ERROR');
          const x = C.re(a0), y = C.re(args[1]);
          const r = Math.hypot(x, y);
          const theta = r === 0 ? 0 : M.cleanZero(M.fromRad(M.wrapAngleRad(Math.atan2(y, x)), angleUnit), 1e-12);
          return { __t: 'pol', r, theta };
        }
        if (name === 'Rec') {
          if (args.length < 2) throw new CalcError('Argument ERROR');
          const r = C.re(a0), th = C.re(args[1]);
          return { __t: 'rec', x: M.cleanZero(r * M.cosReal(th, angleUnit)), y: M.cleanZero(r * M.sinReal(th, angleUnit)) };
        }
        if (name === 'Rnd') return M.roundSig(r0, 10);
        if (name === 'Int') return Math.trunc(r0);
        if (name === 'Intg') return Math.floor(r0);
        if (name === 'GCD') {
          if (args.length < 2) throw new CalcError('Argument ERROR');
          return M.gcd(r0, C.re(args[1]));
        }
        if (name === 'LCM') {
          if (args.length < 2) throw new CalcError('Argument ERROR');
          return M.lcm(r0, C.re(args[1]));
        }
        if (name === 'Mod') {
          if (args.length < 2) throw new CalcError('Argument ERROR');
          const b = C.re(args[1]);
          if (b === 0) throw new CalcError('Math ERROR');
          return ((r0 % b) + b) % b;
        }
        if (name === 'RanInt#') {
          if (args.length < 2) throw new CalcError('Argument ERROR');
          const lo = Math.ceil(r0), hi = Math.floor(C.re(args[1]));
          if (lo > hi) throw new CalcError('Math ERROR');
          return Math.floor(Math.random() * (hi - lo + 1)) + lo;
        }
        throw new CalcError('Syntax ERROR');
      }

      const result = parseExpr();
      if (pos < tks.length) throw new CalcError('Syntax ERROR');
      return result;
    }
  }

  // ==================== BASE-N 32-BIT EVALUATOR ====================
  function evalBaseN(rootBox, curBase, ans) {
    const raw = boxToText(rootBox).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
    if (!raw) throw new CalcError('Syntax ERROR');
    const tokens = [];
    let i = 0;
    while (i < raw.length) {
      if (/\s/.test(raw[i])) { i++; continue; }
      const ch = raw[i];
      // Check keywords first (so 'and' isn't eaten as hex 'a'!)
      const kwMatch = /^(xnor|xor|and|or|Not|Neg|Ans)(?![0-9A-Za-z])/i.exec(raw.slice(i));
      if (kwMatch) {
        const kw = kwMatch[1];
        const low = kw.toLowerCase();
        if (low === 'and' || low === 'or' || low === 'xor' || low === 'xnor') {
          tokens.push({ t: 'op', op: low });
        } else if (low === 'not') {
          tokens.push({ t: 'fn', name: 'Not' });
        } else if (low === 'neg') {
          tokens.push({ t: 'fn', name: 'Neg' });
        } else {
          tokens.push({ t: 'num', val: ans | 0 });
        }
        i += kw.length;
        continue;
      }
      // Explicit base prefix d/h/b/o followed by digits
      if ((ch === 'd' || ch === 'h' || ch === 'b' || ch === 'o') && /[0-9A-Fa-f]/.test(raw[i + 1] || '')) {
        const b = ch === 'd' ? 10 : (ch === 'h' ? 16 : (ch === 'b' ? 2 : 8));
        i++;
        let s = '';
        while (i < raw.length && /[0-9A-Fa-f]/.test(raw[i])) s += raw[i++];
        const v = parseInt(s, b);
        if (Number.isNaN(v)) throw new CalcError('Math ERROR');
        tokens.push({ t: 'num', val: v | 0 });
        continue;
      }
      if (/[0-9A-Fa-f]/.test(ch)) {
        let s = '';
        while (i < raw.length && /[0-9A-Fa-f]/.test(raw[i])) s += raw[i++];
        // Check if keyword
        const low = s.toLowerCase();
        if (low === 'and' || low === 'or' || low === 'xor' || low === 'xnor') {
          tokens.push({ t: 'op', op: low }); continue;
        }
        if (low === 'not') { tokens.push({ t: 'fn', name: 'Not' }); continue; }
        if (low === 'neg') { tokens.push({ t: 'fn', name: 'Neg' }); continue; }
        if (s === 'Ans') { tokens.push({ t: 'num', val: ans | 0 }); continue; }
        // Validate digits for current base
        const re = curBase === 2 ? /^[01]+$/ : (curBase === 8 ? /^[0-7]+$/ : (curBase === 10 ? /^[0-9]+$/ : /^[0-9A-Fa-f]+$/));
        if (!re.test(s)) throw new CalcError('Syntax ERROR');
        tokens.push({ t: 'num', val: parseInt(s, curBase) | 0 });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let s = '';
        while (i < raw.length && /[a-zA-Z]/.test(raw[i])) s += raw[i++];
        const low = s.toLowerCase();
        if (low === 'and' || low === 'or' || low === 'xor' || low === 'xnor') tokens.push({ t: 'op', op: low });
        else if (low === 'not') tokens.push({ t: 'fn', name: 'Not' });
        else if (low === 'neg') tokens.push({ t: 'fn', name: 'Neg' });
        else if (s === 'Ans') tokens.push({ t: 'num', val: ans | 0 });
        else throw new CalcError('Syntax ERROR');
        continue;
      }
      if (ch === '(' || ch === ')') { tokens.push({ t: 'paren', ch }); i++; continue; }
      if ('+-*/'.includes(ch)) { tokens.push({ t: 'op', op: ch }); i++; continue; }
      throw new CalcError('Syntax ERROR');
    }

    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];

    // Precedence: xnor < xor < or < and < +/- < */ < unary < primary
    const parseXnor = () => {
      let l = parseXor();
      while (peek() && peek().t === 'op' && peek().op === 'xnor') { consume(); l = (~(l ^ parseXor())) | 0; }
      return l;
    };
    const parseXor = () => {
      let l = parseOr();
      while (peek() && peek().t === 'op' && peek().op === 'xor') { consume(); l = (l ^ parseOr()) | 0; }
      return l;
    };
    const parseOr = () => {
      let l = parseAnd();
      while (peek() && peek().t === 'op' && peek().op === 'or') { consume(); l = (l | parseAnd()) | 0; }
      return l;
    };
    const parseAnd = () => {
      let l = parseAdd();
      while (peek() && peek().t === 'op' && peek().op === 'and') { consume(); l = (l & parseAdd()) | 0; }
      return l;
    };
    const parseAdd = () => {
      let l = parseMul();
      while (peek() && peek().t === 'op' && (peek().op === '+' || peek().op === '-')) {
        const op = consume().op;
        const r = parseMul();
        l = op === '+' ? ((l + r) | 0) : ((l - r) | 0);
      }
      return l;
    };
    const parseMul = () => {
      let l = parseUn();
      while (peek() && peek().t === 'op' && (peek().op === '*' || peek().op === '/')) {
        const op = consume().op;
        const r = parseUn();
        if (op === '/') {
          if (r === 0) throw new CalcError('Math ERROR');
          l = Math.trunc(l / r) | 0;
        } else {
          l = Math.imul(l, r);
        }
      }
      return l;
    };
    const parseUn = () => {
      const tk = peek();
      if (tk && tk.t === 'op' && tk.op === '-') { consume(); return (-parseUn()) | 0; }
      if (tk && tk.t === 'op' && tk.op === '+') { consume(); return parseUn() | 0; }
      return parsePrim();
    };
    const parsePrim = () => {
      const tk = peek();
      if (!tk) throw new CalcError('Syntax ERROR');
      if (tk.t === 'num') { consume(); return tk.val | 0; }
      if (tk.t === 'paren' && tk.ch === '(') {
        consume();
        const v = parseXnor();
        if (peek() && peek().t === 'paren' && peek().ch === ')') consume();
        return v;
      }
      if (tk.t === 'fn') {
        consume();
        if (peek() && peek().t === 'paren' && peek().ch === '(') consume();
        const v = parseXnor();
        if (peek() && peek().t === 'paren' && peek().ch === ')') consume();
        return tk.name === 'Not' ? (~v) | 0 : (-v) | 0;
      }
      throw new CalcError('Syntax ERROR');
    };

    const res = parseXnor();
    if (pos < tokens.length) throw new CalcError('Syntax ERROR');
    return res | 0;
  }

  CW.ast = {
    makeBox,
    tok,
    makeNode,
    cloneAST,
    getBoxAt,
    insertAt,
    deleteLeft,
    moveLeft,
    moveRight,
    moveVertical,
    renderAST: (rootBox, cursor, overwrite, showCursor = true) =>
      renderBox(rootBox, cursor, [], overwrite, showCursor),
    boxToText,
    parseStringToBox,
    evaluateBox
  };
})(typeof window !== 'undefined' ? window : globalThis);
