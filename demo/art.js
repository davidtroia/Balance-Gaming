// Symbol artwork. The premium symbols, Wild and Free Spins scatter are
// painted tiles in ./img; the card royals and the doubloon are inline SVG.
// The build inlines the tiles as data URIs so a single page carries them.

const TILE = {
  H1: new URL('./img/gator.webp', import.meta.url).href,
  H2: new URL('./img/sevens.webp', import.meta.url).href,
  H3: new URL('./img/fleur.webp', import.meta.url).href,
  H4: new URL('./img/mask.webp', import.meta.url).href,
  A: new URL('./img/beads.webp', import.meta.url).href,
  K: new URL('./img/okra.webp', import.meta.url).href,
  WILD: new URL('./img/wild.webp', import.meta.url).href,
  SCAT: new URL('./img/freespins.webp', import.meta.url).href,
};

const defs = `
<defs>
  <linearGradient id="gTileFace" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#f6f0de"/><stop offset=".45" stop-color="#e9e1cb"/><stop offset="1" stop-color="#cfc4a8"/></linearGradient>
  <linearGradient id="gBandQ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3fc4"/><stop offset=".5" stop-color="#4f1d8c"/><stop offset="1" stop-color="#2d0c55"/></linearGradient>
  <linearGradient id="gBandJ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fa456"/><stop offset=".5" stop-color="#16733a"/><stop offset="1" stop-color="#0a4421"/></linearGradient>
  <linearGradient id="gBandT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b58bb"/><stop offset=".5" stop-color="#1f469f"/><stop offset="1" stop-color="#142f6e"/></linearGradient>
  <radialGradient id="gAnoG" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="#c9ffd2"/><stop offset=".35" stop-color="#3fd06a"/><stop offset=".8" stop-color="#138a3c"/><stop offset="1" stop-color="#0a5a26"/></radialGradient>
  <radialGradient id="gAnoP" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="#f1d6ff"/><stop offset=".35" stop-color="#b46bff"/><stop offset=".8" stop-color="#6a22b8"/><stop offset="1" stop-color="#40107a"/></radialGradient>
  <radialGradient id="gAnoY" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="#fff8d6"/><stop offset=".35" stop-color="#f2c242"/><stop offset=".8" stop-color="#b07a12"/><stop offset="1" stop-color="#7a5000"/></radialGradient>
  <linearGradient id="gAnoSheen" x1="0" y1="0" x2="1" y2="1"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".46" stop-color="#fff" stop-opacity=".32"/><stop offset=".52" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <radialGradient id="gNightTile" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#3b1656"/><stop offset=".65" stop-color="#1a0729"/><stop offset="1" stop-color="#0c0214"/></radialGradient>
  <radialGradient id="gTileGlow"><stop offset="0" stop-color="#ffd36b" stop-opacity=".35"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
  <linearGradient id="gGilt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4c4"/><stop offset=".45" stop-color="#f0c24a"/><stop offset=".75" stop-color="#b47a10"/><stop offset="1" stop-color="#ffe9a0"/></linearGradient>
  <path id="pDoubloonRim" d="M50 50m-33 0a33 33 0 1 1 66 0a33 33 0 1 1 -66 0"/>
  <filter id="fShadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2.5" stdDeviation="1.6" flood-color="#000" flood-opacity=".6"/></filter>
</defs>`;

