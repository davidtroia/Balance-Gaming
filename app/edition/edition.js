import { PACK_ART, SHOP_DEFS, IRON_CORNER, BEAD_SWAG } from './shop-art.js';
// Store-app edition of Mardi Gras Mayhem: the cloud coin wallet, free bonuses,
// the Coin Shop, Save my coins (Sign in with Apple / Google), an 18+ gate and
// responsible-play tools. scripts/build-app.js copies this folder over
// demo/edition.js in app/www.
//
// Coins live on the wallet server (app/server). Spins, bonuses and purchases
// are settled there and this file only shows the result, so coins cannot be
// made on the phone and paid coins come back on a new phone after signing in.
//
// Coins are for entertainment only. They can never be cashed out, redeemed,
// traded or sent to another player, and nothing in the game can be won but
// more coins.

import { STORE, PACKS, SHOP_PACKS, FREE, LIMIT } from './config.js';
import * as Cloud from './cloud.js';
import * as IAP from './purchases.js';

// ---------- coin math ----------
// One coin = one hundredth of the demo's play credit, so the same paytable
// gives whole-coin wins at every bet. The server uses the same bet list.
export const BETS = [20, 50, 100, 200, 500, 1000, 2500, 5000, 10000, 25000, 50000];
export const DEFAULT_BET = 2;
export const fmt = (x) => Math.round(x).toLocaleString('en-US');
export const payout = (x) => Math.round(x);

// ---------- small local settings (not coins) ----------
const K = { age: 'mgm.v2.age', shown: 'mgm.v2.balanceShown' };
const read = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

// The balance on screen before the server answers is the last one it gave.
export const loadBalance = () => read(K.shown, 0);
export function saveBalance(b) { write(K.shown, Math.max(0, Math.round(b))); }

let game = null;
let W = null;          // the wallet as the server last reported it
let skew = 0;          // server clock minus phone clock
let shop = { store: false, allowed: false, checked: false };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const now = () => Date.now() + skew;
const platform = () => window.Capacitor?.getPlatform?.() || 'web';

// ---------- page furniture ----------
// The gold doubloon from the 3D coin art, used wherever an amount of coins is shown.
const coinSvg = `<img class="ed-coin" src="${new URL('./packs/coin.webp', import.meta.url).href}" alt="" width="64" height="64" decoding="async">`;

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

  <div class="ed-net" id="edNet" role="status" aria-live="polite" hidden></div>

  <dialog class="ed-sheet" id="edStore" aria-labelledby="edStoreTitle">
    ${SHOP_DEFS}<header><h2 id="edStoreTitle" class="tiles" data-tiles="COIN SHOP">Coin Shop</h2><form method="dialog"><button class="ed-x" aria-label="Close">×</button></form></header>
    <p class="ed-status" id="edStoreStatus" hidden></p>
    ${BEAD_SWAG}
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
    <section id="edSaveSec">
      <h3>Save my coins</h3>
      <p class="ed-fine" id="edSaveNote"></p>
      <div class="ed-row" id="edSaveRow"><button class="ed-btn" id="edSave"></button></div>
    </section>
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
    <p class="ed-fine" id="edPlayerId"></p>
    <p class="ed-fine">Mardi Gras Mayhem · © Balance Digital LLC</p>
  </dialog>

  <dialog class="ed-sheet ed-doc" id="edLegal"><header><h2 id="edLegalTitle"></h2><form method="dialog"><button class="ed-x" aria-label="Close">×</button></form></header><iframe id="edLegalFrame" title="Document"></iframe></dialog>

  <div class="ed-toast" id="edToast" role="status" aria-live="polite" hidden><span id="edToastKicker"></span><b id="edToastAmount"></b></div>
