(function (root) {
  'use strict';
  const CW = (root.CasioCW = root.CasioCW || {});
  const M = CW.math;
  const C = CW.complex;
  const AST = CW.ast;
  const MAT = CW.matrix;
  const VCT = CW.vector;
  const BN = CW.basen;
  const APPS = CW.apps;

  const STORAGE_KEY = 'casio_fx991cw_state_v1';

  // ==================== STATE ====================
  function freshState() {
    return {
      powered: true,
      shifted: false,
      overwrite: false,
      app: 'calculate',      // current active app id
      screen: 'app',         // 'app' | 'home' | 'error' | 'qr'
      homeIdx: 0,
      overlay: null,         // null | { type: 'settings'|'catalog'|'tools'|'format'|'variable'|'function'|'contrast'|'reset', ... }
      settings: Object.assign({}, CW.DEFAULT_SETTINGS),
      vars: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, x: 0, y: 0, z: 0 },
      ans: 0,
      ansBaseN: 0,
      funcs: { f: null, g: null }, // AST boxes
      mats: {
        MatA: MAT.make(3, 3, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]),
        MatB: MAT.make(3, 3, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
        MatC: null,
        MatD: null,
        MatAns: null
      },
      vcts: {
        VctA: VCT.make(3, [1, 0, 0]),
        VctB: VCT.make(3, [0, 1, 0]),
        VctC: null,
        VctD: null,
        VctAns: null
      },
      baseN: 10,
      // Editor state for expression apps
      expr: AST.makeBox(),
      cursor: { path: [], index: 0 },
      hasResult: false,
      lastResultVal: null,
      lastResultHtml: '',
      lastResultText: '',
      lastResultChip: '',
      lastFormatMode: null,
      lastEngExp: null,
      history: [], // [{ exprBox, resultVal, mode }]
      historyIdx: -1,
      error: null,
      qrText: '',
      qrLabel: '',
      // Function edit target (when defining f(x) or g(x) or Table funcs)
      editTarget: null, // null | { kind: 'func', key: 'f'|'g', returnTo: ... } | { kind: 'solverEq' }
      // App-specific states
      eqn: {
        sub: 'menu', // 'menu'|'simul_dim'|'simul_edit'|'simul_res'|'poly_deg'|'poly_edit'|'poly_res'|'solver_eq'|'solver_vars'|'solver_res'
        menuIdx: 0,
        dim: 2,
        coeffs: [],
        selIdx: 0,
        editBuf: '',
        editing: false,
        resLines: [],
        resIdx: 0,
        solverEqText: '2*x-6=0',
        solverTarget: 'x',
        solverRes: null
      },
      ineq: {
        sub: 'deg', // 'deg'|'op'|'edit'|'res'
        menuIdx: 0,
        deg: 2,
        op: '>',
        coeffs: [1, -3, 2],
        selIdx: 0,
        editBuf: '',
        editing: false,
        resText: ''
      },
      matUI: {
        sub: 'calc', // 'calc'|'edit'|'dim'|'res'
        editName: 'MatA',
        row: 0, col: 0,
        editBuf: '', editing: false,
        dimRows: 2, dimCols: 2, dimSel: 0,
        resMat: null, resTitle: ''
      },
      vctUI: {
        sub: 'calc', // 'calc'|'edit'|'dim'|'res'
        editName: 'VctA',
        row: 0,
        editBuf: '', editing: false,
        resVct: null, resTitle: ''
      },
      tableUI: {
        sub: 'view', // 'view'|'range'
        fText: 'x^2',
        gText: '',
        start: 1, end: 5, step: 1,
        selRow: 0, selIdx: 0,
        editBuf: '', editing: false,
        rangeSel: 0
      },
      statUI: {
        sub: 'menu', // 'menu'|'data'|'results'|'reg'
        menuIdx: 0,
        mode: '1var', // '1var'|'linear'|'quad'|'log'|'eexp'|'abexp'|'pwr'|'inv'
        freqOn: false,
        rows: [{ x: '1', y: '2', f: '1' }, { x: '2', y: '4', f: '1' }, { x: '3', y: '5', f: '1' }, { x: '4', y: '8', f: '1' }],
        selRow: 0, selCol: 0,
        editBuf: '', editing: false,
        resIdx: 0,
        last1Var: null,
        lastReg: null
      },
      distUI: {
        sub: 'menu', // 'menu'|'form'|'res'
        menuIdx: 0,
        kind: 'normCD',
        params: { x: '0', lo: '-1', hi: '1', sigma: '1', mu: '0', area: '0.95', tail: 'Left', N: '10', p: '0.5', lam: '3' },
        selIdx: 0,
        editBuf: '', editing: false,
        resText: '', resLabel: ''
      },
      sheetUI: {
        cells: { A1: '10', A2: '20', A3: '30', A4: '=Sum(A1:A3)' },
        row: 0, col: 0,
        editBuf: '', editing: false
      },
      ratioUI: {
        sub: 'menu', // 'menu'|'form'|'res'
        menuIdx: 0,
        mode: 'ABXD', // 'ABXD'|'ABCX'
        vals: { A: '2', B: '3', C: '6', D: '9' },
        selIdx: 0,
        editBuf: '', editing: false,
        resVal: ''
      },
      mathBoxUI: {
        sub: 'menu', // 'menu'|'dice'|'coin'
        menuIdx: 0,
        trials: 0,
        lastRoll: '-',
        counts: {},
        heads: 0, tails: 0, lastCoin: '-'
      }
    };
  }

  let S = freshState();

  function saveState() {
    try {
      const payload = {
        app: S.app,
        settings: S.settings,
        vars: S.vars,
        ans: C.is(S.ans) || typeof S.ans === 'number' ? S.ans : 0,
        ansBaseN: S.ansBaseN,
        baseN: S.baseN,
        funcs: { f: S.funcs.f, g: S.funcs.g },
        mats: S.mats,
        vcts: S.vcts,
        history: S.history.slice(-25),
        sheetCells: S.sheetUI.cells,
        statRows: S.statUI.rows,
        table: { fText: S.tableUI.fText, gText: S.tableUI.gText, start: S.tableUI.start, end: S.tableUI.end, step: S.tableUI.step }
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }

  const SOUNDS = ['Quiet', 'Loud', 'Off'];
  const VIEWS = ['Full', 'Compact', 'Wide'];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p.settings) S.settings = Object.assign({}, CW.DEFAULT_SETTINGS, p.settings);
      // Older versions saved 'On'
      if (!SOUNDS.includes(S.settings.clickSound)) S.settings.clickSound = 'Quiet';
      if (!VIEWS.includes(S.settings.view)) S.settings.view = 'Full';
      if (p.vars) S.vars = Object.assign({}, S.vars, p.vars);
      if (p.ans !== undefined) S.ans = p.ans;
      if (typeof p.ansBaseN === 'number') S.ansBaseN = p.ansBaseN;
      if ([2, 8, 10, 16].includes(p.baseN)) S.baseN = p.baseN;
      if (p.funcs) S.funcs = p.funcs;
      if (p.mats) S.mats = Object.assign({}, S.mats, p.mats);
      if (p.vcts) S.vcts = Object.assign({}, S.vcts, p.vcts);
      if (Array.isArray(p.history)) S.history = p.history;
      if (p.sheetCells) S.sheetUI.cells = p.sheetCells;
      if (Array.isArray(p.statRows)) S.statUI.rows = p.statRows;
      if (p.table) Object.assign(S.tableUI, p.table);
      if (p.app && CW.HOME_APPS.some(a => a.id === p.app)) S.app = p.app;
    } catch {}
  }

  // ==================== DOM REFS ====================
  const $ = id => document.getElementById(id);
  const elLcdScreen = $('lcd-screen');
  const elLcdBody = $('lcd-body');
  const elOff = $('lcd-off-overlay');
  const elIndShift = $('ind-shift');
  const elIndMath = $('ind-math');
  const elIndAngle = $('ind-angle');
  const elIndNumFmt = $('ind-numfmt');
  const elIndEng = $('ind-eng');
  const elIndCmplx = $('ind-cmplx');
  const elIndBase = $('ind-base');
  const elIndApp = $('ind-app');
  const elIndUp = $('ind-up');
  const elIndDown = $('ind-down');
  const elToast = $('toast');

  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove('show'), 1400);
  }

  function applyContrast() {
    const val = 0.72 + (S.settings.contrast - 1) * 0.075;
    document.documentElement.style.setProperty('--lcd-contrast', String(val.toFixed(3)));
  }

  function updateSoundIcons() {
    const mode = S.settings.clickSound;
    $('util-sound').dataset.sound = mode;
    $('util-sound-label').textContent = mode;
    $('util-sound').setAttribute('aria-label', `Key sound: ${mode}. Change`);
    $('util-sound').title = 'Key sound: quiet, loud or off';
  }

  // ==================== VIEW & FIT ====================
  // Full = the whole calculator, Compact = no solar panel or name, Wide = screen beside the numbers.
  const elStage = $('calc-stage');
  const elCalc = $('calculator');
  const elBar = $('toolbar');
  const isShort = () => elStage.clientWidth > elStage.clientHeight && elStage.clientHeight <= 500;
  const isTall = () => elStage.clientWidth < elStage.clientHeight;

  function currentView() {
    if (isShort()) return 'Wide'; // a phone on its side: nothing else is big enough to use
    if (S.settings.view === 'Wide' && isTall()) return 'Compact';
    return S.settings.view;
  }

  // Load a view's pictures before showing it, so the body never flashes empty
  function preload(view) {
    const name = 'assets/calculator' + (view === 'Full' ? '' : '-' + view.toLowerCase());
    return Promise.all([name + '.webp', name + '-pressed.webp'].map(src => {
      const im = new Image();
      im.src = src;
      return im.decode().catch(() => {});
    }));
  }

  let viewReady = false;
  function updateScale() {
    const view = currentView();
    $('util-view').hidden = isShort();
    $('util-view-label').textContent = view;
    $('util-view').setAttribute('aria-label', `View: ${view}. Change`);
    $('util-view').title = 'Change view: full, compact or wide';
    if (elCalc.dataset.view !== view) {
      if (viewReady) { preload(view).then(() => { if (currentView() === view) { elCalc.dataset.view = view; fit(); } }); return; }
      elCalc.dataset.view = view;
    }
    viewReady = true;
    fit();
  }

  function fit() {
    const W = elStage.clientWidth, H = elStage.clientHeight, pad = 12;
    const cw = elCalc.offsetWidth, ch = elCalc.offsetHeight;
    const size = (w, h) => Math.max(0.2, Math.min(1.8, w / cw, h / ch));
    const bar = place => { elBar.dataset.bar = place; return [elBar.offsetWidth, elBar.offsetHeight]; };

    // Best case: the calculator has the whole window and the buttons fit in the free corner.
    let scale = size(W - pad * 2, H - pad * 2);
    let left = (W - cw * scale) / 2, top = (H - ch * scale) / 2;
    const [bw, bh] = bar('corner');
    if (left < bw + pad + 8 && top < bh + pad * 2) {
      // Otherwise put them above it or beside it, whichever leaves the calculator bigger.
      const [, th] = bar('top');
      const above = size(W - pad, H - th - pad * 2 - 4);
      const [sw] = bar('side');
      const beside = size(W - sw - pad * 3, H - pad);
      if (above >= beside) {
        bar('top');
        scale = above;
        left = (W - cw * scale) / 2;
        top = th + pad + 4 + (H - th - pad * 2 - 4 - ch * scale) / 2;
      } else {
        scale = beside;
        left = pad + (W - sw - pad * 3 - cw * scale) / 2;
        top = (H - ch * scale) / 2;
      }
    }
    const st = elCalc.style;
    st.setProperty('--scale', scale.toFixed(4));
    st.setProperty('--left', left.toFixed(1) + 'px');
    st.setProperty('--top', top.toFixed(1) + 'px');
  }

  // ==================== STATUS BAR ====================
  function renderStatusBar() {
    elIndShift.classList.toggle('active', S.shifted);

    const isMath = S.settings.inputOutput.startsWith('MathI');
    elIndMath.hidden = !isMath || S.app === 'basen';
    elIndAngle.hidden = S.app === 'basen';
    elIndAngle.textContent = S.settings.angleUnit === 'Deg' ? 'D' : (S.settings.angleUnit === 'Rad' ? 'R' : 'G');

    const nf = S.settings.numberFormat;
    if (nf.startsWith('Fix ')) { elIndNumFmt.hidden = false; elIndNumFmt.textContent = 'FIX'; }
    else if (nf.startsWith('Sci ')) { elIndNumFmt.hidden = false; elIndNumFmt.textContent = 'SCI'; }
    else elIndNumFmt.hidden = true;

    elIndEng.hidden = S.settings.engSymbol !== 'On';
    elIndCmplx.hidden = S.app !== 'complex';
    elIndCmplx.textContent = S.settings.complexResult === 'r∠θ' ? '∠' : 'i';

    elIndBase.hidden = S.app !== 'basen';
    elIndBase.textContent = S.baseN === 16 ? 'H' : (S.baseN === 2 ? 'B' : (S.baseN === 8 ? 'O' : 'D'));

    const meta = CW.HOME_APPS.find(a => a.id === S.app);
    elIndApp.textContent = S.screen === 'home' ? 'HOME' : (S.overlay ? S.overlay.type.toUpperCase() : (meta ? meta.short : ''));

    elIndUp.hidden = !(S.screen === 'app' && !S.overlay && isExprApp() && S.history.length > 0 && S.historyIdx < S.history.length - 1);
    elIndDown.hidden = !(S.screen === 'app' && !S.overlay && isExprApp() && S.historyIdx > 0);
  }

  function isExprApp() {
    return S.app === 'calculate' || S.app === 'complex' || S.app === 'basen' ||
      (S.app === 'matrix' && S.matUI.sub === 'calc') ||
      (S.app === 'vector' && S.vctUI.sub === 'calc') ||
      S.editTarget !== null;
  }

  // ==================== MAIN RENDER ====================
  function render() {
    applyContrast();
    elOff.hidden = S.powered;
    elLcdScreen.dataset.powered = String(S.powered);
    if (!S.powered) return;
    renderStatusBar();

    if (S.overlay) {
      elLcdBody.innerHTML = renderOverlay();
      return;
    }
    if (S.screen === 'error' && S.error) {
      elLcdBody.innerHTML = `
        <div class="lcd-error">
          <div class="err-title">${M.escHtml(S.error.title)}</div>
          <div class="err-hint">[AC] : Cancel<br>[◄][►] : Goto${S.error.detail ? `<br><span style="opacity:0.75;font-size:10px">${M.escHtml(S.error.detail)}</span>` : ''}</div>
        </div>`;
      return;
    }
    if (S.screen === 'qr') {
      elLcdBody.innerHTML = `
        <div class="lcd-qr-wrap">
          <canvas class="lcd-qr-canvas" id="qr-canvas"></canvas>
          <div class="lcd-qr-info"><b>QR Code</b><br>${M.escHtml(S.qrLabel)}<br><br><span style="opacity:0.7">[BACK]/[AC]: Close</span></div>
        </div>`;
      const cv = $('qr-canvas');
      if (cv && CW.qr) CW.qr.drawToCanvas(cv, S.qrText);
      return;
    }
    if (S.screen === 'home') {
      elLcdBody.innerHTML = renderHome();
      return;
    }
    if (S.editTarget) {
      const hdr = S.editTarget.kind === 'func' ? `Define ${S.editTarget.key}(x)` : 'Edit Equation (=)';
      const exprHtml = AST.renderAST(S.expr, S.cursor, S.overwrite, true);
      elLcdBody.innerHTML = `
        <div class="calc-view">
          <div class="lcd-menu-header"><span>${M.escHtml(hdr)}</span><span>[EXE]:Save</span></div>
          <div class="calc-expr-scroll" id="expr-scroll"><div class="calc-expr-line">${exprHtml}</div></div>
          <div style="font-size:9px;color:var(--lcd-dark);text-align:right;padding:0 2px">[BACK]: Cancel</div>
        </div>`;
      scrollCursorIntoView();
      return;
    }

    switch (S.app) {
      case 'calculate':
      case 'complex':
        elLcdBody.innerHTML = renderCalcView();
        scrollCursorIntoView();
        break;
      case 'basen':
        elLcdBody.innerHTML = renderBaseNView();
        scrollCursorIntoView();
        break;
      case 'equation': elLcdBody.innerHTML = renderEquationApp(); break;
      case 'inequality': elLcdBody.innerHTML = renderInequalityApp(); break;
      case 'matrix':
        elLcdBody.innerHTML = renderMatrixApp();
        if (S.matUI.sub === 'calc') scrollCursorIntoView();
        break;
      case 'vector':
        elLcdBody.innerHTML = renderVectorApp();
        if (S.vctUI.sub === 'calc') scrollCursorIntoView();
        break;
      case 'table': elLcdBody.innerHTML = renderTableApp(); break;
      case 'statistics': elLcdBody.innerHTML = renderStatApp(); break;
      case 'distribution': elLcdBody.innerHTML = renderDistApp(); break;
      case 'spreadsheet': elLcdBody.innerHTML = renderSheetApp(); break;
      case 'ratio': elLcdBody.innerHTML = renderRatioApp(); break;
      case 'mathbox': elLcdBody.innerHTML = renderMathBoxApp(); break;
      default: elLcdBody.innerHTML = renderCalcView();
    }
  }

  function scrollCursorIntoView() {
    requestAnimationFrame(() => {
      const box = $('expr-scroll');
      const cur = box && box.querySelector('[data-cursor]');
      if (box && cur) {
        const br = box.getBoundingClientRect();
        const cr = cur.getBoundingClientRect();
        if (cr.right > br.right - 10) box.scrollLeft += cr.right - br.right + 18;
        else if (cr.left < br.left + 6) box.scrollLeft -= br.left - cr.left + 14;
      }
    });
  }

  function renderHome() {
    const apps = CW.HOME_APPS;
    const sel = S.homeIdx;
    const selRow = Math.floor(sel / 3);
    const totalRows = Math.ceil(apps.length / 3);
    let topRow = Math.max(0, selRow - 1);
    if (selRow === 0) topRow = 0;
    if (topRow > totalRows - 2) topRow = Math.max(0, totalRows - 2);
    // Keep top row locked when moving up within visible window
    if (S._homeTopRow !== undefined && selRow >= S._homeTopRow && selRow <= S._homeTopRow + 1) {
      topRow = S._homeTopRow;
    }
    S._homeTopRow = topRow;

    let cells = '';
    for (let r = topRow; r < topRow + 2; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        if (idx >= apps.length) {
          cells += `<div class="home-cell empty"></div>`;
        } else {
          const a = apps[idx];
          const cls = idx === sel ? ' selected' : '';
          cells += `<div class="home-cell${cls}" data-home-idx="${idx}">
            <div class="home-cell-icon">${a.icon}</div>
            <div class="home-cell-label">${a.name}</div>
          </div>`;
        }
      }
    }
    const thumbH = Math.max(22, (2 / totalRows) * 100);
    const thumbT = (topRow / Math.max(1, totalRows - 2)) * (100 - thumbH);
    return `<div class="home-wrap">${cells}<div class="lcd-scrollbar"><div class="lcd-scrollbar-thumb" style="height:${thumbH}%;top:${thumbT}%"></div></div></div>`;
  }

  function renderCalcView() {
    const smClass = S.settings.multiLineFont === 'Small' ? ' multiline-sm' : '';
    const exprHtml = AST.renderAST(S.expr, S.cursor, S.overwrite, true);
    const len = S.lastResultText.length;
    const rCls = len > 18 ? ' result-xs' : (len > 12 ? ' result-sm' : '');
    const histBadge = S.historyIdx >= 0 ? `<div class="calc-history-preview"><span>History ${S.history.length - S.historyIdx}/${S.history.length}</span><span>▲▼</span></div>` : '';
    return `
      <div class="calc-view">
        ${histBadge}
        <div class="calc-expr-scroll" id="expr-scroll"><div class="calc-expr-line${smClass}">${exprHtml}</div></div>
        <div class="calc-result-area${rCls}">
          ${S.lastResultChip ? `<span class="format-chip">${M.escHtml(S.lastResultChip)}</span>` : ''}
          <span>${S.hasResult ? S.lastResultHtml : ''}</span>
        </div>
      </div>`;
  }

  function renderBaseNView() {
    const baseName = S.baseN === 16 ? 'Hex' : (S.baseN === 2 ? 'Bin' : (S.baseN === 8 ? 'Oct' : 'Dec'));
    const exprHtml = AST.renderAST(S.expr, S.cursor, S.overwrite, true);
    let resHtml = '';
    if (S.hasResult) {
      const f = BN.format(S.ansBaseN, S.baseN);
      if (S.baseN === 2 && f.length > 19) {
        const half = Math.ceil(f.length / 2);
        resHtml = `<div class="basen-bin-row">${f.slice(0, half)}</div><div class="basen-bin-row">${f.slice(half)}</div>`;
      } else {
        resHtml = `<div>${M.escHtml(f)}</div>`;
      }
    }
    return `
      <div class="calc-view">
        <div class="basen-header"><span class="basen-badge">${baseName}</span><span>[FORMAT]:Switch Base</span></div>
        <div class="calc-expr-scroll" id="expr-scroll"><div class="calc-expr-line basen-expr" style="font-family:Consolas,monospace;font-size:15px">${exprHtml}</div></div>
        <div class="calc-result-area result-basen">${resHtml}</div>
      </div>`;
  }

  // ==================== OVERLAY RENDERING ====================
  function getOverlayMenuItems() {
    const ov = S.overlay;
    if (!ov) return { title: '', items: [] };
    if (ov.type === 'settings') {
      if (!ov.sub) {
        return {
          title: 'SETTINGS',
          items: [
            { label: 'Calc Settings', arrow: true, action: { sub: 'calc' } },
            { label: 'System Settings', arrow: true, action: { sub: 'system' } },
            { label: 'Reset', arrow: true, action: { sub: 'reset' } }
          ]
        };
      }
      if (ov.sub === 'calc') {
        return {
          title: 'Calc Settings',
          items: [
            { label: 'Input/Output', sub: S.settings.inputOutput, arrow: true, action: { sub: 'opt', key: 'inputOutput', opts: ['MathI/MathO', 'MathI/DecimalO', 'LineI/LineO', 'LineI/DecimalO'] } },
            { label: 'Angle Unit', sub: S.settings.angleUnit, arrow: true, action: { sub: 'opt', key: 'angleUnit', opts: ['Deg', 'Rad', 'Grad'] } },
            { label: 'Number Format', sub: S.settings.numberFormat, arrow: true, action: { sub: 'numfmt' } },
            { label: 'Engineer Symbol', sub: S.settings.engSymbol, arrow: true, action: { sub: 'opt', key: 'engSymbol', opts: ['Off', 'On'] } },
            { label: 'Fraction Result', sub: S.settings.fractionResult, arrow: true, action: { sub: 'opt', key: 'fractionResult', opts: ['Improp', 'Mixed'] } },
            { label: 'Complex Result', sub: S.settings.complexResult, arrow: true, action: { sub: 'opt', key: 'complexResult', opts: ['a+bi', 'r∠θ'] } },
            { label: 'Decimal Mark', sub: S.settings.decimalMark, arrow: true, action: { sub: 'opt', key: 'decimalMark', opts: ['Dot', 'Comma'] } },
            { label: 'Digit Separator', sub: S.settings.digitSeparator, arrow: true, action: { sub: 'opt', key: 'digitSeparator', opts: ['Off', 'On'] } }
          ]
        };
      }
      if (ov.sub === 'system') {
        return {
          title: 'System Settings',
          items: [
            { label: 'Contrast', sub: `${S.settings.contrast}/9`, arrow: true, action: { sub: 'contrast' } },
            { label: 'Key Sound', sub: S.settings.clickSound, arrow: true, action: { sub: 'opt', key: 'clickSound', opts: SOUNDS } },
            { label: 'MultiLine Font', sub: S.settings.multiLineFont, arrow: true, action: { sub: 'opt', key: 'multiLineFont', opts: ['Normal', 'Small'] } }
          ]
        };
      }
      if (ov.sub === 'reset') {
        return {
          title: 'Reset',
          items: [
            { label: 'Settings & Data', action: { reset: 'settings' } },
            { label: 'Variable Memory', action: { reset: 'vars' } },
            { label: 'Initialize All', action: { reset: 'all' } }
          ]
        };
      }
      if (ov.sub === 'numfmt') {
        return {
          title: 'Number Format',
          items: [
            { label: 'Norm 1', active: S.settings.numberFormat === 'Norm 1', action: { set: 'numberFormat', val: 'Norm 1' } },
            { label: 'Norm 2', active: S.settings.numberFormat === 'Norm 2', action: { set: 'numberFormat', val: 'Norm 2' } },
            { label: 'Fix (0–9)', arrow: true, action: { sub: 'fixsci', prefix: 'Fix ' } },
            { label: 'Sci (0–9)', arrow: true, action: { sub: 'fixsci', prefix: 'Sci ' } }
          ]
        };
      }
      if (ov.sub === 'fixsci') {
        const items = [];
        for (let k = 0; k <= 9; k++) {
          const val = ov.prefix + k;
          items.push({ label: val, active: S.settings.numberFormat === val, action: { set: 'numberFormat', val } });
        }
        return { title: ov.prefix.trim(), items };
      }
      if (ov.sub === 'opt') {
        return {
          title: ov.key,
          items: ov.opts.map(v => ({ label: v, active: S.settings[ov.key] === v, action: { set: ov.key, val: v } }))
        };
      }
    }

    if (ov.type === 'catalog') {
      let nodes = ov.rootNodes || (ov.rootNodes = CW.buildCatalog(S.app));
      let title = 'CATALOG';
      for (const step of (ov.path || [])) {
        title = nodes[step].label;
        nodes = nodes[step].children || nodes[step].items || [];
      }
      return {
        title,
        items: nodes.map((nd, i) => ({
          label: nd.label,
          sub: nd.sub || '',
          arrow: Boolean(nd.children || nd.items),
          _raw: nd,
          _idx: i
        }))
      };
    }

    if (ov.type === 'format') {
      if (S.app === 'basen') {
        return {
          title: 'FORMAT (Base)',
          items: [
            { label: 'Dec (Base 10)', active: S.baseN === 10, action: { setBase: 10 } },
            { label: 'Hex (Base 16)', active: S.baseN === 16, action: { setBase: 16 } },
            { label: 'Bin (Base 2)', active: S.baseN === 2, action: { setBase: 2 } },
            { label: 'Oct (Base 8)', active: S.baseN === 8, action: { setBase: 8 } }
          ]
        };
      }
      const val = S.lastResultVal;
      const items = [
        { label: 'Standard', action: { fmt: 'standard' } },
        { label: 'Decimal', action: { fmt: 'decimal' } }
      ];
      if (C.is(val)) {
        items.push({ label: 'Polar Coord (r∠θ)', action: { fmt: 'polar' } });
        items.push({ label: 'Rectangular (a+bi)', action: { fmt: 'rect' } });
      }
      if (typeof val === 'number') {
        items.push({ label: 'Improper Fraction', action: { fmt: 'improper' } });
        items.push({ label: 'Mixed Fraction', action: { fmt: 'mixed' } });
        items.push({ label: 'ENG Notation (◄►)', action: { fmt: 'eng' } });
        items.push({ label: 'Prime Factor', action: { fmt: 'prime' } });
        items.push({ label: 'Sexagesimal (°′″)', action: { fmt: 'sexa' } });
      }
      return { title: 'FORMAT', items };
    }

    if (ov.type === 'variable') {
      return {
        title: 'VARIABLE',
        items: CW.VAR_NAMES.map(name => ({
          label: name,
          sub: '= ' + (C.is(S.vars[name]) ? M.formatResult(S.vars[name], S.settings, 'decimal').text : M.formatDecimalPlain(Number(S.vars[name] || 0), S.settings)),
          varName: name
        }))
      };
    }
    if (ov.type === 'varAction') {
      return {
        title: `Var ${ov.varName}`,
        items: [
          { label: `Store (${S.hasResult ? 'Result' : '0'})`, action: 'store' },
          { label: `Recall ${ov.varName}`, action: 'recall' },
          { label: `Clear ${ov.varName} = 0`, action: 'clear' }
        ]
      };
    }

    if (ov.type === 'function') {
      return {
        title: 'FUNCTION',
        items: [
          { label: 'f(x)', sub: S.funcs.f ? AST.boxToText(S.funcs.f) || '(empty)' : '(none)', fnKey: 'f' },
          { label: 'g(x)', sub: S.funcs.g ? AST.boxToText(S.funcs.g) || '(empty)' : '(none)', fnKey: 'g' }
        ]
      };
    }
    if (ov.type === 'funcAction') {
      return {
        title: `${ov.fnKey}(x)`,
        items: [
          { label: `Define ${ov.fnKey}(x)`, action: 'define' },
          { label: `Insert ${ov.fnKey}(`, action: 'insert' }
        ]
      };
    }

    if (ov.type === 'tools') {
      if (S.app === 'matrix') {
        return {
          title: 'TOOLS (Matrix)',
          items: ['MatA', 'MatB', 'MatC', 'MatD'].map(n => ({
            label: n,
            sub: S.mats[n] ? `${S.mats[n].rows}×${S.mats[n].cols}` : 'None',
            action: { editMat: n }
          }))
        };
      }
      if (S.app === 'vector') {
        return {
          title: 'TOOLS (Vector)',
          items: ['VctA', 'VctB', 'VctC', 'VctD'].map(n => ({
            label: n,
            sub: S.vcts[n] ? `${S.vcts[n].dim}D` : 'None',
            action: { editVct: n }
          }))
        };
      }
      if (S.app === 'table') {
        return {
          title: 'TOOLS (Table)',
          items: [
            { label: 'Define f(x)', action: { tableEdit: 'f' } },
            { label: 'Define g(x)', action: { tableEdit: 'g' } },
            { label: 'Table Range', action: { tableRange: true } }
          ]
        };
      }
      if (S.app === 'statistics') {
        return {
          title: 'TOOLS (Stats)',
          items: [
            { label: 'Change Stat Type', action: { statSub: 'menu' } },
            { label: `Frequency: ${S.statUI.freqOn ? 'On' : 'Off'}`, action: { toggleFreq: true } },
            { label: '1-Var Results', action: { statCalc: '1var' } },
            { label: 'Reg Results', action: { statCalc: 'reg' } },
            { label: 'Clear Data', action: { statClear: true } }
          ]
        };
      }
      if (S.app === 'spreadsheet') {
        return {
          title: 'TOOLS (Sheet)',
          items: [
            { label: 'Fill Down (Copy)', action: { sheetFill: true } },
            { label: 'Insert Sum(', action: { sheetInsert: '=Sum(A1:A3)' } },
            { label: 'Insert Mean(', action: { sheetInsert: '=Mean(A1:A3)' } },
            { label: 'Clear All Cells', action: { sheetClear: true } }
          ]
        };
      }
      if (S.app === 'equation') {
        return {
          title: 'TOOLS (Equation)',
          items: [
            { label: 'Change Equation Type', action: { eqnMenu: true } },
            ...(S.eqn.sub === 'solver_vars' || S.eqn.sub === 'solver_res' ? [{ label: 'Edit Equation', action: { solverEdit: true } }] : [])
          ]
        };
      }
      return {
        title: 'TOOLS',
        items: [
          { label: 'Copy Result', action: { copy: true } },
          { label: 'Clear History', action: { clearHist: true } },
          { label: 'Undo / Recall Last', action: { recallLast: true } }
        ]
      };
    }

    return { title: '', items: [] };
  }

  function renderOverlay() {
    const ov = S.overlay;
    if (ov.type === 'settings' && ov.sub === 'contrast') {
      let segs = '';
      for (let i = 1; i <= 9; i++) segs += `<div class="contrast-seg${i <= S.settings.contrast ? ' filled' : ''}"></div>`;
      return `
        <div class="lcd-menu">
          <div class="lcd-menu-header"><span>Contrast</span><span>${S.settings.contrast}/9</span></div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center">
            <div class="contrast-bar">${segs}</div>
            <div style="font-size:10px;color:var(--lcd-dark)">[◄][►] Adjust &nbsp; [OK] Done</div>
          </div>
        </div>`;
    }
    const menu = getOverlayMenuItems();
    return APPS.renderMenuList(menu.title, menu.items, ov.idx || 0, ov.type === 'format' && S.lastEngExp !== null ? `ENG ${S.lastEngExp}` : '', 4);
  }

  // ==================== APP RENDERERS ====================
  function renderEquationApp() {
    const eq = S.eqn;
    if (eq.sub === 'menu') {
      return APPS.renderMenuList('Equation', [
        { label: 'Simul Equation', sub: '2–4' },
        { label: 'Polynomial', sub: '2–4' },
        { label: 'Solver', sub: 'f(x)=0' }
      ], eq.menuIdx);
    }
    if (eq.sub === 'simul_dim') {
      return APPS.renderMenuList('Simul Unknowns', [
        { label: '2 Unknowns' }, { label: '3 Unknowns' }, { label: '4 Unknowns' }
      ], eq.menuIdx);
    }
    if (eq.sub === 'poly_deg') {
      return APPS.renderMenuList('Polynomial Degree', [
        { label: '2 (ax²+bx+c=0)' }, { label: '3 (ax³+bx²+cx+d=0)' }, { label: '4 (ax⁴+…+e=0)' }
      ], eq.menuIdx);
    }
    if (eq.sub === 'simul_edit') {
      const n = eq.dim, cols = n + 1;
      const names = ['x', 'y', 'z', 't'];
      const r = Math.floor(eq.selIdx / cols);
      const c = eq.selIdx % cols;
      const lbl = c < n ? `Eq${r + 1}: ${names[c]}` : `Eq${r + 1}: const`;
      const items = eq.coeffs.map((v, i) => {
        const rr = Math.floor(i / cols), cc = i % cols;
        return { label: cc < n ? `a${rr + 1},${cc + 1} (${names[cc]})` : `c${rr + 1} (=)`, sub: String(v) };
      });
      const valDisp = eq.editing ? M.escHtml(eq.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(eq.coeffs[eq.selIdx]));
      return `<div class="lcd-grid-wrap">
        ${APPS.renderMenuList(`Simul ${n}×${n}`, items, eq.selIdx, '[EXE]:Solve', 3)}
        <div class="lcd-entry-bar"><span class="eb-lbl">${lbl}</span><span class="eb-val">${valDisp}</span></div>
      </div>`;
    }
    if (eq.sub === 'poly_edit') {
      const deg = eq.dim;
      const names = ['a', 'b', 'c', 'd', 'e'];
      const items = eq.coeffs.map((v, i) => ({
        label: `${names[i]} (x^${deg - i})`,
        sub: String(v)
      }));
      const valDisp = eq.editing ? M.escHtml(eq.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(eq.coeffs[eq.selIdx]));
      return `<div class="lcd-grid-wrap">
        ${APPS.renderMenuList(`Poly deg ${deg}`, items, eq.selIdx, '[EXE]:Solve', 3)}
        <div class="lcd-entry-bar"><span class="eb-lbl">${names[eq.selIdx]}=</span><span class="eb-val">${valDisp}</span></div>
      </div>`;
    }
    if (eq.sub === 'simul_res' || eq.sub === 'poly_res') {
      const cur = eq.resLines[eq.resIdx] || { label: '', html: 'No Solution' };
      return `<div class="lcd-eq-box">
        <div class="lcd-eq-title">${M.escHtml(cur.label)}</div>
        <div class="lcd-eq-val${cur.text && cur.text.length > 14 ? ' sm' : ''}">${cur.html}</div>
        <div class="lcd-eq-foot"><span>${eq.resIdx + 1}/${Math.max(1, eq.resLines.length)}</span><span>[▲▼] Next  [BACK] Edit</span></div>
      </div>`;
    }
    if (eq.sub === 'solver_vars') {
      const vNames = eq.solverVars || ['x'];
      const items = vNames.map(v => ({ label: v, sub: M.formatDecimalPlain(Number(S.vars[v] || 0), S.settings) }));
      const selName = vNames[eq.selIdx] || 'x';
      const valDisp = eq.editing ? M.escHtml(eq.editBuf) + '<span class="m-cursor"></span>' : M.formatDecimalPlain(Number(S.vars[selName] || 0), S.settings);
      return `<div class="lcd-grid-wrap">
        ${APPS.renderMenuList('Solve: ' + eq.solverEqText, items, eq.selIdx, '[EXE]:Solve', 3)}
        <div class="lcd-entry-bar"><span class="eb-lbl">${selName}=</span><span class="eb-val">${valDisp}</span></div>
      </div>`;
    }
    if (eq.sub === 'solver_res') {
      const r = eq.solverRes;
      return `<div class="lcd-eq-box">
        <div class="lcd-eq-title">${M.escHtml(eq.solverEqText)}</div>
        <div class="lcd-eq-val">${M.escHtml(r.target)} = ${M.escHtml(M.formatDecimalPlain(r.x, S.settings))}</div>
        <div class="lcd-eq-foot"><span>L−R = ${M.escHtml(M.formatDecimalPlain(r.residual, S.settings))}</span><span>[BACK]: Edit</span></div>
      </div>`;
    }
    return '';
  }

  function renderInequalityApp() {
    const iq = S.ineq;
    if (iq.sub === 'deg') {
      return APPS.renderMenuList('Inequality Degree', [
        { label: '2 (Quadratic)' }, { label: '3 (Cubic)' }, { label: '4 (Quartic)' }
      ], iq.menuIdx);
    }
    if (iq.sub === 'op') {
      return APPS.renderMenuList(`P(x) ? 0 (deg ${iq.deg})`, [
        { label: 'P(x) > 0' }, { label: 'P(x) < 0' }, { label: 'P(x) ≥ 0' }, { label: 'P(x) ≤ 0' }
      ], iq.menuIdx);
    }
    if (iq.sub === 'edit') {
      const names = ['a', 'b', 'c', 'd', 'e'];
      const items = iq.coeffs.map((v, i) => ({ label: `${names[i]} (x^${iq.deg - i})`, sub: String(v) }));
      const valDisp = iq.editing ? M.escHtml(iq.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(iq.coeffs[iq.selIdx]));
      return `<div class="lcd-grid-wrap">
        ${APPS.renderMenuList(`P(x) ${iq.op} 0`, items, iq.selIdx, '[EXE]:Solve', 3)}
        <div class="lcd-entry-bar"><span class="eb-lbl">${names[iq.selIdx]}=</span><span class="eb-val">${valDisp}</span></div>
      </div>`;
    }
    return `<div class="lcd-eq-box">
      <div class="lcd-eq-title">Inequality Solution</div>
      <div class="lcd-eq-val sm">${M.escHtml(iq.resText)}</div>
      <div class="lcd-eq-foot"><span>[BACK]: Edit Coeffs</span></div>
    </div>`;
  }

  function renderMatrixApp() {
    const m = S.matUI;
    if (m.sub === 'dim') {
      return APPS.renderMenuList(`${m.editName} Size`, [
        { label: 'Rows', sub: String(m.dimRows) },
        { label: 'Columns', sub: String(m.dimCols) },
        { label: 'Confirm / Edit' }
      ], m.dimSel, '1–4');
    }
    if (m.sub === 'edit') {
      return APPS.renderMatrixGrid(m.editName, S.mats[m.editName], m.row, m.col, S.settings, m.editBuf, m.editing);
    }
    if (m.sub === 'res') {
      return APPS.renderMatrixGrid(m.resTitle || 'MatAns', m.resMat, m.row, m.col, S.settings, '', false);
    }
    return `<div class="calc-view">
      <div class="basen-header"><span class="basen-badge">MATRIX</span><span>[TOOLS]:Edit [CATALOG]:Ops</span></div>
      <div class="calc-expr-scroll" id="expr-scroll"><div class="calc-expr-line">${AST.renderAST(S.expr, S.cursor, S.overwrite, true)}</div></div>
      <div class="calc-result-area result-sm">${S.hasResult ? S.lastResultHtml : ''}</div>
    </div>`;
  }

  function renderVectorApp() {
    const v = S.vctUI;
    if (v.sub === 'dim') {
      return APPS.renderMenuList(`${v.editName} Dimension`, [
        { label: '2D (x, y)' }, { label: '3D (x, y, z)' }
      ], v.row);
    }
    if (v.sub === 'edit') {
      return APPS.renderMatrixGrid(v.editName, S.vcts[v.editName], v.row, 0, S.settings, v.editBuf, v.editing);
    }
    if (v.sub === 'res') {
      return APPS.renderMatrixGrid(v.resTitle || 'VctAns', v.resVct, v.row, 0, S.settings, '', false);
    }
    return `<div class="calc-view">
      <div class="basen-header"><span class="basen-badge">VECTOR</span><span>[TOOLS]:Edit [CATALOG]:Ops</span></div>
      <div class="calc-expr-scroll" id="expr-scroll"><div class="calc-expr-line">${AST.renderAST(S.expr, S.cursor, S.overwrite, true)}</div></div>
      <div class="calc-result-area result-sm">${S.hasResult ? S.lastResultHtml : ''}</div>
    </div>`;
  }

  function getTableRows() {
    const t = S.tableUI;
    const rows = [];
    const step = Number(t.step);
    if (!Number.isFinite(step) || step === 0) return rows;
    const fBox = t.fText ? AST.parseStringToBox(t.fText) : null;
    const gBox = t.gText ? AST.parseStringToBox(t.gText) : null;
    const dir = step > 0 ? 1 : -1;
    let count = 0;
    for (let x = Number(t.start); (dir > 0 ? x <= Number(t.end) + 1e-9 : x >= Number(t.end) - 1e-9) && count < 60; x += step, count++) {
      const rx = M.cleanZero(M.roundSig(x, 10));
      let fv = '-', gv = '-';
      if (fBox) {
        try { fv = M.formatDecimalPlain(C.re(AST.evaluateBox(fBox, { mode: 'calculate', settings: S.settings, vars: Object.assign({}, S.vars, { x: rx }) })), S.settings); }
        catch { fv = 'ERR'; }
      }
      if (gBox) {
        try { gv = M.formatDecimalPlain(C.re(AST.evaluateBox(gBox, { mode: 'calculate', settings: S.settings, vars: Object.assign({}, S.vars, { x: rx }) })), S.settings); }
        catch { gv = 'ERR'; }
      }
      rows.push({ x: M.formatDecimalPlain(rx, S.settings), f: fv, g: gv });
    }
    return rows;
  }

  function renderTableApp() {
    const t = S.tableUI;
    if (t.sub === 'range') {
      const keys = ['start', 'end', 'step'];
      const labels = ['Start', 'End', 'Step'];
      const items = keys.map((k, i) => ({ label: labels[i], sub: String(t[k]) }));
      const valDisp = t.editing ? M.escHtml(t.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(t[keys[t.rangeSel]]));
      return `<div class="lcd-grid-wrap">
        ${APPS.renderMenuList('Table Range', items, t.rangeSel, '[EXE]:View', 3)}
        <div class="lcd-entry-bar"><span class="eb-lbl">${labels[t.rangeSel]}=</span><span class="eb-val">${valDisp}</span></div>
      </div>`;
    }
    const rows = getTableRows();
    const maxVis = 3;
    const sel = Math.max(0, Math.min(rows.length - 1, t.selRow));
    const start = Math.max(0, Math.min(rows.length - maxVis, sel - 1));
    const vis = rows.slice(Math.max(0, start), Math.max(0, start) + maxVis);
    const body = vis.map((r, i) => {
      const ri = Math.max(0, start) + i;
      const cls = ri === sel ? ' selected' : '';
      return `<tr><td class="row-hdr">${ri + 1}</td><td class="${cls}">${M.escHtml(r.x)}</td><td>${M.escHtml(r.f)}</td><td>${M.escHtml(r.g)}</td></tr>`;
    }).join('');
    const cur = rows[sel] || { x: '-', f: '-', g: '-' };
    return `<div class="lcd-grid-wrap">
      <div class="lcd-menu-header"><span>Table</span><span>f=${M.escHtml(t.fText || 'none')}</span></div>
      <div style="flex:1;overflow:hidden"><table class="lcd-table"><thead><tr><th style="width:20px">#</th><th>x</th><th>f(x)</th><th>g(x)</th></tr></thead><tbody>${body}</tbody></table></div>
      <div class="lcd-entry-bar"><span class="eb-lbl">f(${cur.x})</span><span class="eb-val">${M.escHtml(cur.f)}</span></div>
    </div>`;
  }

  function renderStatApp() {
    const st = S.statUI;
    const types = [
      { id: '1var', label: '1-Variable' },
      { id: 'linear', label: 'y = a+bx' },
      { id: 'quad', label: 'y = a+bx+cx²' },
      { id: 'log', label: 'y = a+b·ln(x)' },
      { id: 'eexp', label: 'y = a·e^(bx)' },
      { id: 'abexp', label: 'y = a·b^x' },
      { id: 'pwr', label: 'y = a·x^b' },
      { id: 'inv', label: 'y = a+b/x' }
    ];
    if (st.sub === 'menu') {
      return APPS.renderMenuList('Statistics', types.map(t => ({ label: t.label, active: st.mode === t.id })), st.menuIdx);
    }
    if (st.sub === 'results') {
      const s = st.last1Var;
      if (!s) return `<div class="lcd-error"><div class="err-title">No Data</div><div class="err-hint">[BACK]: Enter Data</div></div>`;
      const items = [
        ['x̄', s.xbar], ['Σx', s.sumX], ['Σx²', s.sumX2],
        ['σ²x', s.sigma2X], ['σx', s.sigmaX], ['s²x', s.s2X], ['sx', s.sX],
        ['n', s.n], ['min(x)', s.min], ['Q1', s.Q1], ['Med', s.Med], ['Q3', s.Q3], ['max(x)', s.max]
      ].map(([k, v]) => ({ label: k, sub: Number.isFinite(v) ? M.formatDecimalPlain(v, S.settings) : '-' }));
      return APPS.renderMenuList('1-Var Results', items, st.resIdx, '[BACK]:Data', 4);
    }
    if (st.sub === 'reg') {
      const r = st.lastReg;
      if (!r) return `<div class="lcd-error"><div class="err-title">Math ERROR</div><div class="err-hint">Need valid x,y pairs</div></div>`;
      const items = [{ label: 'a', sub: M.formatDecimalPlain(r.a, S.settings) }, { label: 'b', sub: M.formatDecimalPlain(r.b, S.settings) }];
      if (r.c !== undefined) items.push({ label: 'c', sub: M.formatDecimalPlain(r.c, S.settings) });
      if (r.r !== undefined) items.push({ label: 'r', sub: M.formatDecimalPlain(r.r, S.settings) });
      items.push({ label: 'r²', sub: M.formatDecimalPlain(r.r2, S.settings) });
      return APPS.renderMenuList(r.formula, items, st.resIdx, '[BACK]:Data', 4);
    }
    // Editable data grid
    const cols = st.mode === '1var' ? (st.freqOn ? ['x', 'f'] : ['x']) : (st.freqOn ? ['x', 'y', 'f'] : ['x', 'y']);
    const maxVis = 3;
    const start = Math.max(0, Math.min(st.rows.length - maxVis, st.selRow - 1));
    const vis = st.rows.slice(Math.max(0, start), Math.max(0, start) + maxVis);
    const body = vis.map((row, i) => {
      const ri = Math.max(0, start) + i;
      return `<tr><td class="row-hdr">${ri + 1}</td>${cols.map((cn, ci) => `<td class="${ri === st.selRow && ci === st.selCol ? 'selected' : ''}">${M.escHtml(row[cn] ?? '')}</td>`).join('')}</tr>`;
    }).join('');
    const curCol = cols[st.selCol] || 'x';
    const curVal = st.editing ? M.escHtml(st.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(st.rows[st.selRow][curCol] ?? ''));
    return `<div class="lcd-grid-wrap">
      <div class="lcd-menu-header"><span>STAT ${st.mode}</span><span>[EXE]:Calc [TOOLS]</span></div>
      <div style="flex:1;overflow:hidden"><table class="lcd-table"><thead><tr><th style="width:22px">#</th>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>
      <div class="lcd-entry-bar"><span class="eb-lbl">${curCol}${st.selRow + 1}=</span><span class="eb-val">${curVal}</span></div>
    </div>`;
  }

  function renderDistApp() {
    const d = S.distUI;
    const dists = [
      { id: 'normPD', label: 'Normal PD' },
      { id: 'normCD', label: 'Normal CD' },
      { id: 'invNorm', label: 'Inverse Normal' },
      { id: 'binPD', label: 'Binomial PD' },
      { id: 'binCD', label: 'Binomial CD' },
      { id: 'poisPD', label: 'Poisson PD' },
      { id: 'poisCD', label: 'Poisson CD' }
    ];
    if (d.sub === 'menu') return APPS.renderMenuList('Distribution', dists.map(x => ({ label: x.label })), d.menuIdx);
    if (d.sub === 'res') {
      return `<div class="lcd-eq-box">
        <div class="lcd-eq-title">${M.escHtml(d.resLabel)}</div>
        <div class="lcd-eq-val${d.resText.length > 14 ? ' sm' : ''}">${M.escHtml(d.resText)}</div>
        <div class="lcd-eq-foot"><span>[BACK]: Edit Params</span></div>
      </div>`;
    }
    const fields = getDistFields(d.kind);
    const items = fields.map(k => ({ label: k.lbl, sub: String(d.params[k.key]) }));
    const cur = fields[d.selIdx];
    const valDisp = d.editing ? M.escHtml(d.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(d.params[cur.key]));
    return `<div class="lcd-grid-wrap">
      ${APPS.renderMenuList(dists.find(x => x.id === d.kind).label, items, d.selIdx, '[EXE]:Calc', 3)}
      <div class="lcd-entry-bar"><span class="eb-lbl">${cur.lbl}=</span><span class="eb-val">${valDisp}</span></div>
    </div>`;
  }

  function getDistFields(kind) {
    if (kind === 'normPD') return [{ key: 'x', lbl: 'x' }, { key: 'sigma', lbl: 'σ' }, { key: 'mu', lbl: 'μ' }];
    if (kind === 'normCD') return [{ key: 'lo', lbl: 'Lower' }, { key: 'hi', lbl: 'Upper' }, { key: 'sigma', lbl: 'σ' }, { key: 'mu', lbl: 'μ' }];
    if (kind === 'invNorm') return [{ key: 'area', lbl: 'Area' }, { key: 'sigma', lbl: 'σ' }, { key: 'mu', lbl: 'μ' }, { key: 'tail', lbl: 'Tail' }];
    if (kind === 'binPD' || kind === 'binCD') return [{ key: 'x', lbl: 'x' }, { key: 'N', lbl: 'N' }, { key: 'p', lbl: 'p' }];
    return [{ key: 'x', lbl: 'x' }, { key: 'lam', lbl: 'λ' }];
  }

  function renderSheetApp() {
    const sh = S.sheetUI;
    const evald = APPS.evalSpreadsheet(sh.cells, S.settings);
    const maxR = 3, maxC = 3;
    const r0 = Math.max(0, Math.min(APPS.SHEET_ROWS - maxR, sh.row - 1));
    const c0 = Math.max(0, Math.min(APPS.COLS.length - maxC, sh.col - 1));
    let head = `<tr><th style="width:24px"></th>`;
    for (let c = c0; c < c0 + maxC; c++) head += `<th>${APPS.COLS[c]}</th>`;
    head += `</tr>`;
    let body = '';
    for (let r = r0; r < r0 + maxR; r++) {
      body += `<tr><td class="row-hdr">${r + 1}</td>`;
      for (let c = c0; c < c0 + maxC; c++) {
        const k = APPS.cellKey(c, r);
        const v = evald[k];
        const disp = v === undefined ? '' : (v === 'CIRC' ? 'CIRC' : (Number.isNaN(v) ? 'ERR' : M.formatDecimalPlain(v, S.settings)));
        body += `<td class="${r === sh.row && c === sh.col ? 'selected' : ''}">${M.escHtml(disp)}</td>`;
      }
      body += `</tr>`;
    }
    const ck = APPS.cellKey(sh.col, sh.row);
    const barVal = sh.editing ? M.escHtml(sh.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(sh.cells[ck] || ''));
    return `<div class="lcd-grid-wrap">
      <div class="lcd-menu-header"><span>Spreadsheet</span><span>[TOOLS] [CATALOG]</span></div>
      <div style="flex:1;overflow:hidden"><table class="lcd-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>
      <div class="lcd-entry-bar"><span class="eb-lbl">${ck}:</span><span class="eb-val">${barVal}</span></div>
    </div>`;
  }

  function renderRatioApp() {
    const rt = S.ratioUI;
    if (rt.sub === 'menu') {
      return APPS.renderMenuList('Ratio', [
        { label: 'A : B = X : D' }, { label: 'A : B = C : X' }
      ], rt.menuIdx);
    }
    if (rt.sub === 'res') {
      return `<div class="lcd-eq-box">
        <div class="lcd-eq-title">${rt.mode === 'ABXD' ? 'A:B = X:D' : 'A:B = C:X'}</div>
        <div class="lcd-eq-val">X = ${M.escHtml(rt.resVal)}</div>
        <div class="lcd-eq-foot"><span>[BACK]: Edit</span></div>
      </div>`;
    }
    const keys = rt.mode === 'ABXD' ? ['A', 'B', 'D'] : ['A', 'B', 'C'];
    const items = keys.map(k => ({ label: k, sub: String(rt.vals[k]) }));
    const curK = keys[rt.selIdx];
    const valDisp = rt.editing ? M.escHtml(rt.editBuf) + '<span class="m-cursor"></span>' : M.escHtml(String(rt.vals[curK]));
    return `<div class="lcd-grid-wrap">
      ${APPS.renderMenuList(rt.mode === 'ABXD' ? 'A:B = X:D' : 'A:B = C:X', items, rt.selIdx, '[EXE]:Solve', 3)}
      <div class="lcd-entry-bar"><span class="eb-lbl">${curK}=</span><span class="eb-val">${valDisp}</span></div>
    </div>`;
  }

  function renderMathBoxApp() {
    const mb = S.mathBoxUI;
    if (mb.sub === 'menu') {
      return APPS.renderMenuList('Math Box', [
        { label: 'Dice Roll', sub: '1–6' },
        { label: 'Coin Toss', sub: 'H / T' }
      ], mb.menuIdx);
    }
    if (mb.sub === 'dice') {
      const top = [1, 2, 3, 4, 5, 6].map(k => `${k}:${mb.counts[k] || 0}`).join(' ');
      return `<div class="lcd-eq-box">
        <div class="lcd-eq-title">Dice Roll (${mb.trials} trials)</div>
        <div class="lcd-eq-val">Roll: ${mb.lastRoll}</div>
        <div style="font-size:9.5px;text-align:center;color:var(--lcd-dark)">${top}</div>
        <div class="lcd-eq-foot"><span>[EXE]:Roll  [AC]:Reset</span></div>
      </div>`;
    }
    return `<div class="lcd-eq-box">
      <div class="lcd-eq-title">Coin Toss (${mb.trials} trials)</div>
      <div class="lcd-eq-val">${mb.lastCoin}</div>
      <div style="font-size:10px;text-align:center;color:var(--lcd-dark)">H:${mb.heads}  T:${mb.tails}</div>
      <div class="lcd-eq-foot"><span>[EXE]:Toss  [AC]:Reset</span></div>
    </div>`;
  }

  // ==================== EXECUTION & EVALUATION ====================
  function showError(err) {
    S.screen = 'error';
    S.error = { title: err.title || 'Math ERROR', detail: err.detail || '' };
    render();
  }

  function executeExpression(forceMode = null) {
    if (S.editTarget) {
      if (S.editTarget.kind === 'func') {
        if (S.editTarget.returnTo === 'table') {
          S.tableUI[S.editTarget.key === 'f' ? 'fText' : 'gText'] = AST.boxToText(S.expr);
        } else {
          S.funcs[S.editTarget.key] = AST.cloneAST(S.expr);
        }
      } else if (S.editTarget.kind === 'solverEq') {
        const txt = AST.boxToText(S.expr).trim();
        S.eqn.solverEqText = txt.includes('=') ? txt : `${txt}=0`;
        const matches = S.eqn.solverEqText.match(/\b[A-Fx-z]\b/g) || ['x'];
        S.eqn.solverVars = [...new Set(matches)];
        S.eqn.sub = 'solver_vars';
        S.eqn.selIdx = 0;
      }
      S.editTarget = null;
      S.expr = AST.makeBox();
      S.cursor = { path: [], index: 0 };
      saveState();
      render();
      return;
    }

    if (S.expr.items.length === 0) return;

    try {
      const val = AST.evaluateBox(S.expr, {
        mode: S.app,
        settings: S.settings,
        vars: S.vars,
        ans: S.app === 'basen' ? S.ansBaseN : S.ans,
        funcs: S.funcs,
        mats: S.mats,
        vcts: S.vcts,
        base: S.baseN
      });

      if (S.app === 'basen') {
        S.ansBaseN = val | 0;
        S.hasResult = true;
        S.lastResultVal = val | 0;
        S.lastResultText = BN.format(val | 0, S.baseN);
        S.lastResultHtml = M.escHtml(S.lastResultText);
        S.lastResultChip = '';
        S.history.push({ exprBox: AST.cloneAST(S.expr), resultVal: val | 0, mode: 'basen' });
        S.historyIdx = -1;
        saveState();
        render();
        return;
      }

      if (MAT.is(val)) {
        S.mats.MatAns = val;
        S.matUI.sub = 'res';
        S.matUI.resMat = val;
        S.matUI.resTitle = 'MatAns';
        S.matUI.row = 0; S.matUI.col = 0;
        S.hasResult = true;
        S.lastResultVal = val;
        S.lastResultText = `Mat(${val.rows}×${val.cols})`;
        S.lastResultHtml = S.lastResultText;
        saveState();
        render();
        return;
      }

      if (VCT.is(val)) {
        S.vcts.VctAns = val;
        S.vctUI.sub = 'res';
        S.vctUI.resVct = val;
        S.vctUI.resTitle = 'VctAns';
        S.vctUI.row = 0;
        S.hasResult = true;
        S.lastResultVal = val;
        S.lastResultText = `[${val.d.join(', ')}]`;
        S.lastResultHtml = S.lastResultText;
        saveState();
        render();
        return;
      }

      S.ans = val;
      S.lastResultVal = val;
      S.lastFormatMode = forceMode;
      S.lastEngExp = null;
      const fmt = M.formatResult(val, S.settings, forceMode, null);
      S.lastResultHtml = fmt.html;
      S.lastResultText = fmt.text;
      S.lastResultChip = fmt.chip || '';
      if (fmt.engExp !== undefined) S.lastEngExp = fmt.engExp;
      S.hasResult = true;
      S.history.push({ exprBox: AST.cloneAST(S.expr), resultVal: val, mode: S.app });
      if (S.history.length > 50) S.history.shift();
      S.historyIdx = -1;
      saveState();
      render();
    } catch (e) {
      showError(e && e.title ? e : { title: 'Math ERROR', detail: String(e) });
    }
  }

  function applyResultFormat(fmtMode, engExp = null) {
    if (!S.hasResult || S.lastResultVal === null) return;
    if (S.app === 'basen') return;
    S.lastFormatMode = fmtMode;
    const fmt = M.formatResult(S.lastResultVal, S.settings, fmtMode, engExp);
    S.lastResultHtml = fmt.html;
    S.lastResultText = fmt.text;
    S.lastResultChip = fmt.chip || '';
    S.lastEngExp = fmt.engExp !== undefined ? fmt.engExp : engExp;
    render();
  }

  // ==================== KEY DISPATCHER ====================
  function insertToken(val, cls = '') {
    // Auto-chain Ans when starting new expression after a result with a binary operator
    if (S.hasResult && S.historyIdx === -1 && S.expr.items.length > 0 && ['+', '−', '×', '÷', '^', '∠', '•'].includes(val)) {
      if (S._justEvaluated) {
        S.expr = AST.makeBox([AST.tok('Ans', 'fn')]);
        S.cursor = { path: [], index: 1 };
      }
    } else if (S._justEvaluated && !['+', '−', '×', '÷', '^', '∠', '•', '!', '%', '°'].includes(val)) {
      S.expr = AST.makeBox();
      S.cursor = { path: [], index: 0 };
      S.hasResult = false;
      S.lastResultHtml = '';
      S.lastResultText = '';
      S.lastResultChip = '';
    }
    S._justEvaluated = false;
    AST.insertAt(S.expr, S.cursor, AST.tok(val, cls), S.overwrite);
  }

  function insertNode(kind) {
    if (S._justEvaluated) {
      if (kind !== 'sup') {
        S.expr = AST.makeBox();
        S.cursor = { path: [], index: 0 };
        S.hasResult = false;
        S.lastResultHtml = '';
        S.lastResultText = '';
      } else {
        S.expr = AST.makeBox([AST.tok('Ans', 'fn')]);
        S.cursor = { path: [], index: 1 };
      }
    }
    S._justEvaluated = false;
    AST.insertAt(S.expr, S.cursor, AST.makeNode(kind), S.overwrite);
  }

  function openApp(appId) {
    S.app = appId;
    S.screen = 'app';
    S.overlay = null;
    S.editTarget = null;
    S.expr = AST.makeBox();
    S.cursor = { path: [], index: 0 };
    S.hasResult = false;
    S.lastResultHtml = '';
    S.lastResultText = '';
    S.lastResultChip = '';
    S._justEvaluated = false;
    if (appId === 'equation') S.eqn.sub = 'menu';
    if (appId === 'inequality') S.ineq.sub = 'deg';
    if (appId === 'matrix') S.matUI.sub = 'calc';
    if (appId === 'vector') S.vctUI.sub = 'calc';
    if (appId === 'table') S.tableUI.sub = 'view';
    if (appId === 'statistics') S.statUI.sub = 'menu';
    if (appId === 'distribution') S.distUI.sub = 'menu';
    if (appId === 'ratio') S.ratioUI.sub = 'menu';
    if (appId === 'mathbox') S.mathBoxUI.sub = 'menu';
    saveState();
    render();
  }

  function handleKey(key, skipAudio = false) {
    if (!skipAudio) {
      CW.audio.down(S.settings.clickSound, key);
    }

    // Power off / wake
    if (!S.powered) {
      if (key === 'ON') { S.powered = true; render(); }
      return;
    }

    // Toggle SHIFT
    if (key === 'SHIFT') {
      S.shifted = !S.shifted;
      renderStatusBar();
      return;
    }

    const sh = S.shifted;
    S.shifted = false;

    // SHIFT + AC = OFF
    if (sh && key === 'AC') { S.powered = false; S.overlay = null; render(); return; }
    // SHIFT + x = QR
    if (sh && key === 'VAR_X') {
      S.qrLabel = S.lastResultText ? `${AST.boxToText(S.expr)} = ${S.lastResultText}` : (AST.boxToText(S.expr) || 'Casio fx-991CW');
      S.qrText = S.qrLabel;
      S.screen = 'qr';
      S.overlay = null;
      render();
      return;
    }
    // SHIFT + DEL = INS (overwrite toggle)
    if (sh && key === 'DEL') { S.overwrite = !S.overwrite; showToast(S.overwrite ? 'Overwrite mode' : 'Insert mode'); render(); return; }

    // Error / QR dismissal
    if (S.screen === 'error') {
      if (key === 'AC' || key === 'BACK') { S.screen = 'app'; S.error = null; render(); return; }
      if (key === 'LEFT' || key === 'RIGHT') { S.screen = 'app'; S.error = null; render(); return; }
      return;
    }
    if (S.screen === 'qr') {
      if (key === 'AC' || key === 'BACK' || key === 'OK' || key === 'EXE') { S.screen = 'app'; render(); }
      return;
    }

    // Global top navigation keys
    if (key === 'ON') {
      S.overlay = null;
      S.screen = 'app';
      S.editTarget = null;
      render();
      return;
    }
    if (key === 'HOME') {
      S.overlay = null;
      S.editTarget = null;
      S.screen = 'home';
      const idx = CW.HOME_APPS.findIndex(a => a.id === S.app);
      if (idx >= 0) S.homeIdx = idx;
      render();
      return;
    }
    if (key === 'SETTINGS') {
      S.overlay = { type: 'settings', sub: null, idx: 0 };
      render();
      return;
    }
    if (key === 'CATALOG') {
      S.overlay = { type: 'catalog', path: [], idx: 0 };
      render();
      return;
    }
    if (key === 'TOOLS') {
      S.overlay = { type: 'tools', idx: 0 };
      render();
      return;
    }
    if (key === 'VARIABLE') {
      S.overlay = { type: 'variable', idx: 0 };
      render();
      return;
    }
    if (key === 'FUNCTION') {
      S.overlay = { type: 'function', idx: 0 };
      render();
      return;
    }
    if (key === 'FORMAT') {
      if (S.app === 'basen' || S.hasResult) {
        S.overlay = { type: 'format', idx: 0 };
        render();
      }
      return;
    }

    // Overlay navigation
    if (S.overlay) {
      handleOverlayKey(key);
      return;
    }

    // HOME Grid navigation
    if (S.screen === 'home') {
      const n = CW.HOME_APPS.length;
      if (key === 'RIGHT') S.homeIdx = Math.min(n - 1, S.homeIdx + 1);
      else if (key === 'LEFT') S.homeIdx = Math.max(0, S.homeIdx - 1);
      else if (key === 'DOWN') S.homeIdx = Math.min(n - 1, S.homeIdx + 3);
      else if (key === 'UP') S.homeIdx = Math.max(0, S.homeIdx - 3);
      else if (key === 'PGDN') S.homeIdx = Math.min(n - 1, S.homeIdx + 6);
      else if (key === 'PGUP') S.homeIdx = Math.max(0, S.homeIdx - 6);
      else if (key === 'OK' || key === 'EXE') { openApp(CW.HOME_APPS[S.homeIdx].id); return; }
      else if (key === 'BACK' || key === 'AC') { S.screen = 'app'; }
      render();
      return;
    }

    // Interactive non-expression apps
    if (!isExprApp()) {
      if (handleSpecialAppKey(key, sh)) { render(); return; }
    }

    // Cancel editTarget on BACK
    if (S.editTarget && key === 'BACK') {
      S.editTarget = null;
      S.expr = AST.makeBox();
      S.cursor = { path: [], index: 0 };
      render();
      return;
    }

    // ENG Notation live ◄ / ► exponent shift right after FORMAT > ENG
    if (S._justEvaluated && S.lastFormatMode === 'eng' && S.lastEngExp !== null && (key === 'LEFT' || key === 'RIGHT')) {
      S.lastEngExp += (key === 'LEFT' ? 3 : -3);
      applyResultFormat('eng', S.lastEngExp);
      return;
    }

    // Handle expression keys (Calculate / Complex / Base-N / Matrix calc / Vector calc / Function edit)
    if (key === 'AC') {
      S.expr = AST.makeBox();
      S.cursor = { path: [], index: 0 };
      S.hasResult = false;
      S.lastResultHtml = '';
      S.lastResultText = '';
      S.lastResultChip = '';
      S.lastEngExp = null;
      S.historyIdx = -1;
      S._justEvaluated = false;
      render();
      return;
    }
    if (key === 'BACK') {
      if (S.lastFormatMode) {
        S.lastFormatMode = null; S.lastEngExp = null;
        applyResultFormat(null, null);
      }
      return;
    }
    if (key === 'DEL') { S._justEvaluated = false; AST.deleteLeft(S.expr, S.cursor); render(); return; }
    if (key === 'LEFT') { S._justEvaluated = false; AST.moveLeft(S.expr, S.cursor); render(); return; }
    if (key === 'RIGHT') { S._justEvaluated = false; AST.moveRight(S.expr, S.cursor); render(); return; }
    if (key === 'UP') {
      if (!AST.moveVertical(S.expr, S.cursor, -1) && S.history.length > 0 && !S.editTarget) {
        if (S.historyIdx < S.history.length - 1) {
          S.historyIdx++;
          const h = S.history[S.history.length - 1 - S.historyIdx];
          S.expr = AST.cloneAST(h.exprBox);
          S.cursor = { path: [], index: S.expr.items.length };
          const fmt = h.mode === 'basen'
            ? { html: M.escHtml(BN.format(h.resultVal, S.baseN)), text: BN.format(h.resultVal, S.baseN), chip: '' }
            : M.formatResult(h.resultVal, S.settings);
          S.lastResultVal = h.resultVal;
          S.lastResultHtml = fmt.html;
          S.lastResultText = fmt.text;
          S.hasResult = true;
        }
      }
      render(); return;
    }
    if (key === 'DOWN') {
      if (!AST.moveVertical(S.expr, S.cursor, 1) && S.historyIdx >= 0 && !S.editTarget) {
        S.historyIdx--;
        if (S.historyIdx < 0) {
          S.expr = AST.makeBox(); S.cursor = { path: [], index: 0 }; S.hasResult = false;
        } else {
          const h = S.history[S.history.length - 1 - S.historyIdx];
          S.expr = AST.cloneAST(h.exprBox);
          S.cursor = { path: [], index: S.expr.items.length };
          const fmt = M.formatResult(h.resultVal, S.settings);
          S.lastResultVal = h.resultVal;
          S.lastResultHtml = fmt.html; S.lastResultText = fmt.text; S.hasResult = true;
        }
      }
      render(); return;
    }

    if (key === 'EXE' || key === 'OK') {
      executeExpression(sh ? 'decimal' : null);
      S._justEvaluated = true;
      return;
    }

    // Map shifted & unshifted physical keys to exact fx-991CW functions
    if (sh) {
      if (key === 'FRAC') insertNode('mixedfrac');
      else if (key === 'SQRT') insertNode('nthroot');
      else if (key === 'POW') { insertNode('sup'); AST.insertAt(S.expr, S.cursor, AST.tok('−', 'op')); AST.insertAt(S.expr, S.cursor, AST.tok('1')); AST.moveRight(S.expr, S.cursor); }
      else if (key === 'SQR') insertToken('log(', 'fn');
      else if (key === 'LOG_BASE') insertToken('ln(', 'fn');
      else if (key === 'SIN') insertToken('sin⁻¹(', 'fn');
      else if (key === 'COS') insertToken('cos⁻¹(', 'fn');
      else if (key === 'TAN') insertToken('tan⁻¹(', 'fn');
      else if (key === 'LPAREN') insertToken('=', 'op');
      else if (key === 'RPAREN') insertToken(',', 'op');
      else if (key === '7') insertToken('π', 'var');
      else if (key === '8') insertToken('e', 'var');
      else if (key === '9') insertToken('i', 'var');
      else if (key === '4') insertToken('A', 'var');
      else if (key === '5') insertToken('B', 'var');
      else if (key === '6') insertToken('C', 'var');
      else if (key === '1') insertToken('D', 'var');
      else if (key === '2') insertToken('E', 'var');
      else if (key === '3') insertToken('F', 'var');
      else if (key === '0') insertToken('x', 'var');
      else if (key === 'DOT') insertToken('y', 'var');
      else if (key === 'EXP') insertToken('z', 'var');
      else if (key === 'ADD') insertToken('°', 'op');
      else if (key === 'SUB') insertToken('−', 'op');
      render(); return;
    }

    // Primary unshifted keys
    if (/^[0-9]$/.test(key)) insertToken(key, '');
    else if (key === 'DOT') insertToken('.', '');
    else if (key === 'ADD') insertToken('+', 'op');
    else if (key === 'SUB') insertToken('−', 'op');
    else if (key === 'MUL') insertToken('×', 'op');
    else if (key === 'DIV') insertToken('÷', 'op');
    else if (key === 'LPAREN') insertToken('(', '');
    else if (key === 'RPAREN') insertToken(')', '');
    else if (key === 'ANS') insertToken('Ans', 'fn');
    else if (key === 'VAR_X') insertToken('x', 'var');
    else if (key === 'FRAC') insertNode('frac');
    else if (key === 'SQRT') insertNode('sqrt');
    else if (key === 'POW') insertNode('sup');
    else if (key === 'SQR') {
      insertNode('sup');
      AST.insertAt(S.expr, S.cursor, AST.tok('2'));
      AST.moveRight(S.expr, S.cursor);
    }
    else if (key === 'LOG_BASE') insertNode('logbase');
    else if (key === 'SIN') insertToken('sin(', 'fn');
    else if (key === 'COS') insertToken('cos(', 'fn');
    else if (key === 'TAN') insertToken('tan(', 'fn');
    else if (key === 'EXP') { insertToken('×10', 'pow10'); insertNode('sup'); }
    else if (key.startsWith('RAW:')) insertToken(key.slice(4), 'op');
    else if (key.startsWith('FN:')) insertToken(key.slice(3), 'fn');
    else if (key.startsWith('VAR:')) insertToken(key.slice(4), 'var');
    render();
  }

  // ==================== OVERLAY KEY HANDLER ====================
  function handleOverlayKey(key) {
    const ov = S.overlay;
    if (ov.type === 'settings' && ov.sub === 'contrast') {
      if (key === 'LEFT') S.settings.contrast = Math.max(1, S.settings.contrast - 1);
      else if (key === 'RIGHT') S.settings.contrast = Math.min(9, S.settings.contrast + 1);
      else if (key === 'OK' || key === 'EXE' || key === 'BACK') { ov.sub = 'system'; ov.idx = 0; saveState(); }
      else if (key === 'AC') S.overlay = null;
      render(); return;
    }

    const menu = getOverlayMenuItems();
    const n = menu.items.length;
    if (key === 'UP') ov.idx = (ov.idx - 1 + n) % n;
    else if (key === 'DOWN') ov.idx = (ov.idx + 1) % n;
    else if (key === 'PGUP') ov.idx = Math.max(0, ov.idx - 4);
    else if (key === 'PGDN') ov.idx = Math.min(n - 1, ov.idx + 4);
    else if (key === 'AC') { S.overlay = null; }
    else if (key === 'BACK') {
      if (ov.type === 'catalog' && ov.path.length > 0) { ov.path.pop(); ov.idx = 0; }
      else if (ov.type === 'settings' && ov.sub) {
        ov.sub = (ov.sub === 'fixsci') ? 'numfmt' : (ov.sub === 'opt' || ov.sub === 'numfmt' ? 'calc' : null);
        ov.idx = 0;
      } else if (ov.type === 'varAction') { S.overlay = { type: 'variable', idx: 0 }; }
      else if (ov.type === 'funcAction') { S.overlay = { type: 'function', idx: 0 }; }
      else { S.overlay = null; }
    } else if (key === 'OK' || key === 'EXE') {
      const it = menu.items[ov.idx || 0];
      if (!it) return;
      executeOverlaySelect(it);
    }
    render();
  }

  function executeOverlaySelect(it) {
    const ov = S.overlay;
    if (ov.type === 'settings') {
      const a = it.action;
      if (a.sub) {
        S.overlay = { type: 'settings', sub: a.sub, key: a.key, opts: a.opts, prefix: a.prefix, idx: 0 };
      } else if (a.set) {
        S.settings[a.set] = a.val;
        updateSoundIcons();
        saveState();
        if (S.hasResult && S.lastResultVal !== null && S.app !== 'basen') applyResultFormat(S.lastFormatMode, S.lastEngExp);
        S.overlay = null;
      } else if (a.reset) {
        if (a.reset === 'settings') S.settings = Object.assign({}, CW.DEFAULT_SETTINGS);
        else if (a.reset === 'vars') S.vars = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, x: 0, y: 0, z: 0 };
        else if (a.reset === 'all') { localStorage.removeItem(STORAGE_KEY); S = freshState(); }
        updateSoundIcons();
        saveState();
        S.overlay = null;
        showToast('Reset complete');
      }
      return;
    }

    if (ov.type === 'catalog') {
      const raw = it._raw;
      if (raw.children || raw.items) {
        ov.path.push(it._idx);
        ov.idx = 0;
        return;
      }
      const act = raw.action;
      S.overlay = null;
      if (act.type === 'tok') {
        insertToken(act.val, act.cls || '');
      } else if (act.type === 'node') {
        insertNode(act.kind);
      } else if (act.type === 'pow10') {
        insertToken('×10', 'pow10'); insertNode('sup');
      } else if (act.type === 'powe') {
        insertToken('e', 'var'); insertNode('sup');
      } else if (act.type === 'format') {
        applyResultFormat(act.fmt);
      } else if (act.type === 'statAction') {
        runStatCalc(act.cmd);
      } else if (act.type === 'statVar') {
        const s = M.compute1Var(S.statUI.rows);
        if (s && Number.isFinite(s[act.key])) {
          openApp('calculate');
          insertToken(String(M.roundSig(s[act.key], 10)));
        }
      } else if (act.type === 'sheetInsert') {
        S.sheetUI.editing = true;
        S.sheetUI.editBuf = (S.sheetUI.editBuf || '=') + act.val;
      }
      return;
    }

    if (ov.type === 'format') {
      const a = it.action;
      S.overlay = null;
      if (a.setBase) {
        S.baseN = a.setBase;
        if (S.hasResult) {
          S.lastResultText = BN.format(S.ansBaseN, S.baseN);
          S.lastResultHtml = M.escHtml(S.lastResultText);
        }
        saveState();
      } else if (a.fmt) {
        applyResultFormat(a.fmt);
      }
      return;
    }

    if (ov.type === 'variable') {
      S.overlay = { type: 'varAction', varName: it.varName, idx: 0 };
      return;
    }
    if (ov.type === 'varAction') {
      const name = ov.varName;
      S.overlay = null;
      if (it.action === 'store') {
        S.vars[name] = S.hasResult ? S.lastResultVal : 0;
        saveState();
        showToast(`Stored in ${name}`);
      } else if (it.action === 'recall') {
        insertToken(name, 'var');
      } else if (it.action === 'clear') {
        S.vars[name] = 0;
        saveState();
      }
      return;
    }

    if (ov.type === 'function') {
      S.overlay = { type: 'funcAction', fnKey: it.fnKey, idx: 0 };
      return;
    }
    if (ov.type === 'funcAction') {
      const fnKey = ov.fnKey;
      S.overlay = null;
      if (it.action === 'define') {
        S.editTarget = { kind: 'func', key: fnKey, returnTo: 'calc' };
        S.expr = S.funcs[fnKey] ? AST.cloneAST(S.funcs[fnKey]) : AST.makeBox();
        S.cursor = { path: [], index: S.expr.items.length };
      } else {
        insertToken(fnKey + '(', 'fn');
      }
      return;
    }

    if (ov.type === 'tools') {
      const a = it.action;
      S.overlay = null;
      if (a.editMat) {
        S.matUI.editName = a.editMat;
        const cur = S.mats[a.editMat];
        S.matUI.dimRows = cur ? cur.rows : 2;
        S.matUI.dimCols = cur ? cur.cols : 2;
        S.matUI.dimSel = 0;
        S.matUI.sub = 'dim';
      } else if (a.editVct) {
        S.vctUI.editName = a.editVct;
        S.vctUI.row = (S.vcts[a.editVct] && S.vcts[a.editVct].dim === 2) ? 0 : 1;
        S.vctUI.sub = 'dim';
      } else if (a.tableEdit) {
        S.editTarget = { kind: 'func', key: a.tableEdit, returnTo: 'table' };
        const txt = a.tableEdit === 'f' ? S.tableUI.fText : S.tableUI.gText;
        S.expr = txt ? AST.parseStringToBox(txt) : AST.makeBox();
        S.cursor = { path: [], index: S.expr.items.length };
      } else if (a.tableRange) {
        S.tableUI.sub = 'range'; S.tableUI.rangeSel = 0; S.tableUI.editing = false;
      } else if (a.statSub) { S.statUI.sub = a.statSub; }
      else if (a.toggleFreq) { S.statUI.freqOn = !S.statUI.freqOn; S.statUI.selCol = 0; }
      else if (a.statCalc) { runStatCalc(a.statCalc); }
      else if (a.statClear) { S.statUI.rows = [{ x: '', y: '', f: '1' }]; S.statUI.selRow = 0; }
      else if (a.sheetFill) {
        const k = APPS.cellKey(S.sheetUI.col, S.sheetUI.row);
        const base = S.sheetUI.cells[k] || '';
        for (let r = S.sheetUI.row + 1; r < Math.min(APPS.SHEET_ROWS, S.sheetUI.row + 5); r++) {
          S.sheetUI.cells[APPS.cellKey(S.sheetUI.col, r)] = APPS.shiftFormula(base, r - S.sheetUI.row, 0);
        }
        saveState();
      } else if (a.sheetInsert) {
        S.sheetUI.cells[APPS.cellKey(S.sheetUI.col, S.sheetUI.row)] = a.sheetInsert;
        saveState();
      } else if (a.sheetClear) { S.sheetUI.cells = {}; saveState(); }
      else if (a.eqnMenu) { S.eqn.sub = 'menu'; }
      else if (a.solverEdit) {
        S.editTarget = { kind: 'solverEq' };
        S.expr = AST.parseStringToBox(S.eqn.solverEqText);
        S.cursor = { path: [], index: S.expr.items.length };
      } else if (a.copy) { copyCurrentResult(); }
      else if (a.clearHist) { S.history = []; S.historyIdx = -1; saveState(); showToast('History cleared'); }
      else if (a.recallLast && S.history.length) {
        S.expr = AST.cloneAST(S.history[S.history.length - 1].exprBox);
        S.cursor = { path: [], index: S.expr.items.length };
      }
    }
  }

  function runStatCalc(kind) {
    if (kind === '1var' || kind === 'results') {
      S.statUI.last1Var = M.compute1Var(S.statUI.rows);
      S.statUI.sub = 'results';
      S.statUI.resIdx = 0;
    } else {
      const m = S.statUI.mode === '1var' ? 'linear' : S.statUI.mode;
      S.statUI.lastReg = M.computeRegression(S.statUI.rows, m);
      S.statUI.sub = 'reg';
      S.statUI.resIdx = 0;
    }
  }

  // ==================== SPECIAL APP KEY HANDLERS ====================
  function editBufKey(obj, key, allowEq = false) {
    if (/^[0-9]$/.test(key)) { obj.editing = true; obj.editBuf += key; return true; }
    if (key === 'DOT') { obj.editing = true; obj.editBuf += '.'; return true; }
    if (key === 'SUB') { obj.editing = true; obj.editBuf += obj.editBuf === '' || allowEq ? '-' : '-'; return true; }
    if (key === 'DEL') {
      if (obj.editing) { obj.editBuf = obj.editBuf.slice(0, -1); }
      return true;
    }
    if (key === 'AC') { obj.editing = false; obj.editBuf = ''; return true; }
    if (allowEq) {
      if (key === 'ADD') { obj.editing = true; obj.editBuf += '+'; return true; }
      if (key === 'MUL') { obj.editing = true; obj.editBuf += '*'; return true; }
      if (key === 'DIV') { obj.editing = true; obj.editBuf += '/'; return true; }
      if (key === 'LPAREN') { obj.editing = true; obj.editBuf += '('; return true; }
      if (key === 'RPAREN') { obj.editing = true; obj.editBuf += ')'; return true; }
      if (key.startsWith('RAW:')) { obj.editing = true; obj.editBuf += key.slice(4); return true; }
    }
    return false;
  }

  function handleSpecialAppKey(key, sh) {
    // EQUATION
    if (S.app === 'equation') {
      const eq = S.eqn;
      if (eq.sub === 'menu') {
        if (key === 'UP') eq.menuIdx = (eq.menuIdx + 2) % 3;
        else if (key === 'DOWN') eq.menuIdx = (eq.menuIdx + 1) % 3;
        else if (key === 'OK' || key === 'EXE') {
          if (eq.menuIdx === 0) { eq.sub = 'simul_dim'; eq.menuIdx = 0; }
          else if (eq.menuIdx === 1) { eq.sub = 'poly_deg'; eq.menuIdx = 0; }
          else {
            S.editTarget = { kind: 'solverEq' };
            S.expr = AST.parseStringToBox(eq.solverEqText);
            S.cursor = { path: [], index: S.expr.items.length };
          }
        }
        return true;
      }
      if (eq.sub === 'simul_dim') {
        if (key === 'UP') eq.menuIdx = (eq.menuIdx + 2) % 3;
        else if (key === 'DOWN') eq.menuIdx = (eq.menuIdx + 1) % 3;
        else if (key === 'BACK') eq.sub = 'menu';
        else if (key === 'OK' || key === 'EXE') {
          eq.dim = eq.menuIdx + 2;
          eq.coeffs = new Array(eq.dim * (eq.dim + 1)).fill(0);
          eq.selIdx = 0; eq.editing = false; eq.editBuf = '';
          eq.sub = 'simul_edit';
        }
        return true;
      }
      if (eq.sub === 'poly_deg') {
        if (key === 'UP') eq.menuIdx = (eq.menuIdx + 2) % 3;
        else if (key === 'DOWN') eq.menuIdx = (eq.menuIdx + 1) % 3;
        else if (key === 'BACK') eq.sub = 'menu';
        else if (key === 'OK' || key === 'EXE') {
          eq.dim = eq.menuIdx + 2;
          eq.coeffs = new Array(eq.dim + 1).fill(0);
          eq.coeffs[0] = 1;
          eq.selIdx = 0; eq.editing = false; eq.editBuf = '';
          eq.sub = 'poly_edit';
        }
        return true;
      }
      if (eq.sub === 'simul_edit' || eq.sub === 'poly_edit') {
        if (editBufKey(eq, key)) return true;
        if (key === 'BACK') { eq.editing = false; eq.sub = 'menu'; return true; }
        if (key === 'UP') { eq.editing = false; eq.selIdx = (eq.selIdx - 1 + eq.coeffs.length) % eq.coeffs.length; return true; }
        if (key === 'DOWN') { eq.editing = false; eq.selIdx = (eq.selIdx + 1) % eq.coeffs.length; return true; }
        if (key === 'OK' || key === 'EXE') {
          if (eq.editing) {
            const v = parseFloat(eq.editBuf);
            eq.coeffs[eq.selIdx] = Number.isFinite(v) ? v : 0;
            eq.editing = false; eq.editBuf = '';
            if (eq.selIdx < eq.coeffs.length - 1) { eq.selIdx++; return true; }
          }
          if (eq.sub === 'simul_edit') {
            const n = eq.dim, A = [], b = [];
            for (let r = 0; r < n; r++) {
              A.push(eq.coeffs.slice(r * (n + 1), r * (n + 1) + n));
              b.push(eq.coeffs[r * (n + 1) + n]);
            }
            const sol = M.solveLinearSystem(A, b);
            const names = ['x', 'y', 'z', 't'];
            if (sol.status === 'unique') {
              eq.resLines = sol.values.map((val, i) => {
                const f = M.formatResult(val, S.settings);
                return { label: names[i] + ' =', html: f.html, text: f.text };
              });
            } else {
              eq.resLines = [{ label: 'Result', html: sol.status === 'none' ? 'No Solution' : 'Infinite Solutions', text: sol.status }];
            }
            eq.resIdx = 0; eq.sub = 'simul_res';
          } else {
            const { roots, vertex } = M.solvePolynomial(eq.coeffs);
            eq.resLines = roots.map((z, i) => {
              const f = M.formatResult(z, S.settings);
              return { label: `x${i + 1} =`, html: f.html, text: f.text };
            });
            if (vertex) {
              eq.resLines.push({ label: `${vertex.kind} x =`, html: M.formatResult(vertex.x, S.settings).html, text: String(vertex.x) });
              eq.resLines.push({ label: `${vertex.kind} y =`, html: M.formatResult(vertex.y, S.settings).html, text: String(vertex.y) });
            }
            eq.resIdx = 0; eq.sub = 'poly_res';
          }
        }
        return true;
      }
      if (eq.sub === 'simul_res' || eq.sub === 'poly_res') {
        if (key === 'UP') eq.resIdx = (eq.resIdx - 1 + eq.resLines.length) % eq.resLines.length;
        else if (key === 'DOWN') eq.resIdx = (eq.resIdx + 1) % eq.resLines.length;
        else if (key === 'BACK' || key === 'EXE' || key === 'OK') eq.sub = eq.sub === 'simul_res' ? 'simul_edit' : 'poly_edit';
        return true;
      }
      if (eq.sub === 'solver_vars') {
        const vs = eq.solverVars || ['x'];
        if (editBufKey(eq, key)) return true;
        if (key === 'UP') { eq.editing = false; eq.selIdx = (eq.selIdx - 1 + vs.length) % vs.length; return true; }
        if (key === 'DOWN') { eq.editing = false; eq.selIdx = (eq.selIdx + 1) % vs.length; return true; }
        if (key === 'BACK') { eq.sub = 'menu'; return true; }
        if (key === 'OK' || key === 'EXE') {
          const target = vs[eq.selIdx];
          if (eq.editing) {
            const v = parseFloat(eq.editBuf);
            if (Number.isFinite(v)) S.vars[target] = v;
            eq.editing = false; eq.editBuf = '';
            return true;
          }
          try {
            const [lhs, rhs] = eq.solverEqText.split('=');
            const lBox = AST.parseStringToBox(lhs || '0');
            const rBox = AST.parseStringToBox(rhs || '0');
            const gFn = (xv) => {
              const vv = Object.assign({}, S.vars);
              vv[target] = xv;
              const lv = C.re(AST.evaluateBox(lBox, { mode: 'calculate', settings: S.settings, vars: vv }));
              const rv = C.re(AST.evaluateBox(rBox, { mode: 'calculate', settings: S.settings, vars: vv }));
              return lv - rv;
            };
            const sol = M.solveEquation(gFn, Number(S.vars[target] || 1));
            S.vars[target] = sol.x;
            eq.solverRes = { target, x: sol.x, residual: sol.residual };
            eq.sub = 'solver_res';
            saveState();
          } catch (e) { showError(e); }
        }
        return true;
      }
      if (eq.sub === 'solver_res') {
        if (key === 'BACK' || key === 'OK' || key === 'EXE') eq.sub = 'solver_vars';
        return true;
      }
    }

    // INEQUALITY
    if (S.app === 'inequality') {
      const iq = S.ineq;
      if (iq.sub === 'deg') {
        if (key === 'UP') iq.menuIdx = (iq.menuIdx + 2) % 3;
        else if (key === 'DOWN') iq.menuIdx = (iq.menuIdx + 1) % 3;
        else if (key === 'OK' || key === 'EXE') { iq.deg = iq.menuIdx + 2; iq.menuIdx = 0; iq.sub = 'op'; }
        return true;
      }
      if (iq.sub === 'op') {
        const ops = ['>', '<', '>=', '<='];
        if (key === 'UP') iq.menuIdx = (iq.menuIdx + 3) % 4;
        else if (key === 'DOWN') iq.menuIdx = (iq.menuIdx + 1) % 4;
        else if (key === 'BACK') iq.sub = 'deg';
        else if (key === 'OK' || key === 'EXE') {
          iq.op = ops[iq.menuIdx];
          iq.coeffs = new Array(iq.deg + 1).fill(0);
          iq.coeffs[0] = 1;
          iq.selIdx = 0; iq.editing = false; iq.editBuf = ''; iq.sub = 'edit';
        }
        return true;
      }
      if (iq.sub === 'edit') {
        if (editBufKey(iq, key)) return true;
        if (key === 'BACK') { iq.sub = 'op'; return true; }
        if (key === 'UP') { iq.editing = false; iq.selIdx = (iq.selIdx - 1 + iq.coeffs.length) % iq.coeffs.length; return true; }
        if (key === 'DOWN') { iq.editing = false; iq.selIdx = (iq.selIdx + 1) % iq.coeffs.length; return true; }
        if (key === 'OK' || key === 'EXE') {
          if (iq.editing) {
            const v = parseFloat(iq.editBuf);
            iq.coeffs[iq.selIdx] = Number.isFinite(v) ? v : 0;
            iq.editing = false; iq.editBuf = '';
            if (iq.selIdx < iq.coeffs.length - 1) { iq.selIdx++; return true; }
          }
          iq.resText = M.solveInequality(iq.coeffs, iq.op);
          iq.sub = 'res';
        }
        return true;
      }
      if (iq.sub === 'res') { if (key === 'BACK' || key === 'OK' || key === 'EXE') iq.sub = 'edit'; return true; }
    }

    // MATRIX EDIT / DIM / RES
    if (S.app === 'matrix') {
      const m = S.matUI;
      if (m.sub === 'dim') {
        if (key === 'UP') m.dimSel = (m.dimSel + 2) % 3;
        else if (key === 'DOWN') m.dimSel = (m.dimSel + 1) % 3;
        else if (key === 'LEFT') {
          if (m.dimSel === 0) m.dimRows = Math.max(1, m.dimRows - 1);
          if (m.dimSel === 1) m.dimCols = Math.max(1, m.dimCols - 1);
        } else if (key === 'RIGHT') {
          if (m.dimSel === 0) m.dimRows = Math.min(4, m.dimRows + 1);
          if (m.dimSel === 1) m.dimCols = Math.min(4, m.dimCols + 1);
        } else if (key === 'BACK') m.sub = 'calc';
        else if (key === 'OK' || key === 'EXE') {
          S.mats[m.editName] = MAT.make(m.dimRows, m.dimCols);
          m.row = 0; m.col = 0; m.editing = false; m.editBuf = ''; m.sub = 'edit';
        }
        return true;
      }
      if (m.sub === 'edit') {
        const mat = S.mats[m.editName];
        if (editBufKey(m, key)) return true;
        if (key === 'UP') { m.editing = false; m.row = (m.row - 1 + mat.rows) % mat.rows; return true; }
        if (key === 'DOWN') { m.editing = false; m.row = (m.row + 1) % mat.rows; return true; }
        if (key === 'LEFT') { m.editing = false; m.col = (m.col - 1 + mat.cols) % mat.cols; return true; }
        if (key === 'RIGHT') { m.editing = false; m.col = (m.col + 1) % mat.cols; return true; }
        if (key === 'OK' || key === 'EXE') {
          if (m.editing) {
            const v = parseFloat(m.editBuf);
            mat.d[m.row][m.col] = Number.isFinite(v) ? v : 0;
            m.editing = false; m.editBuf = '';
            if (m.col < mat.cols - 1) m.col++;
            else if (m.row < mat.rows - 1) { m.row++; m.col = 0; }
            saveState();
          } else { m.sub = 'calc'; }
        } else if (key === 'BACK' || key === 'AC') m.sub = 'calc';
        return true;
      }
      if (m.sub === 'res') {
        const mat = m.resMat;
        if (key === 'UP') m.row = Math.max(0, m.row - 1);
        else if (key === 'DOWN') m.row = Math.min(mat.rows - 1, m.row + 1);
        else if (key === 'LEFT') m.col = Math.max(0, m.col - 1);
        else if (key === 'RIGHT') m.col = Math.min(mat.cols - 1, m.col + 1);
        else if (key === 'BACK' || key === 'AC' || key === 'OK' || key === 'EXE') m.sub = 'calc';
        return true;
      }
    }

    // VECTOR EDIT / DIM / RES
    if (S.app === 'vector') {
      const v = S.vctUI;
      if (v.sub === 'dim') {
        if (key === 'UP' || key === 'DOWN') v.row = v.row === 0 ? 1 : 0;
        else if (key === 'BACK') v.sub = 'calc';
        else if (key === 'OK' || key === 'EXE') {
          S.vcts[v.editName] = VCT.make(v.row === 0 ? 2 : 3);
          v.row = 0; v.editing = false; v.editBuf = ''; v.sub = 'edit';
        }
        return true;
      }
      if (v.sub === 'edit') {
        const vc = S.vcts[v.editName];
        if (editBufKey(v, key)) return true;
        if (key === 'UP') { v.editing = false; v.row = (v.row - 1 + vc.dim) % vc.dim; return true; }
        if (key === 'DOWN') { v.editing = false; v.row = (v.row + 1) % vc.dim; return true; }
        if (key === 'OK' || key === 'EXE') {
          if (v.editing) {
            const val = parseFloat(v.editBuf);
            vc.d[v.row] = Number.isFinite(val) ? val : 0;
            v.editing = false; v.editBuf = '';
            if (v.row < vc.dim - 1) v.row++;
            saveState();
          } else v.sub = 'calc';
        } else if (key === 'BACK' || key === 'AC') v.sub = 'calc';
        return true;
      }
      if (v.sub === 'res') {
        const vc = v.resVct;
        if (key === 'UP') v.row = Math.max(0, v.row - 1);
        else if (key === 'DOWN') v.row = Math.min(vc.dim - 1, v.row + 1);
        else if (key === 'BACK' || key === 'AC' || key === 'OK' || key === 'EXE') v.sub = 'calc';
        return true;
      }
    }

    // TABLE
    if (S.app === 'table') {
      const t = S.tableUI;
      if (t.sub === 'range') {
        const keys = ['start', 'end', 'step'];
        if (editBufKey(t, key)) return true;
        if (key === 'UP') { t.editing = false; t.rangeSel = (t.rangeSel + 2) % 3; return true; }
        if (key === 'DOWN') { t.editing = false; t.rangeSel = (t.rangeSel + 1) % 3; return true; }
        if (key === 'BACK') { t.sub = 'view'; return true; }
        if (key === 'OK' || key === 'EXE') {
          if (t.editing) {
            const val = parseFloat(t.editBuf);
            if (Number.isFinite(val)) t[keys[t.rangeSel]] = val;
            t.editing = false; t.editBuf = '';
            saveState();
          } else { t.sub = 'view'; t.selRow = 0; }
        }
        return true;
      }
      const rows = getTableRows();
      if (key === 'UP') t.selRow = Math.max(0, t.selRow - 1);
      else if (key === 'DOWN') t.selRow = Math.min(Math.max(0, rows.length - 1), t.selRow + 1);
      else if (key === 'PGUP') t.selRow = Math.max(0, t.selRow - 3);
      else if (key === 'PGDN') t.selRow = Math.min(Math.max(0, rows.length - 1), t.selRow + 3);
      return true;
    }

    // STATISTICS
    if (S.app === 'statistics') {
      const st = S.statUI;
      const modes = ['1var', 'linear', 'quad', 'log', 'eexp', 'abexp', 'pwr', 'inv'];
      if (st.sub === 'menu') {
        if (key === 'UP') st.menuIdx = (st.menuIdx - 1 + modes.length) % modes.length;
        else if (key === 'DOWN') st.menuIdx = (st.menuIdx + 1) % modes.length;
        else if (key === 'OK' || key === 'EXE') { st.mode = modes[st.menuIdx]; st.sub = 'data'; st.selRow = 0; st.selCol = 0; }
        return true;
      }
      if (st.sub === 'results' || st.sub === 'reg') {
        const max = st.sub === 'results' ? 12 : 4;
        if (key === 'UP') st.resIdx = Math.max(0, st.resIdx - 1);
        else if (key === 'DOWN') st.resIdx = Math.min(max, st.resIdx + 1);
        else if (key === 'BACK' || key === 'OK' || key === 'EXE') st.sub = 'data';
        return true;
      }
      const cols = st.mode === '1var' ? (st.freqOn ? ['x', 'f'] : ['x']) : (st.freqOn ? ['x', 'y', 'f'] : ['x', 'y']);
      if (editBufKey(st, key)) return true;
      if (key === 'UP') { st.editing = false; st.selRow = Math.max(0, st.selRow - 1); return true; }
      if (key === 'DOWN') { st.editing = false; st.selRow = Math.min(st.rows.length - 1, st.selRow + 1); return true; }
      if (key === 'LEFT') { st.editing = false; st.selCol = Math.max(0, st.selCol - 1); return true; }
      if (key === 'RIGHT') { st.editing = false; st.selCol = Math.min(cols.length - 1, st.selCol + 1); return true; }
      if (key === 'BACK') { st.sub = 'menu'; return true; }
      if (key === 'OK' || key === 'EXE') {
        if (st.editing) {
          st.rows[st.selRow][cols[st.selCol]] = st.editBuf;
          st.editing = false; st.editBuf = '';
          if (st.selRow === st.rows.length - 1) st.rows.push({ x: '', y: '', f: '1' });
          st.selRow++;
          saveState();
        } else {
          runStatCalc(st.mode === '1var' ? '1var' : 'reg');
        }
      }
      return true;
    }

    // DISTRIBUTION
    if (S.app === 'distribution') {
      const d = S.distUI;
      const kinds = ['normPD', 'normCD', 'invNorm', 'binPD', 'binCD', 'poisPD', 'poisCD'];
      if (d.sub === 'menu') {
        if (key === 'UP') d.menuIdx = (d.menuIdx - 1 + kinds.length) % kinds.length;
        else if (key === 'DOWN') d.menuIdx = (d.menuIdx + 1) % kinds.length;
        else if (key === 'OK' || key === 'EXE') { d.kind = kinds[d.menuIdx]; d.selIdx = 0; d.editing = false; d.sub = 'form'; }
        return true;
      }
      if (d.sub === 'res') { if (key === 'BACK' || key === 'OK' || key === 'EXE') d.sub = 'form'; return true; }
      const fields = getDistFields(d.kind);
      const cur = fields[d.selIdx];
      if (cur.key === 'tail' && (key === 'LEFT' || key === 'RIGHT')) {
        const tails = ['Left', 'Central', 'Right'];
        d.params.tail = tails[(tails.indexOf(d.params.tail) + (key === 'RIGHT' ? 1 : 2)) % 3];
        return true;
      }
      if (cur.key !== 'tail' && editBufKey(d, key)) return true;
      if (key === 'UP') { d.editing = false; d.selIdx = (d.selIdx - 1 + fields.length) % fields.length; return true; }
      if (key === 'DOWN') { d.editing = false; d.selIdx = (d.selIdx + 1) % fields.length; return true; }
      if (key === 'BACK') { d.sub = 'menu'; return true; }
      if (key === 'OK' || key === 'EXE') {
        if (d.editing) { d.params[cur.key] = d.editBuf; d.editing = false; d.editBuf = ''; if (d.selIdx < fields.length - 1) { d.selIdx++; return true; } }
        try {
          const p = d.params;
          let r;
          if (d.kind === 'normPD') r = M.dist.normalPD(Number(p.x), Number(p.sigma), Number(p.mu));
          else if (d.kind === 'normCD') r = M.dist.normalCD(Number(p.lo), Number(p.hi), Number(p.sigma), Number(p.mu));
          else if (d.kind === 'invNorm') r = M.dist.invNormal(Number(p.area), Number(p.sigma), Number(p.mu), p.tail);
          else if (d.kind === 'binPD') r = M.dist.binomialPD(Number(p.x), Number(p.N), Number(p.p));
          else if (d.kind === 'binCD') r = M.dist.binomialCD(Number(p.x), Number(p.N), Number(p.p));
          else if (d.kind === 'poisPD') r = M.dist.poissonPD(Number(p.x), Number(p.lam));
          else r = M.dist.poissonCD(Number(p.x), Number(p.lam));
          d.resLabel = d.kind;
          d.resText = typeof r === 'object' ? `${M.formatDecimalPlain(r.low, S.settings)} ~ ${M.formatDecimalPlain(r.high, S.settings)}` : M.formatDecimalPlain(r, S.settings);
          d.sub = 'res';
        } catch (e) { showError(e); }
      }
      return true;
    }

    // SPREADSHEET
    if (S.app === 'spreadsheet') {
      const shUI = S.sheetUI;
      if (editBufKey(shUI, key, true)) return true;
      if (sh && key === 'LPAREN') { shUI.editing = true; shUI.editBuf += '='; return true; }
      if (key === 'UP') { shUI.editing = false; shUI.row = Math.max(0, shUI.row - 1); return true; }
      if (key === 'DOWN') { shUI.editing = false; shUI.row = Math.min(APPS.SHEET_ROWS - 1, shUI.row + 1); return true; }
      if (key === 'LEFT') { shUI.editing = false; shUI.col = Math.max(0, shUI.col - 1); return true; }
      if (key === 'RIGHT') { shUI.editing = false; shUI.col = Math.min(APPS.COLS.length - 1, shUI.col + 1); return true; }
      if (key === 'OK' || key === 'EXE') {
        if (shUI.editing) {
          shUI.cells[APPS.cellKey(shUI.col, shUI.row)] = shUI.editBuf;
          shUI.editing = false; shUI.editBuf = '';
          shUI.row = Math.min(APPS.SHEET_ROWS - 1, shUI.row + 1);
          saveState();
        } else {
          shUI.editing = true;
          shUI.editBuf = shUI.cells[APPS.cellKey(shUI.col, shUI.row)] || '';
        }
      }
      return true;
    }

    // RATIO
    if (S.app === 'ratio') {
      const rt = S.ratioUI;
      if (rt.sub === 'menu') {
        if (key === 'UP' || key === 'DOWN') rt.menuIdx = rt.menuIdx === 0 ? 1 : 0;
        else if (key === 'OK' || key === 'EXE') { rt.mode = rt.menuIdx === 0 ? 'ABXD' : 'ABCX'; rt.selIdx = 0; rt.editing = false; rt.sub = 'form'; }
        return true;
      }
      if (rt.sub === 'res') { if (key === 'BACK' || key === 'OK' || key === 'EXE') rt.sub = 'form'; return true; }
      const keys = rt.mode === 'ABXD' ? ['A', 'B', 'D'] : ['A', 'B', 'C'];
      if (editBufKey(rt, key)) return true;
      if (key === 'UP') { rt.editing = false; rt.selIdx = (rt.selIdx + 2) % 3; return true; }
      if (key === 'DOWN') { rt.editing = false; rt.selIdx = (rt.selIdx + 1) % 3; return true; }
      if (key === 'BACK') { rt.sub = 'menu'; return true; }
      if (key === 'OK' || key === 'EXE') {
        if (rt.editing) { rt.vals[keys[rt.selIdx]] = rt.editBuf; rt.editing = false; rt.editBuf = ''; if (rt.selIdx < 2) { rt.selIdx++; return true; } }
        const A = Number(rt.vals.A), B = Number(rt.vals.B), Cv = Number(rt.vals.C), D = Number(rt.vals.D);
        try {
          let x;
          if (rt.mode === 'ABXD') { if (B === 0) throw new CW.CalcError('Math ERROR'); x = (A * D) / B; }
          else { if (A === 0) throw new CW.CalcError('Math ERROR'); x = (B * Cv) / A; }
          rt.resVal = M.formatResult(x, S.settings).text;
          rt.sub = 'res';
        } catch (e) { showError(e); }
      }
      return true;
    }

    // MATH BOX
    if (S.app === 'mathbox') {
      const mb = S.mathBoxUI;
      if (mb.sub === 'menu') {
        if (key === 'UP' || key === 'DOWN') mb.menuIdx = mb.menuIdx === 0 ? 1 : 0;
        else if (key === 'OK' || key === 'EXE') { mb.sub = mb.menuIdx === 0 ? 'dice' : 'coin'; }
        return true;
      }
      if (key === 'BACK') { mb.sub = 'menu'; return true; }
      if (key === 'AC') { mb.trials = 0; mb.counts = {}; mb.heads = 0; mb.tails = 0; mb.lastRoll = '-'; mb.lastCoin = '-'; return true; }
      if (key === 'OK' || key === 'EXE') {
        mb.trials++;
        if (mb.sub === 'dice') {
          const r = 1 + Math.floor(Math.random() * 6);
          mb.lastRoll = r;
          mb.counts[r] = (mb.counts[r] || 0) + 1;
        } else {
          if (Math.random() < 0.5) { mb.lastCoin = 'HEADS'; mb.heads++; }
          else { mb.lastCoin = 'TAILS'; mb.tails++; }
        }
      }
      return true;
    }
    return false;
  }

  // ==================== COPY / PASTE / INPUT WIRING ====================
  function copyCurrentResult() {
    const txt = S.lastResultText || AST.boxToText(S.expr);
    if (!txt) return;
    const clean = txt.replace(/−/g, '-');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clean).then(() => showToast('Copied: ' + clean)).catch(() => showToast('Copy failed'));
    } else {
      showToast('Copied: ' + clean);
    }
  }

  function flashButton(key) {
    const btn = document.querySelector(`.kbtn[data-key="${key}"]`);
    if (!btn) return;
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 100);
  }

  // True physical press-and-hold / release lifecycle for keypad buttons
  let activePointerBtn = null;
  let activePointerKey = null;

  function releasePointerBtn() {
    if (!activePointerBtn) return;
    const btn = activePointerBtn;
    const key = activePointerKey;
    activePointerBtn = null;
    activePointerKey = null;
    btn.classList.remove('pressed');
    CW.audio.up(S.settings.clickSound, key);
  }

  $('keypad').addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('.kbtn[data-key]');
    if (!btn) return;
    e.preventDefault();
    if (activePointerBtn) releasePointerBtn();
    const key = btn.dataset.key;
    activePointerBtn = btn;
    activePointerKey = key;
    btn.classList.add('pressed');
    CW.audio.down(S.settings.clickSound, key);
    handleKey(key, true);
  });
  window.addEventListener('pointerup', releasePointerBtn);
  window.addEventListener('pointercancel', releasePointerBtn);

  // Direct mouse click on LCD items (HOME icons & Menu rows)
  elLcdBody.addEventListener('pointerdown', (e) => {
    const homeCell = e.target.closest('.home-cell[data-home-idx]');
    if (homeCell) {
      e.preventDefault();
      const idx = parseInt(homeCell.dataset.homeIdx, 10);
      S.homeIdx = idx;
      openApp(CW.HOME_APPS[idx].id);
      return;
    }
    const menuItem = e.target.closest('.lcd-menu-item[data-menu-idx]');
    if (menuItem && S.overlay) {
      e.preventDefault();
      const idx = parseInt(menuItem.dataset.menuIdx, 10);
      S.overlay.idx = idx;
      handleOverlayKey('OK');
    }
  });

  const heldKeys = new Map();

  function mapKeyboardEvent(e) {
    const k = e.key;
    if (k === 'F1') return 'HOME';
    if (k === 'F2') return 'CATALOG';
    if (k === 'F3') return 'TOOLS';
    if (k === 'F4') return 'FORMAT';
    if (k === 'F5') return 'VARIABLE';
    if (k === 'F6') return 'FUNCTION';
    if (k === 'F7') return 'SETTINGS';
    if (k === 'F8') return 'SHIFT';
    if (k === 'Enter') return 'EXE';
    if (k === 'Escape') return 'BACK';
    if (k === 'Backspace') return 'DEL';
    if (k === 'Delete') return 'AC';
    if (k === 'ArrowUp') return 'UP';
    if (k === 'ArrowDown') return 'DOWN';
    if (k === 'ArrowLeft') return 'LEFT';
    if (k === 'ArrowRight') return 'RIGHT';
    if (k === 'PageUp') return 'PGUP';
    if (k === 'PageDown') return 'PGDN';
    if (/^[0-9]$/.test(k)) return k;
    if (k === '.') return 'DOT';
    if (k === '+') return 'ADD';
    if (k === '-') return 'SUB';
    if (k === '*') return 'MUL';
    if (k === '/') return 'DIV';
    if (k === '^') return 'POW';
    if (k === '(') return 'LPAREN';
    if (k === ')') return 'RPAREN';
    if (k === '=') {
      if (S.editTarget && S.editTarget.kind === 'solverEq') return 'RAW:=';
      if (S.app === 'spreadsheet') return 'RAW:=';
      return 'EXE';
    }
    if (k === '<' || k === '@') return 'RAW:∠';
    if (k === ',') return 'RAW:,';
    if (k === '!') return 'RAW:!';
    if (k === '%') return 'RAW:%';
    if (S.app === 'basen' && S.baseN === 16 && /^[a-fA-F]$/.test(k)) return 'VAR:' + k.toUpperCase();
    if (S.app === 'spreadsheet' && /^[a-zA-Z:]$/.test(k)) return 'RAW:' + k;
    if (k === 'p') return 'VAR:π';
    if (k === 'i') return 'VAR:i';
    if (k === 'e') return 'VAR:e';
    if (k === 'x') return 'VAR_X';
    if (k === 'y') return 'VAR:y';
    if (k === 'z') return 'VAR:z';
    if (k === 's') return 'SIN';
    if (k === 'c') return 'COS';
    if (k === 't') return 'TAN';
    if (k === 'l') return 'FN:ln(';
    if (k === 'L') return 'FN:log(';
    if (k === 'r') return 'SQRT';
    return null;
  }

  // Physical PC Keyboard Support (context-aware, true press/release acoustics!)
  document.addEventListener('keydown', (e) => {
    const helpOpen = !$('help-modal').hidden;
    if (helpOpen) {
      if (e.key === 'Escape' || e.key === '?') { $('help-modal').hidden = true; e.preventDefault(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') { copyCurrentResult(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(txt => {
          const s = txt.trim();
          if (s) {
            const parsed = AST.parseStringToBox(s);
            parsed.items.forEach(it => AST.insertAt(S.expr, S.cursor, it, false));
            render();
          }
        }).catch(() => {});
      }
      return;
    }
    if (e.key === '?') { $('help-modal').hidden = false; e.preventDefault(); return; }

    const mapped = mapKeyboardEvent(e);
    if (!mapped) return;
    e.preventDefault();

    const isRepeatable = mapped === 'DEL' || mapped === 'UP' || mapped === 'DOWN' || mapped === 'LEFT' || mapped === 'RIGHT';
    if (e.repeat && !isRepeatable) return;

    if (e.key === 'Enter' && e.shiftKey) S.shifted = true;
    const btn = !mapped.includes(':') ? document.querySelector(`.kbtn[data-key="${mapped}"]`) : null;
    if (btn) btn.classList.add('pressed');
    if (!e.repeat) heldKeys.set(e.code || e.key, { mapped, btn });
    CW.audio.down(S.settings.clickSound, mapped);
    handleKey(mapped, true);
  });

  document.addEventListener('keyup', (e) => {
    const entry = heldKeys.get(e.code || e.key);
    if (!entry) return;
    heldKeys.delete(e.code || e.key);
    if (entry.btn) entry.btn.classList.remove('pressed');
    CW.audio.up(S.settings.clickSound, entry.mapped);
  });

  // Utility Strip
  $('util-copy').addEventListener('click', copyCurrentResult);
  $('util-sound').addEventListener('click', () => {
    S.settings.clickSound = SOUNDS[(SOUNDS.indexOf(S.settings.clickSound) + 1) % SOUNDS.length];
    updateSoundIcons();
    fit();
    saveState();
    CW.audio.down(S.settings.clickSound, '5'); // let them hear the new level
  });
  $('util-view').addEventListener('click', () => {
    const list = VIEWS.filter(v => v !== 'Wide' || !isTall());
    S.settings.view = list[(list.indexOf(currentView()) + 1) % list.length];
    saveState();
    updateScale();
  });
  $('util-help').addEventListener('click', () => { $('help-modal').hidden = false; });
  $('help-close').addEventListener('click', () => { $('help-modal').hidden = true; });
  $('help-modal').addEventListener('click', (e) => { if (e.target === $('help-modal')) $('help-modal').hidden = true; });

  window.addEventListener('resize', updateScale);
  $('keypad').addEventListener('contextmenu', e => e.preventDefault()); // no menu on a long press

  // Inject PWA manifest & register Service Worker only on http(s) to avoid file:// CORS errors
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    const ml = document.createElement('link');
    ml.rel = 'manifest';
    ml.href = 'manifest.webmanifest';
    document.head.appendChild(ml);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  // Expose safe handle for verification/debugging
  CW.getState = () => S;
  CW.handleKey = handleKey;

  // Init
  loadState();
  updateSoundIcons();
  updateScale();
  render();
})(typeof window !== 'undefined' ? window : globalThis);
