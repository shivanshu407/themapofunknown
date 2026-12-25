// "Say Stop", drawn one frame at a time. All times come from cues.json; all shapes from art.js; site frames from footage.cjs.
import { clamp, lerp, smooth, ramp, frames, said, type } from '/videos/kit/kit.js';
import * as art from './art.js';
const { INK, DARK, CREAM, LIT, BRASS, NAVY, TAU, canvas } = art;

const film = document.getElementById('film'), out = film.getContext('2d');
const W = 1080, H = 1920, MID = 505; // the middle of the part that apps leave free
let cues, first; const site = {};

window.ready = (async () => {
  cues = await (await fetch('./cues.json')).json();
  const face = (w) => new FontFace('Alegreya Sans', `url(/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-${w}-normal.woff2)`, { weight: String(w), featureSettings: '"lnum"' }).load().then((f) => document.fonts.add(f));
  await Promise.all([500, 700, 800].map(face));
  for (const [name, a, b] of [['lights', cues.sea, cues['bee page']], ['bee', cues['bee page'], cues['machine page']], ['machine', cues['machine page'], cues.lift.home[0]]]) site[name] = { from: a, get: frames(`/assets/site/${name}`, Math.ceil((b - a) * 30) + 2) };
  const cv = canvas(W, H), k = cv.getContext('2d'); k.imageSmoothingQuality = 'high'; opening(k, 0); first = cv; // frame one, which is also the last
})();
const footage = (name, t) => site[name].get(Math.floor((t - site[name].from) * cues.fps + 1e-4));
const softer = (t) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };

/* ================= the building ================= */
const FAR = 0.265, NEAR = 1.25, STEP = 177, PITCH = 1700; // scale of a room in frame one and at a stop, and pixels from floor to floor in each

/** Where the camera is. z: 0 all of the shaft, 1 at a stop. floor: the room it closes in on. The rooms draw apart as it comes near. */
function camera(z, floor) {
  const s = FAR * (NEAR / FAR) ** z, q = (s - FAR) / (NEAR - FAR);
  return { z, s, floor, X: lerp(378, -95, q), Y: lerp(440 + STEP * floor, 400, q), pitch: (STEP / FAR) * s * (PITCH / (STEP / FAR * NEAR)) ** (z ** 1.6), r: s / FAR };
}

let spillPicture, vignettePicture, world;
/** Lamplight from a room on the bricks round it. */
function spill(c, X, Y, s, a) {
  if (!spillPicture) { spillPicture = canvas(740, 580); const k = spillPicture.getContext('2d'); k.filter = 'blur(38px)'; k.fillStyle = '#ffc978'; k.fillRect(118, 118, 504, 344); }
  c.save(); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = a; c.drawImage(spillPicture, X - 260 * s, Y - 260 * s, 1480 * s, 1160 * s); c.restore();
}
function vignette(c, a) {
  if (!vignettePicture) {
    vignettePicture = canvas(W / 2, H / 2); const k = vignettePicture.getContext('2d'); k.scale(0.5, 0.5);
    // the shade swells towards each edge on a curve, so that no line shows where it begins
    const edge = (x, y, deep, reach, power) => { const g = k.createLinearGradient(...x, ...y); for (let i = 0; i <= 12; i++) g.addColorStop(reach * i / 12, `rgba(24,5,3,${(deep * (1 - i / 12) ** power).toFixed(4)})`); k.fillStyle = g; k.fillRect(0, 0, W, H); };
    edge([0, 0], [0, H], 0.5, 0.225, 1.7); edge([0, H], [0, 0], 0.76, 0.225, 1.5); edge([0, 0], [W, 0], 0.22, 0.3, 2.2); edge([W, 0], [0, 0], 0.22, 0.3, 2.2);
  }
  if (a > 0) { c.save(); c.globalAlpha = a; c.drawImage(vignettePicture, 0, 0, W, H); c.restore(); }
}

