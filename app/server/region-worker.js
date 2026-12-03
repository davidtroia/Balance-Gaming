// Region check for the Coin Shop. Deploy as a Cloudflare Worker (free plan).
// Answers {"country":"US","region":"WA","store":true,"blocked":["US-WA"]} using
// Cloudflare's own lookup of the caller's IP address. It stores and logs
// nothing. Edit STORE_ON or BLOCKED and redeploy to switch the Coin Shop off
// everywhere or change where coin sales are blocked, with no app update.
//
// Deploy: Cloudflare dashboard > Workers & Pages > Create > "Hello World"
// worker, paste this file, Deploy, then put its URL in STORE.regionUrl.

const STORE_ON = true;
const BLOCKED = ['US-WA'];

export default {
  fetch(request) {
    const cf = request.cf || {};
    const body = JSON.stringify({ country: cf.country || '', region: cf.regionCode || '', store: STORE_ON, blocked: BLOCKED });
    return new Response(body, {
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
      },
    });
  },
};
