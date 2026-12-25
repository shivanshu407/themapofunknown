// Film 10, The Music Box: the string, the lamps and the words, drawn over film of the site's own mountain.
import { clamp, lerp, smooth, ramp, rng, fonts, frames } from '/videos/kit/kit.js';
import { FPS, FRAMES, frameOf, X0, TOP, FOOT, WATER, LIFT, at, up, WORDS, NAMES, ATOMS, STRING } from './scene.mjs';
import { makeString } from './string.mjs';
import { heightAt } from '/src/world/height.js';

const canvas = document.getElementById('film'), c = canvas.getContext('2d');
const FOAM = '#eaf6f5', INK = '#10212b', DEEP = '#071b31', GLOW = [207, 245, 240], PINK = [255, 138, 187], GOLD = [255, 217, 138], AMBER = [240, 164, 58];
const map = frames('/assets/map', 1680), end = frames('/assets/end', FRAMES);
const rgba = (k, a) => `rgba(${k[0]},${k[1]},${k[2]},${a})`;

let angle, place, lights, string, nine, answers, contours;
window.ready = (async () => {
  const [turn, score, sea] = await Promise.all(['/assets/turn.json', '/videos/kit/music-box/notes.json', '/src/generated/map.json'].map(async (u) => (await fetch(u)).json()));
  const italic = new FontFace('Alegreya', 'url(/node_modules/@fontsource-variable/alegreya/files/alegreya-latin-wght-italic.woff2)', { weight: '400 900', style: 'italic' });
  await Promise.all([fonts(500), italic.load().then((f) => document.fonts.add(f))]);
  angle = (t) => { const f = clamp(t * FPS, 0, FRAMES - 1), i = Math.min(FRAMES - 2, Math.floor(f)); return lerp(turn[i], turn[i + 1], f - i); };
  place = Object.fromEntries([...sea.questions, ...sea.answered].map((q) => [q.id, q.pos]));
  lights = score.notes.filter((n) => n.part !== 'island').map((n) => light(n));
  for (const p of lights) if (lights.some((q) => q.deep && q.beat === p.beat)) p.long = 1;          // caught together with a deep light, the string is bent as one
  string = makeString([...lights, atoms()]);
  nine = score.notes.filter((n) => n.part === 'island').map((n) => ({ ...n, beat: frameOf(n.t) / FPS }));
  answers = harmony(sea.questions);
  contours = await lines();
})();

/** Where a light is in the frame at time t. Checked against the film of the site by check.py. */
const where = (id, t) => at(place[id], angle(t), up(t));

/** What the string needs to know about one note. Notes sound on whole frames here; the longest step is a sixtieth of a second. */
function light(n) {
  const beat = frameOf(n.t) / FPS, first = n.t === 0, deep = n.midi < 41, x = (t) => where(n.id, t)[0], y = where(n.id, beat)[1];
  let meets = beat; while (!first && meets > beat - 0.34 && x(meets) > X0 && beat > 5) meets -= 0.01;
  const s = (y - TOP) / (FOOT - TOP);
  return {
    ...n, beat, deep, x, y, t: first ? 1 / FPS : beat, meets: first ? -1 : Math.min(meets, beat - (deep ? 0.12 : 0.08)),
    hz: deep ? 3.2 : 5 + 4 * (n.midi - 57) / 36, tau: deep ? 1.9 : 0.8, long: deep ? 1 : clamp(0.1 + 1.6 * s, 0.33, 1),
    again: n.status === 'disputed' ? [[0, 1], [0.13, 0.7], [0.22, 0.5], [0.36, 0.6]] : null
  };
}
function atoms() {
  const x = (t) => X0 + ATOMS.pull * ramp(t, ATOMS.down - 0.05, ATOMS.note - 0.04);
  return { id: 'atoms', t: ATOMS.note, beat: ATOMS.note, y: ATOMS.depth, x, meets: ATOMS.down, hz: 3.2, tau: 2.3, long: 1, deep: true, gold: true };
}