`);

// Everything under a panel's title scrolls in its own box, so long text stops
// inside the gold frame instead of running over it.
for (const sheet of document.querySelectorAll('.ed-sheet:not(.ed-doc)')) {
  const header = sheet.querySelector('header');
  const body = document.createElement('div');
  body.className = 'ed-body';
  while (header.nextSibling) body.append(header.nextSibling);
  sheet.append(body);
}

// Double-tap and pinch zoom are off (see build-app.js and edition.css). If the
// phone still nudges the page out of place, put it straight back.
document.addEventListener('gesturestart', (e) => e.preventDefault());
const settle = () => {
  if (document.body.classList.contains('fitted') && (scrollX || scrollY) && !document.activeElement?.matches('input, textarea')) scrollTo(0, 0);
};
addEventListener('scroll', settle, { passive: true });
window.visualViewport?.addEventListener('resize', settle);

$('startBtn').insertAdjacentHTML('afterend', '<p class="ed-conn" id="edConn" role="status" hidden></p>');

// ---------- wallet state ----------
function apply(w) {
  if (!w) return;
  W = w;
  if (w.serverTime) skew = w.serverTime - Date.now();
  if (game) game.setBalance(w.balance); else saveBalance(w.balance);
  paintBonus();
  if ($('edMenuSheet').open) paintMenu();
  if ($('edStore').open) openStore();
}

let offlineTimer = 0;
function net(msg) {
  $('edNet').textContent = msg || '';
  $('edNet').hidden = !msg;
}
function problem(e) {
  if (e?.code === 'offline') { net('No connection. Reconnecting…'); scheduleReconnect(); return; }
  if (e?.code === 'age') { $('edGate').hidden = false; return; }
  game?.led(e?.message || 'Something went wrong. Please try again.');
}
function scheduleReconnect() {
  clearTimeout(offlineTimer);
  offlineTimer = setTimeout(async () => {
    try { apply(await (W ? Cloud.wallet() : Cloud.connect())); net(''); afterConnect(); } catch { scheduleReconnect(); }
  }, 5000);
}

// ---------- 18+ gate ----------
const age = () => read(K.age, null);
function showGate() {
  if (age() === 'minor') { $('edBlocked').hidden = false; return; }
  if (age() !== 'adult') $('edGate').hidden = false;
}
$('edAdult').addEventListener('click', () => {
  write(K.age, 'adult');
  $('edGate').hidden = true;
  $('startBtn').focus();
  if (W && !W.adult) Cloud.adult().then(apply).catch(() => {});
});
$('edMinor').addEventListener('click', () => { write(K.age, 'minor'); $('edGate').hidden = true; $('edBlocked').hidden = false; });
export const canStart = () => {
  showGate();
  if (age() !== 'adult') return false;
  if (!W) {
    $('edConn').hidden = false;
    $('edConn').textContent = 'Connecting to your coins…';
    return false;
  }
  return true;
};
showGate();

// ---------- haptics (native app only) ----------
function buzz() {
  try { window.Capacitor?.Plugins?.Haptics?.notification({ type: 'SUCCESS' }); } catch { /* no haptics */ }
}

// ---------- toasts (show coins the server has already added) ----------
let toastTimer = 0;
const queued = [];
function toast(kicker, coins) {
  if (!game) { queued.push([kicker, coins]); return; }
  $('edToastKicker').textContent = kicker;
  $('edToastAmount').innerHTML = `${coinSvg}+${fmt(coins)}`;
  const t = $('edToast');
  t.hidden = false; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  const b = $('edGet').getBoundingClientRect();
  game.confetti(b.left + b.width / 2, b.top + b.height / 2);
  game.sfx.win();
  buzz();
}

// ---------- free bonus (every few hours) ----------
const bonusReadyIn = () => (W ? Math.max(0, W.bonusReadyAt - now()) : Infinity);
const clock = (ms) => { const s = Math.ceil(ms / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
let claiming = false;
async function claimBonus() {
  if (!game || !W || claiming || bonusReadyIn() > 0 || game.busy) return false;
  claiming = true;
  try {
    const r = await Cloud.bonus('free');
    apply(r.wallet);
    toast('Free bonus', r.coins);
    return true;
  } catch (e) { problem(e); return false; } finally { claiming = false; paintBonus(); }
}
function paintBonus() {
  const left = bonusReadyIn();
  $('edBonus').classList.toggle('ready', left === 0);
  $('edBonusText').textContent = !W ? 'Free bonus' : left === 0 ? `Collect ${fmt(FREE.bonus)}` : clock(left);
  $('edBonus').setAttribute('aria-label', left === 0 ? `Collect free bonus of ${fmt(FREE.bonus)} coins` : `Next free bonus in ${clock(left)}`);
  if ($('edOut').open) paintOut();
}
setInterval(paintBonus, 1000);
paintBonus();
$('edBonus').addEventListener('click', async () => { if (!(await claimBonus()) && W && bonusReadyIn() > 0) game?.led(`Next free bonus in ${clock(bonusReadyIn())}`); });

// ---------- daily bonus (7-day streak; the server decides) ----------
function dailyState() {
  if (!W) return { due: false, step: 0 };
  const today = Math.floor((now() - new Date().getTimezoneOffset() * 60e3) / 864e5);
  const d = W.daily;
  if (d.day >= today || now() - d.at < 12 * 3600e3) return { due: false, step: Math.max(0, d.streak - 1) };
  return { due: true, step: d.day === today - 1 ? d.streak % FREE.daily.length : 0 };
}
function openDaily() {
  const st = dailyState();
  if (!st.due || !game) return;
  $('edDays').innerHTML = FREE.daily.map((c, i) => `<li class="${i < st.step ? 'done' : i === st.step ? 'now' : ''}"><small>Day ${i + 1}</small>${coinSvg}<b>${fmt(c / 1000)}K</b></li>`).join('');
  $('edDailyClaim').textContent = `Collect ${fmt(FREE.daily[st.step])}`;
  $('edDailyClaim').disabled = false;
  if (!$('edDaily').open) $('edDaily').showModal();
}
$('edDailyClaim').addEventListener('click', async () => {
  $('edDailyClaim').disabled = true;
  try {
    const r = await Cloud.bonus('daily');
    $('edDaily').close();
    apply(r.wallet);
    toast(`Daily bonus · Day ${r.day}`, r.coins);
  } catch (e) {
    $('edDaily').close();
    if (e.code !== 'wait') problem(e);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !W) return;
  // Back in the app: refresh the wallet and collect any purchase that
  // finished while the app was in the background.
  Cloud.wallet().then((w) => { apply(w); net(''); }).catch(problem);
  if (IAP.available()) collectPurchases();
  if (game) setTimeout(openDaily, 400);
});

// ---------- Coin Shop ----------
async function loadShop() {
  try { shop = { ...(await Cloud.config()), checked: true }; } catch { shop = { store: false, allowed: false, checked: true, offline: true }; }
}
const onBreak = () => !!W && W.breakUntil > now();
function storeStatus() {
  if (!STORE.enabled || Cloud.mode === 'local') return 'Coin packs are not sold in this version. Free bonuses keep you playing.';
  if (!W) return 'Connecting to your coins…';
  if (!IAP.available()) {
    if (IAP.loadState() === 'loading') return 'Loading coin packs from the App Store…';
    if (IAP.loadState() === 'failed') return "The App Store isn't answering right now, so coin packs can't load. Please try again in a few minutes. Free bonuses still work.";
    return 'Coin packs are sold in the iPhone and Android apps. Free bonuses keep you playing.';
  }
  if (!shop.checked) return 'Opening the shop…';
  if (shop.offline) return 'The Coin Shop needs an internet connection to open. Free bonuses still work.';
  if (!shop.store) return 'The Coin Shop is closed right now. Free bonuses keep you playing.';
  if (!shop.allowed) return 'Coin packs are not sold in your state. Free bonuses still work every day.';
  if (onBreak()) return `You're taking a break. The Coin Shop opens again ${new Date(W.breakUntil).toLocaleString()}.`;
  return '';
}
let buying = false;
function shopNote(msg) {
  $('edStoreStatus').hidden = !msg;
  $('edStoreStatus').textContent = msg || '';
  if (msg) $('edStore').querySelector('.ed-body').scrollTop = 0;
}
let packRetryAt = 0;
function openStore() {
  // Packs failed to load: ask the store again, at most every 15 seconds.
  if (IAP.loadState() === 'failed' && now() - packRetryAt > 15000) {
    packRetryAt = now();
    IAP.loadProducts().then(() => { if ($('edStore').open && !buying) openStore(); });
  }
  const status = storeStatus();
  shopNote(status);
  $('edPacks').innerHTML = SHOP_PACKS.map((p) => [p, PACKS.indexOf(p)]).map(([p, i]) => `
    <button class="ed-pack${p.tag ? ' tagged' : ''}" data-pack="${i}" ${status || buying ? 'disabled' : ''}>
      ${p.tag ? `<i class="ed-tag">${esc(p.tag)}</i>` : ''}
      ${['tl', 'tr', 'br', 'bl'].map((c) => IRON_CORNER.replace('class="ed-iron"', `class="ed-iron ${c}"`)).join('')}
      ${PACK_ART[i] || ''}
      <span class="ed-sign" style="--tilt:${[-0.8, 0.6, -0.4, 0.9, -0.6, 0.5][i % 6]}deg">${esc(p.name)}</span>
      <b class="ed-pack-coins">${coinSvg}${fmt(p.coins)}</b>
      ${p.bonus ? `<span class="ed-pack-bonus">+${p.bonus}% extra</span>` : '<span class="ed-pack-bonus none">&nbsp;</span>'}
      <span class="ed-price">${esc(IAP.priceOf(p))}</span>
    </button>`).join('');
  $('edSpend').textContent = W ? `This month: $${W.spentThisMonth.toFixed(2)} of your $${W.limit.usd} limit. Change it in Settings.` : '';
  if (!$('edStore').open) $('edStore').showModal();
}
function paid(list) {
  for (const c of list) toast(c.name, c.coins);
  if ($('edOut').open) $('edOut').close();
}
$('edPacks').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-pack]');
  if (!btn || buying || storeStatus()) return;
  const pack = PACKS[Number(btn.dataset.pack)];
  buying = true;
  $('edPacks').querySelectorAll('button').forEach((b) => { b.disabled = true; });
  try {
    // The server checks the state, the spending limit and any break first.
    const check = await Cloud.canBuy(pack.id);
    if (!check.ok) { shopNote(check.message); return; }
    const r = await IAP.buy(pack, W?.purchases);
    if (r.cancelled) {
      shopNote('Purchase not completed. If you were charged, your coins will show up here shortly.');
      // If the store wrongly reported a completed purchase as cancelled, this
      // still credits it.
      setTimeout(collectPurchases, 5000);
      return;
    }
    if (r.wallet) apply(r.wallet);
    if (r.credited?.length) {
      paid(r.credited);
      shopNote(W && !W.signedIn.length ? 'Thank you! Tip: open Settings and tap Save my coins so your coins are safe if you change phones.' : '');
    } else {
      shopNote('Thank you! Your coins are on their way and will appear in a moment.');
      setTimeout(collectPurchases, 10000);
    }
  } catch (err) {
    // A store error can hide a purchase that did go through: check again.
    if (err.code === 'store') setTimeout(collectPurchases, 5000);
    shopNote(err.code === 'offline' ? 'No connection. If you were charged, your coins will arrive when you are back online.' : err.message);
  } finally {
    buying = false;
    if ($('edStore').open) { const note = $('edStoreStatus').textContent; openStore(); if (!storeStatus() && note) shopNote(note); }
  }
});

