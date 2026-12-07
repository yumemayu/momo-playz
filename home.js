/* Top page: greeting, Today (challenge + missions), Continue, Charts,
   New games, category filter. Missions auto-check — never tap to toggle. */
(() => {
  // NEW badges disappear once their date has passed.
  const now = new Date();
  const today = now.getFullYear()
    + '-' + String(now.getMonth() + 1).padStart(2, '0')
    + '-' + String(now.getDate()).padStart(2, '0');
  document.querySelectorAll('.new-badge[data-new-until]').forEach((badge) => {
    if (badge.dataset.newUntil < today) badge.remove();
  });

  // Recently played: remember which picker cards were tapped.
  const KEY = 'momoRecentGames';
  const MAX = 8;
  const mainPicker = document.querySelector('main nav.game-picker[aria-labelledby="all-games-title"]');
  const section = document.getElementById('recent');
  const recentPicker = document.getElementById('recent-picker');
  if (!mainPicker || !section || !recentPicker) return;

  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || [];
    } catch (error) {
      return [];
    }
  };
  const save = (list) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch (error) { /* ignore */ }
  };
  const pathOf = (link) => new URL(link.getAttribute('href'), window.location.href).pathname;

  const main = document.querySelector('main');
  if (main) {
    main.addEventListener('click', (event) => {
      const link = event.target.closest('nav.game-picker a, .toy-play, #challenge-play, #chart-list a');
      if (!link || link.pathname.endsWith('/sticker-book/')) return;
      const path = pathOf(link);
      const list = load().filter((item) => item !== path);
      list.unshift(path);
      save(list.slice(0, MAX));
      // Mission 1: first time opening this game on this device.
      const dir = path.split('/').filter(Boolean).pop();
      if (dir) {
        const playedKey = 'momo:played:' + dir;
        let isNew = false;
        try {
          isNew = !localStorage.getItem(playedKey);
          if (isNew) localStorage.setItem(playedKey, new Date().toISOString().slice(0, 10));
        } catch {}
        if (isNew && window.momoStickers) window.momoStickers.markMission3('m1');
      }
    });
  }

  function renderRecent() {
    const byPath = new Map();
    mainPicker.querySelectorAll('a').forEach((link) => byPath.set(pathOf(link), link));
    recentPicker.textContent = '';
    let shown = 0;
    load().forEach((path) => {
      const source = byPath.get(path);
      if (!source) return;
      recentPicker.append(source.cloneNode(true));
      shown += 1;
    });
    section.hidden = shown === 0;
  }
  renderRecent();
  // Rebuild the clones after a language switch so their names follow.
  if (typeof momoLanguage !== 'undefined') momoLanguage.subscribe(renderRecent);
})();

/* Greeting under the title: the saved nickname, or a plain Hello. */
(() => {
  const line = document.getElementById('hello-line');
  if (!line || typeof momoNickname === 'undefined') return;
  const render = () => {
    const name = momoNickname.read();
    line.textContent = name
      ? `👋 Hello, ${name}! 今日もあそぼう！ 🌈`
      : '👋 Hello! 今日もあそぼう！ 🌈';
    line.hidden = false;
  };
  render();
  window.addEventListener('storage', event => {
    if (momoNickname.matches(event.key)) render();
  });
  window.addEventListener('pageshow', render);
})();

/* Clone a picker card's art for reuse outside the picker (Charts rows,
   Today challenge). Some games paint their art with CSS on an empty
   <span class="picker-illustration">, driven by the card's art class
   (e.g. .picker-bath .picker-illustration) — cloning the span alone
   loses that context and renders blank, so the art class travels along
   on a wrapper. */
function clonePickerArt(anchor) {
  const art = anchor?.firstElementChild?.cloneNode(true);
  if (!art) return null;
  if (art.classList && art.classList.contains('picker-illustration')) {
    const artClass = Array.from(anchor.classList).find(c => c.startsWith('picker-'));
    if (artClass) {
      const wrap = document.createElement('span');
      wrap.className = 'picker-art-clone ' + artClass;
      wrap.append(art);
      return wrap;
    }
  }
  return art;
}

