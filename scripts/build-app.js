// Builds the free-play store/Telegram edition of Mardi Gras Mayhem into app/www.
//   node scripts/build-app.js            -> app/www (Capacitor webDir, store apps)
//   node scripts/build-app.js telegram   -> app/www-telegram (host anywhere over https)
// Same game and math as the demo. Differences: the sales-demo replay buttons and
// ?seed= replays are removed, app/edition replaces demo/edition.js (saved coin
// wallet, free bonuses, Coin Shop, 18+ gate, spending limit, legal pages), and
// the copy says plainly that this is free-to-play with coins that have no cash
// value. The Telegram build has no Coin Shop.

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const target = process.argv[2] === 'telegram' ? 'telegram' : 'store';
const out = path.join(root, 'app', target === 'telegram' ? 'www-telegram' : 'www');

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'demo'), path.join(out, 'demo'), { recursive: true });
fs.cpSync(path.join(root, 'engine'), path.join(out, 'engine'), { recursive: true });
// Store edition of the coin economy, plus its styles and legal pages.
const ed = path.join(root, 'app', 'edition');
for (const f of ['edition.js', 'config.js', 'cloud.js', 'purchases.js', 'shop-art.js', 'edition.css']) fs.copyFileSync(path.join(ed, f), path.join(out, 'demo', f));
// The wallet rules, so the game can run them on the device when there is no
// wallet server (Telegram, or before the server is deployed). Same layout as
// the repo so their relative imports of engine/ and app/edition/config.js work.
fs.cpSync(path.join(root, 'app', 'server', 'wallet'), path.join(out, 'app', 'server', 'wallet'), { recursive: true, filter: (f) => !f.endsWith('worker.js') });
fs.mkdirSync(path.join(out, 'app', 'edition'), { recursive: true });
fs.copyFileSync(path.join(ed, 'config.js'), path.join(out, 'app', 'edition', 'config.js'));
fs.cpSync(path.join(ed, 'legal'), path.join(out, 'legal'), { recursive: true });
fs.cpSync(path.join(ed, 'packs'), path.join(out, 'demo', 'packs'), { recursive: true });
if (target === 'telegram') {
  for (const cfg of [path.join(out, 'demo', 'config.js'), path.join(out, 'app', 'edition', 'config.js')]) {
    fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace('enabled: true,', 'enabled: false,'));
  }
}
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=demo/index.html"><a href="demo/index.html">Play</a>');

const must = (text, find, repl) => {
  if (!text.includes(find)) throw new Error(`build-app: expected text not found: ${find.slice(0, 60)}`);
  return text.replace(find, repl);
};

// Page: no sales-demo buttons, free-to-play wording.
const htmlPath = path.join(out, 'demo', 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/\s*<div class="showcase">[\s\S]*?<\/div>/, '');
html = html.replace(/<p class="notice">[\s\S]*?<\/p>/,
  '<p class="notice">For entertainment only, for adults 18+. Coins have no cash value and cannot be redeemed. No real-money gambling and no prizes. Winning in this game does not mean you would win at real-money gambling.</p>');
// It is a game, not a web page: a double tap or pinch must never zoom it.
html = must(html, 'width=device-width, initial-scale=1, viewport-fit=cover', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
html = must(html, 'Sound on. Play credits only.', 'Sound on. Coins have no cash value. 18+');
html = must(html, '<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n  <link rel="stylesheet" href="edition.css">');
// The player guide shows no return-to-player figure in the consumer app.
html = html.replace(/<span>Return to player <b>[^<]*<\/b><\/span>/, '');
html = html.replace(/<p class="small">The return to player was measured[^<]*<\/p>/, '<p class="small">Every spin is random and independent; past results never change the next spin. Coins are for entertainment only and have no cash value.</p>');
if (target === 'telegram') {
  html = must(html, '</head>', '  <script src="https://telegram.org/js/telegram-web-app.js"></script>\n</head>');
  html = must(html, '</body>', '  <script>try{var t=window.Telegram&&Telegram.WebApp;if(t){t.ready();t.expand();t.disableVerticalSwipes&&t.disableVerticalSwipes();}}catch(e){}</script>\n</body>');
}
fs.writeFileSync(htmlPath, html);

// Script: drop the fixed-seed replay so every round uses the secure RNG.
const jsPath = path.join(out, 'demo', 'app.js');
let js = fs.readFileSync(jsPath, 'utf8');
js = must(js, "const seedParam = new URLSearchParams(location.search).get('seed');", 'const seedParam = null;');
fs.writeFileSync(jsPath, js);

console.log(`Built ${target} edition: ${path.relative(root, out)}`);
