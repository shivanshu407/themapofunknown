// Stops at 38. Draws every frame. Filmed by videos/kit/canvas.cjs with --assets on the scratch folder that holds page/ (footage.cjs).
import { clamp, lerp, smooth, ramp, fonts, frames, said, type } from '/videos/kit/kit.js';
import { star, place, X38, TOP, LEFT, RINGS } from './star.js';

const FPS = 30, BAR = 1400, CX = 505;
const c = document.getElementById('film').getContext('2d', { willReadFrequently: true });
let cues, page, look;

window.ready = (async () => {
  // The clock needs lining figures of equal width. The canvas cannot ask for them, the font can.
  const clock = new FontFace('Clock', 'url(/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-500-normal.woff2)', { featureSettings: '"lnum", "tnum"' });
  const title = new FontFace('Title', 'url(/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-800-normal.woff2)', { featureSettings: '"lnum"' });
  document.fonts.add(await clock.load()); document.fonts.add(await title.load()); await fonts(500, 700);
  cues = await (await fetch('cues.json')).json();
  look = await (await fetch('/assets/page/index.json')).json().catch(() => null);
  if (look) page = frames('/assets/page', look.count);
})();

// ---------- the two falls ----------

/** The star seen from far away. It speeds up, then nears 150 px and never gets there. Its own time slows down with it. */
const FAR = (() => {
  const dt = 1 / 240, R = [640], T = [0];
  for (let i = 0; i < 40 / dt; i++) {
    const t = i * dt, s = smooth((t - 6.2) / 2.8), r = R[i];
    R.push(r - dt * (lerp(6.4, 0, s) + s * (r - 150) / 3.2));
    T.push(T[i] + dt * (t < 8 ? 1 : Math.exp(-(t - 8) / 3.2)));
  }
  const at = (a) => (t) => { const x = clamp(t * 240, 0, a.length - 2), i = Math.floor(x); return lerp(a[i], a[i + 1], x - i); };
  return { R: at(R), time: at(T), light: (t) => t < 10 ? 1 : 0.46 + 0.54 * Math.exp(-(t - 10) / 3) };
})();

/** Riding: a real fall from rest with nothing pushing back. It is over at exactly 38. */
function ride(t) {
  const s = 0.35 + 0.65 * clamp((t - 20) / 18); let a = 0, b = Math.PI;
  for (let i = 0; i < 40; i++) { const e = (a + b) / 2; if ((e + Math.sin(e)) / Math.PI < s) a = e; else b = e; }
  return 455 * (1 + Math.cos(a)) / 2;
}

/** The star you are on: a disc, then a fan, then upright lines that close on 0:38 at a steady 53 px a second. */
function near(t) {
  const g = ramp(t, cues.ride_from, cues.ride_full + 0.1), m = ramp(t, ...cues.turn);
  return { g, m, cx: CX, cy: lerp(690, 895, g), R: lerp(FAR.R(cues.ride_from), ride(t), g), xs: lerp(LEFT, X38, clamp((t - 28.3) / 9.7)) };
}

/** Pulses run inwards along the star, one from every tick. now is the time they are carried by. */
const pulses = (now, life, amp) => { const list = []; for (let n = Math.floor(now); n > now - life && n >= -2; n--) list.push({ at: 1.08 - 1.1 * ((now - n) / life), amp }); return list; };

// ---------- pieces of the picture ----------

const black = () => { c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, 1080, 1920); };