/**
 * The wall and the rooms.  v: a camera.  pos: the floor the camera is level with, in floors.  shift: pixels added to everything on the wall.
 * inside(k): what is in room k, as options for art.room.  dim: 0 to 1, how far the lamplight has left the bricks.  wide: draw past the edges, for a camera that turns.
 */
function wall(c, v, { t = 0, pos = v.floor, shift = 0, inside, dim = 0, drop = 0, ropeTo, wide = 0, lamp = 1, top = 0, height = H }) {
  const y0 = v.Y + shift - pos * PITCH * v.s / NEAR, m = wide;
  art.bricks(c, v.s / NEAR, v.X + 95 * v.s / NEAR, y0, W + 2 * m, height + 2 * m, -m, top - m);
  if (dim > 0) { c.fillStyle = `rgba(22,6,4,${0.62 * dim})`; c.fillRect(-m, top - m, W + 2 * m, height + 2 * m); }
  const rooms = Array.from({ length: 6 }, (_, k) => ({ k, y: v.Y + shift + (k - pos) * v.pitch, o: inside(k) })).filter((r) => r.o && r.y + 700 * v.s > top - m && r.y - 60 * v.s < top + height + m);
  for (const r of rooms) if ((r.o.lit ?? 1) > 0) spill(c, v.X, r.y, v.s, 0.85 * (r.o.lit ?? 1) * (r.o.spill ?? 1) * lamp);
  if (v.z < 0.75) {
    c.save(); c.translate(v.X - 378 * v.r, v.Y - (440 + STEP * v.floor) * v.r); c.scale(v.r, v.r); art.works(c, { turn: (drop + v.floor * STEP) / 82, weight: 1330 - v.floor * STEP - drop });
    art.rope(c, MID, 112, ropeTo, 4.4); c.restore();
  } else if (ropeTo) art.rope(c, v.X + 480 * v.s, -10, v.Y - 50, lerp(4.4 * v.r, 9, ramp(v.z, 0.75, 1)));
  for (const r of rooms) art.room(c, v.X, r.y, v.s, { t, ...r.o });
}

/** The wall smeared up and down by v pixels a frame, as a shutter open for half the frame would see it. Nothing is smeared sideways. */
function smeared(c, v, o, speed) {
  const reach = Math.abs(speed) * 0.5, n = clamp(Math.ceil(reach / 3.5), 1, 34);
  if (n < 2) return wall(c, v, o);
  const M = 160, cv = world ??= canvas(W, H + 2 * M), k = cv.getContext('2d'); k.imageSmoothingQuality = 'high'; k.setTransform(1, 0, 0, 1, 0, M); wall(k, v, { ...o, top: -M, height: H + 2 * M });
  c.save(); for (let i = 0; i < n; i++) { c.globalAlpha = 1 / (i + 1); c.drawImage(cv, 0, -M + reach * ((i + 0.5) / n - 0.5)); } c.restore();
}

/* ================= how the lift moves ================= */
const BITE = 310, RING = 0.38, FADE = 0.12; // the brake takes hold at 310 px a second and the rope rings after it
/** Distance and speed along a move of D pixels in T seconds: a slow pull away, a long run, a slow arrival that still has some way on. */
const glide = (() => {
  const kept = new Map();
  return (D, T, u) => {
    const key = D + ' ' + T; if (!kept.has(key)) { const n = 240, bump = [], rest = []; let a = 0, b = 0; for (let i = 0; i <= n; i++) { const x = i / n; a += x ** 2.1 * (1 - x) ** 1.8; b += smooth(x * 1.6); bump.push(a); rest.push(b); } const e = BITE * T / D / n, k = (1 - rest[n] * e) / bump[n]; kept.set(key, bump.map((x, i) => x * k + rest[i] * e)); }
    const s = kept.get(key), x = clamp(u) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(x)); return lerp(s[i], s[i + 1], x - i);
  };
})();
/** After a stop the lift sinks past its floor and swings back. Pixels, downwards. */
const ring = (u) => u <= 0 ? 0 : BITE * RING / TAU * Math.exp(-u / FADE) * Math.sin(TAU * u / RING);

