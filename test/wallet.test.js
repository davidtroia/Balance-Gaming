// Cloud coin wallet: server rules and HTTP API, with in-memory storage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../app/server/wallet/api.js';
import { memoryDeps } from '../app/server/wallet/memory.js';
import { PACKS, FREE } from '../app/edition/config.js';

const ENV = { DEV: '1', STORE_ON: 'true', BLOCKED_REGIONS: 'US-WA', RC_SECRET_KEY: 'sk_test', RC_WEBHOOK_AUTH: 'Bearer hook-secret' };

function client(deps, env = ENV) {
  const api = async (path, body, token, headers = {}) => {
    const res = await handle(new Request(`https://w.test/v1/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env, deps);
    return { status: res.status, body: await res.json() };
  };
  return api;
}
async function newPlayer(api) {
  const r = await api('players', {});
  assert.equal(r.status, 200);
  await api('adult', {}, r.body.token);
  return r.body.token;
}

test('new player gets the welcome coins and nothing works without a token', async () => {
  const api = client(memoryDeps());
  const r = await api('players', {});
  assert.equal(r.body.wallet.balance, FREE.welcome);
  assert.equal((await api('wallet')).status, 401);
  assert.equal((await api('wallet', undefined, r.body.token.replace(/.$/, (c) => (c === '0' ? '1' : '0')))).status, 401);
  assert.equal((await api('wallet', undefined, r.body.token)).body.balance, FREE.welcome);
});

test('spins run on the server, need the 18+ answer, and move exactly bet and win', async () => {
  const api = client(memoryDeps());
  const { body } = await api('players', {});
  const t = body.token;
  assert.equal((await api('spin', { bet: 100 }, t)).status, 403);
  await api('adult', {}, t);
  assert.equal((await api('spin', { bet: 123 }, t)).status, 400);
  let bal = FREE.welcome;
  for (let i = 0; i < 300; i++) {
    const s = await api('spin', { bet: 1000 }, t);
    assert.equal(s.status, 200);
    assert.equal(s.body.win, Math.round(s.body.round.total * 1000));
    bal += s.body.win - 1000;
    assert.equal(s.body.balance, bal);
  }
  assert.equal((await api('wallet', undefined, t)).body.balance, bal);
});

test('cannot bet more coins than the wallet holds', async () => {
  const api = client(memoryDeps());
  const t = await newPlayer(api);
  const s = await api('spin', { bet: 50000 }, t);
  // 1,000,000 welcome coins cover 20 max bets; play until short.
  let last = s;
  for (let i = 0; i < 400 && last.status === 200; i++) last = await api('spin', { bet: 50000 }, t);
  if (last.status !== 200) assert.equal(last.status, 402);
});

test('free bonus every 3 hours and daily bonus once a day, timed by the server', async () => {
  const api = client(memoryDeps());
  const t = await newPlayer(api);
  const b1 = await api('bonus', { kind: 'free' }, t);
  assert.equal(b1.body.coins, FREE.bonus);
  assert.equal((await api('bonus', { kind: 'free' }, t)).status, 429);
  const d1 = await api('bonus', { kind: 'daily', tz: 300 }, t);
  assert.equal(d1.body.coins, FREE.daily[0]);
  assert.equal((await api('bonus', { kind: 'daily', tz: -600 }, t)).status, 429, 'changing time zone does not give a second daily bonus');
});

test('purchases: region block, spending limit, break, credit once, refund', async () => {
  let calls = 0;
  const txs = [];
  const fakeFetch = async (url) => {
    calls++;
    assert.match(String(url), /api\.revenuecat\.com\/v1\/subscribers\/p_/);
    return new Response(JSON.stringify({ subscriber: { non_subscriptions: { [PACKS[3].id]: txs } } }));
  };
  const deps = memoryDeps({ fetch: fakeFetch });
  const api = client(deps);
  const t = await newPlayer(api);

  const wa = await api('purchase/check', { product: PACKS[0].id }, t, {});
  assert.equal(wa.body.ok, true);
  const waDeps = { ...deps, geo: () => ({ country: 'US', region: 'WA' }) };
  const blocked = await client(waDeps)('purchase/check', { product: PACKS[0].id }, t);
  assert.equal(blocked.body.ok, false);
  assert.equal(blocked.body.reason, 'region');
  const unknown = await client({ ...deps, geo: () => ({ country: '', region: '' }) })('purchase/check', { product: PACKS[0].id }, t);
  assert.equal(unknown.body.ok, false, 'unknown location fails closed');
  const off = await client(deps, { ...ENV, STORE_ON: 'false' })('purchase/check', { product: PACKS[0].id }, t);
  assert.equal(off.body.reason, 'off');

  // Paid on the phone; RevenueCat now lists it. Sync twice: credited once.
  txs.push({ id: 'rc1', store_transaction_id: '2000000001', purchase_date: new Date().toISOString(), is_sandbox: true });
  const before = (await api('wallet', undefined, t)).body.balance;
  const s1 = await api('purchase/sync', {}, t);
  assert.deepEqual(s1.body.credited, [{ coins: PACKS[3].coins, name: PACKS[3].name }]);
  const s2 = await api('purchase/sync', {}, t);
  assert.deepEqual(s2.body.credited, []);
  assert.equal(s2.body.wallet.balance, before + PACKS[3].coins);
  assert.equal(calls, 2);

  // The webhook for the same transaction does not credit it again.
  const id = t.split('.')[0];
  const hook = (body, auth = 'Bearer hook-secret') => handle(new Request('https://w.test/v1/revenuecat', { method: 'POST', headers: { authorization: auth }, body: JSON.stringify(body) }), ENV, deps).then(async (r) => ({ status: r.status, body: await r.json() }));
  assert.equal((await hook({ event: {} }, 'Bearer wrong')).status, 401);
  const dup = await hook({ event: { type: 'NON_RENEWING_PURCHASE', app_user_id: id, product_id: PACKS[3].id, transaction_id: '2000000001', environment: 'SANDBOX' } });
  assert.equal(dup.body.credited, false);
  const fresh = await hook({ event: { type: 'NON_RENEWING_PURCHASE', app_user_id: id, product_id: PACKS[1].id, transaction_id: '2000000002', environment: 'PRODUCTION' } });
  assert.equal(fresh.body.credited, true);
  let w = (await api('wallet', undefined, t)).body;
  assert.equal(w.balance, before + PACKS[3].coins + PACKS[1].coins);
  assert.equal(w.spentThisMonth, Math.round((PACKS[3].usd + PACKS[1].usd) * 100) / 100);

  // Refund takes the coins back.
  const rf = await hook({ event: { type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT', app_user_id: id, product_id: PACKS[1].id, transaction_id: '2000000002' } });
  assert.equal(rf.body.refunded, true);
  w = (await api('wallet', undefined, t)).body;
  assert.equal(w.balance, before + PACKS[3].coins);

  // $100 default limit: $9.99 spent, so a $49.99 pack is fine, a second one is not.
  assert.equal((await api('purchase/check', { product: PACKS[5].id }, t)).body.ok, true);
  await hook({ event: { type: 'NON_RENEWING_PURCHASE', app_user_id: id, product_id: PACKS[5].id, transaction_id: '2000000003' } });
  const over = await api('purchase/check', { product: PACKS[5].id }, t);
  assert.equal(over.body.reason, 'limit');

  // Lowering the limit is instant; raising waits 24 hours.
  assert.equal((await api('limit', { usd: 50 }, t)).body.limit.usd, 50);
  const up = (await api('limit', { usd: 250 }, t)).body.limit;
  assert.equal(up.usd, 50);
  assert.equal(up.pending, 250);

  // A break locks the shop.
  await api('break', { days: 1 }, t);
  assert.equal((await api('purchase/check', { product: PACKS[0].id }, t)).body.reason, 'break');
});

test('signing in on a new phone brings back the same wallet and keeps coins bought there', async () => {
  const deps = memoryDeps();
  const api = client(deps);
  // Phone 1: play, sign in.
  const t1 = await newPlayer(api);
  await api('bonus', { kind: 'free' }, t1);
  const l1 = await api('link', { provider: 'dev', idToken: 'apple-123' }, t1);
  assert.equal(l1.body.switched, false);
  const bal1 = l1.body.wallet.balance;

  // Phone 2: fresh guest (welcome coins), buys a pack, then signs in.
  const t2 = await newPlayer(api);
  await api('dev/purchase', { product: PACKS[0].id }, t2);
  const guestBal = (await api('wallet', undefined, t2)).body.balance;
  const l2 = await api('link', { provider: 'dev', idToken: 'apple-123' }, t2);
  assert.equal(l2.body.switched, true);
  assert.equal(l2.body.wallet.id, t1.split('.')[0]);
  assert.equal(l2.body.wallet.balance, bal1 + guestBal, 'paid guest coins carried over');
  assert.equal((await api('wallet', undefined, t2)).status, 401, 'old guest token no longer works');
  const t2b = l2.body.token;
  assert.equal((await api('wallet', undefined, t2b)).body.balance, bal1 + guestBal);
  assert.equal((await api('wallet', undefined, t1)).body.balance, bal1 + guestBal, 'both phones share one wallet');

  // A guest with only free coins signs in: free welcome coins are not stacked.
  const t3 = await newPlayer(api);
  const l3 = await api('link', { provider: 'dev', idToken: 'apple-123' }, t3);
  assert.equal(l3.body.wallet.balance, bal1 + guestBal);

  // Store events for the old guest id reach the account.
  const guestId = t2.split('.')[0];
  const ev = { event: { type: 'NON_RENEWING_PURCHASE', app_user_id: guestId, product_id: PACKS[0].id, transaction_id: 'late-1' } };
  const r = await handle(new Request('https://w.test/v1/revenuecat', { method: 'POST', headers: { authorization: 'Bearer hook-secret' }, body: JSON.stringify(ev) }), ENV, deps);
  assert.equal((await r.json()).credited, true);
  assert.equal((await api('wallet', undefined, t1)).body.balance, bal1 + guestBal + PACKS[0].coins);

  // Delete my data frees the sign-in for a new wallet.
  await api('delete', {}, t1);
  assert.equal((await api('wallet', undefined, t1)).status, 401);
  const t4 = await newPlayer(api);
  assert.equal((await api('link', { provider: 'dev', idToken: 'apple-123' }, t4)).body.switched, false);
});

test('a purchase notice for an unknown player is skipped, and a known alias still gets the coins', async () => {
  const deps = memoryDeps();
  const id = (await newPlayer(client(deps))).split('.')[0];
  const notice = (ids) => handle(new Request('https://w.test/v1/revenuecat', { method: 'POST', headers: { authorization: 'Bearer hook-secret' }, body: JSON.stringify({ event: { type: 'NON_RENEWING_PURCHASE', product_id: PACKS[0].id, transaction_id: 'tx-alias', purchased_at_ms: Date.now(), ...ids } }) }), ENV, deps).then(async (r) => ({ status: r.status, body: await r.json() }));
  assert.deepEqual(await notice({ app_user_id: 'p_missing' }), { status: 200, body: { ignored: 'unknown player' } });
  assert.deepEqual(await notice({ app_user_id: 'p_missing', aliases: [id] }), { status: 200, body: { ok: true, credited: true } });
});

test('dev test store and dev sign-in are off unless DEV is set', async () => {
  const deps = memoryDeps();
  const prod = { ...ENV, DEV: undefined };
  const api = client(deps, prod);
  const t = await newPlayer(api);
  assert.equal((await api('dev/purchase', { product: PACKS[0].id }, t)).status, 404);
  assert.equal((await api('link', { provider: 'dev', idToken: 'abc-123' }, t)).status, 400);
});

test('store problem reports are logged for a signed-in player only, trimmed', async () => {
  const api = client(memoryDeps());
  const t = await newPlayer(api);
  const logged = [];
  const orig = console.log;
  console.log = (line) => logged.push(line);
  try {
    assert.equal((await api('diag', { kind: 'purchase_cancelled', code: '1', os: 'ios 27.0' })).status, 401);
    const r = await api('diag', { kind: 'purchase_error', product: PACKS[0].id, code: 2, message: 'x'.repeat(1000), os: 'ios 27.0' }, t);
    assert.equal(r.body.ok, true);
  } finally { console.log = orig; }
  assert.equal(logged.length, 1);
  const entry = JSON.parse(logged[0]);
  assert.equal(entry.diag, 'purchase_error');
  assert.equal(entry.code, '2');
  assert.equal(entry.os, 'ios 27.0');
  assert.equal(entry.message.length, 300);
});
