// HTTP API of the cloud coin wallet. Plain Fetch API (Request/Response), so the
// Cloudflare Worker (worker.js) and the local dev server (scripts/serve.js)
// run the same code. Storage comes in through `deps`:
//   deps.player(id)   -> { run(op, tokenHash, args) }   one wallet per player
//   deps.identity(key)-> { get(), claim(playerId), clear(playerId) }
//   deps.geo(request) -> { country, region }            from the IP address
//
// Routes (all JSON):
//   GET  /v1/config              shop on/off for the caller's state, blocked list
//   POST /v1/players             new guest player -> { token, wallet }
//   GET  /v1/wallet              -> wallet                      (Authorization: Bearer <token>)
//   POST /v1/adult               player confirmed 18+
//   POST /v1/spin    {bet}       play one round on the server -> { round, win, balance }
//   POST /v1/bonus   {kind, tz}  kind "free" (every 3 h) or "daily" (7-day streak)
//   POST /v1/limit   {usd}       monthly spending limit (raising waits 24 h)
//   POST /v1/break   {days}      lock the Coin Shop for 1, 7 or 30 days
//   POST /v1/purchase/check {product}  may this pack be bought now? (state, limit, break)
//   POST /v1/purchase/sync       ask RevenueCat for new store transactions and credit them
//   POST /v1/link    {provider, idToken}  save the wallet to Sign in with Apple / Google
//   POST /v1/delete              delete my data
//   POST /v1/diag                app-reported store problems, written to the Worker logs
//   POST /v1/revenuecat          RevenueCat webhook (purchases and refunds)
//   POST /v1/dev/purchase {product}  test store, only when env.DEV is "1"