/** Floor, the shift of the wall and of the brass, and the speed of the wall in pixels a frame. */
function riding(t) {
  const place = (t) => { let pos = 0, sink = 0; for (const [a, b, from, to] of cues.lift.moves) { if (t >= a) { pos = from + (to - from) * glide(PITCH, b - a, (t - a) / (b - a)); if (t > b) { pos = to; sink = ring(t - b); } } } return { pos, sink }; };
  const { pos, sink } = place(t), d = 1 / 60, ahead = place(t + d), back = place(t - d), at = (p) => p.pos * PITCH + p.sink * 0.55;
  const speed = at(ahead) - at(back), pull = clamp(speed / 160);
  return { pos, shift: -0.55 * sink, jolt: 0.75 * sink + 9 * pull + (pull > 0.25 ? 1.1 * Math.sin(t * 173) * pull : 0), speed: -speed };
}
/** The way home: up, past nothing but brick, to the first floor. */
function homeward(t) {
  const [a, b] = cues.lift.home, D = 1950, at = (t) => { const u = clamp((t - a) / (b - a)); return -D * (1 - u) ** 1.9; }, sink = ring((t - b) * 0.9), d = 1 / 60;
  return { shift: at(t) + 0.55 * sink, jolt: -0.6 * sink - 8 * clamp((b - t) * 4), speed: at(t + d) - at(t - d) };
}

/* ================= what is in the rooms ================= */
const breath = (t) => Math.sin(t * 2.4);
function rocking(t) { const k = cues.bowl; if (t < k[0]) return 0; for (let i = 0; i < k.length - 1; i++) if (t < k[i + 1]) return (i % 2 ? -1 : 1) * 0.15 * 0.72 ** i * Math.sin(Math.PI * (t - k[i]) / (k[i + 1] - k[i])); return 0; }
function falling(t) {
  const [a, b] = cues.feather, u = clamp((t - a) / (b - a)), w = 4 * Math.PI * u, wide = 165 * (1 - 0.55 * u), rest = smooth((u - 0.86) / 0.14), after = Math.max(0, t - b);
  return { x: 470 + wide * Math.cos(w), y: lerp(70, 507, u) + 34 * (1 - 0.6 * u) * Math.sin(w) ** 2, turn: -0.02 - 0.62 * (1 - 0.35 * u) * Math.cos(w + 0.35) * (1 - rest) + 0.05 * Math.exp(-after / 0.12) * Math.sin(after * 26) };
}
function rolling(t) {
  let x = cues.rolls[0][2]; const go = (u) => { u = clamp(u); return u < 0.22 ? 1.0 * (u / 0.22) ** 2 * 0.2 : 0.2 + 0.8 * (1 - (1 - (u - 0.22) / 0.78) ** 2.27); };
  for (const [a, b, from, to] of cues.rolls) if (t >= a) x = lerp(from, to, go((t - a) / (b - a)));
  const [a, b, from, to] = cues.nudge; return { x, third: t < a ? from : lerp(from, to, 1 - (1 - clamp((t - a) / (b - a))) ** 2.4) };
}
function counted(t) { const k = cues.tally; return t < k.from ? 0 : Math.min(k.count, k.count * ((t - k.from) / (k.to - k.from)) ** k.power); }
function opened(t) {
  const { jerk, pulls } = cues.shutter; let h = t >= jerk ? 0.022 * Math.sin(Math.PI * clamp((t - jerk) / 0.1)) : 0;
  pulls.forEach(([a, to], i) => { if (t < a) return; const from = i ? pulls[i - 1][1] : 0, u = clamp((t - a) / 0.19); h = lerp(from - (i ? 0.018 : 0), to, 1 - (1 - u) ** 2.6); if (i < pulls.length - 1) h -= 0.018 * ramp(t, a + 0.19, a + 0.27); });
  return h;
}
const scrapesAt = (t) => cues.tank.scrapes.map((a) => t - a);