/* ---------- light ---------- */
/** A soft round glow, drawn once for each colour. */
const glows = new Map();
function glow(colour, x, y, r, a, mode = 'screen') {
  if (a <= 0.003) return;
  const key = colour.join(); let s = glows.get(key);
  if (!s) {
    s = new OffscreenCanvas(512, 512); const g = s.getContext('2d'), k = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    for (let i = 0; i <= 24; i++) { const q = i / 24; k.addColorStop(q, rgba(colour, ((Math.exp(-4.6 * q * q) * 0.55 + 0.45 * Math.exp(-7 * q)) * (1 - q ** 4)).toFixed(4))); }
    g.fillStyle = k; g.fillRect(0, 0, 512, 512); glows.set(key, s);
  }
  c.save(); c.globalCompositeOperation = mode; c.globalAlpha = Math.min(1, a); c.drawImage(s, x - r, y - r, 2 * r, 2 * r); c.restore();
}
function disc(x, y, r, fill, a = 1) { if (a <= 0.003 || r <= 0) return; c.save(); c.globalAlpha = Math.min(1, a); c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); }
function circle(x, y, r, colour, w, a = 1) { if (a <= 0.003 || w <= 0) return; c.save(); c.globalAlpha = Math.min(1, a); c.strokeStyle = colour; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.restore(); }

/** How brightly a light burns: it warms as it draws the string, flares on its beat and dies away. */
function burn(p, t) {
  const v = t - p.beat;
  if (v < -1e-6) return p.beat === 0 ? 1 : 0.5 * smooth((t - p.meets + 0.12) / (p.beat - p.meets + 0.12));
  const life = p.deep ? 1.6 : 0.6, tail = p.deep ? 0.22 * Math.exp(-v / 1.6) : 0.2 * Math.exp(-v / 0.7);
  let b = 0.8 * clamp(1 - v / life) ** 1.7 + tail;
  if (p.again) for (const [d, k] of p.again) if (v >= d - 1e-6) b = Math.max(b, k * clamp(1 - (v - d) / 0.12) ** 1.2);
  return b;
}
const flicker = (t, seed) => { const r = rng(Math.floor(t * 15) * 97 + seed); return r() < 0.42 ? 0.12 : 0.55 + 0.45 * r(); };

/** Light on the slope around a lamp. It is laid over the film so that the contour lines take it up. */
function slope(colour, x, y, r, a) { glow(colour, x, y, r, a, 'overlay'); glow(colour, x, y, r * 0.8, a * 0.10); }

function lamp(p, t) {
  const v = t - p.beat, [x, y] = where(p.id, t); if (x < -200 || x > 1280) return;
  const pink = p.status === 'claimed', hollow = p.status === 'framing', colour = pink ? PINK : GLOW;
  let b = v > 9 || t < p.meets - 0.2 ? 0 : burn(p, t);
  // While the words speak of a kind of light, the lights of that kind stay a little brighter.
  if (pink) b = Math.max(b, 0.42 * ramp(t, 12.7, 13.3) * (1 - ramp(t, 17.6, 18.1)));
  if (p.id === 'weak-gravity') b = Math.max(b, 0.42 * ramp(t, 33.6, 33.9) * (1 - ramp(t, 37.3, 37.8)));
  if (p.id === 'planet-nine' && v > 0) b = Math.max(b, 0.75 * flicker(t, 9) * (1 - ramp(t, 33.2, 33.6)));
  if (p.id === 'hubble-tension' && p.part === 'hook' && v > 0) b = Math.max(b, 0.75 * flicker(t, 4) * (1 - ramp(t, 5.3, 5.7)));
  if (b < 0.004) return;
  const big = p.deep ? 17 : 14, r = lerp(hollow ? 7 : 4.5, big, Math.min(1, 1.06 * b ** 0.6)), on = clamp(b * 7);
  if (p.deep) slope(colour, x, y + 20, 330, 0.75 * b); else slope(colour, x, y, 130, 0.5 * b);
  glow(colour, x, y, big * (p.deep ? 7 : 6) * (0.8 + 0.2 * b), 0.95 * b);
  if (hollow) { glow(colour, x, y, big * 2.4, 0.5 * b); circle(x, y, r, FOAM, lerp(2, 4.4, b), on); }
  else disc(x, y, r, pink ? '#ff9cc6' : '#ffffff', on);
}
/** The two notes that slide: a stretch of the string itself turns pink and climbs while the pitch bends up. */
const CLIMB = 70;
function slide(p, t) {
  const v = t - p.beat; if (p.status !== 'claimed' || v < 0 || v > 1.75) return;
  const a = 1 - ramp(v, 1.1, 1.75), rise = (u) => p.y - CLIMB * smooth((u - 0.12) / 0.75), y = rise(v), low = Math.min(p.y, rise(Math.max(0, v - 0.3)) + 24), top = y - 24, on = (h) => X0 + string.off(t, h);
  glow(PINK, on(y), y, 78, 0.9 * a);
  c.save(); c.lineCap = 'round'; c.lineWidth = 9; const g = c.createLinearGradient(0, top, 0, low); g.addColorStop(0, `rgba(255,190,218,${a})`); g.addColorStop(0.35, `rgba(255,150,196,${a})`); g.addColorStop(1, 'rgba(255,138,187,0)');
  c.strokeStyle = g; c.beginPath(); for (let h = top; h <= low; h += 3) c.lineTo(on(h), h); c.stroke(); c.restore();
}