/** Where the edge was at each whole second, left behind as a hairline. Far away they crowd, on the way down they spread. */
function wake(t, from, to, shape, own, strength) {
  c.strokeStyle = '#fff'; c.lineWidth = 2.6;
  for (let n = Math.max(from, Math.ceil(t - 6)); n <= Math.min(to, t); n++) {
    const a = strength * ramp(t, n, n + 0.15) * (1 - ramp(t, n + 0.6, n + 6)); if (a < 0.01) continue;
    const g = shape(n), s = own(n); c.globalAlpha = a; c.setLineDash([0.1, 10]); c.lineCap = 'round'; c.beginPath();
    for (let q = 0; q <= 240; q++) { const [x, y] = place(1, q / 240, g, s); if (q) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
  }
  c.setLineDash([]); c.lineCap = 'butt'; c.globalAlpha = 1;
}

function hatch(x0, y0, x1, y1, pitch, width, sweep = 0) {
  c.save(); c.beginPath(); c.rect(x0 + (x1 - x0) * sweep, y0, (x1 - x0) * (1 - sweep), y1 - y0); c.clip();
  c.strokeStyle = '#fff'; c.lineWidth = width; c.beginPath();
  for (let x = x0 - (y1 - y0) - pitch; x < x1 + pitch; x += pitch) { c.moveTo(x, y1 + 2); c.lineTo(x + (y1 - y0) + 4, y0 - 2); }
  c.stroke(); c.restore();
}

/** The player's bar. o: { clock, flash (0 to 1), hatched, alpha } */
function player(t, o = {}) {
  const p = Math.min(t, cues.cut), x = 60 + 890 * p / 60, a = o.alpha ?? 1; if (a <= 0) return;
  c.globalAlpha = a * 0.34; c.fillStyle = '#fff'; c.fillRect(60, BAR - 4, X38 - 60, 8);
  c.globalAlpha = a; c.fillRect(60, BAR - 4, x - 60, 8);
  if (o.hatched !== false) { c.globalAlpha = a * lerp(0.62, 1, o.flash ?? 0); hatch(X38, BAR - 22, 950, BAR + 22, 16.3, lerp(3, 10, o.flash ?? 0)); }
  c.globalAlpha = a; c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(X38, BAR - 22, 950 - X38, 44);
  c.beginPath(); c.arc(x, BAR, 17, 0, 7); c.fillStyle = '#fff'; c.fill();
  if (o.clock !== false) type(c, [`0:${String(Math.floor(p + 1e-6)).padStart(2, '0')} / 1:00`], { x: 60, y: 1482, size: 54, family: 'Clock' });
  c.globalAlpha = 1;
}

const caption = (lines, alpha = 1) => { c.globalAlpha = alpha; type(c, lines, { x: CX, y: 1215, size: 66, lead: 76, weight: 700, align: 'center', line: '#000', width: 16 }); c.globalAlpha = 1; };

/** Lines of the star run thinner behind a caption, so that the words stand clear. Gives the shade for star(), or nothing. */
function behind(t) {
  const now = cues.captions.find(([a, b]) => t >= a - 0.25 && t < b + 0.1); if (!now) return;
  const [a, b, ...lines] = now, k = 0.72 * (a ? ramp(t, a - 0.25, a + 0.05) : 1) * (cues.captions.some((x) => x[0] > a && x[0] - b < 0.4) || b === cues.cut ? 1 : 1 - ramp(t, b - 0.15, b + 0.1));
  c.font = '700 66px "Alegreya Sans"'; const half = Math.max(...lines.map((s) => c.measureText(s).width)) / 2 + 20, foot = 1150 + 76 * lines.length;
  return (x, y) => 1 - k * smooth((y - 1085) / 80) * smooth((foot + 80 - y) / 70) * smooth((half + 50 - Math.abs(x - CX)) / 70);
}

/** You. Black round it, so that it reads on white lines. */
function dot(x, y, size) { if (size <= 0.01) return; c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, 25 * size, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 17 * size, 0, 7); c.fill(); }

/** Where you are along your line. You swerve from 28.6 and come to rest at mid height just before the end. */
const steer = (t) => lerp(0.32, 0.5, ramp(t, 30, 31.9)) - lerp(lerp(0.27, 0.1, ramp(t, 30.2, 31.9)), 0, ramp(t, 36.6, 37.66)) * ramp(t, 28.55, 29.3) * Math.sin(2.4 * (t - 28.6));

/** Three times you signal, up and down. Every signal goes right, meets the last line and is gone. Returns how the line is struck. */
function signals(t) {
  const hits = [];
  for (const s of cues.signals) {
    const x0 = lerp(LEFT, X38, (s - 28.3) / 9.7), y0 = place(1, steer(s), near(s), s)[1], run = 180 * (t - s), end = X38 - x0; if (run <= 0) continue;
    for (const up of [-1, 1]) {
      const head = Math.min(run, end), tail = Math.max(run - 40, 0);
      if (tail < end) for (const [w, col] of [[19, '#000'], [7, '#fff']]) {
        c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0 + tail, y0 + up * tail); c.lineTo(x0 + head, y0 + up * head); c.stroke(); c.lineCap = 'butt';
      }
      const since = (run - end) / 180; if (since > 0 && since < 0.5) hits.push([y0 + up * end, Math.exp(-since * 9)]);
    }
  }
  return hits;
}

