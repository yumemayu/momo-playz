'use strict';
/* Rush Hour — drag cars and trucks along the way they face and let the
   red car reach the exit. One drag (any distance) counts as one move.
   Every level below was verified solvable by a BFS solver, and `par` is
   the solver's optimal move count. Vehicles are drawn as inline SVG —
   gradient body, cabin and windows, wheels with hubcaps, headlights and
   a soft shadow — and vertical vehicles reuse the same drawing rotated. */
(() => {
  const copy = {
    ja: {
      go: '車をスライドさせて、赤い車を出してあげよう！',
      win: '赤い車が出られた！🎉',
      perfect: '最短クリア！すごい！🎉',
      great: 'よくできました！',
      stopped: 'とちゅうでやめたよ',
      on: 'おと ON',
      off: 'おと OFF'
    },
    en: {
      go: 'Slide the cars and let the red car out!',
      win: 'The red car is out! 🎉',
      perfect: 'Fastest way out! Amazing! 🎉',
      great: 'Great job!',
      stopped: 'Round stopped',
      on: 'Sound on',
      off: 'Sound off'
    }
  };

  /* Level data: cars are [x, y, length, dir]; the first car is always the
     red car (horizontal, row 2). Verified with a BFS solver — see the
     build notes. par = optimal moves. */
  /* LEVELS-DATA-START */
  const LEVELS = {
    easy: [
      { par: 9, cars: [[0, 2, 2, "h"], [4, 2, 3, "v"], [2, 2, 2, "v"], [2, 1, 3, "h"], [2, 5, 2, "h"], [1, 4, 2, "v"], [4, 5, 2, "h"], [5, 2, 2, "v"], [0, 3, 2, "h"]] },
      { par: 6, cars: [[1, 2, 2, "h"], [5, 1, 2, "v"], [4, 3, 2, "v"], [2, 3, 2, "v"], [3, 2, 2, "v"], [4, 0, 2, "h"], [4, 1, 2, "v"], [1, 1, 2, "h"], [0, 3, 3, "v"], [2, 0, 2, "h"]] },
      { par: 7, cars: [[1, 2, 2, "h"], [5, 2, 3, "v"], [3, 4, 2, "v"], [1, 3, 3, "h"], [0, 4, 3, "h"], [4, 5, 2, "h"], [1, 5, 2, "h"], [4, 2, 3, "v"]] },
      { par: 11, cars: [[1, 2, 2, "h"], [4, 1, 3, "v"], [3, 2, 2, "v"], [2, 5, 2, "h"], [0, 4, 2, "v"], [4, 5, 2, "h"], [2, 3, 2, "v"], [1, 3, 3, "v"], [3, 4, 3, "h"]] },
      { par: 8, cars: [[0, 2, 2, "h"], [0, 3, 3, "v"], [4, 3, 3, "v"], [1, 4, 3, "h"], [4, 1, 2, "v"], [4, 0, 2, "h"], [3, 1, 3, "v"], [2, 5, 2, "h"]] }
    ],
    normal: [
      { par: 16, cars: [[1, 2, 2, "h"], [2, 4, 2, "v"], [4, 0, 3, "v"], [3, 5, 2, "h"], [3, 1, 2, "v"], [0, 2, 3, "v"], [1, 4, 2, "v"], [4, 3, 2, "h"], [3, 3, 2, "v"], [1, 3, 2, "h"]] },
      { par: 13, cars: [[1, 2, 2, "h"], [5, 0, 3, "v"], [4, 0, 3, "v"], [1, 3, 2, "h"], [4, 3, 2, "h"], [4, 4, 2, "h"], [2, 5, 3, "h"], [0, 3, 2, "v"], [1, 0, 3, "h"], [1, 4, 2, "v"], [3, 2, 2, "v"]] },
      { par: 15, cars: [[0, 2, 2, "h"], [4, 1, 3, "v"], [0, 4, 2, "v"], [5, 1, 2, "v"], [3, 1, 2, "v"], [2, 0, 2, "h"], [3, 4, 2, "h"], [1, 4, 2, "h"], [0, 3, 2, "h"], [2, 5, 3, "h"], [2, 3, 2, "h"]] },
      { par: 14, cars: [[1, 2, 2, "h"], [1, 4, 2, "v"], [4, 2, 3, "v"], [0, 1, 3, "v"], [1, 0, 2, "h"], [2, 4, 2, "v"], [3, 5, 3, "h"], [3, 1, 2, "v"], [1, 3, 2, "h"], [5, 1, 3, "v"], [1, 1, 2, "h"]] },
      { par: 15, cars: [[0, 2, 2, "h"], [2, 1, 2, "v"], [3, 1, 2, "v"], [3, 0, 2, "h"], [1, 5, 3, "h"], [4, 3, 3, "v"], [2, 3, 2, "h"], [1, 3, 2, "v"], [1, 0, 2, "h"], [0, 0, 2, "v"]] }
    ],
    hard: [
      { par: 23, cars: [[0, 2, 2, "h"], [5, 2, 2, "v"], [3, 1, 3, "v"], [3, 5, 2, "h"], [0, 0, 2, "h"], [2, 4, 2, "h"], [0, 4, 2, "v"], [4, 1, 2, "h"], [1, 5, 2, "h"], [2, 0, 3, "h"], [5, 4, 2, "v"], [2, 1, 3, "v"]] },
      { par: 23, cars: [[0, 2, 2, "h"], [5, 2, 2, "v"], [4, 2, 3, "v"], [2, 5, 2, "h"], [2, 0, 3, "h"], [0, 3, 3, "h"], [0, 4, 2, "v"], [4, 5, 2, "h"], [2, 1, 2, "v"], [3, 2, 2, "v"], [3, 1, 2, "h"], [1, 4, 3, "h"], [5, 0, 2, "v"]] },
      { par: 22, cars: [[1, 2, 2, "h"], [4, 2, 3, "v"], [3, 2, 2, "v"], [0, 4, 2, "v"], [4, 5, 2, "h"], [5, 3, 2, "v"], [2, 4, 2, "h"], [1, 3, 2, "v"], [3, 0, 2, "v"], [2, 0, 2, "v"], [0, 0, 2, "h"], [1, 5, 2, "h"]] },
      { par: 34, cars: [[1, 2, 2, "h"], [3, 2, 2, "v"], [4, 1, 3, "v"], [5, 4, 2, "v"], [3, 4, 2, "h"], [3, 5, 2, "h"], [2, 3, 2, "v"], [0, 0, 3, "v"], [3, 0, 3, "h"], [1, 5, 2, "h"], [0, 3, 2, "h"], [1, 0, 2, "v"]] },
      { par: 22, cars: [[0, 2, 2, "h"], [2, 2, 3, "v"], [3, 1, 2, "v"], [3, 5, 2, "h"], [4, 1, 2, "v"], [1, 5, 2, "h"], [5, 3, 3, "v"], [3, 4, 2, "h"], [1, 1, 2, "h"], [0, 0, 2, "h"], [2, 0, 2, "h"], [0, 4, 2, "v"], [1, 3, 2, "v"]] }
    ]
  };
  /* LEVELS-DATA-END */

  const PALETTE = [
    { base: '#58b7f0', light: '#a8ddff', dark: '#2f7fc4' },
    { base: '#7ed491', light: '#c2f0cd', dark: '#43a45e' },
    { base: '#b79ced', light: '#ddd0ff', dark: '#8663d6' },
    { base: '#ffd93d', light: '#ffe98f', dark: '#d9a70f' },
    { base: '#ff8fb8', light: '#ffc4da', dark: '#e56a9c' },
    { base: '#ffb37e', light: '#ffd3ae', dark: '#e8873a' },
    { base: '#5fd4c4', light: '#a5ece2', dark: '#2ea394' }
  ];
  const RED = { base: '#ff5d5d', light: '#ff9a9a', dark: '#d63d3d' };
  const CELL = 60;

  let uid = 0;
  function wheel(cx) {
    return `<circle cx="${cx}" cy="47" r="9.5" fill="#2e3440" stroke="#161a21" stroke-width="2"/><circle cx="${cx}" cy="47" r="4.6" fill="#d7e0ea"/><circle cx="${cx}" cy="47" r="1.8" fill="#8b98a8"/>`;
  }
  function carArt(color, len, red) {
    const W = len * CELL;
    const id = 'rhg' + (uid++);
    const grad = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color.light}"/><stop offset=".45" stop-color="${color.base}"/><stop offset="1" stop-color="${color.dark}"/></linearGradient>`;
    let art;
    if (len >= 3) {
      // Truck: pale cargo box with a colour stripe + a real cab.
      art = `
      <ellipse cx="${W / 2}" cy="53" rx="${W / 2 - 8}" ry="5" fill="#3a4a63" opacity=".18"/>
      <rect x="4" y="8" width="${W * 0.60}" height="38" rx="7" fill="#fdfdff" stroke="#9fb2c5" stroke-width="2"/>
      <rect x="4" y="29" width="${W * 0.60}" height="9" fill="${color.base}"/>
      <path d="M${W * 0.18} 10v34M${W * 0.33} 10v34M${W * 0.48} 10v34" stroke="#c3d2df" stroke-width="2"/>
      <rect x="${W * 0.655}" y="16" width="${W * 0.325}" height="30" rx="8" fill="url(#${id})" stroke="${color.dark}" stroke-width="2"/>
      <rect x="${W * 0.685}" y="5" width="${W * 0.215}" height="16" rx="6" fill="url(#${id})" stroke="${color.dark}" stroke-width="2"/>
      <polygon points="${W * 0.898},8 ${W * 0.948},15 ${W * 0.948},20 ${W * 0.898},20" fill="#d9f0fb" stroke="#8fb8cc" stroke-width="1.3"/>
      <rect x="${W * 0.70}" y="9.5" width="${W * 0.105}" height="10" rx="3" fill="#d9f0fb" stroke="#8fb8cc" stroke-width="1.3"/>
      <rect x="${W * 0.675}" y="19" width="${W * 0.28}" height="6" rx="3" fill="#ffffff" opacity=".35"/>
      <rect x="${W - 10}" y="29" width="7" height="10" rx="3" fill="#fff3a0" stroke="#e3b93e" stroke-width="1.3"/>
      ${wheel(W * 0.15)}${wheel(W * 0.32)}${wheel(W * 0.83)}`;
    } else {
      art = `
      <ellipse cx="${W / 2}" cy="53" rx="${W / 2 - 8}" ry="5" fill="#3a4a63" opacity=".18"/>
      <rect x="3" y="16" width="${W - 6}" height="32" rx="13" fill="url(#${id})" stroke="${color.dark}" stroke-width="2"/>
      <rect x="${W * 0.30}" y="5" width="${W * 0.42}" height="24" rx="9" fill="url(#${id})" stroke="${color.dark}" stroke-width="2"/>
      <rect x="${W * 0.345}" y="9.5" width="${W * 0.125}" height="15" rx="4" fill="#d9f0fb" stroke="#8fb8cc" stroke-width="1.3"/>
      <path d="M${W * 0.53} 9.5 L${W * 0.655} 9.5 Q${W * 0.695} 9.5 ${W * 0.695} 14 L${W * 0.695} 24.5 L${W * 0.53} 24.5 Z" fill="#d9f0fb" stroke="#8fb8cc" stroke-width="1.3"/>
      <path d="M${W * 0.36} 12 L${W * 0.45} 12M${W * 0.55} 12 L${W * 0.66} 15" stroke="#ffffff" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>
      <rect x="10" y="19.5" width="${W - 20}" height="8" rx="4" fill="#ffffff" opacity=".35"/>
      ${red ? `<path d="M${W * 0.5} 33.5l1.7 3.6 4 .3-2.9 2.5 1 3.9-3.7-2.2-3.6 2.2 1-3.9-2.9-2.5 4-.3z" fill="#ffffff" opacity=".9"/>` : ''}
      <rect x="${W - 10}" y="26" width="7" height="10" rx="3" fill="#fff3a0" stroke="#e3b93e" stroke-width="1.3"/>
      <rect x="3" y="26" width="5" height="10" rx="2.5" fill="#ff7b7b" stroke="#d64f4f" stroke-width="1.2"/>
      ${wheel(W * 0.24)}${wheel(W * 0.76)}`;
    }
    return { grad, art, W };
  }

  function vehicleSVG(vehicle, index) {
    const color = vehicle.red ? RED : PALETTE[(index - 1) % PALETTE.length];
    const { grad, art, W } = carArt(color, vehicle.len, vehicle.red);
    let transform = '';
    let viewBox;
    if (vehicle.dir === 'h') {
      viewBox = `0 0 ${W} 60`;
      if (vehicle.face === 'left') transform = ` transform="translate(${W},0) scale(-1,1)"`;
    } else {
      viewBox = `0 0 60 ${W}`;
      transform = vehicle.face === 'down'
        ? ` transform="translate(60,0) rotate(90)"`
        : ` transform="translate(0,${W}) rotate(-90)"`;
    }
    return `<svg viewBox="${viewBox}" aria-hidden="true"><defs>${grad}</defs><g${transform}>${art}</g></svg>`;
  }

  const lotEl = document.querySelector('#lot');
  const board = document.querySelector('#board');
  const qnumEl = document.querySelector('#qnum');
  const movesEl = document.querySelector('#moves');
  const timeEl = document.querySelector('#time');
  const parEl = document.querySelector('#par');
  const turnLine = document.querySelector('#turn-line');
  const verdict = document.querySelector('#rh-verdict');
  const start = document.querySelector('#start');
  const stop = document.querySelector('#stop');
  const sound = document.querySelector('#sound');
  const restartBtn = document.querySelector('#restart');
  const levelButtons = Array.from(document.querySelectorAll('[data-level]'));

  const staticLabels = [['data-en', 'textContent'], ['data-en-label', 'aria-label'], ['data-en-placeholder', 'placeholder']]
    .flatMap(([data, property]) => Array.from(document.querySelectorAll('[' + data + ']'), element => ({
      element, property, en: element.getAttribute(data),
      ja: property === 'textContent' ? element.textContent : element.getAttribute(property)
    })));

  let language = 'en';
  let level = 'normal';
  let playing = false;
  let puzzleIndex = { easy: 0, normal: 0, hard: 0 };
  let vehicles = [];
  let initial = [];
  let par = 0;
  let moves = 0;
  let seconds = 0;
  let timer = null;
  let previewFresh = true;
  let drag = null;
  let muted = false;
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx?.state === 'suspended') audioCtx.resume();
  }
  function tone(freq, delay, dur, type = 'sine', vol = 0.14) {
    if (muted || !audioCtx) return;
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }
  const sndSlide = () => { tone(300, 0, 0.09, 'triangle', 0.09); tone(380, 0.05, 0.09, 'triangle', 0.08); };
  const sndBump = () => tone(150, 0, 0.1, 'square', 0.05);
  const sndFinish = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.12));

  function loadPuzzle() {
    const data = LEVELS[level][puzzleIndex[level]];
    par = data.par;
    vehicles = data.cars.map(([x, y, len, dir], i) => ({
      x, y, len, dir,
      red: i === 0,
      face: dir === 'h' ? (i % 3 === 2 ? 'left' : 'right') : (i % 2 ? 'down' : 'up')
    }));
    initial = vehicles.map(v => ({ ...v }));
    moves = 0;
    qnumEl.textContent = `${puzzleIndex[level] + 1} / ${LEVELS[level].length}`;
    parEl.textContent = String(par);
    render();
  }

  function render() {
    lotEl.querySelectorAll('.rh-car').forEach(el => el.remove());
    vehicles.forEach((v, i) => {
      const el = document.createElement('div');
      el.className = 'rh-car' + (v.red ? ' red' : '');
      el.dataset.index = String(i);
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', v.red ? 'Red car' : (v.len >= 3 ? 'Truck' : 'Car'));
      el.style.left = (v.x * 100 / 6) + '%';
      el.style.top = (v.y * 100 / 6) + '%';
      el.style.width = ((v.dir === 'h' ? v.len : 1) * 100 / 6) + '%';
      el.style.height = ((v.dir === 'v' ? v.len : 1) * 100 / 6) + '%';
      el.innerHTML = vehicleSVG(v, i);
      el.addEventListener('pointerdown', event => beginDrag(event, i, el));
      lotEl.append(el);
    });
    movesEl.textContent = String(moves);
    restartBtn.disabled = !playing || moves === 0;
  }

  function occupancy(skip) {
    const grid = new Array(36).fill(-1);
    vehicles.forEach((v, i) => {
      if (i === skip) return;
      for (let k = 0; k < v.len; k++) {
        grid[(v.y + (v.dir === 'v' ? k : 0)) * 6 + (v.x + (v.dir === 'h' ? k : 0))] = i;
      }
    });
    return grid;
  }
  function slideRange(i) {
    const v = vehicles[i];
    const grid = occupancy(i);
    let lo = 0, hi = 0;
    if (v.dir === 'h') {
      for (let x = v.x - 1; x >= 0 && grid[v.y * 6 + x] === -1; x--) lo++;
      for (let x = v.x + v.len; x < 6 && grid[v.y * 6 + x] === -1; x++) hi++;
    } else {
      for (let y = v.y - 1; y >= 0 && grid[y * 6 + v.x] === -1; y--) lo++;
      for (let y = v.y + v.len; y < 6 && grid[y * 6 + v.x] === -1; y++) hi++;
    }
    return { lo, hi };
  }

  function beginDrag(event, i, el) {
    if (!playing || drag) return;
    event.preventDefault();
    ensureAudio();
    const v = vehicles[i];
    const rect = lotEl.getBoundingClientRect();
    const { lo, hi } = slideRange(i);
    drag = {
      i, el, startX: event.clientX, startY: event.clientY,
      cell: rect.width / 6, lo, hi, delta: 0,
      from: v.dir === 'h' ? v.x : v.y
    };
    el.classList.add('drag');
    el.setPointerCapture(event.pointerId);
    el.addEventListener('pointermove', moveDrag);
    el.addEventListener('pointerup', endDrag, { once: true });
    el.addEventListener('pointercancel', endDrag, { once: true });
  }
  function moveDrag(event) {
    if (!drag) return;
    const v = vehicles[drag.i];
    const px = v.dir === 'h' ? event.clientX - drag.startX : event.clientY - drag.startY;
    const cells = Math.max(-drag.lo, Math.min(drag.hi, px / drag.cell));
    drag.delta = cells;
    drag.el.style.transform = v.dir === 'h'
      ? `translate(${cells * drag.cell}px, 0)`
      : `translate(0, ${cells * drag.cell}px)`;
  }
  function endDrag() {
    if (!drag) return;
    const { i, el, delta, from } = drag;
    const v = vehicles[i];
    el.classList.remove('drag');
    el.style.transform = '';
    el.removeEventListener('pointermove', moveDrag);
    drag = null;
    const step = Math.round(delta);
    if (step !== 0) {
      if (v.dir === 'h') v.x += step; else v.y += step;
      moves++;
      sndSlide();
      render();
      if (vehicles[0].x === 4) celebrateExit();
    } else {
      if (Math.abs(delta) > 0.12) sndBump();
      render();
    }
    void from;
  }

  function celebrateExit() {
    const redEl = lotEl.querySelector('.rh-car.red');
    playing = false;
    if (redEl) {
      redEl.classList.add('out');
      redEl.style.left = (5 * 100 / 6) + '%';
    }
    setTimeout(() => finishGame(true), 620);
  }

  function scoreNow() {
    return Math.max(200, 1000 - Math.max(0, moves - par) * 20 - seconds * 2);
  }

  function finishGame(completed) {
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
    gameScores.finish(scoreNow(), completed);
    if (completed) {
      sndFinish();
      verdict.textContent = moves <= par ? copy[language].perfect : copy[language].win;
      turnLine.textContent = copy[language].great;
    } else {
      verdict.textContent = copy[language].stopped;
    }
    board.classList.add('preview');
    renderButtons();
    render();
  }

  function begin() {
    if (playing) return;
    ensureAudio();
    gameScores.start(level);
    playing = true;
    if (previewFresh) previewFresh = false;
    else {
      puzzleIndex[level] = (puzzleIndex[level] + 1) % LEVELS[level].length;
      loadPuzzle();
    }
    seconds = 0;
    timeEl.textContent = '0';
    verdict.textContent = '';
    board.classList.remove('preview');
    turnLine.textContent = copy[language].go;
    renderButtons();
    render();
    timer = setInterval(() => {
      seconds++;
      timeEl.textContent = String(seconds);
    }, 1000);
  }

  function stopGame() {
    if (!playing) return;
    finishGame(false);
  }

  function renderButtons() {
    start.disabled = playing;
    stop.hidden = !playing;
  }

  start.addEventListener('click', begin);
  stop.addEventListener('click', stopGame);
  restartBtn.addEventListener('click', () => {
    if (!playing) return;
    vehicles = initial.map(v => ({ ...v }));
    moves = 0;
    sndSlide();
    render();
  });
  sound.addEventListener('click', () => {
    muted = !muted;
    sound.setAttribute('aria-pressed', String(!muted));
    sound.textContent = copy[language][muted ? 'off' : 'on'];
    if (!muted) { ensureAudio(); sndSlide(); }
  });
  levelButtons.forEach(button => button.addEventListener('click', () => {
    if (playing) return;
    level = button.dataset.level;
    levelButtons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    gameScores.showLevel(level);
    previewFresh = true;
    loadPuzzle();
  }));

  function renderLanguage() {
    document.documentElement.lang = language;
    staticLabels.forEach(({ element, property, [language === 'ja' ? 'ja' : 'en']: value }) => {
      if (property === 'textContent') element.textContent = value;
      else element.setAttribute(property, value);
    });
    sound.textContent = copy[language][muted ? 'off' : 'on'];
    if (!playing) turnLine.textContent = copy[language].go;
  }
  if (typeof momoLanguage !== 'undefined') {
    momoLanguage.subscribe(lang => { language = lang; renderLanguage(); });
  }

  // Small handle for automated checks (and future debugging).
  window.RushHour = {
    LEVELS, slideRange,
    state: () => ({ level, puzzle: puzzleIndex[level], vehicles, moves, playing })
  };

  gameScores.showLevel(level);
  loadPuzzle();
  renderButtons();
  turnLine.textContent = copy[language].go;

  // Demo hook for screenshots: #demo starts a round and slides two cars.
  if (location.hash.includes('demo')) {
    begin();
    let slid = 0;
    for (let i = 1; i < vehicles.length && slid < 2; i++) {
      const { lo, hi } = slideRange(i);
      const step = hi > 0 ? hi : -lo;
      if (!step) continue;
      if (vehicles[i].dir === 'h') vehicles[i].x += step; else vehicles[i].y += step;
      moves++;
      slid++;
    }
    render();
  }
})();
