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
let state = 'off'; // off | loading | failed | ready
let configured = false;
const products = {}; // product id -> RevenueCat store product
export const available = () => ready;
// 'failed' means the App Store did not answer for the coin packs on a phone
// where they should be on sale (as opposed to a build with no store at all).
export const loadState = () => state;
export const priceOf = (pack) => products[pack.id]?.priceString || `$${pack.usd.toFixed(2)}`;

export async function init(playerId) {
  if (Cloud.mode === 'dev') { ready = true; state = 'ready'; return; }
  if (!native() || Cloud.mode !== 'remote' || !RC()) return;
  const apiKey = platform() === 'ios' ? STORE.revenueCat.ios : STORE.revenueCat.android;
  if (!apiKey) return;
  // The wallet's player id is the RevenueCat app user id, so every purchase
  // is recorded against the wallet that should receive the coins.
  await RC().configure({ apiKey, appUserID: playerId });
  configured = true;
  await loadProducts();
}

// Asks the store for the coin packs. Called at start and again whenever the
// shop opens while they are missing, so a store hiccup at launch heals itself.
export async function loadProducts() {
  if (!configured || state === 'loading') return;
  state = 'loading';
  try {
    const { products: list } = await RC().getProducts({ productIdentifiers: SHOP_PACKS.map((p) => p.id), type: 'NON_SUBSCRIPTION' });
    for (const p of list) products[p.identifier] = p;
    ready = Object.keys(products).length > 0;
    state = ready ? 'ready' : 'failed';
    const missing = SHOP_PACKS.filter((p) => !products[p.id]).map((p) => p.id);
    if (missing.length) report('products_missing', { product: missing.join(','), message: `${list.length} of ${SHOP_PACKS.length} packs loaded` });
  } catch (e) {
    state = ready ? 'ready' : 'failed';
    report('products_error', storeError(e));
  }
}

// The raw store error, for the server log. The native plugin puts its extra
// details (readable code, underlying Apple error) in `data`.
export function storeError(e) {
  const d = { ...e?.data, ...e?.data?.info, ...e?.userInfo };
  const pick = (k) => e?.[k] ?? d[k];
  return {
    code: e?.code ?? d.code, message: e?.message ?? d.message,
    underlying: [pick('underlyingErrorMessage'), pick('readableErrorCode'), pick('userCancelled') ? 'userCancelled' : '',
      pick('storeKitError') ? JSON.stringify(pick('storeKitError')) : ''].filter(Boolean).join(' | '),
  };
}

// The iPhone's web view always says iOS 18.7, whatever the phone runs, so the
// iPhone app saves the real version at launch (AppDelegate.swift).
let realOs = '';
async function osVersion() {
  if (!realOs && platform() === 'ios') {
    try { realOs = (await window.Capacitor.Plugins.Preferences.get({ key: 'osVersion' })).value || ''; } catch { /* use the browser's answer */ }
  }
  const m = navigator.userAgent.match(/OS (\d+)[_.](\d+)/);
  return `${platform() || 'web'} ${realOs || (m ? `${m[1]}.${m[2]} (web view)` : navigator.userAgent.slice(0, 120))}`;
}

// Sends a store problem to the wallet server's log (never blocks the player).
async function report(kind, data) {
  const entry = { kind, os: await osVersion(), ...data };
  console.warn('[coin shop]', JSON.stringify(entry));
  Cloud.diag(entry).catch(() => {});
}

// After signing in moves this phone to another wallet.
export async function switchPlayer(playerId) {
  if (ready && Cloud.mode === 'remote') await RC().logIn({ appUserID: playerId });
}

// Opens the store's payment sheet. Resolves { cancelled: true } if the player
// backs out, otherwise the wallet sync result { credited: [...], wallet }.
// `known` is the wallet's purchase list from before this purchase.
export async function buy(pack, known = []) {
  if (Cloud.mode === 'dev') return Cloud.devPurchase(pack.id);
  const product = products[pack.id];
  if (!product) throw new Cloud.WalletError('product', 'This pack is not available right now. Please try again later.');
  const asked = Date.now();
  try {
    await RC().purchaseStoreProduct({ product });
  } catch (e) {
    // How long the store took to answer: a cancel after a few seconds with
    // the payment sheet open looks different from one that never showed it.
    const details = storeError(e);
    details.underlying = [`answered after ${((Date.now() - asked) / 1000).toFixed(1)}s`, details.underlying].filter(Boolean).join(' | ');
    // Every store error is logged with its raw code: some iOS 27 TestFlight
    // builds have reported a failed first purchase as a cancel.
    if (e?.userCancelled || e?.code === '1' || e?.code === 1) {
      report('purchase_cancelled', { product: pack.id, ...details });
      return { cancelled: true };
    }
    report('purchase_error', { product: pack.id, ...details });
    // Payment pending (Ask to Buy, slow card): coins arrive through the webhook.
    if (e?.code === '20' || e?.code === 20) throw new Cloud.WalletError('pending', 'Your purchase is waiting for approval. Your coins will arrive as soon as it goes through.');
    const code = e?.code !== undefined && e?.code !== null ? ` (store code ${e.code})` : '';
    throw new Cloud.WalletError('store', `The App Store could not complete the purchase. If you were charged, your coins will show up here shortly; otherwise please try again in a few minutes.${code}`);
  }
  return syncWithRetry(pack, known);
}

// RevenueCat can take a moment to see a brand-new transaction. Its webhook can
// also reach the server before the app asks: the coins are then in the wallet
// already, with nothing left to credit, so look for the new purchase there too.
async function syncWithRetry(pack, known) {
  const before = new Set(known.filter((p) => p.product === pack.id).map((p) => p.at));
  let last = null;
  for (const wait of [0, 1500, 3000, 6000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      last = await Cloud.sync();
      if (last.credited.length) return last;
      const added = last.wallet?.purchases?.find((p) => p.product === pack.id && !before.has(p.at));
      if (added) return { ...last, credited: [{ coins: added.coins, name: added.name }] };
    } catch (e) { if (e.code === 'setup') throw e; }
  }
  return last || { credited: [], wallet: null };
}
