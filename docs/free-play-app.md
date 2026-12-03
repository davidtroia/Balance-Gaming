# Mardi Gras Mayhem free-play app

The same game and math as the demo, packaged for the App Store, Google Play and Telegram. It is free to play with coins. Players can buy coin packs through Apple and Google in-app purchase. Coins can never be cashed out, redeemed, traded or sent to another player, and there are no prizes.

## What differs from the demo

`scripts/build-app.js` copies `demo/` and `engine/` into `app/www/` and changes three things:

- The "Sales demo" replay buttons are removed.
- `?seed=` replays are ignored, so every round uses the secure RNG.
- `app/edition/` replaces `demo/edition.js`: the coin economy below.
- The notice and start screen say plainly that it is for entertainment, 18+, with no cash value and no real-money gambling. The player guide drops the return-to-player figure.

The engine, RTP (96.25%), art and audio are untouched.

## Coins and the Coin Shop (`app/edition/`)

- **Wallet.** Whole coins, saved on the device. One coin is one hundredth of a demo credit, so bets run 20 to 50,000 coins and the paytable and RTP are unchanged. No free automatic refills.
- **Free coins.** 1,000,000 welcome coins, a 50,000-coin free bonus every 3 hours, and a 7-day daily streak (100,000 to 500,000). When a player runs out, the "Out of coins" sheet offers the free bonus, a lower bet, or the shop.
- **Coin Shop.** Six consumable packs from $0.99 to $49.99 (`app/edition/config.js`). Purchases go through `cordova-plugin-purchase` (StoreKit on iPhone, Play Billing on Android). Each transaction is credited once.
- **Washington block and server switch.** On launch the app calls a tiny Cloudflare Worker (`app/server/region-worker.js`) that returns the player's country and state from their IP address and stores nothing. Coin sales are off in Washington. Editing that worker can switch the shop off everywhere or change the blocked list with no app update. Until `STORE.regionUrl` is set, or when the check fails, the shop stays closed (fail closed).
- **18+ gate** on first launch, **monthly spending limit** on by default ($100, lowering is instant, raising waits 24 hours), **take a break** (locks the shop for 1, 7 or 30 days), purchase history, 1-800-GAMBLER link, and **delete my data**.
- **Legal pages** in `app/edition/legal/`: Terms of Service, Privacy Policy, Responsible Play. Host copies on the website for the store listing URLs. Support email in the pages: support@balancedigitalllc.com (create this mailbox).
- **Test in a browser:** `npm run demo` from the repo root, then open `/app/www/demo/index.html?teststore=1` after `npm run build` in `app/`. The test store charges nothing. Add `&region=WA` to see the Washington block.
- **Telegram build** has no Coin Shop (Telegram requires its own Stars payments for digital goods).

### Set up the products

Create these consumable in-app purchases in App Store Connect and Google Play Console with the same ids: `com.balancedigital.mardigrasmayhem.coins.starter` ($0.99), `.pouch` ($1.99), `.chest` ($4.99), `.float` ($9.99), `.vault` ($19.99), `.court` ($49.99). Sign the Paid Apps agreement (Apple) and set up the payments profile (Google) first, and enroll in Apple's Small Business Program.

### Deploy the region check

Cloudflare dashboard › Workers & Pages › Create › Hello World worker › paste `app/server/region-worker.js` › Deploy. Put the worker's URL in `STORE.regionUrl` in `app/edition/config.js`, then rebuild.

## Build it

```
cd app
npm install
npm run build            # app/www        -> store apps
npm run build:telegram   # app/www-telegram -> Telegram Mini App
npx cap sync android     # copy www into the Android project
```

Regenerate icons and splash screens from David's master art with `python3 tools/make-app-icons.py`.

## Android

- The Android project is in `app/android`. Package id: `com.balancedigital.mardigrasmayhem`.
- The GitHub Action `Android build` (Actions tab, Run workflow) builds an installable debug APK without any local setup. Download the artifact and open it on a phone to test. This workflow has not run yet, so check its first run.
- For Google Play you need a signed release bundle (`./gradlew bundleRelease` with an upload key). Create the key once and keep it safe; losing it blocks updates.

## iOS

- No Mac is needed. Use a cloud builder such as Codemagic: add the repo, run `npm install && npm run build && npx cap add ios && npx cap sync ios` in `app/`, then build and upload to App Store Connect.
- Use `app/store-assets/ios-icon-1024.png` as the App Store icon.
- The iOS project has not been generated or built yet.

## Telegram Mini App

1. Run `npm run build:telegram` and host `app/www-telegram/` anywhere over https (for example Cloudflare Pages on the free plan).
2. In Telegram, message @BotFather, create a bot, then `/newapp` and give it the https URL.
3. The build calls `Telegram.WebApp.ready()` and `expand()` and loads Telegram's own script from telegram.org. That is the only third-party request in this edition.

Keep it free-to-play on Telegram too. Do not add real-money play or crypto prizes there.

## Before submitting to a store

- **Title check.** Run a real trademark search on "Mardi Gras Mayhem" first. A casino promotion has used that exact name and other Mardi Gras marks are registered in gaming classes (see the compliance notes). Renaming after launch is costly.
- **Accounts.** Apple Developer Program ($99/year) and Google Play Console ($25 once), both as Balance Digital LLC (organization accounts need a free D-U-N-S number).
- **Age rating.** Answer the store questionnaires honestly: simulated gambling, frequent. Expect an 18+ rating on both stores, and do not target children.
- **Policies.** Both stores need a privacy policy URL. The game stores nothing off the device and has no ads, analytics or accounts today. Privacy labels: purchases (handled by Apple/Google) and coarse location from IP for the region check, not linked to the user and not used for tracking.
- **Store text.** Say "free to play, no real-money gambling, no prizes" and never imply winnings here predict winnings elsewhere.
- **Coin sales.** Included, with Washington blocked. Washington's Attorney General sued Playtika and Aristocrat in February 2026 over coin sales; keep the region check deployed. David chose standard Terms and Privacy templates without attorney review (December 2026).
- **Music rights.** Confirm the Suno commercial rights for each track, as flagged in the compliance check.
- **Screenshots.** Phone portrait and landscape screenshots from the finished build, plus the 512px Play icon in `app/store-assets/`.
