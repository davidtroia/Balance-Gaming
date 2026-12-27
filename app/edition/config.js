// Settings for the store app's coin economy and coin store.
// scripts/build-app.js copies this next to edition.js and may override STORE
// for a target (the Telegram build has no store).

export const STORE = {
  // Master switch for selling coin packs in this build. The wallet server can
  // also close the shop everywhere, and it blocks sales by state.
  enabled: true,
  // The cloud coin wallet (app/server, a Cloudflare Worker). Every spin, bonus
  // and purchase is settled there, so coins survive a new phone. Paste the
  // Worker's URL here after deploying it, e.g. https://mgm-wallet.<name>.workers.dev
  // Empty: the game runs the same wallet rules on the device with no Coin Shop.
  walletUrl: 'https://mgm-wallet.troiadavid.workers.dev',
  // RevenueCat public SDK keys (Project settings > API keys). These are meant
  // to ship inside the app; the secret key only goes on the server.
  revenueCat: { ios: 'appl_qnFTPjchHeCCYChSQhyoOHHpeSV', android: '' },
  // Sign in with Google on Android ("Save my coins"): the Web client id from
  // Google Cloud console > APIs & Services > Credentials. iPhone uses Sign in
  // with Apple and needs no id here.
  googleWebClientId: '',
  supportEmail: 'support@balancedigitalllc.com',
};

// Coin packs. Product ids must match the consumable in-app purchases set up in
// App Store Connect, Google Play Console and RevenueCat exactly. Prices shown
// come from the store itself; usd is the fallback label and is what the
// spending limit counts. The wallet server reads this list too.
// onSale: false keeps a pack out of the coin shop (launch has four packs; the
// $19.99 and $49.99 packs have no App Store product yet). To bring one back,
// create its product in App Store Connect and RevenueCat, then delete its
// onSale flag. The wallet server still knows every pack, so nothing else changes.
export const PACKS = [
  { id: 'com.balancedigital.mardigrasmayhem.coins.starter', name: 'Starter Beads', coins: 100_000, usd: 0.99 },
  { id: 'com.balancedigital.mardigrasmayhem.coins.pouch', name: 'Doubloon Pouch', coins: 220_000, usd: 1.99, bonus: 10 },
  { id: 'com.balancedigital.mardigrasmayhem.coins.chest', name: 'Krewe Chest', coins: 600_000, usd: 4.99, bonus: 20 },
  { id: 'com.balancedigital.mardigrasmayhem.coins.float', name: 'Parade Float', coins: 1_300_000, usd: 9.99, bonus: 30, tag: 'Most popular' },
  { id: 'com.balancedigital.mardigrasmayhem.coins.vault', name: 'King Cake Vault', coins: 2_800_000, usd: 19.99, bonus: 40, onSale: false },
  { id: 'com.balancedigital.mardigrasmayhem.coins.court', name: 'Royal Court', coins: 7_500_000, usd: 49.99, bonus: 50, tag: 'Best value', onSale: false },
];

// Free coins. Everyone can play every day without paying.
export const FREE = {
  welcome: 1_000_000,
  bonus: 50_000,                 // free bonus
  bonusEveryMs: 3 * 60 * 60e3,   // every 3 hours
  daily: [100_000, 150_000, 200_000, 250_000, 300_000, 400_000, 500_000], // 7-day streak
};

// Spending limit: on by default. Lowering takes effect at once; raising it
// waits 24 hours so nobody raises it on impulse.
export const LIMIT = {
  defaultUsd: 100,
  choicesUsd: [20, 50, 100, 250],
  raiseDelayMs: 24 * 60 * 60e3,
};

// The packs shown in the coin shop and offered for sale.
export const SHOP_PACKS = PACKS.filter((p) => p.onSale !== false);
