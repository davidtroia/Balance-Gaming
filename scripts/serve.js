// Tiny static server for the free-play demo: node scripts/serve.js [port]
// Browsers won't load ES modules from file://, so the demo needs http.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handle } from '../app/server/wallet/api.js';
import { memoryDeps } from '../app/server/wallet/memory.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const port = Number(process.env.PORT || process.argv[2] || 8080);
const host = process.env.HOST || '0.0.0.0';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };

// Local copy of the cloud coin wallet (in memory, test store on) for trying
// the store app in a browser: /wallet-dev/v1/... Add ?region=WA to a page URL
// to see the Washington block.
const walletEnv = { DEV: '1', STORE_ON: 'true', BLOCKED_REGIONS: 'US-WA' };
const walletDeps = memoryDeps();

async function wallet(req, res) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const region = req.headers['x-dev-region'] || 'LA';
  const deps = { ...walletDeps, geo: () => ({ country: 'US', region }) };
  const request = new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
  const out = await handle(request, walletEnv, deps);
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
}

http.createServer((req, res) => {
  if (req.url.startsWith('/wallet-dev/')) { wallet(req, res).catch((e) => { console.error(e); res.writeHead(500).end(); }); return; }
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/' || url === '/demo') {
    res.writeHead(302, { Location: '/demo/' }).end();
    return;
  }
  let file = path.join(root, url);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file.startsWith(root) || !fs.existsSync(file)) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, host, () => console.log(`Mardi Gras Mayhem demo: http://localhost:${port}/demo/`));