/** Before the ride: every room as it is in frame one, moving a little. */
const waiting = (t) => (k) => [
  { draw: (c) => art.chair(c, { breath: breath(t) }) },
  { draw: (c) => art.bowl(c, { tilt: 0.15 * Math.cos(t * 5.4) }) },
  { draw: (c) => art.feather(c, { x: 505 - 40 * Math.sin(t * 1.5), y: 318 + 26 * t, turn: -0.42 + 0.3 * Math.sin(t * 1.5) }) },
  { draw: (c) => art.tank(c, { t }) },
  { draw: (c) => art.balls(c, { count: 117, x: 420 + 110 * smooth(t / 2) }) },
  { lit: 0, draw: (c) => art.shutter(c, 0) }
][k];
/** During the ride. */
const riders = (t) => (k) => [
  { draw: (c) => art.chair(c, { breath: breath(t) }) },
  { draw: (c) => art.bowl(c, { tilt: rocking(t) }) },
  { draw: (c) => art.feather(c, falling(t)) },
  { draw: (c) => art.tank(c, { t, glint: (t - cues.tank.glint[0]) / (cues.tank.glint[1] - cues.tank.glint[0]), scrapes: scrapesAt(t), label: ramp(t, cues.tank.label[0], cues.tank.label[0] + 0.2) * (1 - ramp(t, cues.tank.label[1] - 0.15, cues.tank.label[1])) }) },
  { draw: (c) => art.balls(c, { count: counted(t), ...rolling(t) }) },
  { lit: 0, draw: (c) => art.shutter(c, opened(t)) }
][k];
/** After it: everything has come to rest. lit(k): how brightly each lamp burns. */
const settled = (t, lit) => (k) => {
  const l = lit(k), veil = (c) => { if (l < 1) { c.fillStyle = `rgba(20,7,5,${0.86 * (1 - l)})`; c.fillRect(0, 0, 960, 640); } };
  return { lit: l, draw: (c) => { [() => art.chair(c, { breath: breath(t) * l }), () => art.bowl(c), () => art.feather(c, falling(99)), () => art.tank(c, { t, scrapes: [99, 99, 99] }), () => art.balls(c, { ...rolling(44) }), () => {}][k](); if (k < 5) veil(c); } };
};

/* ================= words ================= */
const appear = (list, t) => { const on = list.find(([a, b]) => t >= a - 1e-6 && t < b); return on ? Math.min(ramp(t, on[0] - 0.034, on[0] + 0.07), 1 - ramp(t, on[1] - 0.07, on[1])) : 0; };
function caption(c, list, t, o = {}) {
  const lines = said(list, t); if (!lines) return;
  c.save(); c.globalAlpha = appear(list, t); type(c, lines, { x: MID, y: 1320, size: 66, lead: 78, weight: 700, fill: CREAM, line: DARK, width: 16, align: 'center', ...o }); c.restore();
}
const words = (c, s, x, y, size, o = {}) => type(c, [s], { x, y, size, weight: 700, fill: CREAM, align: 'center', ...o });

/** The dark band of frame one, which folds itself into the small plate. */
function sign(c, t, sway = 0) {
  const [a, b, end] = cues.plate; if (t >= end) return; const m = ramp(t, a, b, softer), stay = 1 - ramp(t, end - 0.14, end), x = lerp(-10, 330, m), y = lerp(214, 256, m), w = lerp(1100, 350, m), h = lerp(186, 84, m);
  c.save(); c.globalAlpha = stay; c.translate(MID, 150); c.rotate(sway); c.translate(-MID, -150);
  c.fillStyle = 'rgba(24,5,3,.4)'; c.beginPath(); c.roundRect(x, y + 7, w, h, 12 * m); c.fill();
  c.fillStyle = DARK; c.beginPath(); c.roundRect(x, y, w, h, 12 * m); c.fill();
  const edge = c.createLinearGradient(0, y, 0, y + h); edge.addColorStop(0, '#ffe594'); edge.addColorStop(0.4, BRASS); edge.addColorStop(1, '#a96d1e');
  if (m < 1) { c.globalAlpha = 1 - m; c.fillStyle = edge; c.fillRect(x, y + 7, w, 3); c.fillRect(x, y + h - 10, w, 3); }
  if (m > 0) { c.globalAlpha = m * stay; c.strokeStyle = edge; c.lineWidth = 3; c.beginPath(); c.roundRect(x + 6, y + 6, w - 12, h - 12, 7); c.stroke(); for (const sx of [x + 24, x + w - 24]) { c.fillStyle = BRASS; c.beginPath(); c.arc(sx, y + h / 2, 5, 0, TAU); c.fill(); c.fillStyle = '#7a4a12'; c.fillRect(sx - 4, y + h / 2 - 1, 8, 2); } }
  c.globalAlpha = stay; words(c, 'SAY STOP', MID, lerp(318, 319, m), lerp(104, 62, m), { weight: 800 });
  c.globalAlpha = 1 - ramp(t, a - 0.02, a + 0.14); if (c.globalAlpha > 0) words(c, 'when nobody’s home.', MID, 374, 62, { weight: 500 });
  c.restore();
}

