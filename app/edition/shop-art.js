// Pictures for the Coin Shop: 3D renders for the four launch packs, SVG
// drawings for the two packs not on sale yet (king cake, crown), wrought-iron
// corner scrolls for the cards and the shared colour defs.

const INK = '#2a1200';
const line = `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;

// The small fleur-de-lis struck on every doubloon (same mark as the coin icon).
const FLEUR = 'M12 6.2c-1.4 1.7-1.6 3.4-.6 5.3h1.2c1-1.9.8-3.6-.6-5.3zm-1.6 5.6c-1.5.2-3-.3-3.4-1.5-.3-1 .8-1.7 1.6-1.1.5.4.3 1.1-.3 1.2.6.4 1.5.2 1.8-.6zm3.2 0c1.5.2 3-.3 3.4-1.5.3-1-.8-1.7-1.6-1.1-.5.4-.3 1.1.3 1.2-.6.4-1.5.2-1.8-.6zM9 12.1h6v1H9zm2 1.1-.9 2.6 1.9-1 1.9 1-.9-2.6z';

// Colour defs, placed once in the Coin Shop and shared by every drawing.
export const SHOP_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="sgGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".38" stop-color="#f0c24a"/><stop offset=".8" stop-color="#b47a10"/><stop offset="1" stop-color="#6e4400"/></linearGradient>
  <linearGradient id="sgPurple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58bff"/><stop offset=".45" stop-color="#6a1fb0"/><stop offset="1" stop-color="#2e0a5c"/></linearGradient>
  <linearGradient id="sgGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ff3a9"/><stop offset=".5" stop-color="#1fae4a"/><stop offset="1" stop-color="#0b5a24"/></linearGradient>
  <linearGradient id="sgWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7663a"/><stop offset="1" stop-color="#4e260e"/></linearGradient>
  <linearGradient id="sgDough" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0c27c"/><stop offset="1" stop-color="#a8622a"/></linearGradient>
  <radialGradient id="sgBeadP" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#f3e2ff"/><stop offset=".3" stop-color="#9b4de6"/><stop offset="1" stop-color="#3b0d70"/></radialGradient>
  <radialGradient id="sgBeadG" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#e4ffe9"/><stop offset=".3" stop-color="#2fc35a"/><stop offset="1" stop-color="#0a4a1d"/></radialGradient>
  <radialGradient id="sgBeadY" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fffbe6"/><stop offset=".3" stop-color="#f0c24a"/><stop offset="1" stop-color="#7a4e08"/></radialGradient>
  <pattern id="sgSugar" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="5" height="15" fill="#8e3fd6"/><rect x="5" width="5" height="15" fill="#22b350"/><rect x="10" width="5" height="15" fill="#f3c63e"/></pattern>
  <clipPath id="sgCakeTop"><path d="M48 24c-19 0-34 7-34 16s15 16 34 16 34-7 34-16-15-16-34-16zm0 10c8 0 14 2.7 14 6s-6 6-14 6-14-2.7-14-6 6-6 14-6z" fill-rule="evenodd"/></clipPath>
</defs></svg>`;

const coin = (x, y, r) => {
  const s = (r * 1.25) / 12;
  return `<g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#sgGold)" ${line}/>` +
    `<circle cx="${x}" cy="${y}" r="${(r * 0.74).toFixed(2)}" fill="none" stroke="#8a5a12" stroke-width=".9" opacity=".8"/>` +
    `<path d="${FLEUR}" transform="translate(${(x - 12 * s).toFixed(2)} ${(y - 10.8 * s).toFixed(2)}) scale(${s.toFixed(3)})" fill="#7a4c0a"/>` +
    `<path d="M${x - r * 0.55} ${y - r * 0.5}a${r * 0.8} ${r * 0.8} 0 0 1 ${r * 0.7} -${r * 0.35}" fill="none" stroke="#fffbe6" stroke-width="1.1" opacity=".75"/></g>`;
};
const svg = (body) => `<svg class="ed-pack-pic" viewBox="0 0 96 72" aria-hidden="true">${body}</svg>`;

// King Cake Vault: a braided king cake in purple, green and gold sugar.
function kingCake() {
  return svg(
    `<path d="M14 40v6c0 9 15 16 34 16s34-7 34-16v-6" fill="url(#sgDough)" ${line}/>` +
    `<path d="M48 24c-19 0-34 7-34 16s15 16 34 16 34-7 34-16-15-16-34-16zm0 10c8 0 14 2.7 14 6s-6 6-14 6-14-2.7-14-6 6-6 14-6z" fill="url(#sgDough)" fill-rule="evenodd" ${line}/>` +
    `<g clip-path="url(#sgCakeTop)"><rect x="10" y="20" width="76" height="40" fill="url(#sgSugar)" opacity=".92"/>` +
    `<path d="M14 38c6-6 9 6 15 0s9 6 15 0 9 6 15 0 9 6 15 0 6 4 8 2" fill="none" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M20 47c6-5 9 5 15 0s9 5 15 0 9 5 15 0 9 5 12 1" fill="none" stroke="#fffaf0" stroke-width="2" stroke-linecap="round"/></g>` +
    `<path d="M48 24c-19 0-34 7-34 16s15 16 34 16 34-7 34-16-15-16-34-16zm0 10c8 0 14 2.7 14 6s-6 6-14 6-14-2.7-14-6 6-6 14-6z" fill="none" fill-rule="evenodd" ${line}/>` +
    `<path d="M22 54c8 4 18 6 26 6" fill="none" stroke="#ffe2b0" stroke-width="1.2" opacity=".6"/>`,
  );
}

