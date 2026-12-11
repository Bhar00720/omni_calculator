/* Omni Calculator — Corelume Studio Engine (100% Client-Side, Zero eval/Function) */
(function () {
  'use strict';

  // =========================================================================
  // 1. Studio Core Utilities: Toast, SFX, Theme, Modals, Mode Switching
  // =========================================================================
  let audioCtx = null;
  let sfxEnabled = false;
  try {
    sfxEnabled = localStorage.getItem('corelume-sfx') === 'true';
  } catch (e) {
    sfxEnabled = false;
  }

  function triggerClickSynth(ctx, freq) {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.85, now);
    master.connect(ctx.destination);

    // Layer 1: Tactile mechanical body thock (pitch sweep)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(freq * 1.35, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(110, freq * 0.45), now + 0.042);
    bodyGain.gain.setValueAtTime(0.001, now);
    bodyGain.gain.linearRampToValueAtTime(0.45, now + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(master);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.052);

    // Layer 2: Crisp high-frequency switch snap transient
    const snapOsc = ctx.createOscillator();
    const snapFilter = ctx.createBiquadFilter();
    const snapGain = ctx.createGain();
    snapOsc.type = 'square';
    snapOsc.frequency.setValueAtTime(freq * 3.0, now);
    snapOsc.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 0.018);
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2200, now);
    snapFilter.Q.setValueAtTime(1.2, now);
    snapGain.gain.setValueAtTime(0.001, now);
    snapGain.gain.linearRampToValueAtTime(0.28, now + 0.0015);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    snapOsc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(master);
    snapOsc.start(now);
    snapOsc.stop(now + 0.025);
  }

  function playClick(freq = 540) {
    if (!sfxEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().then(() => triggerClickSynth(audioCtx, freq)).catch(() => {});
      } else {
        triggerClickSynth(audioCtx, freq);
      }
    } catch (e) {
      // Ignore audio failures
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2200);
  }

  function copyText(text, label = 'Copied') {
    if (!navigator.clipboard) {
      showToast('Clipboard unavailable');
      return;
    }
    navigator.clipboard.writeText(String(text)).then(
      () => showToast(label + ': ' + String(text).slice(0, 36)),
      () => showToast('Copy failed')
    );
  }

  function formatNumber(n, maxDecimals = 10) {
    if (!Number.isFinite(n)) return 'Error';
    const snapped = Math.abs(n) < 1e-12 ? 0 : n;
    const cleaned = parseFloat(snapped.toPrecision(12));
    if (Math.abs(cleaned) >= 1e12 || (Math.abs(cleaned) > 0 && Math.abs(cleaned) < 1e-7)) {
      return cleaned.toExponential(6).replace(/\.?0+e/, 'e');
    }
    const factor = Math.pow(10, maxDecimals);
    const rounded = Math.round(cleaned * factor) / factor;
    return String(rounded);
  }

  function formatMoney(n, currency = '$', decimals = 2) {
    if (!Number.isFinite(n)) return currency + '0';
    return (
      currency +
      n.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    );
  }

  function initStudioChrome() {
    const themeBtn = document.getElementById('btn-theme-toggle');
    const sfxBtn = document.getElementById('btn-sfx-toggle');
    const shortcutsBtn = document.getElementById('btn-shortcuts');
    const shortcutsModal = document.getElementById('shortcuts-modal');
    const shortcutsClose = document.getElementById('shortcuts-modal-close');

    function applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      try {
        localStorage.setItem('corelume-theme', theme);
      } catch (e) {}
      if (themeBtn) {
        themeBtn.innerHTML =
          theme === 'dark'
            ? '<i class="fa-solid fa-sun"></i>'
            : '<i class="fa-solid fa-moon"></i>';
      }
    }

    function toggleTheme() {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
      playClick(620);
    }

    applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

    function syncSfxUi() {
      if (!sfxBtn) return;
      sfxBtn.classList.toggle('sfx-on', sfxEnabled);
      sfxBtn.setAttribute('aria-pressed', String(sfxEnabled));
      sfxBtn.innerHTML = sfxEnabled
        ? '<i class="fa-solid fa-volume-high"></i><span>SFX</span>'
        : '<i class="fa-solid fa-volume-xmark"></i><span>SFX</span>';
    }
    syncSfxUi();

    if (sfxBtn) {
      sfxBtn.addEventListener('click', () => {
        sfxEnabled = !sfxEnabled;
        try {
          localStorage.setItem('corelume-sfx', String(sfxEnabled));
        } catch (e) {}
        syncSfxUi();
        if (sfxEnabled) {
          playClick(600);
          setTimeout(() => playClick(840), 55);
        }
        showToast(sfxEnabled ? 'Tactile SFX Enabled' : 'Tactile SFX Muted');
      });
    }

    // Legal Modal
    const legalModal = document.getElementById('legal-modal');
    const legalClose = document.getElementById('legal-modal-close');
    const legalTabs = ['about', 'privacy', 'terms', 'contact'];

    function openLegalTab(name) {
      if (!legalModal) return;
      legalTabs.forEach((t) => {
        const btn = document.getElementById('tab-' + t);
        const content = document.getElementById('content-' + t);
        if (btn && content) {
          const active = t === name;
          btn.classList.toggle('active', active);
          content.hidden = !active;
        }
      });
      legalModal.hidden = false;
    }

    legalTabs.forEach((t) => {
      const btn = document.getElementById('tab-' + t);
      if (btn) btn.addEventListener('click', () => openLegalTab(t));
    });

    document.querySelectorAll('.open-legal-modal').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openLegalTab(link.getAttribute('data-tab') || 'about');
      });
    });

    if (legalClose && legalModal) {
      legalClose.addEventListener('click', () => {
        legalModal.hidden = true;
      });
      legalModal.addEventListener('click', (e) => {
        if (e.target === legalModal) legalModal.hidden = true;
      });
    }

    // Shortcuts Modal
    if (shortcutsBtn && shortcutsModal) {
      shortcutsBtn.addEventListener('click', () => {
        playClick(580);
        shortcutsModal.hidden = false;
      });
    }
    if (shortcutsClose && shortcutsModal) {
      shortcutsClose.addEventListener('click', () => {
        shortcutsModal.hidden = true;
      });
    }
    if (shortcutsModal) {
      shortcutsModal.addEventListener('click', (e) => {
        if (e.target === shortcutsModal) shortcutsModal.hidden = true;
      });
    }

    // Mode Switching
    const modeTabs = Array.from(document.querySelectorAll('.mode-tab'));
    const modeSections = Array.from(document.querySelectorAll('.calc-section'));

    function switchMode(mode) {
      modeTabs.forEach((tab) => {
        tab.classList.toggle('active', tab.getAttribute('data-mode') === mode);
      });
      modeSections.forEach((sec) => {
        sec.classList.toggle('active', sec.id === 'mode-' + mode);
      });
      playClick(500);
    }

    modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => switchMode(tab.getAttribute('data-mode')));
    });

    return { toggleTheme, switchMode, modeTabs, shortcutsModal, legalModal };
  }

  // =========================================================================
  // 2. Safe Recursive-Descent Math Expression Parser (ZERO eval / Function)
  // =========================================================================
  const FUNCTIONS = new Set([
    'sin',
    'cos',
    'tan',
    'asin',
    'acos',
    'atan',
    'ln',
    'log',
    'sqrt',
    'cbrt',
    'abs',
  ]);

  function factorial(n) {
    if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
      throw new Error('Factorial requires a non-negative integer');
    }
    if (n > 170) throw new Error('Overflow');
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  }

  function tokenizeMath(raw) {
    const expr = raw
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt')
      .replace(/∛/g, 'cbrt');

    const tokens = [];
    let i = 0;

    while (i < expr.length) {
      const ch = expr[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Number literal (including scientific notation like 1e-5)
      if (/[0-9.]/.test(ch)) {
        let numStr = '';
        let hasDot = false;
        while (i < expr.length && (/[0-9]/.test(expr[i]) || (expr[i] === '.' && !hasDot))) {
          if (expr[i] === '.') hasDot = true;
          numStr += expr[i++];
        }
        if (
          i < expr.length &&
          (expr[i] === 'e' || expr[i] === 'E') &&
          (/[0-9]/.test(expr[i + 1]) ||
            ((expr[i + 1] === '+' || expr[i + 1] === '-') && /[0-9]/.test(expr[i + 2])))
        ) {
          numStr += expr[i++];
          if (expr[i] === '+' || expr[i] === '-') numStr += expr[i++];
          while (i < expr.length && /[0-9]/.test(expr[i])) numStr += expr[i++];
        }
        const val = Number(numStr);
        if (Number.isNaN(val)) throw new Error('Invalid number');
        tokens.push({ type: 'num', value: val });
        continue;
      }

      // Identifier (function, constant, or variable)
      if (/[a-zA-Z_]/.test(ch)) {
        let id = '';
        while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
          id += expr[i++];
        }
        tokens.push({ type: 'id', value: id });
        continue;
      }

      if ('+-*/^%!()'.includes(ch)) {
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }

      throw new Error('Unexpected character: ' + ch);
    }

    // Insert implicit multiplication where mathematically unambiguous
    const out = [];
    for (let j = 0; j < tokens.length; j++) {
      const cur = tokens[j];
      const prev = out[out.length - 1];
      if (prev) {
        const prevIsVal =
          prev.type === 'num' ||
          (prev.type === 'op' && (prev.value === ')' || prev.value === '!' || prev.value === '%')) ||
          (prev.type === 'id' && !FUNCTIONS.has(prev.value.toLowerCase()));
        const curStartsVal =
          cur.type === 'num' ||
          cur.type === 'id' ||
          (cur.type === 'op' && cur.value === '(');
        if (prevIsVal && curStartsVal) {
          out.push({ type: 'op', value: '*' });
        }
      }
      out.push(cur);
    }
    return out;
  }

  function evaluateExpression(rawExpr, options = {}) {
    const angleMode = options.angleMode || 'DEG';
    const vars = options.vars || {};
    const tokens = tokenizeMath(rawExpr);
    if (!tokens.length) throw new Error('Empty expression');

    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];

    function toRad(x) {
      return angleMode === 'DEG' ? (x * Math.PI) / 180 : x;
    }

    function fromRad(x) {
      return angleMode === 'DEG' ? (x * 180) / Math.PI : x;
    }

    function applyFunc(name, arg) {
      switch (name) {
        case 'sin':
          return Math.sin(toRad(arg));
        case 'cos':
          return Math.cos(toRad(arg));
        case 'tan': {
          const rad = toRad(arg);
          if (Math.abs(Math.cos(rad)) < 1e-12) throw new Error('Undefined tan');
          return Math.tan(rad);
        }
        case 'asin':
          if (arg < -1 || arg > 1) throw new Error('Domain error');
          return fromRad(Math.asin(arg));
        case 'acos':
          if (arg < -1 || arg > 1) throw new Error('Domain error');
          return fromRad(Math.acos(arg));
        case 'atan':
          return fromRad(Math.atan(arg));
        case 'ln':
          if (arg <= 0) throw new Error('Domain error');
          return Math.log(arg);
        case 'log':
          if (arg <= 0) throw new Error('Domain error');
          return Math.log10(arg);
        case 'sqrt':
          if (arg < 0) throw new Error('Domain error');
          return Math.sqrt(arg);
        case 'cbrt':
          return Math.cbrt(arg);
        case 'abs':
          return Math.abs(arg);
        default:
          throw new Error('Unknown function: ' + name);
      }
    }

    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parsePower();
        if (op === '/') {
          if (right === 0) throw new Error('Divide by zero');
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parsePower() {
      const base = parseUnary();
      if (peek() && peek().type === 'op' && peek().value === '^') {
        consume();
        const exp = parsePower();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parseUnary() {
      if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const val = parseUnary();
        return op === '-' ? -val : val;
      }
      return parsePostfix();
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === 'op' && (peek().value === '!' || peek().value === '%')) {
        const op = consume().value;
        val = op === '!' ? factorial(val) : val / 100;
      }
      return val;
    }

    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error('Unexpected end of expression');

      if (t.type === 'num') {
        consume();
        return t.value;
      }

      if (t.type === 'op' && t.value === '(') {
        consume();
        const val = parseExpr();
        if (!peek() || peek().type !== 'op' || peek().value !== ')') {
          throw new Error('Missing closing parenthesis');
        }
        consume();
        return val;
      }

      if (t.type === 'id') {
        consume();
        const lower = t.value.toLowerCase();
        if (FUNCTIONS.has(lower)) {
          if (!peek() || peek().type !== 'op' || peek().value !== '(') {
            throw new Error('Expected "(" after ' + lower);
          }
          consume();
          const arg = parseExpr();
          if (!peek() || peek().type !== 'op' || peek().value !== ')') {
            throw new Error('Missing ")" after ' + lower);
          }
          consume();
          return applyFunc(lower, arg);
        }
        if (lower === 'pi') return Math.PI;
        if (lower === 'e') return Math.E;
        if (Object.prototype.hasOwnProperty.call(vars, t.value)) return vars[t.value];
        if (Object.prototype.hasOwnProperty.call(vars, lower)) return vars[lower];
        throw new Error('Unknown symbol: ' + t.value);
      }

      throw new Error('Unexpected token');
    }

    const result = parseExpr();
    if (pos !== tokens.length) throw new Error('Unexpected trailing input');
    if (!Number.isFinite(result)) throw new Error('Result undefined');
    return Math.abs(result) < 1e-12 ? 0 : result;
  }

  // =========================================================================
  // 3. Module 1: Braun-Inspired Dual Standard / Scientific Calculator & Tape
  // =========================================================================
  function initStandardCalculator() {
    const btnStd = document.getElementById('btn-mode-std');
    const btnSci = document.getElementById('btn-mode-sci');
    const sciKeypad = document.getElementById('sci-keypad');
    const btnAngle = document.getElementById('btn-angle-toggle');
    const lcdMode = document.getElementById('lcd-mode-badge');
    const lcdAngle = document.getElementById('lcd-angle-badge');
    const lcdMem = document.getElementById('lcd-mem-badge');
    const lcdExpr = document.getElementById('calc-expr');
    const lcdDisplay = document.getElementById('calc-display');
    const lcdPreview = document.getElementById('calc-preview');
    const tapeList = document.getElementById('tape-list');
    const btnTapeCopy = document.getElementById('btn-tape-copy');
    const btnTapeExport = document.getElementById('btn-tape-export');
    const btnTapeClear = document.getElementById('btn-tape-clear');

    let isSci = false;
    let angleMode = 'DEG';
    let memory = 0;
    let expr = '';
    let lastAns = 0;
    let justEvaluated = false;
    let tape = [];

    try {
      const saved = JSON.parse(localStorage.getItem('corelume-calc-tape') || '[]');
      if (Array.isArray(saved)) tape = saved;
    } catch (e) {
      tape = [];
    }

    function saveTape() {
      try {
        localStorage.setItem('corelume-calc-tape', JSON.stringify(tape.slice(0, 60)));
      } catch (e) {}
    }

    function renderTape() {
      if (!tapeList) return;
      tapeList.innerHTML = '';
      if (!tape.length) {
        const empty = document.createElement('div');
        empty.className = 'tape-empty';
        empty.textContent = 'No calculations yet. Press = to record on the paper tape.';
        tapeList.appendChild(empty);
        return;
      }

      tape.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'tape-item';

        const main = document.createElement('div');
        main.className = 'tape-main';
        main.title = 'Click to reuse ' + item.result;

        const exprSpan = document.createElement('span');
        exprSpan.className = 'tape-expr';
        exprSpan.textContent = item.expr + ' =';

        const resSpan = document.createElement('span');
        resSpan.className = 'tape-res';
        resSpan.textContent = item.result;

        main.appendChild(exprSpan);
        main.appendChild(resSpan);
        main.addEventListener('click', () => {
          expr = String(item.result);
          justEvaluated = false;
          updateLcd();
          playClick(600);
          showToast('Reused: ' + item.result);
        });

        const note = document.createElement('input');
        note.type = 'text';
        note.className = 'tape-note-input';
        note.placeholder = 'Add optional note...';
        note.value = item.note || '';
        note.addEventListener('input', () => {
          tape[idx].note = note.value;
          saveTape();
        });

        row.appendChild(main);
        row.appendChild(note);
        tapeList.appendChild(row);
      });
    }

    function updateLcd() {
      lcdMode.textContent = isSci ? 'SCI' : 'STD';
      lcdAngle.textContent = angleMode;
      lcdMem.textContent = 'MEM: ' + formatNumber(memory, 6);
      lcdMem.style.opacity = memory !== 0 ? '1' : '0.55';

      lcdDisplay.textContent = expr || '0';
      if (!justEvaluated) lcdExpr.textContent = '';

      if (!expr) {
        lcdPreview.textContent = '';
        return;
      }
      try {
        const val = evaluateExpression(expr, { angleMode, vars: { ans: lastAns } });
        const formatted = formatNumber(val);
        lcdPreview.textContent = formatted !== expr ? '= ' + formatted : '';
      } catch (e) {
        lcdPreview.textContent = '';
      }
    }

    function appendToken(token) {
      const startsOp = ['+', '-', '×', '÷', '*', '/', '^', '%', '!', ')'].includes(token);
      if (justEvaluated) {
        if (startsOp) {
          expr = String(lastAns) + token;
        } else {
          expr = token;
        }
        justEvaluated = false;
      } else {
        if (expr === '0' && /^[0-9]$/.test(token)) {
          expr = token;
        } else {
          expr += token;
        }
      }
      updateLcd();
    }

    function deleteLast() {
      if (justEvaluated) {
        expr = '';
        lcdExpr.textContent = '';
        justEvaluated = false;
        updateLcd();
        return;
      }
      const fnMatch = expr.match(/(asin\(|acos\(|atan\(|sqrt\(|cbrt\(|sin\(|cos\(|tan\(|log\(|ln\()$/);
      if (fnMatch) {
        expr = expr.slice(0, -fnMatch[0].length);
      } else {
        expr = expr.slice(0, -1);
      }
      updateLcd();
    }

    function negateCurrent() {
      if (!expr) return;
      try {
        const val = evaluateExpression(expr, { angleMode, vars: { ans: lastAns } });
        expr = formatNumber(-val);
        justEvaluated = false;
        updateLcd();
      } catch (e) {
        if (expr.startsWith('-(') && expr.endsWith(')')) {
          expr = expr.slice(2, -1);
        } else {
          expr = '-(' + expr + ')';
        }
        updateLcd();
      }
    }

    function evaluateAndRecord() {
      if (!expr) return;
      try {
        const val = evaluateExpression(expr, { angleMode, vars: { ans: lastAns } });
        const formatted = formatNumber(val);
        lcdExpr.textContent = expr + ' =';
        tape.unshift({ expr, result: formatted, note: '' });
        if (tape.length > 60) tape.pop();
        saveTape();
        renderTape();
        lastAns = val;
        expr = formatted;
        justEvaluated = true;
        lcdDisplay.textContent = formatted;
        lcdPreview.textContent = '';
        playClick(700);
      } catch (err) {
        lcdPreview.textContent = err.message || 'Syntax Error';
        playClick(260);
      }
    }

    function clearAll() {
      expr = '';
      lcdExpr.textContent = '';
      justEvaluated = false;
      updateLcd();
    }

    // Bind STD / SCI & Angle toggles
    btnStd.addEventListener('click', () => {
      isSci = false;
      btnStd.classList.add('active');
      btnSci.classList.remove('active');
      sciKeypad.hidden = true;
      updateLcd();
      playClick(520);
    });

    btnSci.addEventListener('click', () => {
      isSci = true;
      btnSci.classList.add('active');
      btnStd.classList.remove('active');
      sciKeypad.hidden = false;
      updateLcd();
      playClick(580);
    });

    btnAngle.addEventListener('click', () => {
      angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
      btnAngle.textContent = angleMode;
      updateLcd();
      playClick(560);
    });

    // Memory keys
    document.querySelectorAll('[data-mem]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const op = btn.getAttribute('data-mem');
        let cur = lastAns;
        if (expr) {
          try {
            cur = evaluateExpression(expr, { angleMode, vars: { ans: lastAns } });
          } catch (e) {
            cur = lastAns;
          }
        }
        if (op === 'MC') memory = 0;
        if (op === 'MR') {
          expr = formatNumber(memory);
          justEvaluated = false;
        }
        if (op === 'M+') memory += cur;
        if (op === 'M-') memory -= cur;
        updateLcd();
        playClick(540);
      });
    });

    // Keypad clicks
    document.querySelectorAll('#mode-standard .calc-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ins = btn.getAttribute('data-insert');
        const act = btn.getAttribute('data-action');
        playClick(act === 'equals' ? 700 : 520);
        if (ins !== null) appendToken(ins);
        else if (act === 'clear') clearAll();
        else if (act === 'delete') deleteLast();
        else if (act === 'negate') negateCurrent();
        else if (act === 'equals') evaluateAndRecord();
      });
    });

    // Tape actions
    btnTapeCopy.addEventListener('click', () => {
      if (!tape.length) return showToast('Paper tape is empty');
      const txt = tape
        .map((t) => `${t.expr} = ${t.result}${t.note ? '  # ' + t.note : ''}`)
        .join('\n');
      copyText(txt, 'Tape copied');
      playClick(600);
    });

    btnTapeExport.addEventListener('click', () => {
      if (!tape.length) return showToast('Paper tape is empty');
      const txt = tape
        .map((t) => `${t.expr} = ${t.result}${t.note ? '  # ' + t.note : ''}`)
        .join('\n');
      const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'corelume-calc-tape.txt';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported corelume-calc-tape.txt');
      playClick(620);
    });

    btnTapeClear.addEventListener('click', () => {
      tape = [];
      saveTape();
      renderTape();
      showToast('Paper tape cleared');
      playClick(420);
    });

    function flashKey(dataKey) {
      const btn = document.querySelector(`#mode-standard .calc-key[data-key="${CSS.escape(dataKey)}"]`);
      if (!btn) return;
      btn.classList.add('key-flash');
      setTimeout(() => btn.classList.remove('key-flash'), 140);
    }

    function handleKeydown(key) {
      if (/^[0-9.]$/.test(key)) {
        appendToken(key);
        flashKey(key);
        playClick(520);
        return true;
      }
      if (key === '+' || key === '-' || key === '(' || key === ')' || key === '^' || key === '%' || key === '!') {
        appendToken(key);
        flashKey(key);
        playClick(540);
        return true;
      }
      if (key === '*') {
        appendToken('×');
        flashKey('*');
        playClick(540);
        return true;
      }
      if (key === '/') {
        appendToken('÷');
        flashKey('/');
        playClick(540);
        return true;
      }
      if (key === 'Enter' || key === '=') {
        evaluateAndRecord();
        flashKey('Enter');
        return true;
      }
      if (key === 'Backspace') {
        deleteLast();
        flashKey('Backspace');
        playClick(460);
        return true;
      }
      if (key === 'Escape') {
        clearAll();
        flashKey('Escape');
        playClick(420);
        return true;
      }
      return false;
    }

    renderTape();
    updateLcd();
    return { handleKeydown };
  }

  // =========================================================================
  // 4. Shared Unit Conversion Table (used by Unit Converter & CalcPad)
  // =========================================================================
  const UNIT_CATEGORIES = {
    length: {
      base: 'm',
      units: {
        mm: { label: 'Millimeter (mm)', factor: 0.001 },
        cm: { label: 'Centimeter (cm)', factor: 0.01 },
        m: { label: 'Meter (m)', factor: 1 },
        km: { label: 'Kilometer (km)', factor: 1000 },
        in: { label: 'Inch (in)', factor: 0.0254 },
        ft: { label: 'Foot (ft)', factor: 0.3048 },
        yd: { label: 'Yard (yd)', factor: 0.9144 },
        mi: { label: 'Mile (mi)', factor: 1609.344 },
      },
    },
    weight: {
      base: 'kg',
      units: {
        mg: { label: 'Milligram (mg)', factor: 0.000001 },
        g: { label: 'Gram (g)', factor: 0.001 },
        kg: { label: 'Kilogram (kg)', factor: 1 },
        t: { label: 'Metric Ton (t)', factor: 1000 },
        oz: { label: 'Ounce (oz)', factor: 0.028349523125 },
        lb: { label: 'Pound (lb)', factor: 0.45359237 },
        st: { label: 'Stone (st)', factor: 6.35029318 },
      },
    },
    temperature: {
      base: 'c',
      units: {
        c: { label: 'Celsius (°C)' },
        f: { label: 'Fahrenheit (°F)' },
        k: { label: 'Kelvin (K)' },
      },
    },
    area: {
      base: 'm2',
      units: {
        mm2: { label: 'Sq Millimeter (mm²)', factor: 0.000001 },
        cm2: { label: 'Sq Centimeter (cm²)', factor: 0.0001 },
        m2: { label: 'Sq Meter (m²)', factor: 1 },
        ha: { label: 'Hectare (ha)', factor: 10000 },
        km2: { label: 'Sq Kilometer (km²)', factor: 1000000 },
        ft2: { label: 'Sq Foot (ft²)', factor: 0.09290304 },
        ac: { label: 'Acre (ac)', factor: 4046.8564224 },
        mi2: { label: 'Sq Mile (mi²)', factor: 2589988.110336 },
      },
    },
    volume: {
      base: 'l',
      units: {
        ml: { label: 'Milliliter (mL)', factor: 0.001 },
        l: { label: 'Liter (L)', factor: 1 },
        m3: { label: 'Cubic Meter (m³)', factor: 1000 },
        tsp: { label: 'US Teaspoon', factor: 0.00492892 },
        tbsp: { label: 'US Tablespoon', factor: 0.0147868 },
        cup: { label: 'US Cup', factor: 0.236588 },
        pt: { label: 'US Pint', factor: 0.473176 },
        gal: { label: 'US Gallon', factor: 3.785411784 },
      },
    },
    speed: {
      base: 'ms',
      units: {
        ms: { label: 'Meters/sec (m/s)', factor: 1 },
        kmh: { label: 'Kilometers/hr (km/h)', factor: 1 / 3.6 },
        mph: { label: 'Miles/hr (mph)', factor: 0.44704 },
        kn: { label: 'Knot (kn)', factor: 0.514444 },
        mach: { label: 'Mach (sea level)', factor: 340.29 },
      },
    },
    data: {
      base: 'b',
      units: {
        b: { label: 'Byte (B)', factor: 1 },
        kb: { label: 'Kilobyte (KB)', factor: 1024 },
        mb: { label: 'Megabyte (MB)', factor: 1048576 },
        gb: { label: 'Gigabyte (GB)', factor: 1073741824 },
        tb: { label: 'Terabyte (TB)', factor: 1099511627776 },
        bit: { label: 'Bit (b)', factor: 0.125 },
      },
    },
    time: {
      base: 's',
      units: {
        ms: { label: 'Millisecond (ms)', factor: 0.001 },
        s: { label: 'Second (s)', factor: 1 },
        min: { label: 'Minute (min)', factor: 60 },
        hr: { label: 'Hour (hr)', factor: 3600 },
        day: { label: 'Day (d)', factor: 86400 },
        wk: { label: 'Week (wk)', factor: 604800 },
        yr: { label: 'Year (365d)', factor: 31536000 },
      },
    },
  };

  function convertUnits(value, cat, fromUnit, toUnit) {
    if (cat === 'temperature') {
      let celsius = value;
      if (fromUnit === 'f') celsius = ((value - 32) * 5) / 9;
      else if (fromUnit === 'k') celsius = value - 273.15;
      if (toUnit === 'c') return celsius;
      if (toUnit === 'f') return (celsius * 9) / 5 + 32;
      if (toUnit === 'k') return celsius + 273.15;
      return celsius;
    }
    const defs = UNIT_CATEGORIES[cat].units;
    const baseVal = value * defs[fromUnit].factor;
    return baseVal / defs[toUnit].factor;
  }

  const UNIT_ALIASES = {
    mm: ['length', 'mm'],
    millimeter: ['length', 'mm'],
    millimeters: ['length', 'mm'],
    cm: ['length', 'cm'],
    centimeter: ['length', 'cm'],
    centimeters: ['length', 'cm'],
    m: ['length', 'm'],
    meter: ['length', 'm'],
    meters: ['length', 'm'],
    km: ['length', 'km'],
    kilometer: ['length', 'km'],
    kilometers: ['length', 'km'],
    in: ['length', 'in'],
    inch: ['length', 'in'],
    inches: ['length', 'in'],
    ft: ['length', 'ft'],
    foot: ['length', 'ft'],
    feet: ['length', 'ft'],
    yd: ['length', 'yd'],
    yard: ['length', 'yd'],
    yards: ['length', 'yd'],
    mi: ['length', 'mi'],
    mile: ['length', 'mi'],
    miles: ['length', 'mi'],
    mg: ['weight', 'mg'],
    g: ['weight', 'g'],
    gram: ['weight', 'g'],
    grams: ['weight', 'g'],
    kg: ['weight', 'kg'],
    kilogram: ['weight', 'kg'],
    kilograms: ['weight', 'kg'],
    oz: ['weight', 'oz'],
    ounce: ['weight', 'oz'],
    ounces: ['weight', 'oz'],
    lb: ['weight', 'lb'],
    lbs: ['weight', 'lb'],
    pound: ['weight', 'lb'],
    pounds: ['weight', 'lb'],
    c: ['temperature', 'c'],
    celsius: ['temperature', 'c'],
    f: ['temperature', 'f'],
    fahrenheit: ['temperature', 'f'],
    k: ['temperature', 'k'],
    kelvin: ['temperature', 'k'],
    ml: ['volume', 'ml'],
    l: ['volume', 'l'],
    liter: ['volume', 'l'],
    liters: ['volume', 'l'],
    gal: ['volume', 'gal'],
    gallon: ['volume', 'gal'],
    gallons: ['volume', 'gal'],
    'm/s': ['speed', 'ms'],
    'km/h': ['speed', 'kmh'],
    kmh: ['speed', 'kmh'],
    mph: ['speed', 'mph'],
    b: ['data', 'b'],
    kb: ['data', 'kb'],
    mb: ['data', 'mb'],
    gb: ['data', 'gb'],
    tb: ['data', 'tb'],
    s: ['time', 's'],
    sec: ['time', 's'],
    seconds: ['time', 's'],
    min: ['time', 'min'],
    mins: ['time', 'min'],
    minute: ['time', 'min'],
    minutes: ['time', 'min'],
    hr: ['time', 'hr'],
    hrs: ['time', 'hr'],
    hour: ['time', 'hr'],
    hours: ['time', 'hr'],
    day: ['time', 'day'],
    days: ['time', 'day'],
  };

  // =========================================================================
  // 5. Module 2: CalcPad Natural-Language Smart Math Scratchpad
  // =========================================================================
  function initCalcPad() {
    const inputEl = document.getElementById('calcpad-input');
    const outputEl = document.getElementById('calcpad-output');
    const totalEl = document.getElementById('calcpad-total');
    const countEl = document.getElementById('calcpad-lines-count');
    const btnCopy = document.getElementById('btn-calcpad-copy');
    const btnClear = document.getElementById('btn-calcpad-clear');

    const PRESETS = {
      invoice:
        '# Freelance Invoice Calculator\nhours = 38\nrate = $115\nsubtotal = hours * rate\ndiscount = 10% of subtotal\nafter_discount = subtotal - discount\ntax = 18% of after_discount\ninvoice_total = after_discount + tax',
      trip:
        '# Road Trip Split\nhotel = 640\nflights = 1120\nmeals = 385\n\n# Group total & per person\ntrip_total = sum\nper_person = trip_total / 4\n\n# Distance conversion\n120 km in miles',
      saas:
        '# SaaS Monthly Metrics\ncustomers = 420\narpu = 29\ngross_mrr = customers * arpu\nchurn = 4.5% of gross_mrr\nnet_mrr = gross_mrr - churn\narr = net_mrr * 12',
    };

    function cleanMathString(str, vars, prevVal) {
      let s = str.trim();
      // Strip currency signs and thousands separators inside digits
      s = s.replace(/[$₹€£]/g, '');
      s = s.replace(/(?<=\d),(?=\d{3}\b)/g, '');
      // Natural-language operators
      s = s.replace(/\bplus\b/gi, '+');
      s = s.replace(/\bminus\b/gi, '-');
      s = s.replace(/\btimes\b/gi, '*');
      s = s.replace(/\bdivided by\b/gi, '/');
      if (prevVal !== null) {
        s = s.replace(/\b(prev|last)\b/gi, String(prevVal));
      }
      // "X% of Y" -> "(X/100)*(Y)"
      s = s.replace(
        /(\d+(?:\.\d+)?)\s*%\s*of\s+([a-zA-Z_][a-zA-Z0-9_]*|\([^)]+\)|\d+(?:\.\d+)?)/gi,
        '(($1/100)*($2))'
      );
      // "base + X%" or "base - X%" -> "(base) * (1 +/- X/100)"
      const addPct = s.match(/^(.+?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*%$/);
      if (addPct) {
        const sign = addPct[2] === '+' ? '+' : '-';
        s = `(${addPct[1]})*(1${sign}(${addPct[3]}/100))`;
      }
      return s;
    }

    function evaluateLine(rawLine, vars, blockNums, allNums, prevVal) {
      const trimmed = rawLine.trim();
      if (!trimmed) return { kind: 'blank', text: '' };
      if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
        return { kind: 'comment', text: '' };
      }

      // Check assignment "name = rhs"
      let assignName = null;
      let exprPart = trimmed;
      const assignMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(.+)$/);
      if (assignMatch) {
        assignName = assignMatch[1];
        exprPart = assignMatch[2].trim();
      }

      // Multi-line aggregate keywords
      const lowerExpr = exprPart.toLowerCase();
      if (lowerExpr === 'sum' || lowerExpr === 'total') {
        const pool = blockNums.length ? blockNums : allNums;
        const val = pool.reduce((a, b) => a + b, 0);
        if (assignName) vars[assignName] = val;
        return { kind: 'num', value: val, display: formatNumber(val) };
      }
      if (lowerExpr === 'avg' || lowerExpr === 'average') {
        const pool = blockNums.length ? blockNums : allNums;
        const val = pool.length ? pool.reduce((a, b) => a + b, 0) / pool.length : 0;
        if (assignName) vars[assignName] = val;
        return { kind: 'num', value: val, display: formatNumber(val) };
      }

      // Inline unit conversion: "<expr> <unitA> in|to <unitB>"
      const convMatch = exprPart.match(/^(.+?)\s+([a-zA-Z/]+)\s+(?:in|to)\s+([a-zA-Z/]+)$/i);
      if (convMatch) {
        const fromAlias = UNIT_ALIASES[convMatch[2].toLowerCase()];
        const toAlias = UNIT_ALIASES[convMatch[3].toLowerCase()];
        if (fromAlias && toAlias && fromAlias[0] === toAlias[0]) {
          try {
            const numExpr = cleanMathString(convMatch[1], vars, prevVal);
            const rawVal = evaluateExpression(numExpr, { vars });
            const converted = convertUnits(rawVal, fromAlias[0], fromAlias[1], toAlias[1]);
            if (assignName) vars[assignName] = converted;
            return {
              kind: 'num',
              value: converted,
              display: formatNumber(converted, 6) + ' ' + toAlias[1],
            };
          } catch (e) {
            return { kind: 'err', text: e.message };
          }
        }
      }

      // Standard expression evaluation
      try {
        const mathStr = cleanMathString(exprPart, vars, prevVal);
        const val = evaluateExpression(mathStr, { vars });
        if (assignName) vars[assignName] = val;
        return { kind: 'num', value: val, display: formatNumber(val) };
      } catch (e) {
        // Ignore pure prose lines quietly
        if (/^[a-zA-Z\s,.'":;-]+$/.test(trimmed) && !assignName) {
          return { kind: 'note', text: '' };
        }
        return { kind: 'err', text: e.message };
      }
    }

    let lastResults = [];

    function evaluatePad() {
      const lines = inputEl.value.split('\n');
      const vars = {};
      const allNums = [];
      let blockNums = [];
      let prevVal = null;
      let evalCount = 0;

      outputEl.innerHTML = '';
      lastResults = [];

      lines.forEach((line) => {
        const res = evaluateLine(line, vars, blockNums, allNums, prevVal);
        const row = document.createElement('div');
        row.className = 'cp-line';

        if (res.kind === 'blank') {
          blockNums = [];
          row.innerHTML = '&nbsp;';
        } else if (res.kind === 'comment' || res.kind === 'note') {
          row.innerHTML = '<span class="cp-dim">—</span>';
        } else if (res.kind === 'err') {
          row.innerHTML = `<span class="cp-err">${res.text}</span>`;
        } else if (res.kind === 'num') {
          allNums.push(res.value);
          blockNums.push(res.value);
          prevVal = res.value;
          evalCount++;
          lastResults.push(res.display);
          const span = document.createElement('span');
          span.className = 'cp-val';
          span.textContent = res.display;
          span.title = 'Click to copy';
          span.addEventListener('click', () => copyText(res.display, 'Copied line result'));
          row.appendChild(span);
        }
        outputEl.appendChild(row);
      });

      const grandSum = allNums.reduce((a, b) => a + b, 0);
      totalEl.textContent = formatNumber(grandSum, 6);
      countEl.textContent = `${evalCount} line${evalCount === 1 ? '' : 's'} evaluated`;
    }

    inputEl.addEventListener('input', evaluatePad);
    inputEl.addEventListener('scroll', () => {
      outputEl.scrollTop = inputEl.scrollTop;
    });

    document.querySelectorAll('.preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-preset');
        if (PRESETS[key]) {
          inputEl.value = PRESETS[key];
          evaluatePad();
          playClick(580);
        }
      });
    });

    btnCopy.addEventListener('click', () => {
      if (!lastResults.length) return showToast('No evaluated results to copy');
      copyText(lastResults.join('\n'), 'Copied CalcPad results');
      playClick(600);
    });

    btnClear.addEventListener('click', () => {
      inputEl.value = '';
      evaluatePad();
      playClick(440);
    });

    // Seed with Freelance Invoice preset
    inputEl.value = PRESETS.invoice;
    evaluatePad();
  }

  // =========================================================================
  // 6. Module 3: Percentage Calculator
  // =========================================================================
  function initPercentage() {
    const p1x = document.getElementById('pct1-x');
    const p1y = document.getElementById('pct1-y');
    const p1Out = document.getElementById('pct1-out');
    const p1Steps = document.getElementById('pct1-steps');

    const p2x = document.getElementById('pct2-x');
    const p2y = document.getElementById('pct2-y');
    const p2Out = document.getElementById('pct2-out');
    const p2Steps = document.getElementById('pct2-steps');

    const p3x = document.getElementById('pct3-x');
    const p3y = document.getElementById('pct3-y');
    const p3Out = document.getElementById('pct3-out');
    const p3Type = document.getElementById('pct3-type');
    const p3Steps = document.getElementById('pct3-steps');

    function update() {
      const x1 = parseFloat(p1x.value);
      const y1 = parseFloat(p1y.value);
      if (Number.isFinite(x1) && Number.isFinite(y1)) {
        const res1 = (x1 / 100) * y1;
        p1Out.textContent = formatNumber(res1, 6);
        p1Steps.textContent = `(${x1} / 100) × ${y1} = ${formatNumber(res1, 6)}`;
      } else {
        p1Out.textContent = '--';
        p1Steps.textContent = '';
      }

      const x2 = parseFloat(p2x.value);
      const y2 = parseFloat(p2y.value);
      if (Number.isFinite(x2) && Number.isFinite(y2) && y2 !== 0) {
        const res2 = (x2 / y2) * 100;
        p2Out.textContent = formatNumber(res2, 4) + '%';
        p2Steps.textContent = `(${x2} / ${y2}) × 100 = ${formatNumber(res2, 4)}%`;
      } else {
        p2Out.textContent = '--';
        p2Steps.textContent = y2 === 0 ? 'Divisor cannot be 0' : '';
      }

      const x3 = parseFloat(p3x.value);
      const y3 = parseFloat(p3y.value);
      if (Number.isFinite(x3) && Number.isFinite(y3) && x3 !== 0) {
        const diff = y3 - x3;
        const pct = (diff / Math.abs(x3)) * 100;
        p3Type.textContent = diff > 0 ? 'Increase' : diff < 0 ? 'Decrease' : 'No Change';
        const sign = pct > 0 ? '+' : '';
        p3Out.textContent = sign + formatNumber(pct, 4) + '%';
        p3Steps.textContent = `((${y3} − ${x3}) / |${x3}|) × 100 = ${sign}${formatNumber(pct, 4)}%`;
      } else {
        p3Type.textContent = '--';
        p3Out.textContent = '--';
        p3Steps.textContent = x3 === 0 ? 'Initial value cannot be 0' : '';
      }
    }

    [p1x, p1y, p2x, p2y, p3x, p3y].forEach((el) => el.addEventListener('input', update));
    update();
  }

  // =========================================================================
  // 7. Module 4: Loan & EMI Analyzer
  // =========================================================================
  function initLoanEmi() {
    const curSel = document.getElementById('emi-currency');
    const pIn = document.getElementById('emi-principal');
    const pRng = document.getElementById('emi-principal-range');
    const rIn = document.getElementById('emi-rate');
    const rRng = document.getElementById('emi-rate-range');
    const tIn = document.getElementById('emi-tenure');
    const tRng = document.getElementById('emi-tenure-range');
    const eIn = document.getElementById('emi-extra');
    const eRng = document.getElementById('emi-extra-range');

    const monthlyOut = document.getElementById('emi-monthly-out');
    const interestOut = document.getElementById('emi-interest-out');
    const totalOut = document.getElementById('emi-total-out');
    const donutPrincipal = document.getElementById('emi-donut-principal');
    const donutInterest = document.getElementById('emi-donut-interest');
    const donutPct = document.getElementById('emi-donut-pct');
    const legendPrincipal = document.getElementById('emi-legend-principal');
    const legendInterest = document.getElementById('emi-legend-interest');

    const prepayCard = document.getElementById('emi-prepay-card');
    const monthsSavedEl = document.getElementById('emi-months-saved');
    const interestSavedEl = document.getElementById('emi-interest-saved');
    const newTenureEl = document.getElementById('emi-new-tenure');

    const btnToggleSched = document.getElementById('btn-emi-toggle-schedule');
    const schedModeSel = document.getElementById('emi-schedule-view-mode');
    const btnExportCsv = document.getElementById('btn-emi-export-csv');
    const schedWrap = document.getElementById('emi-schedule-wrap');
    const schedBody = document.getElementById('emi-schedule-body');

    let latestMonthlyRows = [];

    function syncPair(numEl, rngEl) {
      numEl.addEventListener('input', () => {
        rngEl.value = numEl.value;
        compute();
      });
      rngEl.addEventListener('input', () => {
        numEl.value = rngEl.value;
        compute();
      });
    }

    syncPair(pIn, pRng);
    syncPair(rIn, rRng);
    syncPair(tIn, tRng);
    syncPair(eIn, eRng);
    curSel.addEventListener('change', compute);

    function simulateSchedule(principal, monthlyRate, baseEmi, maxMonths, extraMonthly) {
      let bal = principal;
      let totalInterest = 0;
      const rows = [];
      let m = 0;
      while (bal > 0.01 && m < maxMonths * 2) {
        m++;
        const interest = bal * monthlyRate;
        let pay = baseEmi + extraMonthly;
        if (pay > bal + interest) pay = bal + interest;
        const princPaid = pay - interest;
        bal = Math.max(0, bal - princPaid);
        totalInterest += interest;
        rows.push({
          month: m,
          payment: pay,
          principal: princPaid,
          interest,
          balance: bal,
        });
      }
      return { months: m, totalInterest, rows };
    }

    function renderSchedule() {
      if (schedWrap.hidden) return;
      const cur = curSel.value;
      const mode = schedModeSel.value;
      schedBody.innerHTML = '';

      if (mode === 'monthly') {
        latestMonthlyRows.forEach((r) => {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td>M${r.month}</td><td>${formatMoney(r.payment, cur, 0)}</td><td>${formatMoney(r.principal, cur, 0)}</td><td>${formatMoney(r.interest, cur, 0)}</td><td>${formatMoney(r.balance, cur, 0)}</td>`;
          schedBody.appendChild(tr);
        });
      } else {
        for (let i = 0; i < latestMonthlyRows.length; i += 12) {
          const slice = latestMonthlyRows.slice(i, i + 12);
          const yr = Math.floor(i / 12) + 1;
          const paySum = slice.reduce((a, b) => a + b.payment, 0);
          const princSum = slice.reduce((a, b) => a + b.principal, 0);
          const intSum = slice.reduce((a, b) => a + b.interest, 0);
          const endBal = slice[slice.length - 1].balance;
          const tr = document.createElement('tr');
          tr.innerHTML = `<td>Year ${yr}</td><td>${formatMoney(paySum, cur, 0)}</td><td>${formatMoney(princSum, cur, 0)}</td><td>${formatMoney(intSum, cur, 0)}</td><td>${formatMoney(endBal, cur, 0)}</td>`;
          schedBody.appendChild(tr);
        }
      }
    }

    function compute() {
      const cur = curSel.value;
      const P = Math.max(0, parseFloat(pIn.value) || 0);
      const annualRate = Math.max(0, parseFloat(rIn.value) || 0);
      const years = Math.max(1, parseFloat(tIn.value) || 1);
      const extra = Math.max(0, parseFloat(eIn.value) || 0);

      const n = Math.round(years * 12);
      const r = annualRate / 12 / 100;

      const baseEmi =
        r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

      const baseSim = simulateSchedule(P, r, baseEmi, n, 0);
      const prepaySim = extra > 0 ? simulateSchedule(P, r, baseEmi, n, extra) : baseSim;

      latestMonthlyRows = prepaySim.rows;
      const displayInterest = prepaySim.totalInterest;
      const displayTotal = P + displayInterest;

      monthlyOut.textContent = formatMoney(baseEmi + extra, cur, 0);
      interestOut.textContent = formatMoney(displayInterest, cur, 0);
      totalOut.textContent = formatMoney(displayTotal, cur, 0);
      legendPrincipal.textContent = formatMoney(P, cur, 0);
      legendInterest.textContent = formatMoney(displayInterest, cur, 0);

      // Animated SVG Donut (radius 52 => circumference 326.7256)
      const C = 2 * Math.PI * 52;
      const princRatio = displayTotal > 0 ? P / displayTotal : 1;
      const princLen = princRatio * C;
      const intLen = C - princLen;

      donutPrincipal.style.strokeDasharray = `${princLen} ${C}`;
      donutPrincipal.style.strokeDashoffset = '0';
      donutInterest.style.strokeDasharray = `${intLen} ${C}`;
      donutInterest.style.strokeDashoffset = `${-princLen}`;
      donutPct.textContent = Math.round(princRatio * 100) + '%';

      if (extra > 0 && baseSim.months > prepaySim.months) {
        const mSaved = baseSim.months - prepaySim.months;
        const iSaved = Math.max(0, baseSim.totalInterest - prepaySim.totalInterest);
        const yNew = Math.floor(prepaySim.months / 12);
        const mNew = prepaySim.months % 12;
        prepayCard.hidden = false;
        monthsSavedEl.textContent = `${mSaved} mo`;
        interestSavedEl.textContent = formatMoney(iSaved, cur, 0);
        newTenureEl.textContent = `${yNew}y ${mNew}m`;
      } else {
        prepayCard.hidden = true;
      }

      renderSchedule();
    }

    btnToggleSched.addEventListener('click', () => {
      schedWrap.hidden = !schedWrap.hidden;
      if (!schedWrap.hidden) renderSchedule();
      playClick(540);
    });

    schedModeSel.addEventListener('change', renderSchedule);

    btnExportCsv.addEventListener('click', () => {
      if (!latestMonthlyRows.length) return;
      const header = 'Month,Payment,Principal,Interest,RemainingBalance\n';
      const body = latestMonthlyRows
        .map(
          (r) =>
            `${r.month},${r.payment.toFixed(2)},${r.principal.toFixed(2)},${r.interest.toFixed(
              2
            )},${r.balance.toFixed(2)}`
        )
        .join('\n');
      const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'corelume-emi-schedule.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported corelume-emi-schedule.csv');
      playClick(620);
    });

    compute();
  }

  // =========================================================================
  // 8. Module 5: 8-Category Unit Converter
  // =========================================================================
  function initUnitConverter() {
    const catBtns = Array.from(document.querySelectorAll('.unit-cat-btn'));
    const inEl = document.getElementById('unit-input');
    const outEl = document.getElementById('unit-output');
    const fromSel = document.getElementById('unit-from');
    const toSel = document.getElementById('unit-to');
    const swapBtn = document.getElementById('btn-unit-swap');
    const allGrid = document.getElementById('unit-all-grid');

    let currentCat = 'length';

    function populateUnits(cat) {
      const units = UNIT_CATEGORIES[cat].units;
      const keys = Object.keys(units);
      fromSel.innerHTML = '';
      toSel.innerHTML = '';
      keys.forEach((k) => {
        const opt1 = document.createElement('option');
        opt1.value = k;
        opt1.textContent = units[k].label;
        fromSel.appendChild(opt1);

        const opt2 = document.createElement('option');
        opt2.value = k;
        opt2.textContent = units[k].label;
        toSel.appendChild(opt2);
      });
      fromSel.value = keys[0];
      toSel.value = keys[1] || keys[0];
    }

    function renderGrid(val, sourceUnit) {
      allGrid.innerHTML = '';
      const units = UNIT_CATEGORIES[currentCat].units;
      Object.keys(units).forEach((k) => {
        const converted = Number.isFinite(val)
          ? formatNumber(convertUnits(val, currentCat, sourceUnit, k), 8)
          : '--';
        const card = document.createElement('div');
        card.className = 'equiv-card';
        card.innerHTML = `<div class="equiv-unit">${units[k].label}</div><div class="equiv-val">${converted}</div>`;
        card.addEventListener('click', () => copyText(converted + ' ' + k, 'Copied'));
        allGrid.appendChild(card);
      });
    }

    function convertForward() {
      const val = parseFloat(inEl.value);
      if (!Number.isFinite(val)) {
        outEl.value = '';
        renderGrid(NaN, fromSel.value);
        return;
      }
      const res = convertUnits(val, currentCat, fromSel.value, toSel.value);
      outEl.value = formatNumber(res, 8);
      renderGrid(val, fromSel.value);
    }

    function convertReverse() {
      const val = parseFloat(outEl.value);
      if (!Number.isFinite(val)) {
        inEl.value = '';
        renderGrid(NaN, fromSel.value);
        return;
      }
      const res = convertUnits(val, currentCat, toSel.value, fromSel.value);
      inEl.value = formatNumber(res, 8);
      renderGrid(res, fromSel.value);
    }

    catBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentCat = btn.getAttribute('data-cat');
        catBtns.forEach((b) => b.classList.toggle('active', b === btn));
        populateUnits(currentCat);
        convertForward();
        playClick(560);
      });
    });

    inEl.addEventListener('input', convertForward);
    outEl.addEventListener('input', convertReverse);
    fromSel.addEventListener('change', convertForward);
    toSel.addEventListener('change', convertForward);
    swapBtn.addEventListener('click', () => {
      const tmp = fromSel.value;
      fromSel.value = toSel.value;
      toSel.value = tmp;
      convertForward();
      playClick(600);
    });

    populateUnits(currentCat);
    convertForward();
  }

  // =========================================================================
  // 9. Module 6: Date & Age Calculator
  // =========================================================================
  function initDateCalculator() {
    const subBtns = Array.from(document.querySelectorAll('.subtab-btn'));
    const panels = {
      diff: document.getElementById('date-panel-diff'),
      age: document.getElementById('date-panel-age'),
      add: document.getElementById('date-panel-add'),
    };

    const startIn = document.getElementById('date-start');
    const endIn = document.getElementById('date-end');
    const swapBtn = document.getElementById('btn-date-swap');
    const diffDays = document.getElementById('date-diff-days');
    const diffYmd = document.getElementById('date-diff-ymd');
    const diffWeekdays = document.getElementById('date-diff-weekdays');
    const diffWeeks = document.getElementById('date-diff-weeks');
    const diffWeekends = document.getElementById('date-diff-weekends');

    const dobIn = document.getElementById('age-dob');
    const refIn = document.getElementById('age-ref');
    const ageExact = document.getElementById('age-exact');
    const ageDaysLived = document.getElementById('age-days-lived');
    const ageBornDay = document.getElementById('age-born-day');
    const ageNextBday = document.getElementById('age-next-bday');
    const ageNextBdayDay = document.getElementById('age-next-bday-day');

    const baseIn = document.getElementById('date-base');
    const opSel = document.getElementById('date-op');
    const amtIn = document.getElementById('date-amount');
    const unitSel = document.getElementById('date-unit');
    const addResult = document.getElementById('date-add-result');
    const addWeekday = document.getElementById('date-add-weekday');

    const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    function toIsoDate(d) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }

    function parseLocalDate(str) {
      if (!str) return null;
      const parts = str.split('-').map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }

    function calendarDiff(a, b) {
      const d1 = a <= b ? a : b;
      const d2 = a <= b ? b : a;
      let years = d2.getFullYear() - d1.getFullYear();
      let months = d2.getMonth() - d1.getMonth();
      let days = d2.getDate() - d1.getDate();

      if (days < 0) {
        months--;
        const prevMonthDays = new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
        days += prevMonthDays;
      }
      if (months < 0) {
        years--;
        months += 12;
      }
      return { years, months, days };
    }

    function updateDiff() {
      const d1 = parseLocalDate(startIn.value);
      const d2 = parseLocalDate(endIn.value);
      if (!d1 || !d2) return;

      const lo = d1 <= d2 ? d1 : d2;
      const hi = d1 <= d2 ? d2 : d1;
      const totalDays = Math.round((hi - lo) / 86400000);
      const { years, months, days } = calendarDiff(lo, hi);

      let weekdays = 0;
      let weekends = 0;
      const cursor = new Date(lo);
      for (let i = 0; i < totalDays; i++) {
        const dow = cursor.getDay();
        if (dow === 0 || dow === 6) weekends++;
        else weekdays++;
        cursor.setDate(cursor.getDate() + 1);
      }

      diffDays.textContent = totalDays.toLocaleString('en-US') + ' days';
      diffYmd.textContent = `${years}y ${months}m ${days}d`;
      diffWeekdays.textContent = weekdays.toLocaleString('en-US');
      diffWeeks.textContent = `${Math.floor(totalDays / 7)}w ${totalDays % 7}d`;
      diffWeekends.textContent = `${weekends} weekend days`;
    }

    function updateAge() {
      const dob = parseLocalDate(dobIn.value);
      const ref = parseLocalDate(refIn.value);
      if (!dob || !ref) return;
      if (dob > ref) {
        ageExact.textContent = 'DOB after ref date';
        return;
      }

      const { years, months, days } = calendarDiff(dob, ref);
      const lived = Math.round((ref - dob) / 86400000);

      let nextBday = new Date(ref.getFullYear(), dob.getMonth(), dob.getDate());
      if (nextBday <= ref) {
        nextBday = new Date(ref.getFullYear() + 1, dob.getMonth(), dob.getDate());
      }
      const daysUntil = Math.round((nextBday - ref) / 86400000);

      ageExact.textContent = `${years}y ${months}m ${days}d`;
      ageDaysLived.textContent = lived.toLocaleString('en-US');
      ageBornDay.textContent = WEEKDAYS[dob.getDay()];
      ageNextBday.textContent = daysUntil === 365 || daysUntil === 366 ? 'Today!' : `${daysUntil} days`;
      ageNextBdayDay.textContent = `Falls on ${WEEKDAYS[nextBday.getDay()]}`;
    }

    function updateAddSub() {
      const base = parseLocalDate(baseIn.value);
      const amt = parseInt(amtIn.value, 10) || 0;
      if (!base) return;
      const dir = opSel.value === 'sub' ? -1 : 1;
      const res = new Date(base);

      if (unitSel.value === 'days') res.setDate(res.getDate() + dir * amt);
      else if (unitSel.value === 'weeks') res.setDate(res.getDate() + dir * amt * 7);
      else if (unitSel.value === 'months') res.setMonth(res.getMonth() + dir * amt);
      else if (unitSel.value === 'years') res.setFullYear(res.getFullYear() + dir * amt);

      addResult.textContent = toIsoDate(res);
      addWeekday.textContent = `${WEEKDAYS[res.getDay()]} — ${res.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })}`;
    }

    subBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-subtab');
        subBtns.forEach((b) => b.classList.toggle('active', b === btn));
        Object.keys(panels).forEach((k) => {
          panels[k].classList.toggle('active', k === key);
        });
        playClick(540);
      });
    });

    const today = new Date();
    const plus30 = new Date(today);
    plus30.setDate(plus30.getDate() + 30);

    startIn.value = toIsoDate(today);
    endIn.value = toIsoDate(plus30);
    dobIn.value = '1998-06-15';
    refIn.value = toIsoDate(today);
    baseIn.value = toIsoDate(today);

    swapBtn.addEventListener('click', () => {
      const tmp = startIn.value;
      startIn.value = endIn.value;
      endIn.value = tmp;
      updateDiff();
      playClick(560);
    });

    [startIn, endIn].forEach((el) => el.addEventListener('input', updateDiff));
    [dobIn, refIn].forEach((el) => el.addEventListener('input', updateAge));
    [baseIn, opSel, amtIn, unitSel].forEach((el) => el.addEventListener('input', updateAddSub));

    updateDiff();
    updateAge();
    updateAddSub();
  }

  // =========================================================================
  // 10. Module 7: BMI & TDEE Health Metrics
  // =========================================================================
  function initBmiTdee() {
    const btnMetric = document.getElementById('btn-bmi-metric');
    const btnImperial = document.getElementById('btn-bmi-imperial');
    const metricFields = document.getElementById('bmi-metric-fields');
    const imperialFields = document.getElementById('bmi-imperial-fields');

    const wKgIn = document.getElementById('bmi-weight-kg');
    const hCmIn = document.getElementById('bmi-height-cm');
    const wLbIn = document.getElementById('bmi-weight-lb');
    const hFtIn = document.getElementById('bmi-height-ft');
    const hInIn = document.getElementById('bmi-height-in');

    const ageIn = document.getElementById('bmi-age');
    const sexSel = document.getElementById('bmi-sex');
    const actSel = document.getElementById('bmi-activity');

    const bmiValEl = document.getElementById('bmi-value');
    const bmiCatEl = document.getElementById('bmi-category');
    const healthyEl = document.getElementById('bmi-healthy-range');
    const markerEl = document.getElementById('bmi-marker');

    const bmrEl = document.getElementById('tdee-bmr');
    const maintainEl = document.getElementById('tdee-maintain');
    const cutEl = document.getElementById('tdee-cut');
    const gainEl = document.getElementById('tdee-gain');

    let isMetric = true;

    function compute() {
      let kg = 0;
      let cm = 0;
      if (isMetric) {
        kg = parseFloat(wKgIn.value) || 0;
        cm = parseFloat(hCmIn.value) || 0;
      } else {
        const lb = parseFloat(wLbIn.value) || 0;
        const ft = parseFloat(hFtIn.value) || 0;
        const inches = parseFloat(hInIn.value) || 0;
        kg = lb * 0.45359237;
        cm = (ft * 12 + inches) * 2.54;
      }

      if (kg <= 0 || cm <= 0) {
        bmiValEl.textContent = '--';
        bmiCatEl.textContent = '--';
        return;
      }

      const m = cm / 100;
      const bmi = kg / (m * m);
      bmiValEl.textContent = bmi.toFixed(1);

      let cat = 'Normal';
      let color = 'var(--good)';
      if (bmi < 18.5) {
        cat = 'Underweight';
        color = 'var(--info)';
      } else if (bmi < 25) {
        cat = 'Normal';
        color = 'var(--good)';
      } else if (bmi < 30) {
        cat = 'Overweight';
        color = 'var(--warn)';
      } else {
        cat = 'Obese';
        color = 'var(--bad)';
      }
      bmiCatEl.textContent = cat;
      bmiCatEl.style.color = color;

      // Spectrum bar spans BMI 12 to 42
      const pct = Math.min(98, Math.max(2, ((bmi - 12) / 30) * 100));
      markerEl.style.left = pct.toFixed(1) + '%';

      const minKg = 18.5 * m * m;
      const maxKg = 24.9 * m * m;
      if (isMetric) {
        healthyEl.textContent = `${minKg.toFixed(1)} – ${maxKg.toFixed(1)} kg`;
      } else {
        healthyEl.textContent = `${(minKg / 0.45359237).toFixed(0)} – ${(maxKg / 0.45359237).toFixed(0)} lb`;
      }

      // Mifflin-St Jeor BMR & TDEE
      const age = parseFloat(ageIn.value) || 28;
      const act = parseFloat(actSel.value) || 1.55;
      const sOffset = sexSel.value === 'male' ? 5 : -161;
      const bmr = 10 * kg + 6.25 * cm - 5 * age + sOffset;
      const tdee = bmr * act;

      bmrEl.textContent = Math.round(bmr) + ' kcal';
      maintainEl.textContent = Math.round(tdee) + ' kcal';
      cutEl.textContent = Math.max(1200, Math.round(tdee - 500)) + ' kcal';
      gainEl.textContent = Math.round(tdee + 300) + ' kcal';
    }

    btnMetric.addEventListener('click', () => {
      isMetric = true;
      btnMetric.classList.add('active');
      btnImperial.classList.remove('active');
      metricFields.hidden = false;
      imperialFields.hidden = true;
      compute();
      playClick(540);
    });

    btnImperial.addEventListener('click', () => {
      isMetric = false;
      btnImperial.classList.add('active');
      btnMetric.classList.remove('active');
      metricFields.hidden = true;
      imperialFields.hidden = false;
      compute();
      playClick(540);
    });

    [wKgIn, hCmIn, wLbIn, hFtIn, hInIn, ageIn, sexSel, actSel].forEach((el) =>
      el.addEventListener('input', compute)
    );

    compute();
  }

  // =========================================================================
  // 11. Module 8: Discount Calculator
  // =========================================================================
  function initDiscount() {
    const curSel = document.getElementById('disc-currency');
    const priceIn = document.getElementById('disc-price');
    const pctIn = document.getElementById('disc-percent');
    const extraIn = document.getElementById('disc-extra');
    const taxIn = document.getElementById('disc-tax');

    const finalOut = document.getElementById('disc-final');
    const savedOut = document.getElementById('disc-saved');
    const effOut = document.getElementById('disc-effective');
    const stepsOut = document.getElementById('disc-steps');

    function compute() {
      const cur = curSel.value;
      const price = Math.max(0, parseFloat(priceIn.value) || 0);
      const d1 = Math.min(100, Math.max(0, parseFloat(pctIn.value) || 0));
      const d2 = Math.min(100, Math.max(0, parseFloat(extraIn.value) || 0));
      const tax = Math.max(0, parseFloat(taxIn.value) || 0);

      const afterFirst = price * (1 - d1 / 100);
      const afterSecond = afterFirst * (1 - d2 / 100);
      const taxAmt = afterSecond * (tax / 100);
      const finalPrice = afterSecond + taxAmt;
      const totalSaved = price - afterSecond;
      const effPct = price > 0 ? (totalSaved / price) * 100 : 0;

      finalOut.textContent = formatMoney(finalPrice, cur);
      savedOut.textContent = formatMoney(totalSaved, cur);
      effOut.textContent = formatNumber(effPct, 2) + '%';

      const lines = [
        `Original: ${formatMoney(price, cur)}`,
        `After ${d1}% off: ${formatMoney(afterFirst, cur)}`,
      ];
      if (d2 > 0) lines.push(`After extra ${d2}% off: ${formatMoney(afterSecond, cur)}`);
      if (tax > 0) lines.push(`Plus ${tax}% tax (+${formatMoney(taxAmt, cur)}): ${formatMoney(finalPrice, cur)}`);
      stepsOut.textContent = lines.join('  →  ');
    }

    [curSel, priceIn, pctIn, extraIn, taxIn].forEach((el) => el.addEventListener('input', compute));
    compute();
  }

  // =========================================================================
  // 12. Module 9: Programmer Base Converter & Bit Strip
  // =========================================================================
  function initBaseConverter() {
    const btn16 = document.getElementById('btn-base-16');
    const btn32 = document.getElementById('btn-base-32');
    const decIn = document.getElementById('base-dec');
    const hexIn = document.getElementById('base-hex');
    const octIn = document.getElementById('base-oct');
    const binIn = document.getElementById('base-bin');
    const signedOut = document.getElementById('base-signed-readout');
    const bitStrip = document.getElementById('bit-strip');
    const btnShl = document.getElementById('btn-bit-shl');
    const btnShr = document.getElementById('btn-bit-shr');
    const btnNot = document.getElementById('btn-bit-not');
    const btnClear = document.getElementById('btn-bit-clear');

    let width = 32;
    let value = 42 >>> 0;

    function maskValue(v) {
      return width === 16 ? v & 0xffff : v >>> 0;
    }

    function renderBits() {
      bitStrip.innerHTML = '';
      for (let high = width - 1; high >= 0; high -= 4) {
        const low = high - 3;
        const nibble = document.createElement('div');
        nibble.className = 'bit-nibble';

        const lbl = document.createElement('div');
        lbl.className = 'nibble-label';
        lbl.innerHTML = `<span>b${high}..b${low}</span><span>${((value >>> low) & 0xf).toString(16).toUpperCase()}</span>`;

        const bitsRow = document.createElement('div');
        bitsRow.className = 'nibble-bits';

        for (let b = high; b >= low; b--) {
          const isOn = ((value >>> b) & 1) === 1;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'bit-btn' + (isOn ? ' bit-on' : '');
          btn.textContent = isOn ? '1' : '0';
          btn.title = `Bit ${b}`;
          btn.addEventListener('click', () => {
            value = maskValue(value ^ (1 << b));
            syncAll('bits');
            playClick(isOn ? 460 : 620);
          });
          bitsRow.appendChild(btn);
        }

        nibble.appendChild(lbl);
        nibble.appendChild(bitsRow);
        bitStrip.appendChild(nibble);
      }
    }

    function syncAll(source) {
      value = maskValue(value);
      if (source !== 'dec') decIn.value = String(value);
      if (source !== 'hex') hexIn.value = value.toString(16).toUpperCase();
      if (source !== 'oct') octIn.value = value.toString(8);
      if (source !== 'bin') binIn.value = value.toString(2);

      const signed =
        width === 16 ? (value & 0x8000 ? value - 0x10000 : value) : value | 0;
      signedOut.textContent = 'Signed: ' + signed;
      renderBits();
    }

    function bindBaseInput(el, radix, regex, sourceName) {
      el.addEventListener('input', () => {
        const cleaned = el.value.trim().replace(/[\s_]/g, '');
        if (!cleaned) {
          value = 0;
          syncAll(sourceName);
          return;
        }
        if (!regex.test(cleaned)) return;
        const parsed = parseInt(cleaned, radix);
        if (!Number.isNaN(parsed)) {
          value = maskValue(parsed >>> 0);
          syncAll(sourceName);
        }
      });
    }

    bindBaseInput(decIn, 10, /^[0-9]+$/, 'dec');
    bindBaseInput(hexIn, 16, /^[0-9a-fA-F]+$/, 'hex');
    bindBaseInput(octIn, 8, /^[0-7]+$/, 'oct');
    bindBaseInput(binIn, 2, /^[01]+$/, 'bin');

    btn16.addEventListener('click', () => {
      width = 16;
      btn16.classList.add('active');
      btn32.classList.remove('active');
      syncAll('width');
      playClick(540);
    });

    btn32.addEventListener('click', () => {
      width = 32;
      btn32.classList.add('active');
      btn16.classList.remove('active');
      syncAll('width');
      playClick(540);
    });

    btnShl.addEventListener('click', () => {
      value = maskValue(value << 1);
      syncAll('op');
      playClick(580);
    });

    btnShr.addEventListener('click', () => {
      value = maskValue(value >>> 1);
      syncAll('op');
      playClick(520);
    });

    btnNot.addEventListener('click', () => {
      value = maskValue(~value);
      syncAll('op');
      playClick(600);
    });

    btnClear.addEventListener('click', () => {
      value = 0;
      syncAll('op');
      playClick(420);
    });

    syncAll('init');
  }

  // =========================================================================
  // 13. Bootstrap & Global Keyboard Routing
  // =========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    const chrome = initStudioChrome();
    const stdCalc = initStandardCalculator();
    initCalcPad();
    initPercentage();
    initLoanEmi();
    initUnitConverter();
    initDateCalculator();
    initBmiTdee();
    initDiscount();
    initBaseConverter();

    document.addEventListener('keydown', (e) => {
      const activeEl = document.activeElement;
      const inEditable =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable);

      // Escape closes open modals first
      if (e.key === 'Escape') {
        if (chrome.shortcutsModal && !chrome.shortcutsModal.hidden) {
          chrome.shortcutsModal.hidden = true;
          return;
        }
        if (chrome.legalModal && !chrome.legalModal.hidden) {
          chrome.legalModal.hidden = true;
          return;
        }
      }

      if (inEditable) return;

      // Alt + 1..9 switches calculator mode tabs
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (chrome.modeTabs[idx]) {
          e.preventDefault();
          chrome.switchMode(chrome.modeTabs[idx].getAttribute('data-mode'));
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        if (chrome.shortcutsModal) chrome.shortcutsModal.hidden = !chrome.shortcutsModal.hidden;
        return;
      }

      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        chrome.toggleTheme();
        return;
      }

      const stdActive = document.getElementById('mode-standard').classList.contains('active');
      const modalOpen =
        (chrome.shortcutsModal && !chrome.shortcutsModal.hidden) ||
        (chrome.legalModal && !chrome.legalModal.hidden);

      if (stdActive && !modalOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (stdCalc.handleKeydown(e.key)) {
          e.preventDefault();
        }
      }
    });
  });
})();
