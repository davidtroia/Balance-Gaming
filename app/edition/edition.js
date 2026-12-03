// Store-app edition of Mardi Gras Mayhem: a saved coin wallet, free bonuses,
// the coin store, an 18+ gate and responsible-play tools.
// scripts/build-app.js copies this folder over demo/edition.js in app/www.
//
// Coins are for entertainment only. They can never be cashed out, redeemed,
// traded or sent to another player, and nothing in the game can be won but
// more coins.

import { STORE, PACKS, FREE, LIMIT } from './config.js';
import * as IAP from './purchases.js';

// ---------- coin math ----------
// One coin = one hundredth of the demo's play credit, so the same paytable
// gives whole-coin wins at every bet.
export const BETS = [20, 50, 100, 200, 500, 1000, 2500, 5000, 10000, 25000, 50000];
export const DEFAULT_BET = 2;
export const fmt = (x) => Math.round(x).toLocaleString('en-US');
export const payout = (x) => Math.round(x);

// ---------- saved state ----------
const K = {
  balance: 'mgm.v1.balance', age: 'mgm.v1.age', bonusAt: 'mgm.v1.bonusAt', daily: 'mgm.v1.daily',
  buys: 'mgm.v1.purchases', limit: 'mgm.v1.limit', breakUntil: 'mgm.v1.breakUntil',
};
const read = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

const firstVisit = read(K.balance, null) === null;
export const loadBalance = () => read(K.balance, 0);
export function saveBalance(b) { write(K.balance, Math.max(0, Math.round(b))); }

let game = null;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- page furniture ----------
const coinSvg = '<svg class="ed-coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="12" r="7.5" class="rim"/><path d="M12 6.2c-1.4 1.7-1.6 3.4-.6 5.3h1.2c1-1.9.8-3.6-.6-5.3zm-1.6 5.6c-1.5.2-3-.3-3.4-1.5-.3-1 .8-1.7 1.6-1.1.5.4.3 1.1-.3 1.2.6.4 1.5.2 1.8-.6zm3.2 0c1.5.2 3-.3 3.4-1.5.3-1-.8-1.7-1.6-1.1-.5.4-.3 1.1.3 1.2-.6.4-1.5.2-1.8-.6zM9 12.1h6v1H9zm2 1.1-.9 2.6 1.9-1 1.9 1-.9-2.6z" class="fdl"/></svg>';

document.querySelector('.cabinet').insertAdjacentHTML('afterbegin', `
  <nav class="ed-bar" aria-label="Coins and settings">
    <button class="ed-pill ed-menu" id="edMenu" aria-label="Settings and responsible play"><span aria-hidden="true">☰</span></button>
    <button class="ed-pill ed-bonus" id="edBonus"><span class="ed-gift" aria-hidden="true">🎁</span><span id="edBonusText">Free bonus</span></button>
    <button class="ed-pill ed-get" id="edGet">${coinSvg}<b>GET COINS</b><span class="ed-plus" aria-hidden="true">+</span></button>
  </nav>`);
document.querySelector('.controls .meter label').textContent = 'COINS';

