// In-memory stand-ins for the Durable Objects, for tests and the local dev
// server (scripts/serve.js). Nothing here is used in production.

import { runOp } from './api.js';

class MapStorage {
  constructor() { this.m = new Map(); }
  async get(k) { const v = this.m.get(k); return v === undefined ? undefined : structuredClone(v); }
  async put(k, v) { this.m.set(k, structuredClone(v)); }
  async delete(k) { this.m.delete(k); }
}

export function memoryDeps({ geo = { country: 'US', region: 'LA' }, fetch: fetchFn } = {}) {
  const players = new Map();
  const ids = new Map();
  const store = (id) => { if (!players.has(id)) players.set(id, new MapStorage()); return players.get(id); };
  // Run each wallet's operations one at a time, as a Durable Object does.
  const queues = new Map();
  const serial = (id, fn) => { const p = (queues.get(id) || Promise.resolve()).then(fn, fn); queues.set(id, p.catch(() => {})); return p; };
  return {
    geo: () => geo,
    fetch: fetchFn,
    player: (id) => ({ run: (op, th, args) => serial(id, () => runOp(store(id), op, th, args)) }),
    identity: (key) => ({
      get: async () => ids.get(key) || null,
      claim: async (pid) => { if (!ids.has(key)) ids.set(key, pid); return ids.get(key); },
      clear: async (pid) => { if (ids.get(key) === pid) ids.delete(key); },
    }),
    _players: players,
  };
}
