// Cloud coin wallet for the Mardi Gras Mayhem store app: the rules, with no
// Cloudflare code in them, so the same file runs in the Worker (one Durable
// Object per player) and in the Node tests and local dev server.
//
// The server is the only place coins change. Spins are played here with the
// game engine and a crypto RNG, bonuses are timed here, and paid packs are
// credited here only after RevenueCat confirms the store transaction. The app
// only shows what the server returns, so clearing the app, cheating the
// clock or editing local storage cannot create coins, and a player who signs
// in on a new phone gets the same wallet back.
//
// Coins are virtual. They can never be cashed out, redeemed, transferred or
// traded, and there is no endpoint that pays anything out.

import * as C from '../../../engine/config.js';
import { buildReels, playRound } from '../../../engine/engine.js';
import { cryptoRng } from '../../../engine/rng.js';
import { PACKS, FREE, LIMIT } from '../../edition/config.js';

export const BETS = [20, 50, 100, 200, 500, 1000, 2500, 5000, 10000, 25000, 50000];
const reels = buildReels(C);
const DAY = 864e5;
const MIN_DAILY_GAP = 12 * 3600e3; // a time-zone change can't give two daily bonuses in a row
const HISTORY = 200;

export class GameError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

export const packById = (id) => PACKS.find((p) => p.id === id) || null;
const monthOf = (t) => new Date(t).toISOString().slice(0, 7);

// storage: { get(key), put(key, value), delete(key) } (async), as in a Durable Object.
export class Wallet {
  constructor(storage, { now = () => Date.now(), rng = cryptoRng() } = {}) {
    this.s = storage; this.now = now; this.rng = rng;
  }

  async state() { return (await this.s.get('w')) || null; }
  async save(w) { await this.s.put('w', w); return w; }
  async must() {
    const w = await this.state();
    if (!w || w.deleted) throw new GameError('no_player', 'This player does not exist.', 404);
    return w;
  }
  // A guest wallet that was merged into a signed-in account forwards there.
  async forward() { const w = await this.state(); return w && w.mergedInto ? w.mergedInto : null; }

  async create(id, tokenHash) {
    if (await this.state()) throw new GameError('exists', 'Player already exists.', 409);
    const t = this.now();
    return this.save({
      v: 1, id, created: t, tokens: [tokenHash], balance: FREE.welcome, adult: false,
      bonusAt: 0, daily: { day: -1, streak: 0, at: 0 },
      limit: { usd: LIMIT.defaultUsd }, breakUntil: 0,
      purchases: [], identities: [], stats: { spins: 0, wagered: 0, won: 0 },
    });
  }

  async authorize(tokenHash) {
    const w = await this.state();
    if (!w || w.deleted || w.mergedInto || !w.tokens.includes(tokenHash)) throw new GameError('unauthorized', 'Please restart the app.', 401);
    return w;
  }
  async addToken(tokenHash) {
    const w = await this.must();
    w.tokens = [...w.tokens.filter((x) => x !== tokenHash), tokenHash].slice(-10);
    return this.save(w);
  }

  // What the app may see.
  view(w) {
    const t = this.now();
    const lim = this.limit(w);
    return {
      id: w.id, balance: w.balance, adult: w.adult,
      bonusReadyAt: w.bonusAt + FREE.bonusEveryMs,
      daily: w.daily,
      limit: { usd: lim.usd, pending: lim.pending || null, pendingAt: lim.pendingAt || null },
      spentThisMonth: this.spent(w), breakUntil: w.breakUntil > t ? w.breakUntil : 0,
      purchases: w.purchases.slice(-50).map(({ at, product, coins, usd, refunded }) => ({ at, product, name: packById(product)?.name || product, coins, usd, refunded: !!refunded })),
      signedIn: w.identities.map((x) => x.split(':')[0]),
      serverTime: t,
    };
  }

  limit(w) {
    if (w.limit.pending && this.now() >= w.limit.pendingAt) w.limit = { usd: w.limit.pending };
    return w.limit;
  }
  spent(w) {
    const m = monthOf(this.now());
    return Math.round(w.purchases.filter((p) => !p.refunded && monthOf(p.at) === m).reduce((a, p) => a + p.usd, 0) * 100) / 100;
  }

  // ---------- play ----------

  async confirmAdult() { const w = await this.must(); w.adult = true; return this.save(w); }

  async spin(bet) {
    const w = await this.must();
    if (!w.adult) throw new GameError('age', 'Please confirm you are 18 or older.', 403);
    if (!BETS.includes(bet)) throw new GameError('bet', 'That bet is not available.');
    if (w.balance < bet) throw new GameError('coins', 'Not enough coins for that bet.', 402);
    const round = playRound(this.rng, reels, C);
    const win = Math.round(round.total * bet);
    w.balance += win - bet;
    w.stats.spins++; w.stats.wagered += bet; w.stats.won += win;
    await this.save(w);
    return { round, bet, win, balance: w.balance };
  }

  async claimBonus() {
    const w = await this.must();
    const t = this.now();
    if (t < w.bonusAt + FREE.bonusEveryMs) throw new GameError('wait', 'Your free bonus is not ready yet.', 429);
    w.bonusAt = t;
    w.balance += FREE.bonus;
    await this.save(w);
    return { coins: FREE.bonus, balance: w.balance };
  }