/* Today: the date-picked challenge, three auto-checking missions, and the
   progress bar. Completing all three awards +30 gems once per day. */
(() => {
  if (!window.momoStickers) return;
  const card = document.getElementById('today-card');
  if (!card) return;
  const mainPicker = document.querySelector('main nav.game-picker[aria-labelledby="all-games-title"]');
  const pick = (en, ja) => (typeof momoLanguage !== 'undefined' && momoLanguage.pick) ? momoLanguage.pick(en, ja) : en;
  const anchorForDir = dir => mainPicker?.querySelector(`a[href="./${dir}/"], a[href="${dir}/"]`) || null;

  const MISSIONS = [
    { id: 'm1', en: 'Play a new game', ja: 'はじめてのゲームで遊ぼう' },
    { id: 'm2', en: "Clear today's challenge", ja: '今日の挑戦をクリアしよう' },
    { id: 'm3', en: 'Earn 20 gems today', ja: '今日ジェムを20ためる' }
  ];

  function renderToday() {
    const challenge = momoStickers.todayChallenge();
    const state = momoStickers.mission3State();
    // Challenge row.
    const artBox = document.getElementById('challenge-art');
    const anchor = anchorForDir(challenge.dir);
    artBox.replaceChildren();
    const art = clonePickerArt(anchor);
    if (art) artBox.append(art);
    document.getElementById('challenge-name').textContent = pick(challenge.en, challenge.ja);
    const nameJa = document.getElementById('challenge-name-ja');
    nameJa.textContent = challenge.ja;
    nameJa.hidden = document.documentElement.lang.startsWith('ja');
    const play = document.getElementById('challenge-play');
    play.href = './' + challenge.dir + '/';
    play.textContent = pick('Play →', 'あそぶ →');
    const streak = momoStickers.challengeStreak();
    const streakEl = document.getElementById('challenge-streak');
    streakEl.hidden = streak <= 0;
    if (streak > 0) streakEl.textContent = pick(`🔥${streak} days in a row`, `🔥${streak}日連続`);
    // Missions.
    const doneById = { m1: state.m1, m2: state.m2, m3: state.m3 };
    const list = document.getElementById('mission-list');
    list.replaceChildren();
    let done = 0;
    MISSIONS.forEach(mission => {
      const isDone = !!doneById[mission.id];
      if (isDone) done += 1;
      const li = document.createElement('li');
      li.className = isDone ? 'done' : '';
      const box = document.createElement('span');
      box.className = 'mission-box';
      box.setAttribute('aria-hidden', 'true');
      box.textContent = isDone ? '✅' : '⬜';
      const text = document.createElement('span');
      text.className = 'mission-text';
      text.textContent = pick(mission.en, mission.ja);
      li.append(box, text);
      list.append(li);
    });
    document.getElementById('mission-bar-fill').style.width = Math.round((done / MISSIONS.length) * 100) + '%';
    document.getElementById('mission-progress-text').textContent = done === MISSIONS.length
      ? pick('3/3 · All done! +30 gems! 🎉', '3/3 · ぜんぶクリア！ +30ジェム！🎉')
      : pick(`${done}/3 · +30 gems`, `${done}/3 · +30ジェム`);
    // Award the all-three bonus if this visit completes the set.
    momoStickers.checkMissionBonus();
  }

  momoStickers.subscribe(renderToday);
  if (typeof momoLanguage !== 'undefined') momoLanguage.subscribe(renderToday);
  window.addEventListener('pageshow', renderToday);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderToday();
  });
  setInterval(renderToday, 60000);
  renderToday();
})();