/* ---------- the string ---------- */
const EXPOSURES = 22, SHUTTER = 0.028;             // each frame is this many thin strings laid over one another, which makes the blur
function drawString(t) {
  const foot = t < 45 ? lerp(FOOT, -40, ramp(t, STRING.off, STRING.gone, (x) => x * x * (3 - 2 * x))) : lerp(-40, FOOT, ramp(t, STRING.back, STRING.fast));
  const a = 1 - ramp(t, ...STRING.fades), still = t < 45 ? ramp(t, 41, 41.7) : 0; if (foot < 0 || a <= 0) return;
  const path = (l) => { c.beginPath(); c.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); };
  const lines = Array.from({ length: EXPOSURES }, (_, i) => string.line(t - SHUTTER * (1 - i / (EXPOSURES - 1)) * Math.min(1, t * 15), foot, still)), last = lines[EXPOSURES - 1];
  // Foam in the water, ink against the sky, as on the site.
  const sea = WATER - up(t) - 14, tone = (foam, ink) => { const g = c.createLinearGradient(0, 0, 0, FOOT), k = clamp(sea / FOOT, 0.0001, 0.99); g.addColorStop(0, ink); g.addColorStop(k, ink); for (let i = 0; i <= 30; i++) g.addColorStop(lerp(k + 0.0001, 1, i / 30), foam(lerp(sea, FOOT, i / 30))); return g; };
  const dark = (o) => () => `rgba(7,27,49,${o * a})`, v = t - ATOMS.note, gilt = (y) => v < 0 || v > 4 ? 0 : smooth((v - arrives(Math.abs(y - ATOMS.depth)) * 0.55) / 0.15) * (1 - ramp(v, 1.6, 3.6));
  const bright = (y) => { const q = gilt(y); return `rgba(${lerp(234, 255, q) | 0},${lerp(246, 218, q) | 0},${lerp(245, 140, q) | 0},${0.17 * a})`; };
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  path(last); c.strokeStyle = tone(dark(0.16), 'rgba(0,0,0,0)'); c.lineWidth = 18; c.stroke(); c.strokeStyle = tone(dark(0.26), 'rgba(0,0,0,0)'); c.lineWidth = 11; c.stroke();
  c.strokeStyle = tone(bright, `rgba(16,33,43,${0.17 * a})`); c.lineWidth = 4.6; for (const l of lines) { path(l); c.stroke(); }
  // Light runs from the lamp along the string both ways as it rings.
  c.globalCompositeOperation = 'screen';
  for (const p of string.plucks) {
    const v = t - p.beat, life = p.gold ? 2.6 : p.deep ? 1.3 : 0.5; if (v < -0.001 || v > life) continue;
    const colour = p.gold ? GOLD : p.status === 'claimed' ? PINK : GLOW, run = v * (p.gold ? 1100 : p.deep ? 900 : 700), wide = (p.deep ? 130 : 70) + run * 0.35, fade = (1 - v / life) ** 1.5 * a, g = c.createLinearGradient(0, TOP, 0, FOOT);
    for (let i = 0; i <= 48; i++) { const y = lerp(TOP, FOOT, i / 48), d = Math.abs(y - p.y), k = Math.exp(-(((d - run) / wide) ** 2)) + 0.5 * Math.exp(-((d / (60 + run)) ** 2)); g.addColorStop(i / 48, rgba(colour, ((p.gold ? 0.55 : 1) * fade * Math.min(1, k)).toFixed(3))); }
    path(last); c.strokeStyle = g; for (let i = 0; i < 9; i++) { const q = i / 8; c.globalAlpha = lerp(0.05, 0.22, q * q); c.lineWidth = lerp(p.deep ? 34 : 24, 4, q ** 0.7); c.stroke(); }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const [x, y] = last.slice(-2); disc(x, y, 7, y < sea ? INK : FOAM, a);
  c.restore();
}