/** The words that type themselves on the last wall, in time with the voice. */
function typed(c, t) {
  if (t < cues.shutter.open - 0.1 || t > 35) return; let text = '';
  for (const { clear: [a, b], words } of cues.typed) {
    if (t >= b) { text = ''; continue; } if (t < words[0][1]) break; text = '';
    for (const [w, from, to] of words) text += w.slice(0, Math.ceil(w.length * clamp((t - from) / (to - from))));
    if (t >= a) text = text.slice(0, Math.floor(text.length * (1 - clamp((t - a) / (b - a)))));
    break;
  }
  const lines = text.split('\n'), still = !cues.typed.some(({ clear: [, b], words }) => t > words[0][1] && t < b && (t < words.at(-1)[2] || t > b - 0.45)), on = still ? (t - cues.shutter.open) % 1 < 0.55 : true, gone = 1 - ramp(t, 34.92, 35);
  c.save(); c.font = '500 62px "Alegreya Sans"'; const last = lines.length - 1, x = 150 + c.measureText(lines[last]).width + (text ? 7 : 0), y = 690 + 84 * last;
  const warm = ramp(t, 27.9, 28.8) * (1 - ramp(t, 34.5, 34.95)); if (warm > 0) art.glow(c, 420, 760, 560, [0, `rgba(255,206,140,${0.1 * warm})`], [0.5, `rgba(255,206,140,${0.04 * warm})`], [1, 'rgba(255,206,140,0)']);
  type(c, lines, { x: 150, y: 690, size: 62, lead: 84, fill: CREAM, glow: ['rgba(255,214,150,.35)', 22] });
  if (on && gone > 0) { c.globalAlpha = gone; c.shadowColor = 'rgba(255,214,150,.6)'; c.shadowBlur = 20; c.fillStyle = CREAM; c.fillRect(x, y - 47, 6, 60); }
  c.restore();
}

/** Needle, 0 to 1. */
function needle(t) {
  const { one, seventy: [a] } = cues.dial; let p = 0;
  if (t >= one) { const u = t - one; p = 0.01 * (1 - Math.exp(-u / 0.05)) + 0.024 * Math.exp(-u / 0.13) * Math.sin(TAU * u / 0.24); }
  if (t >= a) { const u = t - a, w = 4.6, z = 0.745, d = w * Math.sqrt(1 - z * z); p = 0.01 + 0.69 * (1 - Math.exp(-z * w * u) * (Math.cos(d * u) + z * w / d * Math.sin(d * u))); }
  return Math.max(0, p);
}
function survey(c, t) {
  const k = cues.dial, alpha = 1 - ramp(t, k.gone[0], k.gone[1]); if (t < k.draw[0] || alpha <= 0) return; const p = needle(t), late = t >= k.seventy[0] + 0.04;
  art.dial(c, { drawn: clamp((t - k.draw[0]) / (k.draw[1] - k.draw[0])), p, alpha });
  c.save(); const put = (from, ...a) => { c.globalAlpha = alpha * ramp(t, from, from + 0.15); if (c.globalAlpha > 0) words(c, ...a); };
  put(k.researchers, '582 researchers', MID, 470, 60, { weight: 500 }); put(k.middle, 'middle estimate', MID, 1186, 60, { weight: 500 });
  put(k.number, `${clamp(Math.round(p * 100), 1, 70)}%`, MID, 1040, 150, { weight: 800 }); put(late ? k.seventy[0] + 0.04 : k.number + 0.1, late ? 'by 2100' : 'in 2024', MID, 1114, 60, { weight: 500 });
  c.restore();
}