/** The end: one straight line on the 0:38 mark. It grows out of the middle of the star. */
function last(m, hits) {
  if (m <= 0.02) return;
  const x = lerp(CX, X38, m), a = lerp(895, TOP, m), b = lerp(895, BAR - 22, m); c.fillStyle = '#fff'; c.fillRect(x - 2.5, a, 5, b - a);
  for (const [y, k] of hits) { c.beginPath(); c.moveTo(x - 2, y - 46); c.quadraticCurveTo(x - 2 - 13 * k, y, x - 2, y + 46); c.lineTo(x + 2, y + 46); c.quadraticCurveTo(x + 2 + 13 * k, y, x + 2, y - 46); c.fill(); }
}

// ---------- 0:00 to 0:38 ----------

function fall(t) {
  const { ride_from: go, turn } = cues, own = FAR.time(t);
  if (t < go) {
    const g = { cx: CX, cy: 690, R: FAR.R(t), m: 0, xs: LEFT };
    wake(t, 6, 18, (n) => ({ ...g, R: FAR.R(n) }), FAR.time, 0.8 * FAR.light(t));
    star(c, g, { time: own, alpha: FAR.light(t), beats: pulses(own, 1.7, 0.34), shade: behind(t) });
  } else {
    const g = near(t), k = g.g, r = FAR.R(t), at = ramp(t, go, 20);
    // the far star, still falling, still fading, small in the corner
    wake(t, 6, 18, (n) => ({ cx: CX, cy: 690, R: FAR.R(n), m: 0, xs: LEFT }), FAR.time, 0.8 * FAR.light(t) * (1 - ramp(t, go, go + 0.5)));
    star(c, { cx: lerp(CX, 150, at), cy: lerp(690, 345, at), R: lerp(r, 50 * r / FAR.R(20), at), m: 0, xs: LEFT }, { time: own, alpha: FAR.light(go) * lerp(1.7, 0.95, ramp(t, 20, 38, (x) => 1 - Math.exp(-2.2 * x))) });
    // the one you ride
    const life = own + (t - go);
    if (g.m === 0) { c.fillStyle = '#000'; c.beginPath(); c.arc(g.cx, g.cy, g.R * 1.03, 0, 7); c.fill(); }
    wake(t, 21, 25, near, (n) => FAR.time(go) + n - go, 0.85 * (1 - ramp(t, turn[0], turn[0] + 0.6)));
    if (g.m === 1) wake(t, 29, 37, near, (n) => FAR.time(go) + n - go, 0.75);
    star(c, g, { time: life, alpha: lerp(FAR.light(go), 1, ramp(t, go, go + 0.6)), beats: pulses(t, 1.5, 0.36 * ramp(t, go, 20)), shade: behind(t) });
    last(g.m, signals(t));
    const [x, y] = place(1, steer(t), g, life); dot(x, y, ramp(t, 19.35, 19.75, (v) => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2));
    const [a, b] = cues.labels; if (t >= a && t < b) { c.globalAlpha = ramp(t, a, a + 0.2); type(c, ['from far away', 'in the simplest case'], { x: 250, y: 330, lead: 68, size: 54 }); c.globalAlpha = 1; }
  }
  const [a, b] = cues.names; if (t >= a && t < b) { c.globalAlpha = ramp(t, a, a + 0.2) * (1 - ramp(t, b - 0.2, b)); type(c, ['Oppenheimer and Snyder'], { x: CX, y: 320, size: 54, align: 'center', line: '#000', width: 16 }); c.globalAlpha = 1; }
  player(t, { flash: ramp(t, cues.thirty_eight, cues.thirty_eight + 0.12) * (1 - ramp(t, cues.thirty_eight + 0.5, cues.thirty_eight + 1.3)) });
  caption(said(cues.captions, t));
}

// ---------- 0:40 to 1:00, the site ----------

