// The app's link to the coin wallet. Every coin change (spins, bonuses,
// purchases) is decided by the wallet server; the app only shows the result.
//
// Three ways to reach a wallet, picked once at launch:
//   remote  STORE.walletUrl is set: the Cloudflare wallet (store apps).
//   dev     a desktop browser on localhost with ?teststore=1: the in-memory
//           wallet inside scripts/serve.js, with a test store that charges nothing.
//   local   no server (Telegram build, or before the server is deployed):
//           the same wallet rules run inside the page and save on the device.
//           There is no Coin Shop in this mode.

import { STORE } from './config.js';

const native = () => !!window.Capacitor?.isNativePlatform?.();
const params = new URLSearchParams(location.search);
const isLocalhost = ['localhost', '127.0.0.1'].includes(location.hostname);
export const mode = STORE.walletUrl ? 'remote' : (!native() && isLocalhost && params.has('teststore') ? 'dev' : 'local');
const base = mode === 'remote' ? STORE.walletUrl.replace(/\/$/, '') : `${location.origin}/wallet-dev`;

// ---------- the player's key, kept on the device ----------
const TOKEN = 'mgm.v2.token';
const prefs = () => window.Capacitor?.Plugins?.Preferences;
async function loadToken() {
  try { if (native() && prefs()) return (await prefs().get({ key: TOKEN })).value || null; } catch { /* fall back */ }
  return localStorage.getItem(TOKEN);
}
async function saveToken(t) {
  try { if (native() && prefs()) { if (t) await prefs().set({ key: TOKEN, value: t }); else await prefs().remove({ key: TOKEN }); } } catch { /* fall back */ }
  if (t) localStorage.setItem(TOKEN, t); else localStorage.removeItem(TOKEN);
}

// ---------- local mode: the wallet rules running in the page ----------
// (build-app.js copies app/server/wallet next to the game for this.)
let localHandle = null;
async function localTransport() {
  if (localHandle) return localHandle;
  const { handle, runOp } = await import('../app/server/wallet/api.js');
  const kv = (prefix) => ({
    async get(k) { const v = localStorage.getItem(prefix + k); return v === null ? undefined : JSON.parse(v); },
    async put(k, v) { localStorage.setItem(prefix + k, JSON.stringify(v)); },
    async delete(k) { localStorage.removeItem(prefix + k); },
  });
  const deps = {
    geo: () => ({ country: '', region: '' }),
    player: (id) => ({ run: (op, th, args) => runOp(kv(`mgm.v2.local.${id}.`), op, th, args) }),
    identity: () => ({ get: async () => null, claim: async (pid) => pid, clear: async () => {} }),
  };
  localHandle = (req) => handle(req, { STORE_ON: 'false' }, deps);
  return localHandle;
}

// ---------- requests ----------
export class WalletError extends Error {
  constructor(code, message, status) { super(message); this.code = code; this.status = status; }
}

let token = null;
async function request(path, body, { auth = true } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (auth && token) headers.authorization = `Bearer ${token}`;
  if (mode === 'dev' && params.get('region')) headers['x-dev-region'] = params.get('region');
  const init = { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' };
  let res;
  try {
    if (mode === 'local') res = await (await localTransport())(new Request(`https://local/v1/${path}`, init));
    else {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 12000);
      res = await fetch(`${base}/v1/${path}`, { ...init, signal: ctl.signal });
      clearTimeout(timer);
    }
  } catch {
    throw new WalletError('offline', 'No connection. Check your internet and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new WalletError(data.error?.code || 'server', data.error?.message || 'Something went wrong. Please try again.', res.status);
  return data;
}

export const playerId = () => (token ? token.split('.')[0] : null);

// Opens this phone's wallet, creating a guest wallet on first launch
// (`created` is then true: the welcome coins were just given).
export let created = false;
export async function connect() {
  token = await loadToken();
  if (token) {
    try { return await request('wallet'); } catch (e) { if (e.status !== 401) throw e; }
  }
  const r = await request('players', {}, { auth: false });
  token = r.token;
  created = true;
  await saveToken(token);
  return r.wallet;
}

export const wallet = () => request('wallet');
export const config = () => request('config', undefined, { auth: false });
export const adult = () => request('adult', {});
export const spin = (bet) => request('spin', { bet });
export const bonus = (kind) => request('bonus', { kind, tz: new Date().getTimezoneOffset() });
export const setLimit = (usd) => request('limit', { usd });
export const takeBreak = (days) => request('break', { days });
export const canBuy = (product) => request('purchase/check', { product });
export const sync = () => request('purchase/sync', {});
export const diag = (report) => request('diag', report);
export const devPurchase = (product) => request('dev/purchase', { product });

// Saves the wallet to an Apple or Google account. If that account already has
// a wallet (an earlier phone), this phone switches to it.
export async function link(provider, idToken) {
  const r = await request('link', { provider, idToken });
  if (r.switched && r.token) { token = r.token; await saveToken(token); }
  return r;
}

export async function erase() {
  await request('delete', {});
  token = null;
  await saveToken(null);
}
