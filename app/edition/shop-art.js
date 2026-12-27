// Drawings for the Coin Shop: one small engraved-style picture per coin pack,
// wrought-iron corner scrolls for the cards and the shared colour defs.
// Hand-built SVG (no image files), so they stay sharp on every screen and add
// almost nothing to the download. Each picture matches its pack's name:
// a bead strand, a doubloon pouch, a krewe chest, a parade float, a king cake
// and a royal crown.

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

// Starter Beads: a strand of throw beads with a doubloon medallion.
function beads() {
  const fills = ['url(#sgBeadP)', 'url(#sgBeadG)', 'url(#sgBeadY)'];
  let b = `<path d="M10 14C20 66 76 66 86 14" fill="none" stroke="#3a2000" stroke-width="1.2" opacity=".6"/>`;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = 10 + 76 * t + (t < .5 ? 6 : -6) * Math.sin(Math.PI * t) * 0.6;
    const y = 14 + 40 * Math.sin(Math.PI * t);
    if (Math.abs(t - 0.5) < 0.05) continue;
    b += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.4" fill="${fills[i % 3]}" stroke="${INK}" stroke-width=".9"/>`;
  }
  return svg(b + `<path d="M48 52v3" ${line}/>` + coin(48, 61, 9));
}

// Doubloon Pouch: a velvet drawstring bag with doubloons spilling out.
function pouch() {
  return svg(
    `<path d="M37 26C23 35 19 57 33 64h30c14-7 10-29-4-38z" fill="url(#sgPurple)" ${line}/>` +
    `<path d="M33 30c-6 8-8 20-4 28" fill="none" stroke="#e4c8ff" stroke-width="1.3" opacity=".55"/>` +
    `<path d="M38 26c-6-4-6-12 0-14 3 3 5 3 10 1 5 2 7 2 10-1 6 2 6 10 0 14z" fill="url(#sgPurple)" ${line}/>` +
    `<path d="M36 26.5c8 2.5 16 2.5 24 0" fill="none" stroke="url(#sgGold)" stroke-width="3.2"/>` +
    `<path d="M57 27c5 4 6 9 3 13" fill="none" stroke="#d9a232" stroke-width="1.6"/><circle cx="60" cy="41" r="2" fill="url(#sgGold)" ${line}/>` +
    `<path d="${FLEUR}" transform="translate(37.5 36) scale(.9)" fill="url(#sgGold)" stroke="${INK}" stroke-width=".5"/>` +
    coin(70, 60, 7.5) + coin(82, 64, 6) + coin(16, 63, 6),
  );
}

// Krewe Chest: an open treasure chest heaped with doubloons.
function chest() {
  return svg(
    `<path d="M22 30l6-16h40l6 16z" fill="url(#sgWood)" ${line}/>` +
    `<path d="M30 15h36" stroke="#d9a232" stroke-width="2.2"/>` +
    coin(32, 33, 7) + coin(44, 29, 7.5) + coin(57, 30, 7) + coin(66, 34, 6.5) + coin(38, 36, 6) + coin(51, 35, 6.5) +
    `<rect x="20" y="38" width="56" height="26" rx="2" fill="url(#sgWood)" ${line}/>` +
    `<path d="M22 45h52M22 57h52" stroke="#3a1a06" stroke-width=".8" opacity=".6"/>` +
    `<rect x="27" y="38" width="5" height="26" fill="url(#sgGold)" ${line}/><rect x="64" y="38" width="5" height="26" fill="url(#sgGold)" ${line}/>` +
    `<rect x="19" y="37" width="58" height="4.5" rx="1" fill="url(#sgGold)" ${line}/>` +
    `<path d="M42 44h12v10c0 3-3 5-6 6-3-1-6-3-6-6z" fill="url(#sgGold)" ${line}/>` +
    `<circle cx="48" cy="49" r="1.6" fill="${INK}"/><path d="M48 50v4" stroke="${INK}" stroke-width="1.4"/>`,
  );
}

// Parade Float: a decorated float carrying a giant gold fleur-de-lis.
function float() {
  const flags = ['#8e3fd6', '#22b350', '#f3c63e'];
  let f = `<path d="M6 10c14 8 70 8 84 0" fill="none" stroke="#3a2000" stroke-width=".9"/>`;
  for (let i = 0; i < 9; i++) {
    const x = 10 + i * 9.5; const y = 11.8 + 5.4 * Math.sin(Math.PI * (x - 6) / 84);
    f += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}l3.6 7 3.6-7z" fill="${flags[i % 3]}" stroke="${INK}" stroke-width=".6"/>`;
  }
  f += `<path d="${FLEUR}" transform="translate(7 -6) scale(3.4)" fill="url(#sgGold)" stroke="${INK}" stroke-width=".42"/>`;
  f += `<rect x="12" y="48" width="72" height="8" rx="2" fill="url(#sgGreen)" ${line}/>`;
  let skirt = 'M12 56';
  for (let i = 0; i < 9; i++) skirt += `q4 7 8 0`;
  f += `<path d="${skirt}z" fill="url(#sgPurple)" ${line}/>`;
  f += `<path d="M12 48h72" stroke="url(#sgGold)" stroke-width="2.6"/>`;
  for (let i = 0; i < 6; i++) f += `<circle cx="${18 + i * 12}" cy="52" r="1.6" fill="url(#sgBeadY)"/>`;
  return svg(f);
}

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

// One drawing per pack, in the order of PACKS in config.js.
export const PACK_ART = [beads, pouch, chest, float, kingCake, crown].map((f) => f());

// A wrought-iron corner scroll, like the balcony railings in the Quarter.
// The card places four of them, turned to each corner.
export const IRON_CORNER = `<svg class="ed-iron" viewBox="0 0 26 26" aria-hidden="true"><path d="M2 24V9c0-4 3-7 7-7h15" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 20c0-7 4-12 11-12 3 0 4 3 2 4.4-1.6 1-3.2-.4-2.2-1.6M6 20c0 2 2 3 3.4 1.8 1-1-.2-2.6-1.4-2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="2" cy="24" r="1.6" fill="currentColor"/><circle cx="24" cy="2" r="1.6" fill="currentColor"/></svg>`;
