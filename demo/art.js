// Symbol artwork. The premium symbols, Wild and Free Spins scatter are
// tiles in ./img; the doubloon is inline SVG over its rendered coin art.
// The build inlines the tiles as data URIs so a single page carries them.

const TILE = {
  H1: new URL('./img/gator.webp', import.meta.url).href,
  H2: new URL('./img/sevens.webp', import.meta.url).href,
  H3: new URL('./img/fleur.webp', import.meta.url).href,
  H4: new URL('./img/mask.webp', import.meta.url).href,
  A: new URL('./img/beads.webp', import.meta.url).href,
  K: new URL('./img/okra.webp', import.meta.url).href,
  // Card royals: worn New Orleans street tiles with the letter pressed in, a
  // purple (Q), green (J) or gold (10) tile band and a raised gold rim.
  // Rendered in Blender by tools/royals/royal_tile.py.
  Q: new URL('./img/royal-q.webp', import.meta.url).href,
  J: new URL('./img/royal-j.webp', import.meta.url).href,
  T: new URL('./img/royal-10.webp', import.meta.url).href,
  WILD: new URL('./img/wild.webp', import.meta.url).href,
  SCAT: new URL('./img/freespins.webp', import.meta.url).href,
};

const defs = `
<defs>
  <linearGradient id="gGilt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4c4"/><stop offset=".45" stop-color="#f0c24a"/><stop offset=".75" stop-color="#b47a10"/><stop offset="1" stop-color="#ffe9a0"/></linearGradient>
  <filter id="fShadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2.5" stdDeviation="1.6" flood-color="#000" flood-opacity=".6"/></filter>
</defs>`;

// Parade doubloons: the satin-gold 3D doubloon from the game's coin art,
// anodized in krewe colors like real Carnival throws. Small values are green,
// middle values purple, big values gold; jackpot coins carry a gold crown.
const COIN_IMG = {
  G: new URL('./img/doubloon-g.webp', import.meta.url).href,
  P: new URL('./img/doubloon-p.webp', import.meta.url).href,
  Y: new URL('./img/doubloon-y.webp', import.meta.url).href,
};
const CROWN = 'M34 30 L38 16 L44 24 L50 12 L56 24 L62 16 L66 30 Z';
function doubloon(tint, jackpot) {
  return `
    <ellipse cx="50" cy="54" rx="43" ry="42" fill="#000" opacity=".4"/>
    <image href="${COIN_IMG[tint]}" x="4" y="4" width="92" height="92"/>${jackpot ? `
    <g transform="translate(50 6) scale(.9) translate(-50 -12)" filter="url(#fShadow)">
      <path d="${CROWN}" fill="url(#gGilt)" stroke="#6b4300" stroke-width="1.4" stroke-linejoin="round"/>
      <circle cx="50" cy="12" r="2.4" fill="#b46bff" stroke="#3a0d66" stroke-width=".8"/>
    </g>` : ''}`;
}
const coinTint = (coin) => (!coin || coin.jackpot || coin.value >= 8 ? 'Y' : coin.value >= 2 ? 'P' : 'G');

const SVG = {
  COIN_G: doubloon('G'),
  COIN_P: doubloon('P'),
  COIN_Y: doubloon('Y'),
  COIN_JP: doubloon('Y', true),
};

// coin: the doubloon's value, which picks its color (none: a gold one).
export function symbolSvg(sym, coin = null) {
  if (TILE[sym]) return `<img class="tile" src="${TILE[sym]}" alt="" draggable="false">`;
  const key = sym === 'COIN' ? (coin?.jackpot ? 'COIN_JP' : `COIN_${coinTint(coin)}`) : sym;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${SVG[key]}</svg>`;
}

export const SVG_DEFS = `<svg width="0" height="0" style="position:absolute">${defs}</svg>`;

export const SYMBOL_LABEL = {
  WILD: 'Wild', SCAT: 'Free Spins scatter', COIN: 'Doubloon', H1: 'King Gator', H2: 'Lucky 777', H3: 'Fleur-de-lis',
  H4: 'Carnival mask', A: 'Beads', K: 'Okra', Q: 'Q', J: 'J', T: '10',
};
