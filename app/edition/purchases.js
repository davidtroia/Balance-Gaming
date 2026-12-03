// In-app purchases for coin packs, through cordova-plugin-purchase
// (Apple StoreKit on iPhone, Google Play Billing on Android).
// Outside the native app (browser, Telegram) there is no store; a test store
// that charges nothing is available in a desktop browser with ?teststore=1.

import { PACKS } from './config.js';

const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const testMode = () => !native() && new URLSearchParams(location.search).has('teststore');

let ready = false;
let onCoins = () => {};
let onError = () => {};
const prices = {};

// Every finished transaction id is remembered so a pack is never credited twice
// (the store can replay a transaction after an app restart).
const DONE_KEY = 'mgm.v1.creditedTx';
const credited = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]'));
function markCredited(tx) {
  credited.add(tx);
  localStorage.setItem(DONE_KEY, JSON.stringify([...credited].slice(-500)));
}

export function available() { return ready; }
export function priceOf(pack) { return prices[pack.id] || `$${pack.usd.toFixed(2)}`; }

// handlers.coins(pack, txId) is called once per paid pack, after the store
// has approved and verified it.
export async function init(handlers) {
  onCoins = handlers.coins;
  onError = handlers.error || (() => {});
  if (testMode()) { ready = true; return; }
  if (!native()) return;
  await new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  const Cdv = window.CdvPurchase;
  if (!Cdv) return;
  const { store, ProductType, Platform, LogLevel } = Cdv;
  const platform = window.Capacitor.getPlatform() === 'ios' ? Platform.APPLE_APPSTORE : Platform.GOOGLE_PLAY;
  store.verbosity = LogLevel.WARNING;
  store.register(PACKS.map((p) => ({ id: p.id, type: ProductType.CONSUMABLE, platform })));
  store.when()
    .productUpdated((product) => { const offer = product.getOffer && product.getOffer(); const price = offer && offer.pricingPhases[0]?.price; if (price) prices[product.id] = price; })
    .approved((tx) => tx.verify())
    .verified((receipt) => {
      for (const tx of receipt.sourceReceipt.transactions) {
        const id = tx.transactionId;
        if (!credited.has(id)) {
          for (const p of tx.products) {
            const pack = PACKS.find((k) => k.id === p.id);
            if (pack) onCoins(pack, id);
          }
          markCredited(id);
        }
      }
      receipt.finish();
    });
  store.error((e) => onError(e && e.message ? e.message : String(e)));
  await store.initialize([platform]);
  ready = true;
}

// Starts a purchase. Coins arrive through handlers.coins when the store
// approves it; a cancelled sheet simply returns.
export async function buy(pack) {
  if (testMode()) {
    const id = `test-${Date.now()}`;
    markCredited(id);
    onCoins(pack, id);
    return;
  }
  const { store } = window.CdvPurchase;
  const offer = store.get(pack.id)?.getOffer();
  if (!offer) { onError('This pack is not available right now. Please try again later.'); return; }
  const err = await offer.order();
  if (err && err.code !== window.CdvPurchase.ErrorCode.PAYMENT_CANCELLED) onError(err.message);
}
