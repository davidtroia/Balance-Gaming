// Studio opening: the Balance Digital logo holds for a beat, then shatters
// toward the player and the French Quarter shows through the break.
// The film is drawn to a canvas that is screened over the page, so its black
// background drops away and only the glass and metal are left on top.
// It never blocks the game: a tap skips it, and if the film can't play (slow
// load, Low Power Mode) the still logo shows briefly and fades instead.

const el = document.getElementById('opening');
const stage = el.querySelector('.opening-stage');
const still = el.querySelector('img');
const canvas = el.querySelector('canvas');
const film = el.querySelector('video');
const url = (f) => new URL(f, import.meta.url).href;

const BREAK = 0.87;   // seconds into the film: the logo cracks
const REVEAL = 1.7;   // the title screen starts to show through
const FULL = 1.95;    // the glass has grown to cover the whole screen
const FADE = 2.15;    // the last pieces fade
const END = 2.55;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let revealed = false;
let done = false;

function reveal() {
  if (revealed) return;
  revealed = true;
  el.classList.add('reveal');
  document.body.classList.remove('opening-on');   // lets the title card drop in
}

function finish() {
  if (done) return;
  done = true;
  reveal();
  el.classList.add('gone');
  setTimeout(() => { film.pause(); el.remove(); }, 450);
}

// The sound follows the phone's silent switch, and stays quiet wherever a
// browser wants a tap before any audio.
async function shatterSound() {
  try {
    const bytes = await fetch(url('./opening/shatter.mp3')).then((r) => r.arrayBuffer());
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const buffer = await new Promise((ok, fail) => ctx.decodeAudioData(bytes, ok, fail));
    return { ctx, buffer };
  } catch { return null; }
}

async function playSound({ ctx, buffer }) {
  await Promise.race([ctx.resume().catch(() => {}), wait(80)]);
  if (ctx.state !== 'running' || done) { ctx.close(); return; }
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 0.5;
  src.buffer = buffer;
  src.connect(gain).connect(ctx.destination);
  src.onended = () => ctx.close();
  src.start(0, film.currentTime);
}

async function stillOnly(ms) {
  await wait(ms);
  finish();
}

async function run() {
  document.body.classList.add('opening-on');
  el.addEventListener('pointerdown', finish);
  addEventListener('keydown', finish, { once: true });

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return stillOnly(1300);

  const sound = shatterSound();
  const ready = new Promise((ok) => {
    if (film.readyState >= 4) ok(true); else film.addEventListener('canplaythrough', () => ok(true), { once: true });
  });
  film.src = url('./opening/shatter.mp4');
  film.load();
  // Let the logo be read before it breaks, and give the film time to load.
  const [loaded] = await Promise.all([Promise.race([ready, wait(2200).then(() => false)]), wait(500)]);
  if (done) return;
  if (!loaded) return stillOnly(0);
  try { await film.play(); } catch { return stillOnly(500); }
  sound.then((s) => s && playSound(s));

  const pen = canvas.getContext('2d');
  let last = -1;
  let stalled = performance.now();
  const frame = (now) => {
    if (done) return;
    const t = film.currentTime;
    if (t !== last) {
      last = t; stalled = now;
      if (film.videoWidth) {
        if (canvas.width !== film.videoWidth) { canvas.width = film.videoWidth; canvas.height = film.videoHeight; }
        pen.drawImage(film, 0, 0);
        still.style.visibility = 'hidden';
      }
      // The film is square: as the logo bursts, grow it to cover any screen.
      const cover = Math.max(innerWidth, innerHeight) / stage.offsetWidth * 1.04;
      const p = Math.min(1, Math.max(0, (t - BREAK) / (FULL - BREAK)));
      stage.style.scale = String(1 + (cover - 1) * p * p);
      if (t > FADE) stage.style.opacity = String(Math.max(0, 1 - (t - FADE) / (END - FADE)));
    }
    if (t >= REVEAL) reveal();
    if (t >= END || film.ended || now - stalled > 1200) { finish(); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

run();
