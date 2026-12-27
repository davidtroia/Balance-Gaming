// Coin packs through RevenueCat (@revenuecat/purchases-capacitor), which runs
// Apple StoreKit on iPhone and Google Play Billing on Android and checks every
// receipt on its servers. The app never credits coins itself: after the store
// sheet closes it asks the wallet server to sync, and the server credits each
// transaction RevenueCat confirms, once. A RevenueCat webhook to the same
// server is the backup if the app closes mid-purchase, and takes coins back
// when Apple or Google refunds a pack.
//
// In a desktop browser with ?teststore=1 a test store charges nothing and goes
// through the dev wallet in scripts/serve.js.

import { STORE, SHOP_PACKS } from './config.js';
import * as Cloud from './cloud.js';

const native = () => !!window.Capacitor?.isNativePlatform?.();
const platform = () => window.Capacitor?.getPlatform?.();
const RC = () => window.Capacitor?.Plugins?.Purchases;

let ready = false;
const products = {}; // product id -> RevenueCat store product
export const available = () => ready;
export const priceOf = (pack) => products[pack.id]?.priceString || `$${pack.usd.toFixed(2)}`;

export async function init(playerId) {
  if (Cloud.mode === 'dev') { ready = true; return; }
  if (!native() || Cloud.mode !== 'remote' || !RC()) return;
  const apiKey = platform() === 'ios' ? STORE.revenueCat.ios : STORE.revenueCat.android;
  if (!apiKey) return;
  // The wallet's player id is the RevenueCat app user id, so every purchase
  // is recorded against the wallet that should receive the coins.
  await RC().configure({ apiKey, appUserID: playerId });
  const { products: list } = await RC().getProducts({ productIdentifiers: SHOP_PACKS.map((p) => p.id), type: 'NON_SUBSCRIPTION' });
  for (const p of list) products[p.identifier] = p;
  ready = list.length > 0;
}

// After signing in moves this phone to another wallet.
export async function switchPlayer(playerId) {
  if (ready && Cloud.mode === 'remote') await RC().logIn({ appUserID: playerId });
}

// Opens the store's payment sheet. Resolves { cancelled: true } if the player
// backs out, otherwise the wallet sync result { credited: [...], wallet }.
export async function buy(pack) {
  if (Cloud.mode === 'dev') return Cloud.devPurchase(pack.id);
  const product = products[pack.id];
  if (!product) throw new Cloud.WalletError('product', 'This pack is not available right now. Please try again later.');
  try {
    await RC().purchaseStoreProduct({ product });
  } catch (e) {
    if (e?.userCancelled || e?.code === '1' || e?.code === 1) return { cancelled: true };
    // Payment pending (Ask to Buy, slow card): coins arrive through the webhook.
    if (e?.code === '20' || e?.code === 20) throw new Cloud.WalletError('pending', 'Your purchase is waiting for approval. Your coins will arrive as soon as it goes through.');
    throw new Cloud.WalletError('store', e?.message || 'The purchase did not go through. You have not been charged.');
  }
  return syncWithRetry();
}

// RevenueCat can take a moment to see a brand-new transaction.
export async function syncWithRetry() {
  let last = null;
  for (const wait of [0, 1500, 3000, 6000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      last = await Cloud.sync();
      if (last.credited.length) return last;
    } catch (e) { if (e.code === 'setup') throw e; }
  }
  return last || { credited: [], wallet: null };
}