/* Charts: one section, two tabs — Popular (plays) and Best (top score). */
(() => {
  const CHARTS_URL = 'https://script.google.com/macros/s/AKfycbwIZWAIOqgmjctFItur6QacLZqf2zL6paAyLxFeCoV1cAnD2O3yV70ZiKiprBi1xTdIVQ/exec';
  const list = document.getElementById('chart-list');
  const note = document.getElementById('chart-note');
  const tabs = Array.from(document.querySelectorAll('.chart-tab'));
  if (!list || !note || !tabs.length) return;
  const mainPicker = document.querySelector('main nav.game-picker[aria-labelledby="all-games-title"]');
  const pick = (en, ja) => (typeof momoLanguage !== 'undefined' && momoLanguage.pick) ? momoLanguage.pick(en, ja) : en;
  const anchorForDir = dir => mainPicker?.querySelector(`a[href="./${dir}/"], a[href="${dir}/"]`) || null;

  let chartTab = 'pop';
  let chartGen = 0;
  let bestRequest = null;

  /* Best cache: last saved best-per-game rows. Rendered instantly like
     the Popular cache; refreshed in the background. Empty results are
     never saved (the v9 endpoint answers [] until v10 is deployed). */
  const BEST_CACHE_KEY = 'momo:best:v1';
  function readBestCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(BEST_CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.rows) && cached.rows.length) return cached.rows;
    } catch { /* storage unavailable */ }
    return null;
  }
  function writeBestCache(rows) {
    try { localStorage.setItem(BEST_CACHE_KEY, JSON.stringify({ at: Date.now(), rows })); } catch { /* storage unavailable */ }
  }

  function fetchBest() {
    if (!bestRequest) {
      bestRequest = fetch(CHARTS_URL + '?action=best')
        .then(res => res.json())
        .then(data => (data && Array.isArray(data.rows)) ? data.rows : [])
        .then(rows => { if (rows.length) writeBestCache(rows); return rows; })
        .catch(() => []);
    }
    return bestRequest;
  }

  function chartRow({ rank, anchor, meta, score }) {
    const a = document.createElement('a');
    a.className = 'chart-row';
    a.href = anchor.getAttribute('href');
    if (rank) {
      const r = document.createElement('span');
      r.className = 'chart-rank';
      r.textContent = String(rank);
      a.append(r);
    }
    const art = clonePickerArt(anchor);
    if (art) a.append(art);
    const name = document.createElement('span');
    name.className = 'chart-name';
    name.textContent = anchor.querySelector('[data-ja]')?.textContent?.trim() || anchor.textContent.trim();
    a.append(name);
    if (meta) {
      const m = document.createElement('span');
      m.className = 'chart-meta';
      m.textContent = meta;
      a.append(m);
    }
    if (score !== null && score !== undefined) {
      const s = document.createElement('b');
      s.className = 'chart-score';
      s.textContent = score;
      a.append(s);
    }
    return a;
  }

  async function renderChart() {
    const gen = ++chartGen;
    tabs.forEach(b => {
      const on = b.dataset.chart === chartTab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    });
    list.replaceChildren();
    note.textContent = '';
    const loading = document.createElement('p');
    loading.className = 'chart-loading';
    loading.textContent = pick('Loading…', '読み込み中…');
    list.append(loading);
    if (chartTab === 'pop') {
      if (!window.momoPopular) {
        list.replaceChildren();
        note.textContent = pick('Play some games and the popular ones will appear here!', 'あそぶと人気のゲームが出てくるよ');
        return;
      }
      const renderPop = ({ metric, values }) => {
        const ranked = Object.entries(values)
          .filter(([, n]) => n > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);
        list.replaceChildren();
        if (!ranked.length) return false;
        ranked.forEach(([gameId, n], i) => {
          const dir = window.momoPopular.dirFor(gameId);
          const anchor = dir && anchorForDir(dir);
          if (!anchor) return;
          list.append(chartRow({
            rank: i + 1,
            anchor,
            meta: metric === 'plays'
              ? pick(`♥ ${n} plays`, `♥ ${n}回`)
              : pick(`♥ ${n} players`, `♥ ${n}にん`),
            score: null
          }));
        });
        return true;
      };
      // Instant first paint from the last saved ranking, then refresh.
      const cached = window.momoPopular.getCached ? window.momoPopular.getCached() : null;
      const shownCached = cached ? renderPop(cached) : false;
      if (!shownCached) {
        list.replaceChildren();
        list.append(loading);
      }
      const fresh = await window.momoPopular.get();
      if (gen !== chartGen || chartTab !== 'pop') return;
      if (fresh && fresh.values && Object.values(fresh.values).some(n => n > 0)) {
        renderPop(fresh);
      } else if (!shownCached) {
        list.replaceChildren();
        note.textContent = pick('Play some games and the popular ones will appear here!', 'あそぶと人気のゲームが出てくるよ');
      }
      return;
    }
    const renderBest = (rows) => {
      const shown = (rows || []).filter(r => {
        if (!r || !r.game) return false;
        const dir = window.momoPopular?.dirFor(r.game);
        return dir && anchorForDir(dir);
      }).slice(0, 8);
      list.replaceChildren();
      if (!shown.length) return false;
      shown.forEach(r => {
        const anchor = anchorForDir(window.momoPopular.dirFor(r.game));
        list.append(chartRow({ anchor, meta: r.name, score: String(r.score) }));
      });
      return true;
    };
    // Instant first paint from the last saved board, then refresh.
    const cachedBest = readBestCache();
    const shownCachedBest = cachedBest ? renderBest(cachedBest) : false;
    if (!shownCachedBest) {
      list.replaceChildren();
      list.append(loading);
    }
    const rows = await fetchBest();
    if (gen !== chartGen || chartTab !== 'best') return;
    if (rows && rows.length) {
      renderBest(rows);
    } else if (!shownCachedBest) {
      list.replaceChildren();
      note.textContent = pick('Play a game to appear on the board!', 'ゲームで遊ぶとここにのるよ');
    }
  }

  tabs.forEach(b => b.addEventListener('click', () => {
    if (chartTab === b.dataset.chart) return;
    chartTab = b.dataset.chart;
    renderChart();
  }));
  if (typeof momoLanguage !== 'undefined') momoLanguage.subscribe(renderChart);
  renderChart();
})();