async function site(frame) {
  const list = look.frames[frame - look.first];
  for (let i = 0; i < list.length; i++) { c.globalAlpha = 1 / (i + 1); c.drawImage(await page(list[i]), 0, 0, 1080, 1920); }
  c.globalAlpha = 1;
}

function plate(t) {
  const lines = said(cues.plates, t), [a, b] = [cues.plates[0][0], cues.plates.at(-1)[1]]; if (t < a || t >= b) return;
  c.fillStyle = '#071b31'; c.fillRect(0, 1330, 1080, 160); c.fillStyle = 'rgba(234, 246, 245, 0.3)'; c.fillRect(0, 1328, 1080, 2); c.fillRect(0, 1490, 1080, 2);
  type(c, lines, { x: CX, y: lines?.length > 1 ? 1396 : 1430, size: 62, lead: 66, weight: 700, align: 'center', fill: '#eaf6f5' });
}

async function shutters(t, frame) {
  await site(frame);
  const k = ramp(t, cues.black_to, cues.band_still - 1 / FPS, (x) => x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2), mix = (a) => Math.round(a * k);
  const words = ramp(t, cues.band_still - 1 / FPS, cues.band_still + 8 / FPS);
  if (words < 1) {
    c.globalAlpha = 1 - words; c.fillStyle = `rgb(${mix(16)}, ${mix(33)}, ${mix(43)})`;
    const top = lerp(0, 760, k), foot = lerp(1920, 1026, k); if (words > 0) c.fillRect(0, 768, 1080, 250); else c.fillRect(0, top, 1080, foot - top);
    c.globalAlpha = 1;
  }
  player(cues.cut, { alpha: 1 - ramp(t, cues.black_to, cues.black_to + 0.4, (x) => x) });
}

/** The hatched end of the bar, the missing 22 seconds, flies up and lands on the empty box. */
function missing(t) {
  const k = ramp(t, cues.lift, cues.land, (x) => 1 - (1 - x) ** 3.4), gone = ramp(t, cues.land, cues.land + 0.4); if (gone >= 1) return;
  const [a, b, d, e] = look.field, x0 = lerp(X38, a, k), y0 = lerp(BAR - 22, b, k), x1 = lerp(950, d, k), y1 = lerp(BAR + 22, e, k);
  if (k > 0 && k < 1) { c.fillStyle = `rgba(0, 0, 0, ${0.7 * (1 - k)})`; c.fillRect(x0, y0, x1 - x0, y1 - y0); }
  c.globalAlpha = lerp(0.62, 0.9, k); hatch(x0, y0, x1, y1, lerp(16.3, 60, k), lerp(3, 11, k), gone); c.globalAlpha = 1;
  if (k > 0 && k < 1) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(x0, y0, x1 - x0, y1 - y0); }
}

window.draw = async (t, frame) => {
  t = frame / FPS; black();
  if (window.cover) { cues.captions = []; cues.labels = [0, 0]; fall(t); c.fillStyle = '#000'; c.fillRect(0, 0, 1080, 440); return type(c, ['stops at 0:38'], { x: CX, y: 400, size: 150, align: 'center', family: 'Title' }); }
  if (t < cues.cut) return fall(t);                       // frame 1139 is the last with a star in it
  if (t < cues.black_to) return player(cues.cut);         // frames 1140 to 1199: nothing
  if (t < 42.7) return shutters(t, frame);
  await site(frame);
  if (t < cues.box) {
    if (t >= cues.underline) { const [a, b, y] = look.link; c.fillStyle = '#ff8abb'; c.fillRect(a, y - 37, (b - a) * ramp(t, cues.underline, cues.underline + 0.7), 6); }
    return plate(t);
  }
  c.fillStyle = '#000'; c.fillRect(0, 1090, 1080, 830);
  player(cues.cut, { clock: false, hatched: false });
  missing(t);
  if (t >= cues.cursor && (t - cues.cursor) % 1 < 0.5 - 1e-6) { c.fillStyle = '#eaf6f5'; c.fillRect(84, 552, 4, 62); }
  const [a, b, line] = cues.last_caption; if (t >= a && t < b) caption([line]);
  if (t >= cues.lift) { c.globalAlpha = ramp(t, cues.lift, cues.lift + 0.3); type(c, ['themapofunknown.vercel.app'], { x: 60, y: 1490, size: 60 }); c.globalAlpha = 1; }
};
