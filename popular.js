'use strict';
/* Home page shelves: new games + Charts data.
   New games: cloned from the main picker cards that still carry a NEW
   badge — no network needed.
   Popularity: ranked by how many times games were played (score posts).
   Fast path: the score service's ?action=popular (one request, includes
   play counts). Fallback: count distinct nicknames per game from the
   leaderboards. Cached in localStorage for 24 hours.
   The ranking data is exposed as window.momoPopular.get() so the Charts
   tab in home.js can render it as a list; dirFor() maps a score id back
   to its home-page card directory. */
(() => {
  const URL = 'https://script.google.com/macros/s/AKfycbwIZWAIOqgmjctFItur6QacLZqf2zL6paAyLxFeCoV1cAnD2O3yV70ZiKiprBi1xTdIVQ/exec';
  const CACHE_KEY = 'momo:popular:v4';
  const TTL = 24 * 60 * 60 * 1000;
  const GAMES = {
    'penguin-slide': ['penguin-slide', ['easy', 'medium', 'hard', 'impossible']],
    'cream-soda': ['cream-soda', Array.from({length: 12}, (_, index) => `stage-${index + 1}`)],
    'tic-tac-toe': ['tic-tac-toe', ['easy', 'normal-4x4', 'hard-5x5']],
    'fry-catch': ['fries', ['super-easy', 'easy', 'medium', 'hard', 'impossible']],
    'smiley-bun-catch': ['buns', ['super-easy', 'easy', 'medium', 'hard', 'impossible']],
    'glasses-cat': ['cats', ['easy', 'normal', 'hard']],
    'capybara-merge': ['capybara', ['quick', 'standard']],
    'capybara-memory': ['capybara-memory', ['easy', 'normal', 'hard']],
    'capybara-tap': ['capybara-tap', ['easy', 'normal', 'hard']],
    'cat-trap': ['cat-trap', ['easy', 'normal', 'hard']],
    'quoridor': ['quoridor', ['easy', 'normal', 'hard']],
    'lights-out': ['lights-out', ['easy', 'normal', 'hard']],
    'flow': ['flow', ['easy', 'normal', 'hard']],
    'hit-blow': ['hit-blow', ['easy', 'normal', 'hard']],
    'minesweeper': ['minesweeper', ['tiny', 'easy', 'normal', 'hard']],
    'hanoi': ['hanoi', ['practice', 'easy', 'normal', 'hard', 'expert']],
    'bun-owner': ['bun-owner', ['easy', 'normal', 'hard']],
    'dodgeball': ['dodgeball', ['practice', 'match']],
    'cube-net': ['cube-net', ['easy', 'normal', 'hard']],
    'one-stroke': ['one-stroke', ['practice', 'easy', 'normal', 'hard', 'expert']],
    'pudding-table-jump': ['pudding-table-jump', []],
    'slime-tower': ['slime-tower', []],
  'chick-cross': ['chick-cross', []],
    'shadow-light': ['shadow-light', ['easy', 'normal', 'hard']],
    'cube-count': ['cube-count', ['easy', 'normal', 'hard']],
    'whats-next': ['whats-next', ['easy', 'normal', 'hard']],
    'water-sort': ['water-sort', ['easy', 'normal', 'hard']],
    'rush-hour': ['rush-hour', ['easy', 'normal', 'hard']],
    'nonogram': ['nonogram', ['easy', 'normal', 'hard']]
  };
  const mainPicker = document.querySelector('main nav.game-picker:not(.recent-picker):not(.newgames-picker)');
  if (!mainPicker) return;

  function dirFor(gameId) {
    return Object.keys(GAMES).find(d => GAMES[d][0] === gameId) || null;
  }

  /* ---------- New games (instant, from NEW badges) ---------- */
  (function renderNewGames() {
    const section = document.getElementById('newgames');
    const picker = document.getElementById('newgames-picker');
    if (!section || !picker) return;
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const badged = [];
    mainPicker.querySelectorAll('a').forEach(a => {
      const badge = a.querySelector('.new-badge[data-new-until]');
      if (badge && badge.dataset.newUntil >= todayStr) badged.push(a);
    });
    badged.slice(0, 5).forEach((a) => {
      const clone = a.cloneNode(true);
      clone.removeAttribute('aria-current');
      picker.append(clone);
    });
    if (picker.children.length) { section.dataset.ready = '1'; section.hidden = false; }
  })();

  /* ---------- Popularity ranking (data only; home.js renders) ---------- */
  async function fetchJSON(url) {
    const res = await fetch(url);
    return res.json();
  }

  async function fetchRanking() {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const data = await fetchJSON(`${URL}?action=popular&period=all`);
        if (data && data.plays && typeof data.plays === 'object') return { metric: 'plays', values: data.plays };
        if (data && data.counts && typeof data.counts === 'object') return { metric: 'players', values: data.counts };
      } catch { /* retry once, then fall through to the scan */ }
      if (attempt === 0) await new Promise(r => setTimeout(r, 1200));
    }
    const jobs = [];
    const names = {};
    for (const [, [gameId, levels]] of Object.entries(GAMES)) {
      names[gameId] = new Set();
      for (const lv of levels) jobs.push({ gameId, lv });
    }
    let next = 0;
    async function worker() {
      while (next < jobs.length) {
        const { gameId, lv } = jobs[next++];
        try {
          const data = await fetchJSON(`${URL}?game=${encodeURIComponent(gameId)}&level=${encodeURIComponent(lv)}&period=all`);
          (data.rows || []).forEach(r => { if (r && r.name) names[gameId].add(r.name); });
        } catch { /* ignore a failed level */ }
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker));
    const values = {};
    for (const [gameId, set] of Object.entries(names)) values[gameId] = set.size;
    return { metric: 'players', values };
  }

  const hasData = values => values && Object.values(values).some(n => n > 0);
  let inflight = null;
  function getPopular() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { cached = null; }
    if (cached && Date.now() - cached.at < TTL && hasData(cached.values)) {
      return Promise.resolve({ metric: cached.metric, values: cached.values });
    }
    if (inflight) return inflight;
    inflight = fetchRanking().then(({ metric, values }) => {
      // Never cache an empty result: a failed or throttled scan must not
      // hide the ranking for a day. The next visit simply tries again.
      if (hasData(values)) {
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), metric, values })); } catch { /* storage unavailable */ }
        return { metric, values };
      }
      if (cached && hasData(cached.values)) return { metric: cached.metric, values: cached.values };
      return { metric, values };
    }).catch(() => {
      if (cached && hasData(cached.values)) return { metric: cached.metric, values: cached.values };
      return { metric: 'plays', values: {} };
    }).finally(() => { inflight = null; });
    return inflight;
  }

  /* Instant first paint: the last saved ranking, even if older than the
     TTL — stale rows beat a long "Loading…", and get() refreshes them. */
  function getCached() {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { cached = null; }
    if (cached && hasData(cached.values)) return { metric: cached.metric, values: cached.values };
    return null;
  }

  window.momoPopular = { get: getPopular, getCached, dirFor };
})();