// Credit any purchase the server has not credited yet (app closed mid-purchase,
// "Ask to Buy" approved later, and so on).
async function collectPurchases() {
  try {
    const r = await Cloud.sync();
    if (r.wallet) apply(r.wallet);
    paid(r.credited);
  } catch { /* try again next time */ }
}

$('edGet').addEventListener('click', openStore);
document.querySelector('.controls .meter output#balance')?.closest('.meter').addEventListener('click', openStore);

// ---------- out of coins ----------
function paintOut() {
  if (!game) return;
  const left = bonusReadyIn();
  $('edOutText').textContent = game.balance > 0
    ? `You have ${fmt(game.balance)} coins, which is less than your ${fmt(game.bet())} bet.`
    : "You're out of coins. The parade isn't over: grab your free bonus.";
  $('edOutBonus').disabled = left > 0;
  $('edOutBonus').textContent = left === 0 ? `Collect free bonus: ${fmt(FREE.bonus)}` : `Next free bonus in ${clock(left)}`;
  $('edOutLower').hidden = game.balance < BETS[0];
}
export function shortfall(g) {
  game = g;
  paintOut();
  if (!$('edOut').open) $('edOut').showModal();
}
$('edOutBonus').addEventListener('click', async () => { if (await claimBonus()) $('edOut').close(); });
$('edOutLower').addEventListener('click', () => {
  $('edOut').close();
  // Press BET − until the bet fits the balance.
  for (let i = 0; i < BETS.length && game.bet() > game.balance; i++) $('betDown').click();
});
$('edOutShop').addEventListener('click', () => { $('edOut').close(); openStore(); });