/* ================= shots ================= */
/** 0 to 2.3 s: all of the shaft, then into the first room. */
function opening(c, t) {
  const z = ramp(t, cues.push[0], cues.push[1], (x) => lerp(smooth(x), softer(x), 0.4)), v = camera(z, 0), u = t / cues.lift.land, drop = u < 1 ? -19 * (1 - u * u) : ring(t - cues.lift.land) * 0.4;
  wall(c, v, { t, inside: waiting(t), drop, ropeTo: 418 + drop });
  vignette(c, 1); art.lift(c, v.X, v.Y + drop * v.r ** 0.5, 960 * v.s, 640 * v.s, z, 0); sign(c, t);
}

/** While the question is asked, the camera comes in on the dark room, too slowly to notice. */
function creep(c, t) { const k = 1 + 0.05 * ramp(t, 34.95, 45.3, (x) => x < 0.5 ? smooth(x) : lerp(x, smooth(x), 0.4)) * (1 - ramp(t, 45, 45.9)); if (k !== 1) { c.translate(MID, 800); c.scale(k, k); c.translate(-MID, -800); } }

/** 2.3 to 45 s: at the stops, and between them. */
function ride(c, t) {
  const v = camera(1, 0), m = riding(t), dim = ramp(t, cues.shutter.pulls[0][0], cues.shutter.open);
  c.save(); creep(c, t);
  smeared(c, v, { t, pos: m.pos, shift: m.shift, inside: riders(t), dim }, m.speed);
  const calm = cues.lift.moves.reduce((s, [a, b]) => s + (t > a ? Math.exp(-(t - a) / 0.25) * Math.sin((t - a) * 19) * 0.6 : 0) + (t > b ? Math.exp(-(t - b) / 0.32) * Math.sin((t - b) * 17) : 0), 0);
  art.rope(c, MID, -10, 340 + m.jolt, 9, 5 * calm); vignette(c, 1); art.lift(c, -95, 400 + m.jolt, 1200, 800, 1, m.pos);
  typed(c, t); survey(c, t); sign(c, t, 0.011 * calm); c.restore(); caption(c, cues.captions, t);
}

