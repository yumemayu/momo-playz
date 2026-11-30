'use strict';
/* Nonogram — read the row/column number clues, fill the right squares,
   and a picture appears. Hints are computed from the picture data, and a
   round is won when the filled squares match the picture exactly.
   Finishing paints the picture in its real colours as the reward. */
(() => {
  const copy = {
    ja: {
      go: '数字をヒントに塗ってみよう！',
      win: name => `${name}が できた！🎉`,
      fast: 'はやい！すごい！',
      good: 'よくできました！',
      stopped: 'とちゅうでやめたよ',
      on: 'おと ON',
      off: 'おと OFF'
    },
    en: {
      go: 'Use the number clues and fill the squares!',
      win: name => `You made a ${name}! 🎉`,
      fast: 'So fast — amazing!',
      good: 'Great job!',
      stopped: 'Round stopped',
      on: 'Sound on',
      off: 'Sound off'
    }
  };

  /* Picture data — verified with a checker script: every picture is
     square, has no fully empty row or column, and every character used
     has a palette colour. Normal #1 is the heart from the approved mock
     (row hints 2 2 / 7 / 7 / 5 / 3 / 2 / 1, column hints 2 4 6 6 5 4 2). */
  const PICTURES = {
    easy: [
      { name: ['ハート', 'Heart'], palette: { X: '#ff6b9d' }, rows: ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'] },
      { name: ['ほし', 'Star'], palette: { X: '#f6b73e' }, rows: ['..X..', '.XXX.', 'XXXXX', '.XXX.', 'X.X.X'] },
      { name: ['おうち', 'House'], palette: { R: '#ff9f5a', W: '#ffe8c9' }, rows: ['..R..', '.RRR.', 'RRRRR', '.WWW.', '.WWW.'] },
      { name: ['きのこ', 'Mushroom'], palette: { C: '#ff6b6b', S: '#ffe8c9' }, rows: ['.CCC.', 'CCCCC', 'CCCCC', '..S..', '..S..'] }
    ],
    normal: [
      { name: ['ハート', 'Heart'], palette: { X: '#ff5d8f' }, rows: ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '..XX...', '...X...'] },
      { name: ['ねこ', 'Cat'], palette: { X: '#ffb37e', N: '#ff8fb8' }, rows: ['X.....X', 'XX...XX', 'XX.X.XX', 'XXXNXXX', 'XXXXXXX', '.XXXXX.', '..XXX..'] },
      { name: ['き', 'Tree'], palette: { X: '#58cf9e', T: '#b57e42' }, rows: ['...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', '.XXXXX.', '...T...', '...T...'] },
      { name: ['かさ', 'Umbrella'], palette: { X: '#ff6b6b' }, rows: ['.XXXXX.', 'XXXXXXX', 'X.XXX.X', '...X...', '...X...', '..XX...', '..X....'] }
    ],
    hard: [
      { name: ['ハート', 'Heart'], palette: { X: '#ff5d8f' }, rows: ['.XXX..XXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXX.', '..XXXXXX..', '...XXXX...', '...XXXX...', '....XX....'] },
      { name: ['でんしゃ', 'Train'], palette: { X: '#6ec6ff', T: '#9aa5b1' }, rows: ['.XX.......', '.XX...XXX.', '.XX...X.X.', '.XXXXXX.X.', '.XXXXXXXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XX.XX.XX.', '.XX.XX.XX.', 'TTTTTTTTTT'] },
      { name: ['ねこ', 'Cat'], palette: { X: '#ffb37e', N: '#ff8fb8' }, rows: ['XX......XX', 'XXX....XXX', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XX.XXXX.XX', 'XXXXXXXXXX', 'XXXXNNXXXX', '.XXXXXXXX.', '.XXXXXXXX.', '..XXXXXX..'] },
      { name: ['ロケット', 'Rocket'], palette: { X: '#ff6b6b', W: '#d9f0fb', F: '#ffb340' }, rows: ['....XX....', '...XXXX...', '...XXXX...', '...XWWX...', '...XXXX...', '..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXXX', 'XX..FF..XX', '....FF....'] }
    ]
  };

  function runs(line) {
    const out = [];
    let n = 0;
    for (const ch of line) {
      if (ch !== '.') n++;
      else if (n) { out.push(n); n = 0; }
    }
    if (n) out.push(n);
    return out.length ? out : [0];
  }
  function hintsFor(pic) {
    const size = pic.rows.length;
    return {
      rows: pic.rows.map(r => runs(r)),
      cols: Array.from({ length: size }, (_, c) => runs(pic.rows.map(r => r[c]).join('')))
    };
  }

  const gridEl = document.querySelector('#grid');
  const board = document.querySelector('#board');
  const qnumEl = document.querySelector('#qnum');
  const leftEl = document.querySelector('#left');
  const timeEl = document.querySelector('#time');
  const turnLine = document.querySelector('#turn-line');
  const verdict = document.querySelector('#ng-verdict');
  const start = document.querySelector('#start');
  const stop = document.querySelector('#stop');
  const sound = document.querySelector('#sound');
  const modeFill = document.querySelector('#mode-fill');
  const modeX = document.querySelector('#mode-x');
  const levelButtons = Array.from(document.querySelectorAll('[data-level]'));

  const staticLabels = [['data-en', 'textContent'], ['data-en-label', 'aria-label'], ['data-en-placeholder', 'placeholder']]
    .flatMap(([data, property]) => Array.from(document.querySelectorAll('[' + data + ']'), element => ({
      element, property, en: element.getAttribute(data),
      ja: property === 'textContent' ? element.textContent : element.getAttribute(property)
    })));

  let language = 'en';
  let level = 'normal';
  let playing = false;
  let picIndex = { easy: 0, normal: 0, hard: 0 };
  let pic = null;
  let hints = null;
  let size = 0;
  let cells = [];
  let mode = 'fill';
  let painting = false;
  let paintValue = 1;
  let revealed = false;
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
  const sndFill = n => tone(500 + (n % 12) * 40, 0, 0.08, 'triangle', 0.1);
  const sndMark = () => tone(340, 0, 0.06, 'sine', 0.08);
  const sndFinish = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.12));

  function loadPicture() {
    pic = PICTURES[level][picIndex[level]];
    hints = hintsFor(pic);
    size = pic.rows.length;
    cells = Array.from({ length: size * size }, () => 0);
    revealed = false;
    qnumEl.textContent = `${picIndex[level] + 1} / ${PICTURES[level].length}`;
    render();
    updateLeft();
  }

  function solutionAt(r, c) { return pic.rows[r][c] !== '.'; }
  function filledCount() {
    let n = 0;
    cells.forEach((v, i) => { if (v === 1 && solutionAt(Math.floor(i / size), i % size)) n++; });
    return n;
  }
  function totalFilled() { return pic.rows.join('').replace(/\./g, '').length; }
  function updateLeft() { leftEl.textContent = String(totalFilled() - filledCount()); }

  function render() {
    gridEl.innerHTML = '';
    gridEl.style.gridTemplateColumns = `auto repeat(${size}, 1fr)`;
    const corner = document.createElement('div');
    corner.className = 'ng-corner';
    gridEl.append(corner);
    hints.cols.forEach(col => {
      const el = document.createElement('div');
      el.className = 'ng-chint';
      el.innerHTML = col.map(n => `<span>${n}</span>`).join('');
      gridEl.append(el);
    });
    for (let r = 0; r < size; r++) {
      const rh = document.createElement('div');
      rh.className = 'ng-rhint';
      rh.textContent = hints.rows[r].join(' ');
      gridEl.append(rh);
      for (let c = 0; c < size; c++) {
        const i = r * size + c;
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'ng-cell'
          + ((c + 1) % 5 === 0 && c < size - 1 ? ' edge-r' : '')
          + ((r + 1) % 5 === 0 && r < size - 1 ? ' edge-b' : '');
        cell.dataset.index = String(i);
        cell.setAttribute('aria-label', `Row ${r + 1} column ${c + 1}`);
        if (revealed) {
          const ch = pic.rows[r][c];
          if (ch !== '.') { cell.style.background = pic.palette[ch]; cell.style.borderColor = pic.palette[ch]; }
        } else if (cells[i] === 1) {
          cell.classList.add('filled');
        } else if (cells[i] === 2) {
          cell.classList.add('x');
          cell.textContent = '✕';
        }
        cell.addEventListener('pointerdown', event => {
          event.preventDefault();
          if (!playing || revealed) return;
          ensureAudio();
          painting = true;
          paintValue = mode === 'fill' ? (cells[i] === 1 ? 0 : 1) : (cells[i] === 2 ? 0 : 2);
          applyCell(i, paintValue);
        });
        cell.addEventListener('pointerenter', () => {
          if (painting && playing && !revealed) applyCell(i, paintValue);
        });
        gridEl.append(cell);
      }
    }
  }
  window.addEventListener('pointerup', () => { painting = false; });

  function applyCell(i, value) {
    if (cells[i] === value) return;
    cells[i] = value;
    if (value === 1) sndFill(filledCount()); else if (value === 2) sndMark();
    render();
    updateLeft();
    if (isComplete()) finishGame(true);
  }

  function isComplete() {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if ((cells[r * size + c] === 1) !== solutionAt(r, c)) return false;
      }
    }
    return true;
  }

  function scoreNow() {
    return Math.max(200, 1000 - seconds * 3);
  }

  function finishGame(completed) {
    playing = false;
    painting = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (completed) revealed = true;
    gameScores.finish(scoreNow(), completed);
    if (completed) {
      sndFinish();
      board.classList.add('won');
      const name = language === 'ja' ? pic.name[0] : pic.name[1];
      verdict.textContent = copy[language].win(name);
      turnLine.textContent = seconds <= 90 ? copy[language].fast : copy[language].good;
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
      picIndex[level] = (picIndex[level] + 1) % PICTURES[level].length;
      loadPicture();
    }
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

  function setMode(next) {
    mode = next;
    modeFill.setAttribute('aria-pressed', String(mode === 'fill'));
    modeX.setAttribute('aria-pressed', String(mode === 'x'));
  }
  modeFill.addEventListener('click', () => setMode('fill'));
  modeX.addEventListener('click', () => setMode('x'));
  start.addEventListener('click', begin);
  stop.addEventListener('click', stopGame);
  sound.addEventListener('click', () => {
    muted = !muted;
    sound.setAttribute('aria-pressed', String(!muted));
    sound.textContent = copy[language][muted ? 'off' : 'on'];
    if (!muted) { ensureAudio(); sndMark(); }
  });
  levelButtons.forEach(button => button.addEventListener('click', () => {
    if (playing) return;
    level = button.dataset.level;
    levelButtons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    gameScores.showLevel(level);
    previewFresh = true;
    loadPicture();
  }));

  function renderLanguage() {
    document.documentElement.lang = language;
    staticLabels.forEach(({ element, property, [language === 'ja' ? 'ja' : 'en']: value }) => {
      if (property === 'textContent') element.textContent = value;
      else element.setAttribute(property, value);
    });
    sound.textContent = copy[language][muted ? 'off' : 'on'];
    if (!playing && !revealed) turnLine.textContent = copy[language].go;
  }
  if (typeof momoLanguage !== 'undefined') {
    momoLanguage.subscribe(lang => { language = lang; renderLanguage(); });
  }

  // Small handle for automated checks (and future debugging).
  window.Nonogram = {
    PICTURES, hintsFor,
    state: () => ({ level, picIndex: picIndex[level], cells: [...cells], playing, revealed })
  };

  gameScores.showLevel(level);
  loadPicture();
  renderButtons();
  turnLine.textContent = copy[language].go;

  // Demo hooks for screenshots: #demo plays part-way, #reveal completes.
  if (location.hash.includes('demo') || location.hash.includes('reveal')) {
    begin();
    const solution = [];
    const blanks = [];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      (solutionAt(r, c) ? solution : blanks).push(r * size + c);
    }
    if (location.hash.includes('reveal')) {
      solution.forEach(i => { cells[i] = 1; });
      render(); updateLeft();
      if (isComplete()) finishGame(true);
    } else {
      solution.slice(0, Math.floor(solution.length * 0.55)).forEach(i => { cells[i] = 1; });
      blanks.slice(0, 2).forEach(i => { cells[i] = 2; });
      render(); updateLeft();
    }
  }
})();
