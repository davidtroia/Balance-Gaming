// Canvas effects: drifting confetti behind the game, and doubloon showers and
// sparkle bursts in front of it.

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function fitCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}

// Parade throws drifting down behind the game: mostly purple, green and gold
// confetti, with the odd strand of beads and a spinning doubloon mixed in,
// the way they rain off the floats.
const CONFETTI = ['#9b4dff', '#7a2fd0', '#2fc45a', '#1f9e46', '#f3c440', '#ffe08a'];
const THROW = [['#b46bff', '#5a1a9a'], ['#4ee07a', '#0f6a30'], ['#ffd96a', '#8a5a00']];
function throwKind(i) { return i % 9 === 4 ? 'beads' : i % 13 === 7 ? 'doubloon' : 'flake'; }

// The 3D doubloon art, in the three krewe colors, for coins in the air.
const coinImg = (t) => Object.assign(new Image(), { src: new URL(`./img/doubloon-${t}.webp`, import.meta.url).href });
const COIN = { g: coinImg('g'), p: coinImg('p'), y: coinImg('y') };
const THROW_COIN = ['p', 'g', 'y'];
const ready = (img) => img.complete && img.naturalWidth > 0;

// One glass bead of each color is painted once and stamped along the strand.
const beadSprites = new Map();
function beadSprite([hi, lo]) {
  if (!beadSprites.has(hi)) {
    const c = document.createElement('canvas');
    c.width = c.height = 24;
    const g = c.getContext('2d');
    g.scale(2, 2);
    const grad = g.createRadialGradient(4.4, 4.2, 0.4, 6, 6, 6.2);
    grad.addColorStop(0, '#fff'); grad.addColorStop(0.22, hi); grad.addColorStop(0.8, lo); grad.addColorStop(1, '#100318');
    g.fillStyle = grad;
    g.beginPath(); g.arc(6, 6, 5.6, 0, Math.PI * 2); g.fill();
    // a soft bounce light on the lower edge and a sharp highlight, like lacquered glass
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.beginPath(); g.ellipse(7, 9.2, 2.6, 1.1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath(); g.ellipse(4.3, 3.9, 1.3, 0.9, -0.6, 0, Math.PI * 2); g.fill();
    beadSprites.set(hi, c);
  }
  return beadSprites.get(hi);
}
// A short strand of beads hanging in a loose curve.
function drawBeads(g, b) {
  const img = beadSprite(b.tone);
  for (let k = 0; k < 8; k++) {
    const u = k / 7 - 0.5;
    g.drawImage(img, u * 46 - 4, Math.cos(u * 2.4) * -11 + 7, 8, 8);
  }
}
// An anodized doubloon seen turning in the air.
function drawDoubloon(g, b) {
  const img = COIN[THROW_COIN[THROW.indexOf(b.tone)]];
  if (ready(img)) { g.drawImage(img, -9, -9, 18, 18); return; }
  const [hi, lo] = b.tone;
  g.fillStyle = lo;
  g.beginPath(); g.ellipse(0, 1, 9, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = hi;
  g.beginPath(); g.ellipse(0, 0, 9, 9, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1;
  g.beginPath(); g.arc(0, 0, 6.5, 0, Math.PI * 2); g.stroke();
}

export function startConfetti(canvas) {
  let g = fitCanvas(canvas);
  addEventListener('resize', () => { g = fitCanvas(canvas); });
  const bits = Array.from({ length: 60 }, (_, i) => ({
    kind: throwKind(i),
    x: Math.random(), y: Math.random(), w: 4 + Math.random() * 5, h: 7 + Math.random() * 6,
    s: 0.25 + Math.random() * 0.6, d: Math.random() * 6, spin: Math.random() * 6, vs: 0.02 + Math.random() * 0.05,
    color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
    tone: THROW[Math.floor(Math.random() * THROW.length)],
  }));
  // Beads and doubloons are heavier than paper: they fall faster and turn slower.
  for (const b of bits) if (b.kind !== 'flake') { b.s *= 1.5; b.vs *= 0.5; }
  let storm = 1;
  function frame(t) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    g.clearRect(0, 0, w, h);
    for (const b of bits) {
      if (!reduced) {
        b.y += (b.s * storm) / h * 1.6;
        b.x += Math.sin(t / 1400 + b.d) * 0.0005 * storm;
        b.spin += b.vs * storm;
        if (b.y > 1.04) { b.y = -0.04; b.x = Math.random(); }
      }
      g.save();
      g.translate(b.x * w, b.y * h);
      if (b.kind === 'beads') {
        g.rotate(Math.sin(b.spin) * 0.6 + b.d);
        g.globalAlpha = 0.8;
        drawBeads(g, b);
      } else if (b.kind === 'doubloon') {
        g.scale(Math.cos(b.spin), 1);
        g.globalAlpha = 0.85;
        drawDoubloon(g, b);
      } else {
        g.rotate(b.d + b.spin * 0.6);
        g.scale(1, Math.cos(b.spin));
        g.globalAlpha = 0.75;
        g.fillStyle = b.color;
        g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      }
      g.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { setStorm: (v) => { storm = v; } };
}

export function createOverlay(canvas) {
  let g = fitCanvas(canvas);
  addEventListener('resize', () => { g = fitCanvas(canvas); });
  const parts = [];
  let running = false;

  function coinPath(p) {
    const squash = Math.abs(Math.cos(p.spin));
    g.save();
    g.translate(p.x, p.y);
    g.scale(Math.max(0.15, squash), 1);
    if (ready(COIN.y)) {
      g.drawImage(COIN.y, -p.r, -p.r, p.r * 2, p.r * 2);
      g.restore();
      return;
    }
    const grad = g.createRadialGradient(-p.r * 0.3, -p.r * 0.3, 1, 0, 0, p.r);
    grad.addColorStop(0, '#fff6cf');
    grad.addColorStop(0.5, '#ffc83d');
    grad.addColorStop(1, '#9a5806');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, p.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(122,67,0,.8)';
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  function frame() {
    const h = canvas.clientHeight;
    g.clearRect(0, 0, canvas.clientWidth, h);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += p.grav;
      p.x += p.vx; p.y += p.vy; p.spin += p.vs; p.life--;
      if (p.kind === 'coin') coinPath(p);
      else {
        g.globalAlpha = Math.max(0, p.life / p.max);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, Math.max(0, p.r * (p.life / p.max)), 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;
      }
      if (p.life <= 0 || p.y > h + 40) parts.splice(i, 1);
    }
    if (parts.length) requestAnimationFrame(frame);
    else running = false;
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  return {
    // Coins fountain up from the bottom and rain down. Count scales with the win.
    coinShower(count, ms = 2500) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      let made = 0;
      const timer = setInterval(() => {
        for (let k = 0; k < 4 && made < count; k++, made++) {
          parts.push({
            kind: 'coin', x: w * (0.15 + Math.random() * 0.7), y: h + 20,
            vx: (Math.random() - 0.5) * 6, vy: -(10 + Math.random() * 9), grav: 0.32,
            r: 8 + Math.random() * 9, spin: Math.random() * 6, vs: 0.1 + Math.random() * 0.25, life: 400,
          });
        }
        kick();
        if (made >= count) clearInterval(timer);
      }, ms / Math.max(1, count / 4));
    },
    sparkle(x, y, n = 18, colors = ['#fff6cf', '#ffd36b', '#b46bff', '#4ee07a']) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 4;
        parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 0.05,
          r: 2 + Math.random() * 3, spin: 0, vs: 0, life: 40 + Math.random() * 30, max: 70, color: colors[i % colors.length] });
      }
      kick();
    },
  };
}