document.body.insertAdjacentHTML('beforeend', `
  <div class="ed-gate" id="edGate" hidden>
    <div class="ed-card">
      <svg class="crest" aria-hidden="true"><use href="#fdl"/></svg>
      <h2>Are you 18 or older?</h2>
      <p>Mardi Gras Mayhem is a casino-style game for adults. It is for entertainment only: there is no real-money gambling, coins have no cash value, and nothing can be won but more coins.</p>
      <div class="ed-row"><button class="ed-btn gold" id="edAdult">I'm 18 or older</button><button class="ed-btn" id="edMinor">I'm under 18</button></div>
      <p class="ed-fine">By playing you agree to the <a href="#" data-legal="terms">Terms of Service</a> and <a href="#" data-legal="privacy">Privacy Policy</a>.</p>
    </div>
  </div>
  <div class="ed-gate" id="edBlocked" hidden>
    <div class="ed-card"><h2>Sorry, this game is for adults</h2><p>Mardi Gras Mayhem is only for players 18 and older.</p></div>
  </div>

  <dialog class="ed-sheet" id="edStore" aria-labelledby="edStoreTitle">
    <header><h2 id="edStoreTitle">Coin Shop</h2><form method="dialog"><button class="ed-x" aria-label="Close">×</button></form></header>
    <p class="ed-status" id="edStoreStatus" hidden></p>
    <div class="ed-packs" id="edPacks"></div>
    <p class="ed-fine" id="edSpend"></p>
    <p class="ed-fine">Coins are for entertainment only. They have no cash value, cannot be redeemed, transferred or sold, and purchases are final except where the law requires a refund. <a href="#" data-legal="terms">Terms</a></p>
  </dialog>

  <dialog class="ed-sheet" id="edOut" aria-labelledby="edOutTitle">
    <header><h2 id="edOutTitle">Out of coins</h2><form method="dialog"><button class="ed-x" aria-label="Close">×</button></form></header>
    <p id="edOutText"></p>
    <div class="ed-col">
      <button class="ed-btn gold" id="edOutBonus"></button>
      <button class="ed-btn" id="edOutLower" hidden>Lower my bet</button>
      <button class="ed-btn" id="edOutShop">Visit the Coin Shop</button>
    </div>
  </dialog>

  <dialog class="ed-sheet" id="edDaily" aria-labelledby="edDailyTitle">
    <header><h2 id="edDailyTitle">Daily Bonus</h2></header>
    <p>Come back every day to climb the parade route. Miss a day and the streak starts over.</p>
    <ol class="ed-days" id="edDays"></ol>
    <button class="ed-btn gold" id="edDailyClaim"></button>
  </dialog>

  <dialog class="ed-sheet" id="edMenuSheet" aria-labelledby="edMenuTitle">
    <header><h2 id="edMenuTitle">Settings</h2><form method="dialog"><button class="ed-x" aria-label="Close">×</button></form></header>
    <section>
      <h3>Monthly spending limit</h3>
      <p class="ed-fine" id="edLimitNote"></p>
      <div class="ed-chips" id="edLimits"></div>
    </section>
    <section>
      <h3>Take a break</h3>
      <p class="ed-fine" id="edBreakNote">Lock the Coin Shop for a while. Free bonuses keep working.</p>
      <div class="ed-chips"><button data-break="1">24 hours</button><button data-break="7">7 days</button><button data-break="30">30 days</button></div>
    </section>
    <section>
      <h3>Purchase history</h3>
      <ul class="ed-history" id="edHistory"></ul>
    </section>
    <section>
      <h3>Play responsibly</h3>
      <p class="ed-fine">This is a game for fun, not a way to make money. Winning here does not mean you would win at real-money gambling. If gambling is causing problems for you or someone you know, free, confidential help is available 24/7: call or text <a href="tel:18004262537">1-800-GAMBLER</a>.</p>
    </section>
    <section class="ed-links">
      <button data-legal="responsible">Responsible play</button>
      <button data-legal="terms">Terms of Service</button>
      <button data-legal="privacy">Privacy Policy</button>
      <a href="mailto:${esc(STORE.supportEmail)}?subject=Mardi%20Gras%20Mayhem%20support">Contact support</a>
      <button id="edDelete" class="danger">Delete my game data</button>
    </section>
    <p class="ed-fine">Mardi Gras Mayhem · © Balance Digital LLC</p>
  </dialog>

  <dialog class="ed-sheet ed-doc" id="edLegal"><header><h2 id="edLegalTitle"></h2><form method="dialog"><button class="ed-x" aria-label="Close">×</button></form></header><iframe id="edLegalFrame" title="Document"></iframe></dialog>

  <div class="ed-toast" id="edToast" role="status" aria-live="polite" hidden><span id="edToastKicker"></span><b id="edToastAmount"></b></div>
`);

// ---------- 18+ gate ----------
const age = () => read(K.age, null);
function showGate() {
  if (age() === 'minor') { $('edBlocked').hidden = false; return; }
  if (age() !== 'adult') $('edGate').hidden = false;
}
$('edAdult').addEventListener('click', () => { write(K.age, 'adult'); $('edGate').hidden = true; $('startBtn').focus(); });
$('edMinor').addEventListener('click', () => { write(K.age, 'minor'); $('edGate').hidden = true; $('edBlocked').hidden = false; });
export const canStart = () => { showGate(); return age() === 'adult'; };
showGate();

// ---------- haptics (native app only) ----------
function buzz() {
  try { window.Capacitor?.Plugins?.Haptics?.notification({ type: 'SUCCESS' }); } catch { /* no haptics */ }
}