// ---------- Save my coins (Sign in with Apple / Google) ----------
const SL = () => window.Capacitor?.Plugins?.SocialLogin;
const signInProvider = () => (Cloud.mode === 'dev' ? 'dev' : platform() === 'ios' ? 'apple' : platform() === 'android' && STORE.googleWebClientId ? 'google' : null);
const providerName = { apple: 'Apple', google: 'Google', dev: 'test' };
let slReady = null;
async function idToken(provider) {
  if (provider === 'dev') {
    const name = prompt('Test sign-in: type any name (letters, numbers, dashes).', 'tester-1');
    if (!name) return null;
    return name.toLowerCase();
  }
  slReady ||= SL().initialize(provider === 'apple' ? { apple: {} } : { google: { webClientId: STORE.googleWebClientId } });
  await slReady;
  const res = await SL().login(provider === 'apple' ? { provider, options: { scopes: [] } } : { provider, options: { scopes: ['profile'] } });
  return res?.result?.idToken || null;
}
async function saveCoins() {
  const provider = signInProvider();
  if (!provider || !W) return;
  $('edSave').disabled = true;
  try {
    const token = await idToken(provider);
    if (!token) return;
    const r = await Cloud.link(provider, token);
    if (r.switched) {
      await IAP.switchPlayer(r.wallet.id).catch(() => {});
      apply(r.wallet);
      $('edSaveNote').textContent = 'Welcome back! The coins from your other phone are here.';
      return;
    }
    apply(r.wallet);
  } catch (e) {
    // Closing the Apple or Google sheet is not an error.
    if (!/cancel/i.test(String(e?.message || e?.code || ''))) $('edSaveNote').textContent = e?.message || 'Sign-in did not work. Please try again.';
  } finally {
    $('edSave').disabled = false;
    paintSave();
  }
}
function paintSave() {
  const provider = signInProvider();
  const sec = $('edSaveSec');
  sec.hidden = Cloud.mode === 'local' || !provider;
  if (sec.hidden || !W) return;
  const done = W.signedIn.length > 0;
  $('edSaveRow').hidden = done;
  $('edSave').textContent = `Sign in with ${providerName[provider]}`;
  if (done && !$('edSaveNote').textContent.startsWith('Welcome back')) $('edSaveNote').textContent = `Your coins are saved to your ${providerName[W.signedIn[0]] || ''} account. Sign in the same way on a new phone to get them back.`;
  else if (!$('edSaveNote').textContent.startsWith('Welcome back')) $('edSaveNote').textContent = 'Keep your coins safe if you lose or change your phone. Already played on another phone? Sign in to bring those coins here. We only keep an account number, never your email.';
}
$('edSave').addEventListener('click', saveCoins);