/* ---------- the note that was left out ---------- */
/** The lights that can be seen when Atoms sounds, and how far each is from it: the harmony reaches them in turn. */
function harmony(questions) {
  const t = ATOMS.note, th = angle(t), eye = [Math.cos(th) * 195.376, -15, Math.sin(th) * 195.376];
  const hidden = (p) => { const d = Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]); for (let s = 2.5; s < 60; s *= 1.32) { const k = s / d; if (heightAt(p[0] + (eye[0] - p[0]) * k, p[2] + (eye[2] - p[2]) * k) > p[1] + (eye[1] - p[1]) * k + 0.25) return true; } return false; };
  return questions.filter((q) => { const [x, y] = where(q.id, t); return x > -40 && x < 1120 && y > 0 && Math.cos(Math.atan2(q.pos[2], q.pos[0]) - th) > 0.2 && !hidden(q.pos); })
    .map((q) => { const [x, y] = where(q.id, t); return { id: q.id, status: q.status, far: Math.hypot(x - X0 - ATOMS.pull, y - ATOMS.depth) }; });
}
const FAR = 1750, SLOWS = 0.95;                               // how far the gold goes, in pixels, and how soon it slows down
const arrives = (far) => -SLOWS * Math.log(1 - Math.min(0.999, far / FAR));

