'use strict';
/* Water Sort — tap a tube, tap another to pour. One colour per tube wins.
   Puzzles are dealt at random and kept only when the built-in solver can
   finish them, so every round is guaranteed solvable. */
(() => {
  const copy = {
    ja: {
      go: '注ぎ分けて、1本に1色にしよう！',
      pick: 'どの管に注ぐ？',
      win: 'ぜんぶ分けられた！すごい！🎉',
      fast: 'はやい！きれいに分けられたね！',
      good: 'よくできました！',
      stopped: 'とちゅうでやめたよ',
      on: 'おと ON',
      off: 'おと OFF'
    },
    en: {
      go: 'Sort the colours — one colour in each tube!',
      pick: 'Which tube will you pour into?',
      win: 'All sorted! Amazing! 🎉',
      fast: 'So fast — beautifully sorted!',
      good: 'Great job!',
      stopped: 'Round stopped',
      on: 'Sound on',
      off: 'Sound off'
    }
  };

  /* PURE-LOGIC-START */
  const CAPACITY = 4;
  const LEVELS = { easy: 4, normal: 5, hard: 6 };

  function topRun(tube) {
    if (!tube.length) return 0;
    const top = tube[tube.length - 1];
    let run = 0;
    for (let i = tube.length - 1; i >= 0 && tube[i] === top; i--) run++;
    return run;
  }
  function isPure(tube) {
    return tube.length > 0 && tube.every(c => c === tube[0]);
  }
  function isSolved(tubes) {
    return tubes.every(tube => tube.length === 0 || (tube.length === CAPACITY && isPure(tube)));
  }
  function canPour(tubes, from, to) {
    if (from === to) return false;
    const src = tubes[from], dst = tubes[to];
    if (!src.length || dst.length >= CAPACITY) return false;
    return dst.length === 0 || dst[dst.length - 1] === src[src.length - 1];
  }
  function pourAmount(tubes, from, to) {
    return Math.min(topRun(tubes[from]), CAPACITY - tubes[to].length);
  }
  function applyPour(tubes, from, to) {
    const next = tubes.map(t => [...t]);
    const amount = pourAmount(next, from, to);
    for (let i = 0; i < amount; i++) next[to].push(next[from].pop());
    return next;
  }
  // Depth-first solver with a visited set and a node budget. Used only to
  // verify generated puzzles, never to play for the child.
  function solvePuzzle(start, budget = 80000) {
    const seen = new Set();
    let nodes = 0;
    function dfs(tubes) {
      if (isSolved(tubes)) return true;
      if (++nodes > budget) return false;
      const key = tubes.map(t => t.join('')).sort().join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      const moves = [];
      for (let i = 0; i < tubes.length; i++) {
        if (!tubes[i].length) continue;
        if (tubes[i].length === CAPACITY && isPure(tubes[i])) continue;
        for (let j = 0; j < tubes.length; j++) {
          if (!canPour(tubes, i, j)) continue;
          const dst = tubes[j];
          if (dst.length === 0 && isPure(tubes[i])) continue; // pointless shuffle
          moves.push([dst.length === 0 ? 1 : 0, i, j]);
        }
      }
      moves.sort((a, b) => a[0] - b[0]); // prefer pouring onto a colour
      for (const [, i, j] of moves) {
        if (dfs(applyPour(tubes, i, j))) return true;
      }
      return false;
    }
    return dfs(start.map(t => [...t]));
  }
  function generatePuzzle(colorCount, rng = Math.random) {
    const tubeCount = colorCount + 2;
    for (let attempt = 0; attempt < 300; attempt++) {
      const units = [];
      for (let c = 0; c < colorCount; c++) for (let k = 0; k < CAPACITY; k++) units.push(c);
      for (let i = units.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [units[i], units[j]] = [units[j], units[i]];
      }
      const tubes = Array.from({ length: tubeCount }, () => []);
      units.forEach((unit, i) => tubes[Math.floor(i / CAPACITY)].push(unit));
      // Keep the deal lively: no tube may start already finished.
      if (tubes.some(t => t.length === CAPACITY && isPure(t))) continue;
      if (isSolved(tubes)) continue;
      if (solvePuzzle(tubes)) return tubes;
    }
    return null;
  }
  /* PURE-LOGIC-END */

  const PALETTE = ['#ff8fb8', '#6ec6ff', '#ffd93d', '#95e1a3', '#b79ced', '#ffb37e'];

  const tubesEl = document.querySelector('#tubes');
  const board = document.querySelector('#board');
  const movesEl = document.querySelector('#moves');
  const timeEl = document.querySelector('#time');
  const turnLine = document.querySelector('#turn-line');
  const verdict = document.querySelector('#ws-verdict');
  const start = document.querySelector('#start');
  const stop = document.querySelector('#stop');
  const sound = document.querySelector('#sound');
  const undoBtn = document.querySelector('#undo');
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
  let tubes = [];
  let initial = [];
  let history = [];
  let selected = -1;
  let moves = 0;
  let seconds = 0;
  let timer = null;
  let previewFresh = true;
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
  const sndPour = fill => tone(420 + fill * 90, 0, 0.12, 'sine', 0.12);
  const sndPick = () => tone(660, 0, 0.07, 'triangle', 0.1);
  const sndBad = () => tone(170, 0, 0.18, 'square', 0.06);
  const sndFinish = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.12));

  function render() {
    tubesEl.innerHTML = '';
    tubes.forEach((tube, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'ws-tube'
        + (i === selected ? ' selected' : '')
        + (tube.length === CAPACITY && isPure(tube) ? ' done' : '');
      el.setAttribute('aria-label', `Tube ${i + 1}`);
      tube.forEach((color, k) => {
        const seg = document.createElement('span');
        seg.className = 'ws-seg' + (k === tube.length - 1 ? ' top' : '');
        seg.style.background = PALETTE[color];
        el.append(seg);
      });
      el.addEventListener('click', () => tapTube(i, el));
      tubesEl.append(el);
    });
    movesEl.textContent = String(moves);
    undoBtn.disabled = !playing || history.length === 0;
    restartBtn.disabled = !playing || moves === 0;
  }

  function tapTube(i, el) {
    if (!playing) return;
    ensureAudio();
    if (selected === -1) {
      if (!tubes[i].length) return;
      selected = i;
      sndPick();
      turnLine.textContent = copy[language].pick;
      render();
      return;
    }
    if (selected === i) {
      selected = -1;
      turnLine.textContent = copy[language].go;
      render();
      return;
    }
    if (canPour(tubes, selected, i)) {
      history.push(tubes.map(t => [...t]));
      tubes = applyPour(tubes, selected, i);
      moves++;
      selected = -1;
      sndPour(tubes[i].length);
      turnLine.textContent = copy[language].go;
      render();
      if (isSolved(tubes)) finishGame(true);
    } else {
      sndBad();
      el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 380);
      if (tubes[i].length) { selected = i; render(); }
    }
  }

  function scoreNow() {
    return Math.max(200, 1000 - seconds * 5);
  }

  function finishGame(completed) {
    playing = false;
    selected = -1;
    if (timer) { clearInterval(timer); timer = null; }
    gameScores.finish(scoreNow(), completed);
    if (completed) {
      sndFinish();
      board.classList.add('won');
      verdict.textContent = seconds <= 60 ? copy[language].fast : copy[language].win;
      turnLine.textContent = copy[language].win;
    } else {
      verdict.textContent = copy[language].stopped;
    }
    board.classList.add('preview');
    renderButtons();
    render();
  }

  function newPuzzle() {
    const puzzle = generatePuzzle(LEVELS[level]);
    tubes = puzzle ? puzzle.map(t => [...t]) : [];
    initial = tubes.map(t => [...t]);
    history = [];
    selected = -1;
    moves = 0;
  }

  function begin() {
    if (playing) return;
    ensureAudio();
    gameScores.start(level);
    playing = true;
    if (previewFresh) previewFresh = false;
    else newPuzzle();
    seconds = 0;
    timeEl.textContent = '0';
    verdict.textContent = '';
    board.classList.remove('preview', 'won');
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
  undoBtn.addEventListener('click', () => {
    if (!playing || !history.length) return;
    tubes = history.pop();
    moves = Math.max(0, moves - 1);
    selected = -1;
    sndPick();
    render();
  });
  restartBtn.addEventListener('click', () => {
    if (!playing) return;
    tubes = initial.map(t => [...t]);
    history = [];
    moves = 0;
    selected = -1;
    sndPick();
    render();
  });
  sound.addEventListener('click', () => {
    muted = !muted;
    sound.setAttribute('aria-pressed', String(!muted));
    sound.textContent = copy[language][muted ? 'off' : 'on'];
    if (!muted) { ensureAudio(); sndPick(); }
  });
  levelButtons.forEach(button => button.addEventListener('click', () => {
    if (playing) return;
    level = button.dataset.level;
    levelButtons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    gameScores.showLevel(level);
    newPuzzle();
    previewFresh = true;
    render();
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
  window.WaterSort = {
    generatePuzzle, solvePuzzle,
    state: () => ({ tubes, moves, seconds, playing, selected })
  };

  gameScores.showLevel(level);
  newPuzzle();
  render();
  renderButtons();
  turnLine.textContent = copy[language].go;

  // Demo hook for screenshots: #demo starts a round and pours a few times.
  if (location.hash.includes('demo')) {
    begin();
    for (let step = 0; step < 3; step++) {
      let poured = false;
      for (let i = 0; i < tubes.length && !poured; i++) {
        for (let j = 0; j < tubes.length && !poured; j++) {
          if (canPour(tubes, i, j)) {
            history.push(tubes.map(t => [...t]));
            tubes = applyPour(tubes, i, j);
            moves++;
            poured = true;
          }
        }
      }
      if (!poured) break;
    }
    const pickable = tubes.findIndex(t => t.length && !(t.length === CAPACITY && isPure(t)));
    if (pickable >= 0) selected = pickable;
    render();
  }
})();