  // tz: the phone's Date.getTimezoneOffset(), so the day turns at the player's midnight.
  dailyFor(w, tz = 0) {
    const t = this.now();
    const off = Math.max(-840, Math.min(720, Math.round(Number(tz) || 0)));
    const today = Math.floor((t - off * 60e3) / DAY);
    if (w.daily.day >= today || t - w.daily.at < MIN_DAILY_GAP) return { due: false, today, step: Math.max(0, w.daily.streak - 1) };
    const step = w.daily.day === today - 1 ? w.daily.streak % FREE.daily.length : 0;
    return { due: true, today, step };
  }
  async claimDaily(tz) {
    const w = await this.must();
    const d = this.dailyFor(w, tz);
    if (!d.due) throw new GameError('wait', 'You already collected today\'s bonus.', 429);
    const coins = FREE.daily[d.step];
    w.daily = { day: d.today, streak: d.step + 1, at: this.now() };
    w.balance += coins;
    await this.save(w);
    return { coins, day: d.step + 1, balance: w.balance };
  }

  // ---------- player protection ----------

  async setLimit(usd) {
    if (!LIMIT.choicesUsd.includes(usd)) throw new GameError('limit', 'Choose one of the listed limits.');
    const w = await this.must();
    const cur = this.limit(w).usd;
    w.limit = usd <= cur ? { usd } : { usd: cur, pending: usd, pendingAt: this.now() + LIMIT.raiseDelayMs };
    return this.save(w);
  }
  async takeBreak(days) {
    if (![1, 7, 30].includes(days)) throw new GameError('break', 'Choose 1, 7 or 30 days.');
    const w = await this.must();
    w.breakUntil = Math.max(w.breakUntil, this.now() + days * DAY);
    return this.save(w);
  }

  // May this player start buying this pack? (Region is checked by the caller.)
  async canBuy(productId) {
    const w = await this.must();
    const pack = packById(productId);
    if (!pack) return { ok: false, reason: 'product', message: 'This pack is not available.' };
    if (!w.adult) return { ok: false, reason: 'age', message: 'Please confirm you are 18 or older.' };
    if (w.breakUntil > this.now()) return { ok: false, reason: 'break', message: `You're taking a break. The Coin Shop opens again on ${new Date(w.breakUntil).toUTCString()}.` };
    const lim = this.limit(w).usd;
    if (this.spent(w) + pack.usd > lim + 1e-9) return { ok: false, reason: 'limit', message: `That pack would go over your $${lim} monthly spending limit. You can change the limit in Settings.` };
    return { ok: true };
  }

  // ---------- purchases (called only after RevenueCat confirms them) ----------

  // tx: { id, product, at, sandbox }. Each store transaction is credited once,
  // however many times the app sync or the webhook reports it.
  async creditPurchase(tx) {
    const pack = packById(tx.product);
    if (!pack || !tx.id) return { credited: false, reason: 'unknown_product' };
    if (await this.s.get(`tx:${tx.id}`)) return { credited: false, reason: 'duplicate' };
    const w = await this.must();
    await this.s.put(`tx:${tx.id}`, { at: this.now() });
    w.balance += pack.coins;
    w.purchases.push({ at: tx.at || this.now(), tx: tx.id, product: pack.id, coins: pack.coins, usd: pack.usd, sandbox: !!tx.sandbox });
    if (w.purchases.length > HISTORY) w.purchases = w.purchases.slice(-HISTORY);
    await this.save(w);
    return { credited: true, coins: pack.coins, name: pack.name, balance: w.balance };
  }

  // A refunded pack takes its coins back (never below zero).
  async refundPurchase(txId) {
    const w = await this.must();
    const p = w.purchases.find((x) => x.tx === txId);
    if (!p || p.refunded) return { refunded: false };
    p.refunded = this.now();
    w.balance = Math.max(0, w.balance - p.coins);
    await this.save(w);
    return { refunded: true, balance: w.balance };
  }

  // ---------- accounts ----------

  async addIdentity(key) {
    const w = await this.must();
    if (!w.identities.includes(key)) w.identities.push(key);
    return this.save(w);
  }

  // Export a guest wallet that is being folded into a signed-in account, and
  // leave a forwarding note so late store events still reach the account.
  async mergeOut(intoId) {
    const w = await this.must();
    const out = { balance: w.balance, purchases: w.purchases, hadPurchases: w.purchases.length > 0, adult: w.adult };
    w.mergedInto = intoId; w.tokens = []; w.balance = 0;
    await this.save(w);
    return out;
  }
  async mergeIn(guest, txIds) {
    const w = await this.must();
    // Free welcome coins on a second phone are not carried over; paid coins are.
    if (guest.hadPurchases) {
      w.balance += guest.balance;
      w.purchases = [...w.purchases, ...guest.purchases].sort((a, b) => a.at - b.at).slice(-HISTORY);
      for (const id of txIds) await this.s.put(`tx:${id}`, { at: this.now(), merged: true });
    }
    w.adult = w.adult || guest.adult;
    return this.save(w);
  }

  // Delete my data: wipe the wallet, keep only what stops a deleted account
  // from being credited twice for an old transaction.
  async erase() {
    const w = await this.must();
    const ids = w.identities;
    await this.save({ v: 1, id: w.id, deleted: this.now(), tokens: [], purchases: [], identities: [] });
    return { identities: ids };
  }
}
