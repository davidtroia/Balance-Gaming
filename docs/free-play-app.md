# Mardi Gras Mayhem free-play app

The same game and math as the demo, packaged for the App Store, Google Play and Telegram. It is free to play with coins. Players can buy coin packs through Apple and Google in-app purchase. Coins can never be cashed out, redeemed, traded or sent to another player, and there are no prizes.

## What differs from the demo

`scripts/build-app.js` copies `demo/` and `engine/` into `app/www/` and changes three things:

- The "Sales demo" replay buttons are removed.
- `?seed=` replays are ignored, so every round uses the secure RNG.
- `app/edition/` replaces `demo/edition.js`: the coin economy below.
- The notice and start screen say plainly that it is for entertainment, 18+, with no cash value and no real-money gambling. The player guide drops the return-to-player figure.

The engine, RTP (96.25%), art and audio are untouched.

## Coins and the Coin Shop (`app/edition/`, `app/server/`)

- **Cloud wallet.** Coins live on a Cloudflare Worker (`app/server/wallet/`), one Durable Object per player. Spins are played on the server with the game engine and a crypto RNG; the app only animates the result. Bonuses are timed on the server. So clearing the app or changing the phone's clock cannot make coins, and paid coins are never kept only on the phone. One coin is one hundredth of a demo credit, so bets run 20 to 50,000 coins and the paytable and RTP are unchanged.
- **Free coins.** 1,000,000 welcome coins, a 50,000-coin free bonus every 3 hours, and a 7-day daily streak (100,000 to 500,000). When a player runs out, the "Out of coins" sheet offers the free bonus, a lower bet, or the shop.
- **Coin Shop.** Six consumable packs from $0.99 to $49.99 (`app/edition/config.js`), bought through RevenueCat (StoreKit on iPhone, Play Billing on Android). The server credits a pack only after RevenueCat confirms the transaction, once per transaction (app sync plus webhook backup), and takes the coins back if the store refunds it.
- **Save my coins.** Sign in with Apple (iPhone) or Google (Android) links the wallet to that account, so a new phone gets the same coins back. Coins bought on the new phone before signing in are carried over. Only the account number is kept.
- **Washington block and server switches.** The server checks the player's state from the IP address before every purchase (Washington blocked) and fails closed when the location is unknown. Worker variables `STORE_ON` and `BLOCKED_REGIONS` change this with no app update.
- **Player protection, kept on the server:** 18+ confirmation, monthly spending limit on by default ($100, lowering is instant, raising waits 24 hours), take a break (locks the shop for 1, 7 or 30 days), purchase history, 1-800-GAMBLER link, and **delete my data** (erases the server record).
- **Without a server** (`STORE.walletUrl` empty, and the Telegram build) the same wallet rules run inside the page and save on the device, with no Coin Shop.
- **Legal pages** in `app/edition/legal/`: Terms of Service, Privacy Policy (updated for the cloud wallet, RevenueCat and Save my coins), Responsible Play. Host copies on the website for the store listing URLs.
- **Test in a browser:** `npm run demo` from the repo root (it includes an in-memory wallet with a test store that charges nothing), `npm run build` in `app/`, then open `/app/www/demo/index.html?teststore=1`. Add `&region=WA` to see the Washington block. Test sign-in asks for any name.
- **Setup steps** for App Store Connect, RevenueCat, Cloudflare and sandbox testing: [coin-sales-setup.md](coin-sales-setup.md).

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

The Xcode project is in `app/ios/App` and uses Swift Package Manager, so only Xcode is needed (no CocoaPods). It is already set up with the App Store icon, iPhone only, the Sign in with Apple entitlement, and the "no special encryption" export answer. In-App Purchase needs no entitlement. CI compiles it for the simulator (`.github/workflows/ios.yml`).

On the Mac, the first time (and after any web change):

```
cd app && npm install && npm run build && npx cap sync ios && npx cap open ios
```

In Xcode: select the **App** target › Signing & Capabilities › Team = Balance Digital LLC (Xcode registers Sign in with Apple on the App ID). Plug in the iPhone, pick it as the run destination, press Run. The first time, the iPhone asks to turn on Developer Mode (Settings › Privacy & Security) and to trust the developer.

Sandbox purchases: on the iPhone, Settings › Developer › Sandbox Apple Account, sign in with the sandbox tester from App Store Connect. Builds run from Xcode always buy in sandbox (no charge).

The iPhone app has no Facebook or Google SDK: `app/trim-ios-sdks.cjs` takes them out of the sign-in plugin before each `npx cap sync`.

**TestFlight, without a Mac.** Run the `iOS build check` workflow with `testflight` ticked. It archives the app, signs it with Apple's cloud certificate, uploads it, and adds the account owner as an internal tester (`app/ios/testflight.cjs`). It needs three GitHub Actions secrets from an App Store Connect API team key with the Admin role: `ASC_ISSUER_ID`, `ASC_KEY_ID` and `ASC_KEY` (the text of the `.p8` file). TestFlight purchases are free and use the tester's own Apple Account.

The same check opens the app on a simulated iPhone each time and keeps the screenshot as an artifact, because an app built with the iOS 27 SDK can compile and still crash at launch.

## Telegram Mini App

1. Run `npm run build:telegram` and host `app/www-telegram/` anywhere over https (for example Cloudflare Pages on the free plan).
2. In Telegram, message @BotFather, create a bot, then `/newapp` and give it the https URL.
3. The build calls `Telegram.WebApp.ready()` and `expand()` and loads Telegram's own script from telegram.org. That is the only third-party request in this edition.

Keep it free-to-play on Telegram too. Do not add real-money play or crypto prizes there.

## Before submitting to a store

- **Title check.** Run a real trademark search on "Mardi Gras Mayhem" first. A casino promotion has used that exact name and other Mardi Gras marks are registered in gaming classes (see the compliance notes). Renaming after launch is costly.
- **Accounts.** Apple Developer Program ($99/year) and Google Play Console ($25 once), both as Balance Digital LLC (organization accounts need a free D-U-N-S number).
- **Age rating.** Answer the store questionnaires honestly: simulated gambling, frequent. Expect an 18+ rating on both stores, and do not target children.
- **Policies.** Both stores need a privacy policy URL. No ads or analytics. Privacy labels: Purchases (purchase history) and User ID (random player number; Apple/Google account number if the player saves coins), linked to the user, used for app functionality only, not for tracking; Other Usage Data (spin totals) for app functionality; coarse location from IP for the region check, not stored.
- **Store text.** Say "free to play, no real-money gambling, no prizes" and never imply winnings here predict winnings elsewhere.
- **Coin sales.** Included, with Washington blocked on the wallet server. Washington's Attorney General sued Playtika and Aristocrat in February 2026 over coin sales; keep `US-WA` in `BLOCKED_REGIONS`. David chose standard Terms and Privacy templates without attorney review (December 2026).
- **Music rights.** Confirm the Suno commercial rights for each track, as flagged in the compliance check.
- **Screenshots.** Phone portrait and landscape screenshots from the finished build, plus the 512px Play icon in `app/store-assets/`.