/** The contour lines of the slope that faces us at the end, lifted out of the film: they are the only thing under water with red in it. */
async function lines() {
  const tall = new OffscreenCanvas(1080, 1920 + LIFT), x = tall.getContext('2d', { willReadFrequently: true });
  x.drawImage(await map(frameOf(45.8)), 0, 0, 1080, 1920); x.drawImage(await map(frameOf(48)), 0, 960, 1080, 960, 0, 960 + LIFT, 1080, 960);
  const d = x.getImageData(0, 0, 1080, 1920 + LIFT), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const y = Math.floor(i / 4 / 1080), white = p[i] - 0.34 * p[i + 2] - 4, a = y < WATER + 4 ? 0 : clamp(white / 70);
    p[i] = 255; p[i + 1] = 214; p[i + 2] = 128; p[i + 3] = 255 * a * smooth((y - WATER) / 60);
  }
  x.putImageData(d, 0, 0); return tall;
}
/** Turns those lines gold round a point. gold(far) says how strongly at each distance. */
const leaf = new OffscreenCanvas(1080, 1920), lc = leaf.getContext('2d');
function gild(t, x, y, far, gold) {
  const g = lc.createRadialGradient(x, y, 0, x, y, far);
  for (let i = 0; i <= 40; i++) g.addColorStop(i / 40, rgba([255, 214, 128], clamp(gold(far * i / 40)).toFixed(3)));
  lc.globalCompositeOperation = 'copy'; lc.fillStyle = g; lc.fillRect(0, 0, 1080, 1920);
  lc.globalCompositeOperation = 'destination-in'; lc.drawImage(contours, 0, -up(t));
  c.drawImage(leaf, 0, 0); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.45; c.drawImage(leaf, 0, 0); c.restore();
}
/** The harmony lands: gold goes out from Atoms along every contour of the mountain, and stays a while. */
function wave(t) {
  const v = t - ATOMS.note; if (v < 0 || v > 5) return;
  gild(t, X0 + ATOMS.pull, ATOMS.depth, FAR, (far) => { const u = v - arrives(far); return u < 0 ? smooth(1 + u / 0.12) * (v > 0 ? 1 : 0) : Math.exp(-u / 0.35) * 0.45 + 0.55 * (1 - ramp(u, 0.4, 3)); });
  // and a little of it in the water, only where the front is
  const r = FAR * (1 - Math.exp(-v / SLOWS)), sea = WATER - up(t) + 3, g = c.createRadialGradient(X0 + ATOMS.pull, ATOMS.depth, 0, X0 + ATOMS.pull, ATOMS.depth, r + 60);
  for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, rgba(GOLD, (0.15 * Math.exp(-v / 0.8) * Math.sin(Math.PI * (i / 24) ** 1.5) ** 2).toFixed(3)));
  c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(0, Math.max(0, sea), 1080, 1920); c.restore();
}
/** Before the note the sea darkens and holds its breath. */
function hush(t) {
  const a = 0.42 * ramp(t, 46.7, 48.1) * (1 - ramp(t, ATOMS.note - 0.001, ATOMS.note + 0.2)); if (a <= 0) return;
  const sea = WATER - up(t) + 3, g = c.createLinearGradient(0, sea, 0, sea + 260); g.addColorStop(0, 'rgba(4,14,28,0)'); g.addColorStop(0.35, `rgba(4,14,28,${a * 0.6})`); g.addColorStop(1, `rgba(4,14,28,${a})`);
  c.save(); c.fillStyle = g; c.fillRect(0, sea, 1080, 1920); c.restore();
}
function answering(t) {
  for (const q of answers) {
    const v = t - ATOMS.note - arrives(q.far); if (v < 0 || v > 2.6) continue;
    const [x, y] = where(q.id, t), b = smooth(v / 0.08) * (1 - v / 2.6) ** 2;
    glow(GOLD, x, y, 96, 0.95 * b); glow(GOLD, x, y, 30, b); if (q.status === 'framing') circle(x, y, 11, '#fff3d6', 4, b * 2); else disc(x, y, 5 + 6 * b, '#fff6e0', b * 2);
  }
}

