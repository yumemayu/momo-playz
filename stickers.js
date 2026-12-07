window.momoStickers = (() => {
  const keys = new Set(['bun-light', 'ribbon', 'puppy', 'fries', 'fry-cup', 'buns', 'bun-steamer', 'cats',
    'piano', 'capybara', 'capybara-memory', 'capybara-tap', 'cat-trap',
    'quoridor', 'lights-out', 'flow', 'hit-blow', 'minesweeper', 'hanoi']);
  const prefix = 'momo:stickers:';
  const earned = new Set();
  const listeners = new Set();

  function refresh() {
    try {
      for (const id of keys) {
        if (localStorage.getItem(prefix + id) === '1') earned.add(id);
      }
      if (localStorage.getItem('momo:toy-box:ribbon') === '1') earned.add('ribbon');
    } catch {}
  }

  const missionGames = [
    { id: 'fries', path: 'fry-catch/', en: 'Finish a round of Fry Catch', ja: 'フライキャッチを最後まで遊ぼう' },
    { id: 'lights-out', path: 'lights-out/', en: 'Clear a Lights Out puzzle', ja: 'ライトアウトを１問クリアしよう' },
    { id: 'capybara-tap', path: 'capybara-tap/', en: 'Finish a round of Capybara Onsen Tap', ja: 'カピバラ温泉タップを最後まで遊ぼう' },
    { id: 'flow', path: 'flow/', en: 'Clear a Flow puzzle', ja: 'フローパズルを１問クリアしよう' }
  ];
  const dailyPrefix = 'momo:mission:';
  const sessionDays = new Set();
  const repeatStickers = {
    fries: { key: 'momo:stickers:first-fry-day', reward: 'fry-cup' },
    buns: { key: 'momo:stickers:first-bun-day', reward: 'bun-steamer' }
  };
  const firstRoundDays = new Map();

  function utcDayNumber(date = new Date()) {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  }

  function dailyMission(date = new Date()) {
    const day = utcDayNumber(date);
    const key = dailyPrefix + day;
    let done = sessionDays.has(day);
    try { done ||= localStorage.getItem(key) === '1'; } catch {}
    const index = ((day % missionGames.length) + missionGames.length) % missionGames.length;
    return { ...missionGames[index], day, key, done };
  }

  function missionProgress() {
    const days = new Set(sessionDays);
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(dailyPrefix) && /^-?\d+$/.test(key.slice(dailyPrefix.length)) &&
            localStorage.getItem(key) === '1') {
          days.add(Number(key.slice(dailyPrefix.length)));
        }
      }
    } catch {}
    return Math.min(3, days.size);
  }

  // --- Today's challenge: one scored game per day (UTC day number), so
  // every device shows the same game. Pool = GAS allowlist games that have
  // a home-page card: [dir, score id, English name, Japanese name].
  // (slime-tower / chick-cross are scored but have no home card, so they
  // are not in the pool; mood-stars, piano, waffle-deco-show, bun-lights,
  // clicky-keys and switch-shine post no scores, so neither are they.)
  const challengePool = [
    ['water-sort', 'water-sort', 'Water Sort', 'ウォーターソート'],
    ['rush-hour', 'rush-hour', 'Rush Hour', 'ラッシュアワー'],
    ['nonogram', 'nonogram', 'Nonogram', 'おえかきロジック'],
    ['tic-tac-toe', 'tic-tac-toe', 'Tic-Tac-Toe', '三目ならべ'],
    ['penguin-slide', 'penguin-slide', 'Penguin Glide', 'ぺんぎん すいーっ'],
    ['cream-soda', 'cream-soda', 'Cream Soda Shop', 'クリームソーダ屋さん'],
    ['pudding-table-jump', 'pudding-table-jump', 'Pudding Table Jump', 'プリンのテーブルジャンプ'],
    ['whats-next', 'whats-next', "What's Next?", 'つぎはなに？'],
    ['cube-count', 'cube-count', 'Cube Count', 'キューブかぞえ'],
    ['shadow-light', 'shadow-light', 'Shadow Light', 'シャドーライト'],
    ['cube-net', 'cube-net', 'Cube Net', 'キューブネット'],
    ['one-stroke', 'one-stroke', 'One-Stroke Drawing', 'ひとふでがき'],
    ['bun-owner', 'bun-owner', 'Bun Shop Owner', '肉まん屋オーナー'],
    ['hanoi', 'hanoi', 'Tower of Hanoi', 'ハノイの塔'],
    ['minesweeper', 'minesweeper', 'Minesweeper', 'マインスイーパ'],
    ['hit-blow', 'hit-blow', 'Hit & Blow', 'ヒット＆ブロー'],
    ['fry-catch', 'fries', 'Fry Catch', 'フライキャッチ'],
    ['smiley-bun-catch', 'buns', 'Smiley Bun Catch', 'にこにこ肉まんキャッチ'],
    ['glasses-cat', 'cats', 'Find the Glasses Cat', 'メガネ猫さがし'],
    ['capybara-merge', 'capybara', 'Capybara Onsen Merge', 'カピバラ温泉マージ'],
    ['capybara-memory', 'capybara-memory', 'Capybara Memory Match', 'カピバラ神経衰弱'],
    ['capybara-tap', 'capybara-tap', 'Capybara Onsen Tap', 'カピバラ温泉タップ'],
    ['cat-trap', 'cat-trap', 'Trap the Cat', 'ねこを かこもう！'],
    ['quoridor', 'quoridor', 'Quoridor', 'コリドール'],
    ['lights-out', 'lights-out', 'Lights Out', 'ライトアウト'],
    ['flow', 'flow', 'Flow', 'フローパズル'],
    ['dodgeball', 'dodgeball', 'Momo Dodgeball', 'Momo ドッジボール']
  ];

  function todayChallenge(date = new Date()) {
    const day = utcDayNumber(date);
    const index = ((day % challengePool.length) + challengePool.length) % challengePool.length;
    const [dir, gameId, en, ja] = challengePool[index];
    return { dir, gameId, en, ja, day, path: dir + '/' };
  }

  // --- Today's three missions (m1: new game, m2: clear the challenge,
  // m3: earn 20 gems today). State lives under momo:mission3:<day>:<id>.
  // The old single daily mission above keeps working for the sticker book.
  const mission3Prefix = 'momo:mission3:';
  const mission3BonusKey = day => 'momo:mission3-bonus:' + day;

  function gemsTodayKey(day) {
    return 'momo:gems-day:' + new Date(day * 86400000).toISOString().slice(0, 10);
  }

  function gemsToday() {
    try { return parseInt(localStorage.getItem(gemsTodayKey(utcDayNumber())) || '0', 10) || 0; } catch { return 0; }
  }

  function addGemsToday(n) {
    const key = gemsTodayKey(utcDayNumber());
    let total = 0;
    try {
      total = (parseInt(localStorage.getItem(key) || '0', 10) || 0) + n;
      localStorage.setItem(key, String(total));
    } catch {}
    return total;
  }

  function mission3State() {
    const day = utcDayNumber();
    let m1 = false, m2 = false;
    try {
      m1 = localStorage.getItem(mission3Prefix + day + ':m1') === '1';
      m2 = localStorage.getItem(mission3Prefix + day + ':m2') === '1';
    } catch {}
    const today = gemsToday();
    return { day, m1, m2, m3: today >= 20, gemsToday: today };
  }

  function checkMissionBonus() {
    const state = mission3State();
    if (!state.m1 || !state.m2 || !state.m3) return false;
    try {
      if (localStorage.getItem(mission3BonusKey(state.day)) === '1') return false;
      localStorage.setItem(mission3BonusKey(state.day), '1');
    } catch { return false; }
    addGems(30);
    listeners.forEach(notify => notify('mission3-bonus'));
    return true;
  }

  function markMission3(which) {
    if (which !== 'm1' && which !== 'm2' && which !== 'm3') return;
    try { localStorage.setItem(mission3Prefix + utcDayNumber() + ':' + which, '1'); } catch {}
    listeners.forEach(notify => notify('mission3'));
    checkMissionBonus();
  }

  // --- Gems: add n gems on this device (same storage key and event the
  // game pages use, so the coin chip updates live).
  function addGems(n) {
    try {
      const before = parseInt(localStorage.getItem('momo:coins') || '0', 10) || 0;
      localStorage.setItem('momo:coins', String(before + n));
      window.dispatchEvent(new Event('momo-gems-change'));
    } catch {}
  }

  // --- Gems: current balance and spending (gem sticker exchange).
  function getGems() {
    try { return parseInt(localStorage.getItem('momo:coins') || '0', 10) || 0; } catch { return 0; }
  }
  function spendGems(n) {
    try {
      const before = getGems();
      if (before < n) return false;
      localStorage.setItem('momo:coins', String(before - n));
      window.dispatchEvent(new Event('momo-gems-change'));
      return true;
    } catch { return false; }
  }

  // --- Challenge streak: consecutive days the challenge was cleared.
  const streakKey = 'momo:challenge-streak';
  function challengeStreak() {
    try {
      const saved = JSON.parse(localStorage.getItem(streakKey) || 'null');
      if (saved && typeof saved.count === 'number') return saved.count;
    } catch {}
    return 0;
  }
  function noteChallengeCleared(day) {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(streakKey) || 'null'); } catch {}
    let count = 1;
    if (saved && typeof saved.lastDay === 'number' && typeof saved.count === 'number') {
      if (saved.lastDay === day) return saved.count;
      if (saved.lastDay === day - 1) count = saved.count + 1;
    }
    try { localStorage.setItem(streakKey, JSON.stringify({ lastDay: day, count })); } catch {}
    return count;
  }

  function award(id) {
    const mission = dailyMission();
    if (id === mission.id && !mission.done) {
      sessionDays.add(mission.day);
      try { localStorage.setItem(mission.key, '1'); } catch {}
      listeners.forEach(notify => notify('daily-mission'));
    }
    // Clearing today's challenge game also completes mission 2.
    const challenge = todayChallenge();
    if (id === challenge.gameId) {
      const state = mission3State();
      if (!state.m2) {
        noteChallengeCleared(challenge.day);
        markMission3('m2');
      }
    }
    const repeat = repeatStickers[id];
    if (repeat && !earned.has(repeat.reward)) {
      let firstDay = firstRoundDays.get(id);
      try {
        const savedDay = localStorage.getItem(repeat.key);
        if (savedDay !== null) firstDay = Number(savedDay);
      } catch {}
      if (firstDay === undefined) {
        firstRoundDays.set(id, mission.day);
        try { localStorage.setItem(repeat.key, String(mission.day)); } catch {}
      } else if (firstDay !== mission.day) {
        award(repeat.reward);
      }
    }
    if (!keys.has(id) || earned.has(id)) return;
    earned.add(id);
    try { localStorage.setItem(prefix + id, '1'); } catch {}
    listeners.forEach(notify => notify(id));
  }

  refresh();
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(dailyPrefix)) {
      listeners.forEach(notify => notify('daily-mission'));
      return;
    }
    if (event.key?.startsWith(mission3Prefix)) {
      listeners.forEach(notify => notify('mission3'));
      return;
    }
    if (!event.key?.startsWith(prefix) || event.newValue !== '1') return;
    const id = event.key.slice(prefix.length);
    if (!keys.has(id) || earned.has(id)) return;
    earned.add(id);
    listeners.forEach(notify => notify(id));
  });

  const link = document.querySelector('[data-sticker-link]');
  if (link) momoLanguage.subscribe(language => {
    link.textContent = language === 'ja' ? '✦ シール帳' : '✦ Sticker Book';
  });

  return { award, dailyMission, missionProgress, todayChallenge, mission3State, markMission3, checkMissionBonus, challengeStreak, addGems, addGemsToday, gemsToday, getGems, spendGems, has: id => earned.has(id), subscribe: listener => listeners.add(listener) };
})();
