// Checks a Sign in with Apple or Google identity token (a signed JWT) and
// returns the account's stable id. Only the id ("sub") is kept; no email,
// name or profile is stored.
//
// env.APPLE_AUDIENCE    the app's bundle id (com.balancedigital.mardigrasmayhem)
// env.GOOGLE_CLIENT_IDS the Google OAuth client id(s) the app signs in with, comma separated
// env.DEV = "1"         also accepts provider "dev" (local testing only)

import { GameError } from './core.js';

const PROVIDERS = {
  apple: { jwks: 'https://appleid.apple.com/auth/keys', issuers: ['https://appleid.apple.com'], aud: (env) => [env.APPLE_AUDIENCE || 'com.balancedigital.mardigrasmayhem'] },
  google: { jwks: 'https://www.googleapis.com/oauth2/v3/certs', issuers: ['https://accounts.google.com', 'accounts.google.com'], aud: (env) => String(env.GOOGLE_CLIENT_IDS || '').split(',').map((x) => x.trim()).filter(Boolean) },
};

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const keyCache = new Map(); // jwks url -> { at, keys }

async function keysFor(url, fetchFn) {
  const hit = keyCache.get(url);
  if (hit && Date.now() - hit.at < 3600e3) return hit.keys;
  const res = await fetchFn(url);
  if (!res.ok) throw new GameError('signin', 'Could not reach the sign-in service. Please try again.', 502);
  const { keys } = await res.json();
  keyCache.set(url, { at: Date.now(), keys });
  return keys;
}

export async function verifyIdToken(provider, token, env, fetchFn = fetch) {
  if (provider === 'dev' && env.DEV === '1') {
    if (!/^[a-z0-9-]{3,40}$/.test(String(token))) throw new GameError('signin', 'Bad dev token.');
    return { provider: 'dev', sub: token };
  }
  const p = PROVIDERS[provider];
  if (!p || typeof token !== 'string') throw new GameError('signin', 'Unknown sign-in method.');
  const parts = token.split('.');
  if (parts.length !== 3) throw new GameError('signin', 'Sign-in failed. Please try again.', 401);
  let header, claims;
  try {
    header = JSON.parse(new TextDecoder().decode(b64url(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(b64url(parts[1])));
  } catch { throw new GameError('signin', 'Sign-in failed. Please try again.', 401); }
  if (header.alg !== 'RS256') throw new GameError('signin', 'Sign-in failed. Please try again.', 401);
  const jwk = (await keysFor(p.jwks, fetchFn)).find((k) => k.kid === header.kid);
  if (!jwk) { keyCache.delete(p.jwks); throw new GameError('signin', 'Sign-in failed. Please try again.', 401); }
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  const now = Date.now() / 1000;
  const auds = p.aud(env);
  const audOk = Array.isArray(claims.aud) ? claims.aud.some((a) => auds.includes(a)) : auds.includes(claims.aud);
  if (!ok || !p.issuers.includes(claims.iss) || !audOk || !(claims.exp > now - 60) || !claims.sub) {
    throw new GameError('signin', 'Sign-in failed. Please try again.', 401);
  }
  return { provider, sub: String(claims.sub) };
}