/* Category filter for All Games (2026-11-19). */
(() => {
  const picker = document.querySelector('#all-games-picker');
  const chips = document.querySelector('#cat-chips');
  if (!picker || !chips) return;
  const CAT = {
    'tic-tac-toe': 'puzzle', 'cube-net': 'puzzle', 'cube-count': 'puzzle', 'shadow-light': 'puzzle',
    'whats-next': 'puzzle', 'flow': 'puzzle', 'lights-out': 'puzzle',
    'hit-blow': 'puzzle', 'minesweeper': 'puzzle', 'hanoi': 'puzzle',
    'quoridor': 'puzzle', 'cat-trap': 'puzzle', 'one-stroke': 'puzzle',
    'water-sort': 'puzzle', 'rush-hour': 'puzzle', 'nonogram': 'puzzle',
    'fry-catch': 'action', 'smiley-bun-catch': 'action', 'glasses-cat': 'action',
    'dodgeball': 'action', 'capybara-tap': 'action', 'pudding-table-jump': 'action',
    'slime-tower': 'action', 'chick-cross': 'action',
    'capybara-merge': 'relax', 'capybara-memory': 'relax', 'bun-owner': 'relax',
    'switch-shine': 'relax',
    'piano': 'music', 'clicky-keys': 'music', 'bun-lights': 'music'
  };
  picker.querySelectorAll('a[href]').forEach(a => {
    const dir = a.getAttribute('href').replace(/^\.\//, '').replace(/\/$/, '');
    a.dataset.cat = CAT[dir] || 'relax';
  });
  chips.addEventListener('click', e => {
    const btn = e.target.closest('.cat-chip');
    if (!btn) return;
    chips.querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('is-on', c === btn));
    const cat = btn.dataset.cat;
    picker.querySelectorAll('a[href]').forEach(a => {
      a.classList.toggle('cat-hide', cat !== 'all' && a.dataset.cat !== cat);
    });
  });
})();

/* The language toggle lives in the footer on the home page: it is set
   once and rarely changed, so the top right belongs to the coins. */
(() => {
  const pill = document.querySelector('.momo-language');
  const footer = document.querySelector('footer.feedback');
  if (pill && footer) footer.append(pill);
})();