// Royal Court: a jewelled crown over a pile of doubloons.
function crown() {
  return svg(
    coin(24, 62, 7) + coin(72, 62, 7) + coin(36, 65, 6.5) + coin(60, 65, 6.5) +
    `<path d="M30 46c0-14 36-14 36 0z" fill="url(#sgPurple)" ${line}/>` +
    `<path d="M24 50L19 20l13 13 16-21 16 21 13-13-5 30z" fill="url(#sgGold)" ${line}/>` +
    `<path d="M28 44l-3-14M68 44l3-14M48 40V20" stroke="#fff3b8" stroke-width="1" opacity=".6"/>` +
    `<circle cx="19" cy="19" r="3" fill="url(#sgBeadY)" ${line}/><circle cx="48" cy="11" r="3.4" fill="url(#sgBeadY)" ${line}/><circle cx="77" cy="19" r="3" fill="url(#sgBeadY)" ${line}/>` +
    `<rect x="23" y="48" width="50" height="9" rx="1.5" fill="url(#sgGold)" ${line}/>` +
    `<circle cx="34" cy="52.5" r="2.6" fill="url(#sgBeadG)" stroke="${INK}" stroke-width=".8"/><circle cx="48" cy="52.5" r="3.1" fill="url(#sgBeadP)" stroke="${INK}" stroke-width=".8"/><circle cx="62" cy="52.5" r="2.6" fill="url(#sgBeadG)" stroke="${INK}" stroke-width=".8"/>` +
    `<path d="M48 31l3 5-3 5-3-5z" fill="url(#sgBeadP)" stroke="${INK}" stroke-width=".8"/>`,
  );
}

// Rendered 3D pictures for the four launch packs (David's reference art,
// cut out of its backdrop at one shared scale, so the piles grow pack by pack).
const photo = (name, alt) =>
  `<img class="ed-pack-pic ed-pack-photo" src="${new URL(`./packs/pack-${name}.webp`, import.meta.url).href}" alt="${alt}" width="480" height="480" decoding="async">`;

// One picture per pack, in the order of PACKS in config.js. The last two
// packs are not on sale yet and keep their drawings until they get 3D art.
export const PACK_ART = [
  photo('starter', 'Three gold doubloons wrapped in Mardi Gras beads'),
  photo('pouch', 'A stack of six gold doubloons draped in beads'),
  photo('chest', 'An open gold chest overflowing with doubloons and beads'),
  photo('float', 'A tall tower of gold doubloons piled with beads'),
  kingCake(),
  crown(),
];

// A wrought-iron corner scroll, like the balcony railings in the Quarter.
// The card places four of them, turned to each corner.
export const IRON_CORNER = `<svg class="ed-iron" viewBox="0 0 26 26" aria-hidden="true"><path d="M2 24V9c0-4 3-7 7-7h15" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 20c0-7 4-12 11-12 3 0 4 3 2 4.4-1.6 1-3.2-.4-2.2-1.6M6 20c0 2 2 3 3.4 1.8 1-1-.2-2.6-1.4-2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="2" cy="24" r="1.6" fill="currentColor"/><circle cx="24" cy="2" r="1.6" fill="currentColor"/></svg>`;

// A strand of glossy throw beads hanging under the Coin Shop title, in the
// same lacquered-glass look as the beads in the coin art.
export const BEAD_SWAG = (() => {
  const fills = ['url(#sgBeadP)', 'url(#sgBeadG)', 'url(#sgBeadY)'];
  const n = 44;
  let beads = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = 4 + t * 352;
    const y = 6 + 14 * 4 * t * (1 - t);
    const r = 4.1 + ((i * 7) % 5) * 0.08;
    beads += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${fills[i % 3]}" stroke="#1a0530" stroke-opacity=".5" stroke-width=".5"/>` +
      `<ellipse cx="${(x - 1.3).toFixed(1)}" cy="${(y - 1.5).toFixed(1)}" rx="1.2" ry=".8" fill="#fff" opacity=".85"/>`;
  }
  return `<svg class="ed-swag" viewBox="0 0 360 26" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
    `<path d="M4 6Q180 34 356 6" fill="none" stroke="#2a1200" stroke-width=".8" opacity=".6"/>${beads}</svg>`;
})();