/* ---------- the island ---------- */
const poleTop = (id, t) => { const [x, y] = where(id, t); return [x, y - ATOMS.pole]; };
/** Atoms: x, y and how bright. */
function atomsAt(t) {
  const [hx, hy] = poleTop('atoms', t);
  if (t < ATOMS.leaves) return [hx, hy];
  if (t < ATOMS.note) return [lerp(hx, string.plucks.at(-1).x(t), ramp(t, 46, 46.5)), lerp(hy + up(t) - 26 * Math.sin(Math.PI * clamp((t - ATOMS.leaves) / 0.5)) ** 2, ATOMS.depth, ramp(t, ATOMS.leaves + 0.12, ATOMS.down))];
  const k = ramp(t, ATOMS.climbs, ATOMS.home); return [lerp(lerp(X0 + ATOMS.pull, X0, ramp(t, 48.8, ATOMS.climbs)), hx, k), lerp(ATOMS.depth, hy, k)];
}
function golden(t) {
  const v = t - ATOMS.note, [x, y] = atomsAt(t), wet = inWater(y, t), rise = ramp(t, ATOMS.climbs, ATOMS.home);
  if (wet > 0) {
    const flash = v < 0 ? 0 : Math.exp(-v / 0.9), lift = v < 0 ? 0.5 : 0.62 + 0.38 * flash;
    const far = v < 0 ? 300 : lerp(430, 320, rise); gild(t, x, y, far, (d) => clamp(1 - d / far) ** 1.4 * wet * (v < 0 ? 0.75 : 0.95));
    glow(GOLD, x, y, far, 0.2 * lift * wet);
    glow(GOLD, x, y, v < 0 ? 105 : lerp(150, 105, rise) + 110 * smooth((v + 0.05) / 0.12) * flash, wet * (v < 0 ? 0.8 : 0.85 + 0.15 * flash));
  }
}
/** Its lamp, over the string: white gold in the water, ink and gold in the air. */
function goldenLamp(t) {
  const [x, y] = atomsAt(t), v = t - ATOMS.note, wet = inWater(y, t), gone = ramp(t, 55.4, 56.2);
  if (wet < 1) warm(x, y, t < ATOMS.home ? 1 : 0.8 + 0.2 * Math.exp(-(t - ATOMS.home) / 0.5), (1 - wet) * (1 - gone));
  disc(x, y, 14 + (v > -0.001 ? 6 * Math.exp(-v / 0.9) : 0), '#fffaf0', wet);
}
/** 0 in the air, 1 in the water: the near shore is a little higher in the frame than the water line behind the mountain. */
const inWater = (y, t) => clamp((y - (WATER - up(t) - 20)) / 22);
/** A lamp of the island: ink and gold on paper. */
function warm(x, y, b, a = 1) {
  c.save(); c.globalAlpha = a; glow(AMBER, x, y, 46 + 40 * b, (0.35 + 0.5 * b) * a, 'multiply'); glow(GOLD, x, y, 34, 0.8 * a, 'source-over');
  disc(x, y, 10 + 1.5 * b, lerpColour([240, 178, 74], [255, 214, 112], b), a); circle(x, y, 10 + 1.5 * b, INK, 2.5, a); c.restore();
}
const lerpColour = (p, q, k) => `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], k))).join()})`;
function island(t) {
  if (t < 42 || t > 56.3) return;
  const order = [...nine].sort((p, q) => where(p.id, 47)[0] - where(q.id, 47)[0]), gone = ramp(t, 55.4, 56.2);
  order.forEach((n, i) => {
    const [x, y] = where(n.id, t), born = 42.5 + i * 0.1, k = ramp(t, born, born + 0.4, (q) => 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2); if (t < born || y < -20) return;
    const top = y - ATOMS.pole * k, a = 1 - gone;
    c.save(); c.globalAlpha = a; c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, top); c.stroke(); c.restore();
    if (n.id === 'atoms') { if (t < ATOMS.leaves) warm(x, top, ramp(t, born + 0.3, born + 0.7) * 0.5 + 0.5 * ramp(t, 45.6, 46.08), smooth((t - born) / 0.2) * a); return; }
    const v = t - n.beat, ring = v < 0 ? 0 : Math.exp(-v / 0.7);
    warm(x, top, Math.min(1.4, (v < 0 ? 0.3 : 0.7) * ramp(t, born + 0.3, born + 0.7) + 0.7 * ring), smooth((t - born) / 0.2) * a);
    if (v >= 0 && v < 1.3) { const o = 1 - Math.exp(-v / 0.32); circle(x, top, 12 + 48 * o, '#c27a16', 3 * (1 - v / 1.3) + 0.6, (1 - v / 1.3) * a); }
  });
}

