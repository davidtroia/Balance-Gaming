// Settings for the store app's coin economy and coin store.
// scripts/build-app.js copies this next to edition.js and may override STORE
// for a target (the Telegram build has no store).

export const STORE = {
  // Master switch for selling coin packs. Purchases also stay off where the
  // region check below blocks them or cannot be completed.
  enabled: true,
  // Region check: a tiny Cloudflare Worker (app/server/region-worker.js) that
  // answers {"country":"US","region":"WA"} from the caller's IP address and
  // keeps nothing. Set this to its URL after deploying it. While it is empty
  // or unreachable, purchases stay off everywhere (fail closed).
  regionUrl: '',
  // Places where coin sales are switched off. Washington State treats
  // purchased casino coins as gambling (Kater v. Churchill Downs, 9th Cir.
  // 2018; State v. Playtika and Aristocrat, filed February 2026).
  blockedRegions: ['US-WA'],
  supportEmail: 'support@balancedigitalllc.com',
};

// Coin packs. Product ids must match the consumable in-app purchases set up in
// App Store Connect and Google Play Console. Prices shown come from the store
// itself; usd is only a fallback label and is used for the spending limit.
export const PACKS = [
  { id: 'com.balancedigital.mardigrasmayhem.coins.starter', name: 'Starter Beads', coins: 100_000, usd: 0.99 },
  { id: 'com.balancedigital.mardigrasmayhem.coins.pouch', name: 'Doubloon Pouch', coins: 220_000, usd: 1.99, bonus: 10 },
  { id: 'com.balancedigital.mardigrasmayhem.coins.chest', name: 'Krewe Chest', coins: 600_000, usd: 4.99, bonus: 20 },
  { id: 'com.balancedigital.mardigrasmayhem.coins.float', name: 'Parade Float', coins: 1_300_000, usd: 9.99, bonus: 30, tag: 'Most popular' },
  { id: 'com.balancedigital.mardigrasmayhem.coins.vault', name: 'King Cake Vault', coins: 2_800_000, usd: 19.99, bonus: 40 },
  { id: 'com.balancedigital.mardigrasmayhem.coins.court', name: 'Royal Court', coins: 7_500_000, usd: 49.99, bonus: 50, tag: 'Best value' },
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
