// Cloudflare Worker for the Mardi Gras Mayhem cloud coin wallet and the Coin
// Shop region check. Each player's wallet is one Durable Object, so every
// change to a wallet happens one at a time and is saved before the answer goes
// back. Deploy steps: docs/coin-sales-setup.md.

import { DurableObject } from 'cloudflare:workers';
import { handle, runOp } from './api.js';

// One player's wallet.
export class PlayerWallet extends DurableObject {
  run(op, tokenHash, args) { return runOp(this.ctx.storage, op, tokenHash, args); }
}

// Links one Apple or Google account to one wallet.
export class Identity extends DurableObject {
  async get() { return (await this.ctx.storage.get('player')) || null; }
  async claim(playerId) {
    const cur = await this.ctx.storage.get('player');
    if (cur) return cur;
    await this.ctx.storage.put('player', playerId);
    return playerId;
  }
  async clear(playerId) {
    if ((await this.ctx.storage.get('player')) === playerId) await this.ctx.storage.delete('player');
  }
}

export default {
  fetch(request, env) {
    return handle(request, env, {
      player: (id) => env.WALLETS.get(env.WALLETS.idFromName(id)),
      identity: (key) => env.IDENTITIES.get(env.IDENTITIES.idFromName(key)),
      // Cloudflare's lookup of the caller's IP address; nothing is stored.
      geo: (req) => ({ country: req.cf?.country || '', region: req.cf?.regionCode || '' }),
    });
  },
};