/* ---------- words ---------- */
const STYLE = {
  hook: { size: 108, lead: 108, y: 912, x: 474, right: true }, left: { size: 62, lead: 72, y: 1000, x: 474, right: true },
  ask: { size: 72, lead: 80, y: 1000, x: 474, right: true }, told: { size: 78, lead: 88, y: 1000, x: 474, right: true },
  sky: { size: 72, lead: 80, y: 306, x: 60, ink: true }, count: { size: 84, lead: 84, y: 1395, x: 60 }, link: { size: 72, lead: 72, y: 1485, x: 60 },
  name: { size: 56, lead: 58, x: 640, italic: true }
};
const kept = new Map();
/** Lines of type, set once and kept. On water they have a soft dark shadow; on the sky they are ink. */
function words(lines, s, y, a, dx = 0) {
  if (a <= 0.003) return;
  const key = `${lines}${s.size}`; let k = kept.get(key);
  if (!k) {
    k = new OffscreenCanvas(1080, Math.ceil(s.size * 1.2 + s.lead * (lines.length - 1) + 120)); const x = k.getContext('2d');
    x.font = s.italic ? `italic 500 ${s.size}px Alegreya` : `500 ${s.size}px "Alegreya Sans"`; x.textAlign = s.right ? 'right' : 'left'; x.fillStyle = s.ink ? INK : FOAM;
    const set = () => lines.forEach((l, i) => x.fillText(l, s.x, 60 + s.size + i * s.lead));
    if (!s.ink) { x.shadowColor = DEEP; x.shadowBlur = 34; set(); set(); x.shadowBlur = 14; set(); x.shadowColor = 'transparent'; } set();
    kept.set(key, k);
  }
  c.save(); c.globalAlpha = a; c.drawImage(k, dx, y - 60 - s.size); c.restore();
}
function type(t, f) {
  for (const [from, to, style, ...lines] of WORDS) if (f >= frameOf(from) && f < frameOf(to)) { const s = STYLE[style]; words(lines, s, s.y, to >= 60 ? 1 : clamp((to - t) / 0.1)); }
  for (const [from, to, id, ...lines] of NAMES) {
    if (f < frameOf(from) || f >= frameOf(to)) continue;
    const y = (id === 'atoms' ? ATOMS.depth : where(id, frameOf(from) / FPS)[1]) - 70 - STYLE.name.lead * (lines.length - 1), k = from === 0 ? 1 : smooth((f - frameOf(from)) / FPS / 0.2);
    words(lines, STYLE.name, id === 'hubble-tension' ? 330 : y, k * clamp((to - t) / 0.3), -10 * (1 - k));
  }
}

window.draw = async (t, f) => {
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const swap = ramp(t, 55.4, 56.2);
  if (swap < 1) c.drawImage(await map(f), 0, 0, 1080, 1920);
  if (swap > 0) { c.globalAlpha = swap; c.drawImage(await end(f), 0, 0, 1080, 1920); c.globalAlpha = 1; }
  if (t > 46 && t < 49) hush(t);
  if (t > 48 && t < 53.5) { wave(t); answering(t); }
  const gold = t > 42 && t < 56.3 && t >= ATOMS.leaves;
  if (gold && t < ATOMS.home) golden(t);                     // its light falls on the slope, behind the string
  drawString(t);
  for (const p of lights) if (t < p.beat + 9) lamp(p, t);
  for (const p of lights) slide(p, t);
  island(t);
  if (gold) goldenLamp(t);
  type(t, f);
};
// For probe.cjs: where every light and the string are on every beat, and when the gold reaches each light at the end.
window.beats = () => string.plucks.map((p) => ({ id: p.id, note: p.pitch, frame: frameOf(p.beat), x: p.x(p.beat), y: p.y, string: X0 + string.off(p.t, p.y), swing: p.hits[0][1], touches: +(p.t - p.meets).toFixed(3) }));
window.answers = () => answers.map((q) => ({ id: q.id, y: where(q.id, ATOMS.note)[1], x: where(q.id, ATOMS.note)[0], t: +(ATOMS.note + arrives(q.far)).toFixed(3) }));
/** The nearest the string ever comes to the words on its left and the names on its right, in pixels: [gap, frame, words]. */
window.clearance = () => {
  const near = (from, to, y0, y1, gap) => { let least = [1e9]; for (let f = frameOf(from) + 1; f < frameOf(to); f++) { const l = string.line(f / FPS); for (let i = 0; i < l.length; i += 2) if (l[i + 1] > y0 && l[i + 1] < y1 && gap(l[i]) < least[0]) least = [Math.round(gap(l[i])), f]; } return least; };
  return [
    ...WORDS.filter((w) => STYLE[w[2]].right && w[0] < 41).map(([from, to, style, ...l]) => { const s = STYLE[style]; return [...near(from, to, s.y - s.size, s.y + s.lead * (l.length - 1) + 12, (x) => x - 2 - s.x), l.join(' ')]; }),
    ...NAMES.filter((n) => n[0] < 41).map(([from, to, id, ...l]) => { const y = id === 'hubble-tension' ? 388 : where(id, frameOf(from) / FPS)[1] - 70; return [...near(from + 0.04, to, y - 58 * l.length, y + 12, (x) => STYLE.name.x - x - 2), l.join(' ')]; })
  ].sort((a, b) => a[0] - b[0]);
};
