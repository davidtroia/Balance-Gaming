# Coin sales: setup checklist

How the pieces fit, and what has to be set up outside the code before coin packs can be sold. Coins are virtual only: they can never be cashed out, redeemed, transferred or traded.

```
 Phone (Mardi Gras Mayhem app)                 Cloudflare Worker "mgm-wallet" (app/server)
 ─────────────────────────────                 ───────────────────────────────────────────
 spin / bonus / settings  ───────────────────▶ one wallet per player (Durable Object)
                                               plays the round with the game engine,
                                               times bonuses, keeps limit / break / 18+
 Coin Shop: "may I buy?"  ───────────────────▶ checks state (WA blocked), limit, break
 Apple / Google pay sheet ──▶ RevenueCat ──webhook──▶ credits the pack once, takes it back on refund
 after the sheet: "sync"  ───────────────────▶ asks RevenueCat, credits anything new (once)
 Save my coins            ───────────────────▶ Sign in with Apple / Google → same wallet on a new phone
```

## 1. App Store Connect (David)

1. **Agreements, Tax and Banking**: Paid Apps agreement active (done 2026-12-22), plus bank account and tax forms complete. Apple pays nothing out without them.
2. **Small Business Program**: enroll Balance Digital LLC (15% commission instead of 30%).
3. **Your app › Monetization › In-App Purchases › +**. Type **Consumable** for every pack. Use these exact Product IDs (they can never be reused or renamed once created):

| Reference name | Product ID | Price | Coins |
|---|---|---|---|
| Starter Beads | `com.balancedigital.mardigrasmayhem.coins.starter` | $0.99 | 100,000 |
| Doubloon Pouch | `com.balancedigital.mardigrasmayhem.coins.pouch` | $1.99 | 220,000 |
| Krewe Chest | `com.balancedigital.mardigrasmayhem.coins.chest` | $4.99 | 600,000 |
| Parade Float | `com.balancedigital.mardigrasmayhem.coins.float` | $9.99 | 1,300,000 |
| King Cake Vault | `com.balancedigital.mardigrasmayhem.coins.vault` | $19.99 | 2,800,000 (not at launch) |
| Royal Court | `com.balancedigital.mardigrasmayhem.coins.court` | $49.99 | 7,500,000 (not at launch) |

The game launches with the first four packs. The last two are switched off in `app/edition/config.js` with `onSale: false`; to sell one later, create its product here and in RevenueCat, then delete that flag.

   For each: display name (e.g. "Parade Float") and description ("1,300,000 coins for Mardi Gras Mayhem. Coins have no cash value."), the price, availability in all countries, and a review screenshot of the Coin Shop. The first packs are reviewed together with the first app version, so attach them to that version before submitting.
4. **Users and Access › Integrations › In-App Purchase**: generate an In-App Purchase key and download the `.p8` file (it downloads once). Note the Key ID and the Issuer ID. RevenueCat needs all three.
5. **Users and Access › Sandbox › Test Accounts**: create one or two sandbox testers with email addresses that are not real Apple IDs (e.g. `troia+sandbox1@…`). On the test iPhone: Settings › App Store › Sandbox Account › sign in with the tester.
6. **Certificates, Identifiers & Profiles › Identifiers › com.balancedigital.mardigrasmayhem**: tick **Sign In with Apple** and **In-App Purchase**, save.

## 2. RevenueCat (David; free until $2,500 a month in revenue)

1. Sign up at revenuecat.com as Balance Digital LLC and create a project "Mardi Gras Mayhem".
2. **Apps › + › App Store**: bundle id `com.balancedigital.mardigrasmayhem`; upload the In-App Purchase key `.p8` with its Key ID and Issuer ID.
3. **Product catalog › Products › Import** the products you created (four at launch). (No entitlements or offerings are needed; coin packs are bought by product id.)
4. **API keys**: copy the **public Apple key** (starts `appl_`) into `STORE.revenueCat.ios` in `app/edition/config.js`. Create a **secret API key, API version v1** (starts `sk_`) for the server. Never put the secret key in the app or in GitHub.
5. **Integrations › Webhooks › Add**: URL `https://mgm-wallet.<your-subdomain>.workers.dev/v1/revenuecat`, Authorization header value: a long random phrase, e.g. `Bearer <32 random characters>`. Send events for both production and sandbox.
6. Later, for Android: add a Play Store app in the same project with a Google service-account key, and copy the public `goog_` key into `STORE.revenueCat.android`.

## 3. Wallet server on Cloudflare (Claude can do this with access, or David in 10 minutes)

From `app/` on any computer with Node 20+:

```
npx wrangler login                 # opens Cloudflare in the browser
npm run wallet:deploy              # creates the "mgm-wallet" Worker
cd server
npx wrangler secret put RC_SECRET_KEY      # paste the sk_ key
npx wrangler secret put RC_WEBHOOK_AUTH    # paste the exact header value from step 2.5
```

Then put the Worker's URL (printed by the deploy) into `STORE.walletUrl` in `app/edition/config.js` and rebuild the app. The Workers free plan covers this (SQLite Durable Objects are on the free plan).

Switches that need no app update (Cloudflare › Workers › mgm-wallet › Settings › Variables): `STORE_ON` = `false` closes the Coin Shop everywhere; `BLOCKED_REGIONS` lists blocked states as `US-WA,US-XX` or whole countries as `CA`.

## 4. Sandbox test before submitting

On a real iPhone with a sandbox tester signed in, using a build from Codemagic or TestFlight:

- [ ] First launch: 18+ gate, 1,000,000 welcome coins, spins work.
- [ ] Buy the $0.99 pack: Apple's sheet says "[Environment: Sandbox]", coins arrive within a few seconds, purchase shows in Settings › Purchase history and in RevenueCat › Customers.
- [ ] Close the app during a purchase, reopen: coins arrive once, not twice.
- [ ] Spending limit: set $20, try a $49.99 pack: refused before Apple's sheet opens.
- [ ] Settings › Save my coins › Sign in with Apple. Delete the app, reinstall, sign in again: same balance.
- [ ] Settings › Delete my game data: wallet erased, app starts fresh.
- [ ] Washington: in Cloudflare set `BLOCKED_REGIONS` to your own state for a minute and confirm the shop says packs are not sold there; set it back to `US-WA`.

## 5. Android (later)

Google Cloud console › APIs & Services › Credentials: create an OAuth client of type **Web application** and paste its id into `STORE.googleWebClientId` (app) and `GOOGLE_CLIENT_IDS` (Worker variable); also create an **Android** OAuth client with the app's signing SHA-1. Create the same product ids (four at launch) in Play Console as one-time in-app products.

## Notes

- The App Store review team buys with sandbox accounts on the release build. Sandbox purchases are credited (and marked sandbox in the record), so review works.
- Refunds: when Apple refunds a pack, RevenueCat sends a cancellation and the server takes those coins back (never below zero).
- The server keeps no names or emails: a random player number, the game record and, if the player taps Save my coins, the Apple or Google account number. The Privacy Policy in `app/edition/legal/privacy.html` says exactly this; host it on the website before submitting.