// ---------- toasts ----------
let toastTimer = 0;
function toast(kicker, coins) {
  $('edToastKicker').textContent = kicker;
  $('edToastAmount').innerHTML = `${coinSvg}+${fmt(coins)}`;
  const t = $('edToast');
  t.hidden = false; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  const b = $('edGet').getBoundingClientRect();
  game?.confetti(b.left + b.width / 2, b.top + b.height / 2);
  game?.sfx.win();
  buzz();
}
function give(coins, kicker) {
  game.credit(coins);
  toast(kicker, coins);
}

// ---------- free bonus (every few hours) ----------
const bonusReadyIn = () => Math.max(0, read(K.bonusAt, 0) + FREE.bonusEveryMs - Date.now());
const clock = (ms) => { const s = Math.ceil(ms / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
function claimBonus() {
  if (!game || bonusReadyIn() > 0 || game.busy) return false;
  write(K.bonusAt, Date.now());
  give(FREE.bonus, 'Free bonus');
  paintBonus();
  return true;
}
function paintBonus() {
  const left = bonusReadyIn();
  $('edBonus').classList.toggle('ready', left === 0);
  $('edBonusText').textContent = left === 0 ? `Collect ${fmt(FREE.bonus)}` : clock(left);
  $('edBonus').setAttribute('aria-label', left === 0 ? `Collect free bonus of ${fmt(FREE.bonus)} coins` : `Next free bonus in ${clock(left)}`);
  if ($('edOut').open) paintOut();
}
setInterval(paintBonus, 1000);
paintBonus();
$('edBonus').addEventListener('click', () => { if (!claimBonus() && bonusReadyIn() > 0) game?.led(`Next free bonus in ${clock(bonusReadyIn())}`); });

// ---------- daily bonus (7-day streak) ----------
const dayNo = (t = Date.now()) => { const d = new Date(t); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
function dailyState() {
  const s = read(K.daily, { day: 0, streak: 0 });
  const today = dayNo();
  if (s.day === today) return { due: false, step: s.streak - 1 };
  const step = s.day === today - 1 ? s.streak % FREE.daily.length : 0;
  return { due: true, step };
}
function openDaily() {
  const st = dailyState();
  if (!st.due) return;
  $('edDays').innerHTML = FREE.daily.map((c, i) => `<li class="${i < st.step ? 'done' : i === st.step ? 'now' : ''}"><small>Day ${i + 1}</small>${coinSvg}<b>${fmt(c)}</b></li>`).join('');
  $('edDailyClaim').textContent = `Collect ${fmt(FREE.daily[st.step])}`;
  $('edDaily').showModal();
}
$('edDailyClaim').addEventListener('click', () => {
  const st = dailyState();
  if (!st.due) { $('edDaily').close(); return; }
  write(K.daily, { day: dayNo(), streak: st.step + 1 });
  $('edDaily').close();
  give(FREE.daily[st.step], `Daily bonus · Day ${st.step + 1}`);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && game) { paintBonus(); setTimeout(openDaily, 400); } });

// ---------- spending limit and breaks ----------
const monthKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}`; };
const purchases = () => read(K.buys, []);
const spentThisMonth = () => purchases().filter((p) => monthKey(p.at) === monthKey()).reduce((a, p) => a + p.usd, 0);
function limitUsd() {
  const l = read(K.limit, { usd: LIMIT.defaultUsd });
  if (l.pending && Date.now() >= l.pendingAt) { const done = { usd: l.pending }; write(K.limit, done); return done.usd; }
  return l.usd;
}
function setLimit(usd) {
  const cur = limitUsd();
  if (usd <= cur) write(K.limit, { usd });
  else write(K.limit, { usd: cur, pending: usd, pendingAt: Date.now() + LIMIT.raiseDelayMs });
  paintMenu();
}
const onBreak = () => read(K.breakUntil, 0) > Date.now();

// ---------- coin store ----------
let region = { checked: false, allowed: false, reason: 'checking' };
async function checkRegion() {
  const params = new URLSearchParams(location.search);
  const sim = params.get('region');
  if (sim !== null) { region = { checked: true, allowed: !STORE.blockedRegions.includes(`US-${sim}`), reason: 'region' }; return; }
  if (params.has('teststore')) { region = { checked: true, allowed: true }; return; }
  if (!STORE.regionUrl) { region = { checked: true, allowed: false, reason: 'unverified' }; return; }
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(STORE.regionUrl, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(timer);
    const info = await res.json();
    // The server can switch the Coin Shop off everywhere ("store": false) or
    // change the blocked list ("blocked": ["US-WA", ...]) without an app update.
    if (info.store === false) { region = { checked: true, allowed: false, reason: 'off' }; return; }
    const blocked = Array.isArray(info.blocked) ? info.blocked : STORE.blockedRegions;
    const code = `${info.country}-${info.region}`;
    region = { checked: true, allowed: !!info.country && !blocked.includes(code), reason: 'region' };
  } catch {
    region = { checked: true, allowed: false, reason: 'unverified' };
  }
}

function storeStatus() {
  if (!STORE.enabled) return 'Coin packs are not sold in this version. Free bonuses keep you playing.';
  if (!IAP.available()) return 'Coin packs are sold in the iPhone and Android apps. Free bonuses keep you playing.';
  if (!region.checked) return 'Opening the shop…';
  if (region.reason === 'off') return 'The Coin Shop is closed right now. Free bonuses keep you playing.';
  if (!region.allowed) return region.reason === 'region'
    ? 'Coin packs are not sold in your state. Free bonuses still work every day.'
    : 'The Coin Shop needs an internet connection to open. Free bonuses still work.';
  if (onBreak()) return `You're taking a break. The Coin Shop opens again ${new Date(read(K.breakUntil, 0)).toLocaleString()}.`;
  return '';
}
const canBuy = () => storeStatus() === '';

