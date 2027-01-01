// The coin shop's store errors must reach the server log with everything Apple
// and RevenueCat said, and a store "cancel" must never look like a sale.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const sent = [];
let failWith = null;
let wallet = {};
let syncs = 0;
globalThis.location = { search: '', hostname: 'localhost', origin: 'https://localhost' };
globalThis.localStorage = { store: {}, getItem(k) { return this.store[k] ?? null; }, setItem(k, v) { this.store[k] = v; }, removeItem(k) { delete this.store[k]; } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)' } });
globalThis.window = { Capacitor: {
  isNativePlatform: () => true, getPlatform: () => 'ios',
  Plugins: {
    Preferences: { async get({ key }) { return { value: { osVersion: '27.3.1' }[key] ?? null }; }, async set() {}, async remove() {} },
    Purchases: {
      async configure() {},
      async getProducts({ productIdentifiers }) { return { products: productIdentifiers.map((identifier) => ({ identifier, priceString: '$1.99' })) }; },
      async purchaseStoreProduct() { if (failWith) throw failWith; },
    },
  },
} };
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith('/v1/diag')) sent.push(JSON.parse(init.body));
  if (String(url).endsWith('/v1/purchase/sync')) syncs++;
  return new Response(JSON.stringify({ ok: true, credited: [], wallet }), { status: 200, headers: { 'content-type': 'application/json' } });
};
const { init, buy } = await import('../app/edition/purchases.js');
const { SHOP_PACKS } = await import('../app/edition/config.js');

test('a cancel from the store is logged with its details, time and real iOS version', async () => {
  await init('player');
  failWith = Object.assign(new Error('Purchase was cancelled.'), { code: '1', data: { readableErrorCode: 'PURCHASE_CANCELLED', underlyingErrorMessage: 'ASDErrorDomain 530' } });
  assert.deepEqual(await buy(SHOP_PACKS[1]), { cancelled: true });
  await new Promise((r) => setTimeout(r, 20));
  const log = sent.find((d) => d.kind === 'purchase_cancelled');
  assert.equal(log.os, 'ios 27.3.1');
  assert.equal(log.product, SHOP_PACKS[1].id);
  assert.match(log.underlying, /^answered after \d+\.\ds \| ASDErrorDomain 530 \| PURCHASE_CANCELLED$/);
});

test('any other store error is logged and shown with its code', async () => {
  failWith = Object.assign(new Error('There was a problem with the App Store.'), { code: '2' });
  await assert.rejects(buy(SHOP_PACKS[1]), /store code 2/);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(sent.find((d) => d.kind === 'purchase_error').code, '2');
});

test('coins the webhook already added are shown at once, and never mistaken for an older purchase', async () => {
  failWith = null;
  const pack = SHOP_PACKS[1];
  const old = { at: 1000, product: pack.id, coins: pack.coins, name: pack.name };
  // RevenueCat told the server before the app asked: nothing left to credit.
  wallet = { balance: 1, purchases: [old, { ...old, at: 2000 }] };
  syncs = 0;
  const r = await buy(pack, [old]);
  assert.deepEqual(r.credited, [{ coins: pack.coins, name: pack.name }]);
  assert.equal(syncs, 1, 'no waiting');
});