// Card royals: Q, J and 10 laid as New Orleans sidewalk street-name tiles,
// the same cobalt-on-white encaustic tiles as the logo, set in grout inside a
// band of colored tiles (purple for Q, green for J, gold for 10). Each one has
// its own fixed wear: a hairline crack, a grime stain, a chipped corner.
const tileFace = (x, y, w, h, ch, size, wear) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6" fill="url(#gTileFace)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".8"/>
  <rect x="${x + w * 0.1}" y="${y + h * 0.08}" width="${w * 0.8}" height="${h * 0.84}" rx="1" fill="none" stroke="#d2a630" stroke-width="1.5" opacity=".85"/>
  <ellipse cx="${x + w * wear.gx}" cy="${y + h * 0.82}" rx="${w * 0.34}" ry="${h * 0.1}" fill="#6e5c3a" opacity="${wear.grime * 0.5}"/>
  <text x="${x + w / 2}" y="${y + h * 0.5 + size * 0.36}" text-anchor="middle" font-family="MayhemStreetWeathered, MayhemStreet, Rockwell, serif"
    font-size="${size}" fill="#1f469f" opacity=".95">${ch}</text>`;

const CRACK = {
  Q: 'M30 30 L36 33 L39 31 L45 37 L44 43 M45 37 L50 38',
  J: 'M70 58 L64 61 L62 66 L56 68 L54 74',
  T: 'M49 22 L46 28 L48 33 L44 38',
};
function royal(sym, label, band) {
  const two = label.length === 2;
  const faces = two
    ? tileFace(13, 21, 35, 58, label[0], 44, { gx: 0.4, grime: 0.16 }) + tileFace(52, 21, 35, 58, label[1], 44, { gx: 0.6, grime: 0.1 })
    : tileFace(22, 9, 56, 82, label, 66, { gx: sym === 'Q' ? 0.35 : 0.62, grime: 0.18 });
  const grout = two ? '<rect x="10" y="18" width="80" height="64" rx="2.5" fill="#8b877d"/>' : '<rect x="19" y="6" width="62" height="88" rx="2.5" fill="#8b877d"/>';
  const chip = sym === 'J'
    ? '<path d="M78 91 L70 91 L73 88 L78 86 Z" fill="#8b877d"/>'
    : sym === 'Q' ? '<path d="M22 9 L29 9 L26 12 L22 13 Z" fill="#8b877d"/>' : '<path d="M87 21 L81 21 L84 24 L87 25 Z" fill="#8b877d"/>';
  // The tile set sits in a narrow band of colored tiles with a gilt edge, on
  // the same dark parade-night ground as the painted symbols.
  const [bx, by, bw, bh] = two ? [4, 12, 92, 76] : [12, 0, 76, 100];
  return `
  <rect x="0" y="0" width="100" height="100" rx="12" fill="url(#gNightTile)"/>
  <ellipse cx="50" cy="52" rx="46" ry="44" fill="url(#gTileGlow)"/>
  <g transform="translate(5 5) scale(.9)">
  <g filter="url(#fShadow)">
    <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="url(#${band})" stroke="url(#gGilt)" stroke-width="2"/>
  </g>
  <path d="M${bx + 3} ${by + bh / 3}H${bx + 6}M${bx + 3} ${by + (bh * 2) / 3}H${bx + 6}M${bx + bw - 6} ${by + bh / 3}H${bx + bw - 3}M${bx + bw - 6} ${by + (bh * 2) / 3}H${bx + bw - 3}" stroke="#0c0214" stroke-opacity=".45" stroke-width="1.2"/>
  ${grout}
  ${faces}
  ${chip}
  <path d="${CRACK[sym]}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.1" transform="translate(.5 .6)"/>
  <path d="${CRACK[sym]}" fill="none" stroke="#3a3328" stroke-opacity=".85" stroke-width=".8" stroke-linejoin="bevel"/>
  </g>`;
}

// Parade doubloons. Since Rex threw the first ones in 1960, Carnival
// doubloons have been light anodized aluminum in bright krewe colors, struck
// with the krewe's name and year around the rim. Small values are green,
// middle values purple, big values gold; jackpot coins carry a crown.
const FLEUR = 'M50 18c-6 8-8 16-4 24-6-6-16-6-18 2-2 8 8 12 14 6-2 6-6 10-12 10v4h14l-2 10h16l-2-10h14v-4c-6 0-10-4-12-10 6 6 16 2 14-6-2-8-12-8-18-2 4-8 2-16-4-24z';
const CROWN = 'M34 30 L38 16 L44 24 L50 12 L56 24 L62 16 L66 30 Z';
const rimBeads = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * Math.PI * 2;
  return `<circle cx="${(50 + Math.cos(a) * 41.5).toFixed(1)}" cy="${(50 + Math.sin(a) * 41.5).toFixed(1)}" r="1.5"/>`;
}).join('');
const DOUBLOON_INK = { G: '#0b3d1c', P: '#2a0a4a', Y: '#6b4300' };
function doubloon(tint, jackpot) {
  const ink = DOUBLOON_INK[tint];
  return `
    <circle cx="50" cy="51.5" r="45" fill="#000" opacity=".45"/>
    <circle cx="50" cy="50" r="45" fill="url(#gAno${tint})" stroke="${ink}" stroke-width="1.2"/>
    <g fill="#fff" opacity=".55">${rimBeads}</g>
    <circle cx="50" cy="50" r="38.5" fill="none" stroke="${ink}" stroke-opacity=".55" stroke-width="1"/>
    <circle cx="50" cy="50" r="38.5" fill="url(#gAnoSheen)"/>
    <text font-family="MayhemStreet, Rockwell, serif" font-size="7.4" letter-spacing=".6" fill="${ink}" opacity=".75">
      <textPath href="#pDoubloonRim" textLength="196" lengthAdjust="spacing">MARDI GRAS MAYHEM ✦ 2027 ✦</textPath>
    </text>
    <circle cx="50" cy="50" r="27" fill="none" stroke="${ink}" stroke-opacity=".4" stroke-width=".8"/>
    <path d="${jackpot ? CROWN : FLEUR}" fill="${ink}" opacity=".32" transform="translate(50 50) scale(${jackpot ? 0.7 : 0.5}) translate(-50 -50)"/>
    <path d="M20 38a32 32 0 0 1 22-20" stroke="#fff" stroke-width="3.5" fill="none" opacity=".6" stroke-linecap="round"/>`;
}
const coinTint = (coin) => (!coin || coin.jackpot || coin.value >= 8 ? 'Y' : coin.value >= 2 ? 'P' : 'G');

const SVG = {
  Q: royal('Q', 'Q', 'gBandQ'),
  J: royal('J', 'J', 'gBandJ'),
  T: royal('T', '10', 'gBandT'),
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