function openStore() {
  const status = storeStatus();
  $('edStoreStatus').hidden = !status;
  $('edStoreStatus').textContent = status;
  $('edPacks').innerHTML = PACKS.map((p, i) => `
    <button class="ed-pack${p.tag ? ' tagged' : ''}" data-pack="${i}" ${status ? 'disabled' : ''}>
      ${p.tag ? `<i class="ed-tag">${esc(p.tag)}</i>` : ''}
      <span class="ed-pack-art">${coinSvg.repeat(Math.min(3, 1 + Math.floor(i / 2)))}</span>
      <span class="ed-pack-name">${esc(p.name)}</span>
      <b class="ed-pack-coins">${fmt(p.coins)}</b>
      ${p.bonus ? `<span class="ed-pack-bonus">+${p.bonus}% more coins</span>` : '<span class="ed-pack-bonus">&nbsp;</span>'}
      <span class="ed-price">${esc(IAP.priceOf(p))}</span>
    </button>`).join('');
  const spent = spentThisMonth();
  $('edSpend').textContent = `This month: $${spent.toFixed(2)} of your $${limitUsd()} limit. Change it in Settings.`;
  if (!$('edStore').open) $('edStore').showModal();
}
$('edPacks').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-pack]');
  if (!btn || !canBuy()) return;
  const pack = PACKS[Number(btn.dataset.pack)];
  if (spentThisMonth() + pack.usd > limitUsd() + 1e-9) {
    $('edStoreStatus').hidden = false;
    $('edStoreStatus').textContent = `That pack would go over your $${limitUsd()} monthly limit. You can lower your spending or change the limit in Settings.`;
    return;
  }
  btn.disabled = true;
  try { await IAP.buy(pack); } finally { btn.disabled = false; }
});

function packPaid(pack, tx) {
  const list = purchases();
  list.push({ at: Date.now(), id: pack.id, name: pack.name, coins: pack.coins, usd: pack.usd, tx });
  write(K.buys, list.slice(-200));
  // A purchase can finish before the player presses start (the store replays
  // unfinished transactions at launch); hold those coins until the game runs.
  if (game) give(pack.coins, pack.name);
  else waiting.push(pack);
  if ($('edStore').open) openStore();
  if ($('edOut').open) $('edOut').close();
}
function purchaseError(msg) {
  $('edStoreStatus').hidden = false;
  $('edStoreStatus').textContent = msg || 'Something went wrong with the purchase. You have not been charged.';
}

$('edGet').addEventListener('click', openStore);
document.querySelector('.controls .meter output#balance')?.closest('.meter').addEventListener('click', openStore);