import { Wallet, GameError, packById } from './core.js';
import { verifyIdToken } from './jwt.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' },
});
const fail = (code, message, status = 400) => json({ error: { code, message } }, status);

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
// Constant-time comparison of two secrets (compares their hashes).
async function sameSecret(a, b) {
  const [x, y] = [await sha256(a), await sha256(b)];
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
const randomId = (bytes) => hex(crypto.getRandomValues(new Uint8Array(bytes)));

export function storeConfig(env, geo) {
  const on = String(env.STORE_ON ?? 'true') !== 'false';
  const blocked = String(env.BLOCKED_REGIONS ?? 'US-WA').split(',').map((x) => x.trim()).filter(Boolean);
  const code = `${geo.country || ''}-${geo.region || ''}`;
  const known = !!geo.country;
  return { store: on, blocked, country: geo.country || '', region: geo.region || '', allowed: on && known && !blocked.includes(code) && !blocked.includes(geo.country) };
}

// The same operations run inside each player's Durable Object (worker.js)
// and in the in-memory dev store. tokenHash === null means an internal call
// from this file (webhook, merge), never from the app directly.
export async function runOp(storage, op, tokenHash, args = {}) {
  const w = new Wallet(storage);
  try {
    if (op === 'create') return { ok: await w.view(await w.create(args.id, tokenHash)) };
    if (op === 'forward') return { ok: await w.forward() };
    if (tokenHash !== null) await w.authorize(tokenHash);
    switch (op) {
      case 'view': return { ok: w.view(await w.must()) };
      case 'adult': return { ok: w.view(await w.confirmAdult()) };
      case 'spin': return { ok: await w.spin(args.bet) };
      case 'bonus': return { ok: args.kind === 'daily' ? await w.claimDaily(args.tz) : await w.claimBonus() };
      case 'limit': return { ok: w.view(await w.setLimit(args.usd)) };
      case 'break': return { ok: w.view(await w.takeBreak(args.days)) };
      case 'canBuy': return { ok: await w.canBuy(args.product) };
      case 'credit': {
        const done = [];
        for (const tx of args.txs) done.push(await w.creditPurchase(tx));
        return { ok: { done, wallet: w.view(await w.must()) } };
      }
      case 'refund': return { ok: await w.refundPurchase(args.tx) };
      case 'addIdentity': return { ok: w.view(await w.addIdentity(args.key)) };
      case 'addToken': return { ok: w.view(await w.addToken(args.tokenHash)) };
      case 'mergeOut': return { ok: await w.mergeOut(args.into) };
      case 'mergeIn': return { ok: w.view(await w.mergeIn(args.guest, args.txIds)) };
      case 'erase': return { ok: await w.erase() };
      default: return { error: { code: 'op', message: 'Unknown operation.', status: 400 } };
    }
  } catch (e) {
    if (e instanceof GameError) return { error: { code: e.code, message: e.message, status: e.status } };
    throw e;
  }
}

async function call(deps, id, op, tokenHash, args) {
  const r = await deps.player(id).run(op, tokenHash, args);
  if (r.error) throw new GameError(r.error.code, r.error.message, r.error.status);
  return r.ok;
}

// RevenueCat's record of the player's one-time purchases (consumables).
async function revenueCatTransactions(env, deps, playerId) {
  if (!env.RC_SECRET_KEY) throw new GameError('setup', 'Purchases are not set up on the server yet.', 503);
  const res = await (deps.fetch || fetch)(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(playerId)}`, {
    headers: { authorization: `Bearer ${env.RC_SECRET_KEY}`, accept: 'application/json' },
  });
  if (!res.ok) throw new GameError('store', 'Could not reach the purchase server. Your coins will arrive shortly.', 502);
  const data = await res.json();
  const txs = [];
  for (const [product, list] of Object.entries(data.subscriber?.non_subscriptions || {})) {
    if (!packById(product)) continue;
    for (const t of list) txs.push({ id: t.store_transaction_id || t.id, product, at: Date.parse(t.purchase_date) || Date.now(), sandbox: !!t.is_sandbox });
  }
  return txs;
}

// Find the wallet a store event belongs to, following guest-to-account merges.
async function resolvePlayer(deps, ids) {
  for (const raw of ids) {
    if (!raw || String(raw).startsWith('$RCAnonymousID')) continue;
    let id = String(raw);
    for (let hop = 0; hop < 3; hop++) {
      const r = await deps.player(id).run('forward', null);
      if (r.error) break;
      if (!r.ok) break; // not forwarded: does this wallet exist?
      id = r.ok;
    }
    const check = await deps.player(id).run('view', null);
    if (check.ok) return id;
  }
  return null;
}

async function webhook(request, env, deps) {
  if (!env.RC_WEBHOOK_AUTH || !(await sameSecret(request.headers.get('authorization') || '', env.RC_WEBHOOK_AUTH))) return fail('unauthorized', 'Bad webhook authorization.', 401);
  const body = await request.json().catch(() => null);
  const ev = body?.event;
  if (!ev) return fail('body', 'No event.');
  const product = ev.product_id;
  if (!packById(product)) return json({ ignored: 'not a coin pack' });
  const id = await resolvePlayer(deps, [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases || [])]);
  // Unknown player: answer 200 so RevenueCat does not retry forever; the app's
  // own sync credits the pack the next time the player opens the shop.
  if (!id) return json({ ignored: 'unknown player' });
  const tx = ev.transaction_id || ev.original_transaction_id;
  if (ev.type === 'NON_RENEWING_PURCHASE' || ev.type === 'INITIAL_PURCHASE') {
    const r = await call(deps, id, 'credit', null, { txs: [{ id: tx, product, at: ev.purchased_at_ms || Date.now(), sandbox: ev.environment === 'SANDBOX' }] });
    return json({ ok: true, credited: r.done[0].credited });
  }
  if (ev.type === 'CANCELLATION' && ev.cancel_reason === 'CUSTOMER_SUPPORT') {
    const r = await call(deps, id, 'refund', null, { tx });
    return json({ ok: true, refunded: r.refunded });
  }
  return json({ ignored: ev.type });
}

export async function handle(request, env, deps) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*?(\/v1\/)/, '/v1/');
  if (request.method === 'OPTIONS') return json({});
  try {
    if (path === '/v1/config' && request.method === 'GET') return json(storeConfig(env, deps.geo(request)));
    if (request.method !== 'POST' && path !== '/v1/wallet') return fail('method', 'Use POST.', 405);
    if (path === '/v1/revenuecat') return await webhook(request, env, deps);

    if (path === '/v1/players') {
      const id = `p_${randomId(12)}`;
      const secret = randomId(24);
      const wallet = await call(deps, id, 'create', await sha256(secret), { id });
      return json({ token: `${id}.${secret}`, wallet });
    }

    // Everything below acts for one signed-in player.
    const auth = request.headers.get('authorization') || '';
    const m = /^Bearer (p_[0-9a-f]{24})\.([0-9a-f]{48})$/.exec(auth);
    if (!m) return fail('unauthorized', 'Please restart the app.', 401);
    const [, id, secret] = m;
    const th = await sha256(secret);
    const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    const as = (op, args) => call(deps, id, op, th, args);

    switch (path) {
      case '/v1/wallet': return json(await as('view'));
      case '/v1/adult': return json(await as('adult'));
      case '/v1/spin': return json(await as('spin', { bet: Number(body.bet) }));
      case '/v1/bonus': {
        const r = await as('bonus', { kind: body.kind, tz: body.tz });
        return json({ ...r, wallet: await as('view') });
      }
      case '/v1/limit': return json(await as('limit', { usd: Number(body.usd) }));
      case '/v1/break': return json(await as('break', { days: Number(body.days) }));
      case '/v1/purchase/check': {
        const cfg = storeConfig(env, deps.geo(request));
        if (!cfg.store) return json({ ok: false, reason: 'off', message: 'The Coin Shop is closed right now.' });
        if (!cfg.allowed) return json({ ok: false, reason: 'region', message: 'Coin packs are not sold in your state. Free bonuses still work every day.' });
        return json(await as('canBuy', { product: body.product }));
      }
      case '/v1/purchase/sync': {
        await as('view'); // check the token before calling RevenueCat
        const txs = await revenueCatTransactions(env, deps, id);
        const r = await call(deps, id, 'credit', null, { txs });
        const fresh = r.done.filter((d) => d.credited).map(({ coins, name }) => ({ coins, name }));
        return json({ credited: fresh, wallet: r.wallet });
      }
      case '/v1/diag': {
        // Store problems reported by the app (failed or cancelled purchases,
        // coin packs that would not load), kept in the Worker logs so a
        // failed test on a phone can be read afterwards.
        await as('view');
        const clip = (v) => (v === undefined || v === null ? undefined : String(v).slice(0, 300));
        const d = body && typeof body === 'object' ? body : {};
        const entry = { diag: clip(d.kind), player: id, product: clip(d.product), code: clip(d.code), message: clip(d.message), underlying: clip(d.underlying), os: clip(d.os), app: clip(d.app) };
        console.log(JSON.stringify(entry));
        return json({ ok: true });
      }
      case '/v1/dev/purchase': {
        if (env.DEV !== '1') return fail('not_found', 'Not found.', 404);
        const check = await as('canBuy', { product: body.product });
        if (!check.ok) return json({ error: { code: check.reason, message: check.message } }, 403);
        const r = await call(deps, id, 'credit', null, { txs: [{ id: `dev-${randomId(8)}`, product: body.product, sandbox: true }] });
        return json({ credited: r.done.filter((d) => d.credited).map(({ coins, name }) => ({ coins, name })), wallet: r.wallet });
      }
      case '/v1/link': {
        const who = await verifyIdToken(body.provider, body.idToken, env, deps.fetch);
        const key = `${who.provider}:${who.sub}`;
        await as('view');
        const owner = await deps.identity(key).claim(id);
        if (owner === id) return json({ switched: false, wallet: await as('addIdentity', { key }) });
        // This Apple/Google account already has a wallet (an earlier phone):
        // move this phone onto it, carrying over any coins bought here.
        const guest = await call(deps, id, 'mergeOut', th, { into: owner });
        const newSecret = randomId(24);
        await call(deps, owner, 'addToken', null, { tokenHash: await sha256(newSecret) });
        const wallet = await call(deps, owner, 'mergeIn', null, { guest, txIds: guest.purchases.map((p) => p.tx) });
        return json({ switched: true, token: `${owner}.${newSecret}`, wallet });
      }
      case '/v1/delete': {
        const r = await as('erase');
        for (const key of r.identities) await deps.identity(key).clear(id);
        return json({ deleted: true });
      }
      default: return fail('not_found', 'Not found.', 404);
    }
  } catch (e) {
    if (e instanceof GameError) return fail(e.code, e.message, e.status);
    console.error(e);
    return fail('server', 'Something went wrong. Please try again.', 500);
  }
}
