'use strict';
/* Gem sticker shop for the sticker book: exchange gems for sparkly
   stickers (wording is always 交換, never 買う), Roblox-style "get!"
   moment, and a gem sticker sheet. State is per device (localStorage).
   Prices follow the step-up ladder 1/3/5/10/20/30/40/50. */
(() => {
  if (!window.MomoGemStickers || !window.momoStickers) return;
  const data = window.MomoGemStickers.list;
  const pick = (en, ja) => typeof momoLanguage !== 'undefined' ? momoLanguage.pick(en, ja) : ja;
  const nameOf = g => pick(g.en, g.ja);
  const TIERS = [1, 3, 5, 10, 20, 30, 40, 50];
  const TIER_NAMES = { 1: 'ちいさい', 3: 'ちいさめ', 5: 'キラキラ', 10: 'かわいい', 20: 'おおきい', 30: 'とくべつ', 40: 'ゴージャス', 50: 'スーパーゴージャス' };
  const TIER_NAMES_EN = { 1: 'Tiny', 3: 'Small', 5: 'Sparkly', 10: 'Cute', 20: 'Big', 30: 'Special', 40: 'Gorgeous', 50: 'Super gorgeous' };
  const tierName = p => pick(TIER_NAMES_EN[p], TIER_NAMES[p]);
  // Display size steps up with the price tier (shelf px / sheet %).
  const SIZES = { 1: { w: 30, s: 55 }, 3: { w: 36, s: 62 }, 5: { w: 42, s: 68 }, 10: { w: 48, s: 75 }, 20: { w: 54, s: 82 }, 30: { w: 57, s: 86 }, 40: { w: 60, s: 89 }, 50: { w: 64, s: 94 } };
  const RANDOM_PRICE = 5;
  const OWNED_KEY = 'momo:gem-stickers';

  const shopEl = document.getElementById('gem-shop');
  const sheetEl = document.getElementById('gem-sticker-list');
  const balanceEl = document.getElementById('gem-balance');
  const hintEl = document.getElementById('gem-hint');
  const bannerEl = document.getElementById('gem-get-banner');
  const countEl = document.getElementById('gem-sheet-count');
  const announceEl = document.getElementById('sticker-announcement');
  if (!shopEl || !sheetEl) return;

  let owned = {};
  try { owned = JSON.parse(localStorage.getItem(OWNED_KEY) || '{}') || {}; } catch { owned = {}; }
  let lastGot = null;
  let bannerTimer = 0;

  function saveOwned() {
    try { localStorage.setItem(OWNED_KEY, JSON.stringify(owned)); } catch {}
  }
  function distinctCount() { return Object.keys(owned).length; }

  function getMsg(g) {
    const name = nameOf(g);
    if (g.price >= 50) return pick('✨Gorgeous get!✨ Got ' + name + '!', '✨ゴージャスゲット✨ ' + name + 'をゲット！');
    if (g.price >= 20) return pick('✨Rare get!✨ Got ' + name + '!', '✨レアゲット✨ ' + name + 'をゲット！');
    return pick('Got ' + name + '!', name + 'をゲット！');
  }
  function showBanner(text) {
    if (!bannerEl) return;
    bannerEl.textContent = text;
    bannerEl.hidden = false;
    bannerEl.style.animation = 'none';
    void bannerEl.offsetWidth;
    bannerEl.style.animation = '';
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { bannerEl.hidden = true; }, 1600);
    if (announceEl) announceEl.textContent = text;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function renderShop() {
    const balance = window.momoStickers.getGems();
    if (balanceEl) balanceEl.textContent = String(balance);
    const shelves = shopEl.querySelector('.gem-shelves');
    if (!shelves) return;
    shelves.replaceChildren();
    for (const price of TIERS) {
      const group = data.filter(g => g.price === price);
      if (!group.length) continue;
      const tier = el('div', 'gem-tier');
      const label = el('p', 'gem-tier-label', '💎' + price + ' ・ ' + tierName(price));
      tier.append(label);
      const row = el('div', 'gem-shelf-row');
      for (const g of group) {
        const b = el('button', 'gem-shelf-btn');
        b.type = 'button';
        b.disabled = balance < g.price;
        b.setAttribute('aria-label', nameOf(g) + ' ' + pick('exchange for ' + g.price + ' gems', g.price + 'ジェムと交換'));
        const img = el('img');
        img.src = g.img;
        img.alt = '';
        img.style.width = SIZES[g.price].w + 'px';
        img.style.height = SIZES[g.price].w + 'px';
        const nm = el('span', 'gem-name', nameOf(g));
        const pr = el('span', 'gem-price-tag', '💎' + g.price + pick(' to exchange', 'と交換'));
        b.append(img, nm, pr);
        const n = owned[g.id] || 0;
        if (n) b.append(el('span', 'gem-owned', '×' + n + pick(' owned', '枚もってる')));
        b.addEventListener('click', () => exchange(g));
        row.append(b);
      }
      tier.append(row, el('div', 'gem-shelf-bar'));
      shelves.append(tier);
    }
    const randomBtn = shopEl.querySelector('#gem-random-btn');
    if (randomBtn) randomBtn.disabled = balance < RANDOM_PRICE;
  }

  function renderSheet() {
    if (countEl) countEl.textContent = distinctCount() + ' / ' + data.length + pick(' kinds', '種類');
    sheetEl.replaceChildren();
    const sorted = [...data].sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
    for (const g of sorted) {
      const n = owned[g.id] || 0;
      const li = el('li', 'gem-slot ' + (n ? 'filled' : 'empty'));
      const img = el('img');
      img.src = g.img;
      img.alt = nameOf(g);
      img.style.width = SIZES[g.price].s + '%';
      img.style.height = SIZES[g.price].s + '%';
      if (n && lastGot === g.id) img.classList.add('pop');
      li.append(img, el('span', 'gem-slot-name', nameOf(g)));
      if (n > 1) li.append(el('span', 'gem-count', '×' + n));
      sheetEl.append(li);
    }
  }

  function render() { renderShop(); renderSheet(); }

  function exchange(g) {
    const balance = window.momoStickers.getGems();
    if (balance < g.price) {
      if (hintEl) hintEl.textContent = pick('Need ' + (g.price - balance) + ' more gems to exchange.', 'あと' + (g.price - balance) + 'ジェムで交換できるよ');
      return;
    }
    if (!window.momoStickers.spendGems(g.price)) return;
    owned[g.id] = (owned[g.id] || 0) + 1;
    saveOwned();
    lastGot = g.id;
    const msg = getMsg(g);
    if (hintEl) hintEl.textContent = msg;
    showBanner(msg);
    render();
  }

  function randomExchange() {
    const balance = window.momoStickers.getGems();
    if (balance < RANDOM_PRICE) {
      if (hintEl) hintEl.textContent = pick('Need ' + (RANDOM_PRICE - balance) + ' more gems for a random exchange.', 'あと' + (RANDOM_PRICE - balance) + 'ジェムでランダム交換できるよ');
      return;
    }
    const g = data[Math.floor(Math.random() * data.length)];
    if (!window.momoStickers.spendGems(RANDOM_PRICE)) return;
    owned[g.id] = (owned[g.id] || 0) + 1;
    saveOwned();
    lastGot = g.id;
    const msg = pick('Random exchange: ', 'ランダム交換：') + getMsg(g);
    if (hintEl) hintEl.textContent = msg;
    showBanner(getMsg(g));
    render();
  }

  const randomBtn = shopEl.querySelector('#gem-random-btn');
  if (randomBtn) randomBtn.addEventListener('click', randomExchange);
  window.addEventListener('momo-gems-change', render);
  if (typeof momoLanguage !== 'undefined') momoLanguage.subscribe(render);
  render();
})();