// ---------- out of coins ----------
let outGame = null;
const waiting = [];
function paintOut() {
  const g = outGame;
  if (!g) return;
  const left = bonusReadyIn();
  $('edOutText').textContent = g.balance > 0
    ? `You have ${fmt(g.balance)} coins, which is less than your ${fmt(g.bet())} bet.`
    : "You're out of coins. The parade isn't over: grab your free bonus.";
  $('edOutBonus').disabled = left > 0;
  $('edOutBonus').textContent = left === 0 ? `Collect free bonus: ${fmt(FREE.bonus)}` : `Next free bonus in ${clock(left)}`;
  $('edOutLower').hidden = g.balance < BETS[0];
}
export function shortfall(g) {
  game = g; outGame = g;
  paintOut();
  if (!$('edOut').open) $('edOut').showModal();
}
$('edOutBonus').addEventListener('click', () => { if (claimBonus()) $('edOut').close(); });
$('edOutLower').addEventListener('click', () => {
  $('edOut').close();
  // Press BET − until the bet fits the balance.
  for (let i = 0; i < BETS.length && game.bet() > game.balance; i++) $('betDown').click();
});
$('edOutShop').addEventListener('click', () => { $('edOut').close(); openStore(); });

// ---------- settings ----------
function paintMenu() {
  const l = read(K.limit, { usd: LIMIT.defaultUsd });
  const cur = limitUsd();
  $('edLimitNote').textContent = l.pending && Date.now() < l.pendingAt
    ? `Your limit is $${cur} a month. It goes up to $${l.pending} on ${new Date(l.pendingAt).toLocaleString()}.`
    : `Your limit is $${cur} a month. Lowering it works right away; raising it takes 24 hours.`;
  $('edLimits').innerHTML = LIMIT.choicesUsd.map((u) => `<button data-limit="${u}" aria-pressed="${u === cur}">$${u}</button>`).join('');
  $('edBreakNote').textContent = onBreak()
    ? `Coin Shop locked until ${new Date(read(K.breakUntil, 0)).toLocaleString()}. Free bonuses keep working.`
    : 'Lock the Coin Shop for a while. Free bonuses keep working.';
  const list = purchases().slice().reverse();
  $('edHistory').innerHTML = list.length
    ? list.map((p) => `<li><span>${new Date(p.at).toLocaleDateString()}</span><span>${esc(p.name)}</span><span>${fmt(p.coins)} coins</span><span>$${p.usd.toFixed(2)}</span></li>`).join('')
    : '<li class="empty">No purchases yet.</li>';
}
$('edMenu').addEventListener('click', () => { paintMenu(); $('edMenuSheet').showModal(); });
$('edLimits').addEventListener('click', (e) => { const b = e.target.closest('[data-limit]'); if (b) setLimit(Number(b.dataset.limit)); });
document.querySelector('[data-break]').parentElement.addEventListener('click', (e) => {
  const b = e.target.closest('[data-break]');
  if (!b) return;
  if (!confirm(`Lock the Coin Shop for ${b.textContent}? This can't be undone early.`)) return;
  write(K.breakUntil, Math.max(read(K.breakUntil, 0), Date.now() + Number(b.dataset.break) * 864e5));
  paintMenu();
});
$('edDelete').addEventListener('click', () => {
  if (!confirm('Delete all game data on this device? Your coins, bonuses, settings and purchase history will be erased and cannot be recovered.')) return;
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('mgm.')) localStorage.removeItem(k); } catch { /* ignore */ }
  location.reload();
});

// ---------- legal pages ----------
const LEGAL = { terms: 'Terms of Service', privacy: 'Privacy Policy', responsible: 'Responsible Play' };
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-legal]');
  if (!a) return;
  e.preventDefault();
  $('edLegalTitle').textContent = LEGAL[a.dataset.legal];
  $('edLegalFrame').src = new URL(`../legal/${a.dataset.legal}.html`, import.meta.url).href;
  $('edLegal').showModal();
});

// ---------- hooks called by the game ----------
export function started(g) {
  game = g;
  let wait = 900;
  if (firstVisit && !read('mgm.v1.welcomed', false)) {
    write('mgm.v1.welcomed', true);
    give(FREE.welcome, 'Welcome to the parade');
    wait = 3800;
  }
  for (const pack of waiting.splice(0)) give(pack.coins, pack.name);
  setTimeout(openDaily, wait);
}
export function afterSpin(g) { game = g; }

IAP.init({ coins: packPaid, error: purchaseError }).then(checkRegion).catch(() => {});