// ---------- settings ----------
function paintMenu() {
  paintSave();
  if (!W) return;
  const cur = W.limit.usd;
  $('edLimitNote').textContent = W.limit.pending
    ? `Your limit is $${cur} a month. It goes up to $${W.limit.pending} on ${new Date(W.limit.pendingAt).toLocaleString()}.`
    : `Your limit is $${cur} a month. Lowering it works right away; raising it takes 24 hours.`;
  $('edLimits').innerHTML = LIMIT.choicesUsd.map((u) => `<button data-limit="${u}" aria-pressed="${u === cur}">$${u}</button>`).join('');
  $('edBreakNote').textContent = onBreak()
    ? `Coin Shop locked until ${new Date(W.breakUntil).toLocaleString()}. Free bonuses keep working.`
    : 'Lock the Coin Shop for a while. Free bonuses keep working.';
  const list = W.purchases.slice().reverse();
  $('edHistory').innerHTML = list.length
    ? list.map((p) => `<li><span>${new Date(p.at).toLocaleDateString()}</span><span>${esc(p.name)}${p.refunded ? ' (refunded)' : ''}</span><span>${fmt(p.coins)} coins</span><span>$${p.usd.toFixed(2)}</span></li>`).join('')
    : '<li class="empty">No purchases yet.</li>';
  $('edPlayerId').textContent = `Player number ${W.id.slice(2, 14).toUpperCase()} (quote this if you contact support)`;
}
$('edMenu').addEventListener('click', async () => {
  paintMenu();
  $('edMenuSheet').showModal();
  if (W) Cloud.wallet().then(apply).catch(() => {});
});
$('edLimits').addEventListener('click', (e) => {
  const b = e.target.closest('[data-limit]');
  if (b) Cloud.setLimit(Number(b.dataset.limit)).then(apply).catch(problem);
});
document.querySelector('[data-break]').parentElement.addEventListener('click', (e) => {
  const b = e.target.closest('[data-break]');
  if (!b) return;
  if (!confirm(`Lock the Coin Shop for ${b.textContent}? This can't be undone early.`)) return;
  Cloud.takeBreak(Number(b.dataset.break)).then(apply).catch(problem);
});
$('edDelete').addEventListener('click', async () => {
  if (!confirm('Delete all your game data? Your coins, bonuses, settings, purchase history and saved sign-in will be erased and cannot be recovered.')) return;
  try {
    await Cloud.erase();
  } catch (e) {
    alert(e.code === 'offline' ? 'You need an internet connection to delete your data.' : e.message);
    return;
  }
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

// Plays one round on the wallet server. Returns { round, win, balance }, or
// null if the round could not be played (nothing was taken).
export async function serverSpin(bet) {
  try {
    const r = await Cloud.spin(bet);
    W.balance = r.balance;
    net('');
    return r;
  } catch (e) {
    if (e.code === 'coins') { await Cloud.wallet().then(apply).catch(() => {}); shortfall(game); return null; }
    problem(e);
    return null;
  }
}

export function started(g) {
  game = g;
  if (W) game.setBalance(W.balance);
  let wait = 900;
  if (Cloud.created && !read('mgm.v2.welcomed', false)) {
    write('mgm.v2.welcomed', true);
    toast('Welcome to the parade', FREE.welcome);
    wait = 3800;
  }
  for (const [k, c] of queued.splice(0)) toast(k, c);
  setTimeout(openDaily, wait);
}
export function afterSpin(g) { game = g; }

// ---------- start up ----------
function afterConnect() {
  $('edConn').hidden = true;
  if (age() === 'adult' && !W.adult) Cloud.adult().then(apply).catch(() => {});
}
(async () => {
  try {
    apply(await Cloud.connect());
    afterConnect();
  } catch (e) {
    $('edConn').hidden = false;
    $('edConn').textContent = e.code === 'offline' ? 'No connection. Mardi Gras Mayhem needs the internet to keep your coins safe. Reconnecting…' : e.message;
    scheduleReconnect();
    // Retry the full start-up until it works.
    await new Promise((resolve) => { const t = setInterval(() => { if (W) { clearInterval(t); resolve(); } }, 1000); });
  }
  await loadShop();
  try { await IAP.init(Cloud.playerId()); } catch { /* shop stays closed */ }
  if (IAP.available() && Cloud.mode === 'remote') collectPurchases();
  if ($('edStore').open) openStore();
})();