/** 45 to 51 s: out again; the lights go; the last two windows come loose. */
const flicker = (t) => { const u = t - cues.lampOn; return u < 0 ? 0 : u < 0.067 ? 0.5 : u < 0.1 ? 0.34 : lerp(0.6, 1, smooth((u - 0.1) / 0.12)); };
const PATHS = { machine: [[505, 1410], [960, 1500], [1130, 700], [621, 330]], bee: [[505, 1233], [560, 1250], [455, 1330], [442, 1425]] }, SIZE = { machine: 6.6, bee: 12.5 };
function leaving(c, t) {
  const z = 1 - ramp(t, cues.pull[0], cues.pull[1], (x) => lerp(smooth(x), softer(x), 0.5)), v = camera(z, 5), night = ramp(t, 48.2, 49.3), loose = (k) => t >= cues.loose[k === 5 ? 'machine' : 'bee'][0];
  const lit = (k) => k < 4 ? 1 - ramp(t, cues.dark[k], cues.dark[k] + 0.12) : k === 5 ? flicker(t) : 1;
  if (night < 1) {
    c.save(); creep(c, t); wall(c, v, { t, inside: settled(t, (k) => k > 3 && loose(k) ? 0 : lit(k)), dim: 1 - ramp(t, cues.lampOn, cues.lampOn + 0.9), ropeTo: 1303 });
    vignette(c, 1); art.lift(c, v.X, v.Y, 960 * v.s, 640 * v.s, z, 5); survey(c, t); c.restore();
  }
  if (night > 0) { c.fillStyle = NAVY; c.globalAlpha = night; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  if (night > 0) for (const [k, name] of [[4, 'bee'], [5, 'machine']]) windowLight(c, t, k, name);
  if (said(cues.captionsHigh, t)) { // the rooms run past behind these words, so the wall is darker there
    const a = 0.62 * appear(cues.captionsHigh, t), g = c.createLinearGradient(0, 170, 0, 470); [0, 0.3, 0.62, 1].forEach((x, i) => g.addColorStop(x, `rgba(30,7,4,${[0, a, a, 0][i]})`)); c.fillStyle = g; c.fillRect(0, 170, W, 300);
  }
  caption(c, cues.captionsHigh, t, { y: 300 });
}
function windowLight(c, t, k, name, alpha = 1) {
  const [a, b] = cues.loose[name], u = clamp((t - a) / (b - a)), e = lerp(smooth(u), softer(u), 0.35), [p0, p1, p2, p3] = PATHS[name], i = 1 - e;
  const at = (n) => i ** 3 * p0[n] + 3 * i * i * e * p1[n] + 3 * i * e * e * p2[n] + e ** 3 * p3[n], x = at(0), y = at(1), g = ramp(u, 0, 0.9, (q) => q ** 0.8), r = SIZE[name];
  const hh = 84.8 * (r / 84.8) ** g, hw = hh * lerp(1.5, 1, ramp(u, 0, 0.5)), corner = Math.min(hw, hh) * ramp(u, 0, 0.4), plain = ramp(t, a - 0.12, a + 0.3), cool = ramp(e, 0.55, 1), mix = (A, B) => A.map((q, n) => Math.round(lerp(q, B[n], cool))), col = mix([255, 223, 158], [226, 255, 246]), land = Math.exp(-Math.max(0, t - b) / 0.22) * (t >= b ? 1 : 0);
  c.save(); c.globalAlpha = alpha;
  const R = hw * 1.6 + 60 + 70 * land, power = ramp(u, 0, 0.3) * (0.5 + 0.35 * land); // light falls away without a visible edge
  if (power > 0) art.glow(c, x, y, R, ...Array.from({ length: 13 }, (_, n) => [n / 12, `rgba(${col},${(power * (1 - n / 12) ** 2.6).toFixed(4)})`]));
  c.beginPath(); c.roundRect(x - hw, y - hh, 2 * hw, 2 * hh, corner); c.clip();
  if (plain < 1) { const s = hw / 480; art.room(c, x - hw, y - hh, s, { t, ...settled(t, () => 1)(k) }); }
  c.globalAlpha = alpha * plain; c.fillStyle = `rgb(${col})`; c.fillRect(x - hw - 1, y - hh - 1, 2 * hw + 2, 2 * hh + 2);
  c.restore();
}

/** 50.4 to 56.3 s: the sea comes up round the two lights, which do not move. */
let veil;
async function sea(c, t) {
  const up = ramp(t, cues.sea, cues.sea + 0.75), picture = await footage('lights', t);
  if (up < 1) {
    leaving(c, t); veil ??= canvas(W, H); const k = veil.getContext('2d'); k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, W, H);
    for (const n of ['bee', 'machine']) { const [x, y] = PATHS[n][3], R = lerp(120, 2400, up ** 1.5); art.glow(k, x, y, R, [0, `rgba(0,0,0,${ramp(up, 0, 0.7)})`], [0.35, `rgba(0,0,0,${ramp(up, 0.05, 0.85)})`], [1, `rgba(0,0,0,${ramp(up, 0.7, 1)})`]); }
    k.globalCompositeOperation = 'source-in'; k.drawImage(picture, 0, 0, W, H); c.drawImage(veil, 0, 0);
    const own = 1 - ramp(up, 0.45, 1); for (const [n, k] of [['bee', 4], ['machine', 5]]) windowLight(c, t, k, n, own);
  } else c.drawImage(picture, 0, 0, W, H);
  caption(c, cues.captionsSea, t, { x: 60, y: 640, size: 56, lead: 65, align: 'left', line: NAVY, width: 14 });
}

/** 56.3 to 65.7 s: two pages of the site, and its address. */
async function reading(c, t) {
  const name = t < cues['machine page'] ? 'bee' : 'machine'; const close = 1 + 0.018 * (t - site[name].from) / 5; // comes a little closer as it is read
  c.drawImage(await footage(name, t), 200 - 200 * close, 800 - 800 * close, W * close, H * close);
  const up = 1 - (1 - ramp(t, 56.36, 56.6, (x) => x)) ** 3; if (up <= 0) return;
  c.save(); c.globalAlpha = up; c.translate(0, 34 * (1 - up));
  const g = c.createLinearGradient(0, 1166, 0, 1208); g.addColorStop(0, 'rgba(7,27,49,0)'); g.addColorStop(1, NAVY); c.fillStyle = g; c.fillRect(0, 1166, W, 42); c.fillStyle = NAVY; c.fillRect(0, 1207, W, 193);
  const h = c.createLinearGradient(0, 1400, 0, 1752); h.addColorStop(0, NAVY); h.addColorStop(1, 'rgba(7,27,49,.55)'); c.fillStyle = h; c.fillRect(0, 1400, W, 352);
  words(c, 'themapofunknown.vercel.app', MID, 1336, 62, { weight: 700, fill: '#fdf6e6' }); c.fillStyle = '#ff87b9'; c.fillRect(MID - 372, 1364, 744, 3); c.restore();
}

/** 65.7 to 69 s: home, and through the phone into frame one. */
const LAST = () => (cues.frames - 1) / cues.fps;
function home(c, t) {
  const m = homeward(t), v = camera(1, 0), p = ramp(t, cues.loopPush, LAST(), softer);
  const P = art.PHONE, s = Math.sin(P.turn), k = Math.cos(P.turn), hx = P.sx + P.sw / 2, hy = P.sy + P.sh / 2, cx = -95 + NEAR * (P.x + hx * k - hy * s), cy = 400 + NEAR * (P.y + hx * s + hy * k), grow = (W / P.sw / NEAR) ** p;
  const inside = (k) => k ? null : { big: p > 0 ? NEAR * grow : 0, draw: (c) => art.chair(c, { breath: breath(t), picture: first, corner: 9 * (1 - p) }) };
  c.save(); if (p > 0) { c.translate(lerp(cx, W / 2, p), lerp(cy, H / 2, p)); c.rotate(-P.turn * p); c.scale(grow, grow); c.translate(-cx, -cy); }
  smeared(c, v, { t, shift: m.shift, inside, wide: p > 0 ? 260 : 0 }, m.speed);
  art.rope(c, MID, p > 0 ? -300 : -10, 340 + m.jolt, 9); art.lift(c, -95, 400 + m.jolt, 1200, 800, 1, 0); c.restore();
  vignette(c, 1 - ramp(p, 0.3, 0.95)); caption(c, cues.captionsLoop, t);
}

window.draw = async (t, frame) => {
  const c = out; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.imageSmoothingQuality = 'high';
  if (frame === 0 || frame === cues.frames - 1) return c.drawImage(first, 0, 0); // the loop: the same picture, to the pixel
  if (t < 2.4) opening(c, t); else if (t < 45) ride(c, t); else if (t < cues.sea) leaving(c, t); else if (t < cues['bee page']) await sea(c, t); else if (t < cues.lift.home[0]) await reading(c, t); else home(c, t);
  if (t >= 48 && t < 51) caption(c, cues.captionsMiddle, t, { y: 860, line: [58, 15, 10].map((x, i) => lerp(x, [7, 27, 49][i], ramp(t, 48.4, 49.2))).reduce((o, x) => o + Math.round(x) + ',', 'rgb(').slice(0, -1) + ')' });
};
