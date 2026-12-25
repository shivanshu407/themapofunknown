// Everything that is drawn in the building of "Say Stop": bricks, the brass lift and the six rooms. No timing in here, only shapes.
// A room is 960 by 640 units. Things stand on the line y = 520; the wall meets the floor a little further back, at y = 500.
import { clamp, lerp, ramp, rng, smooth } from '/videos/kit/kit.js';

export const INK = '#2a0b07', DARK = '#3a0f0a', CREAM = '#fff1d0', LIT = '#ffdf9e', BRASS = '#ffc94a', NAVY = '#071b31', TAU = Math.PI * 2;
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });

/* ---------- small tools ---------- */
const fill = (c, col, path) => { c.fillStyle = col; c.beginPath(); path(c); c.fill(); };
const rect = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const round = (c, col, x, y, w, h, r) => fill(c, col, (p) => p.roundRect(x, y, w, h, r));
const poly = (c, col, ...pts) => fill(c, col, (p) => pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)));
const oval = (c, col, x, y, rx, ry = rx, a = 0) => fill(c, col, (p) => p.ellipse(x, y, rx, ry, a, 0, TAU));
const within = (c, path, run) => { c.save(); c.beginPath(); path(c); c.clip(); run(); c.restore(); };
const fade = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([a, col]) => g.addColorStop(a, col)); return g; };
export const glow = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([a, col]) => g.addColorStop(a, col)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };

/** Stippled shade, as if printed: each pixel takes the colour with the chance that density(x, y) gives. */
function stipple(w, h, [r, g, b], alpha, density, seed) {
  const cv = canvas(w, h), c = cv.getContext('2d'), im = c.createImageData(w, h), dice = rng(seed);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (dice() < density(x, y)) { im.data[i] = r; im.data[i + 1] = g; im.data[i + 2] = b; im.data[i + 3] = 255 * alpha * (0.6 + 0.4 * dice()); }
  c.putImageData(im, 0, 0); return cv;
}

/* ---------- bricks ---------- */
const COLS = 8, ROWS = 24, BW = 212, BH = 88; // one brick with its mortar, in pixels at a stop
const TONES = ['#a63a2a', '#a63a2a', '#ab3e2d', '#9e3627', '#a23828', '#b04431', '#973223', '#8c2c1f'];
function brickTile(level) {
  const cv = canvas(COLS * BW * level, ROWS * BH * level), c = cv.getContext('2d'), dice = rng(41);
  c.scale(level, level); rect(c, '#7d2519', 0, 0, COLS * BW, ROWS * BH);
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < COLS; i++) {
    const tone = TONES[Math.floor(dice() * TONES.length)], x0 = i * BW + (r % 2) * BW / 2, y = r * BH, lean = dice() * 1.6 - 0.8, chip = dice(), at = dice();
    for (const x of x0 + BW > COLS * BW ? [x0, x0 - COLS * BW] : [x0]) {
      rect(c, '#641b11', x + 4, y + BH - 9, BW - 6, 9);                       // the shadow a brick drops on the mortar under it
      round(c, tone, x + 4, y + 4 + lean, BW - 8, BH - 12, 3);
      rect(c, 'rgba(255,190,140,.15)', x + 6, y + 4 + lean, BW - 12, 3);      // light on its upper edge
      rect(c, 'rgba(60,10,4,.16)', x + 6, y + BH - 17 + lean, BW - 12, 9);
      if (chip > 0.8) round(c, 'rgba(60,10,4,.16)', x + 20 + at * 130, y + 22 + at * 26, 26 + at * 20, 7, 3.5);
      if (chip < 0.16) round(c, 'rgba(255,200,150,.1)', x + 14 + at * 100, y + 28 + at * 14, 60, 6, 3);
    }
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(stipple(cv.width, cv.height, [58, 12, 6], 0.2, () => 0.2, 7), 0, 0);
  c.drawImage(stipple(cv.width, cv.height, [255, 190, 150], 0.12, () => 0.1, 8), 0, 0);
  return cv;
}
let tiles;
/** Fills w by h pixels with wall. s is the size, 1 at a stop. (ox, oy) is where the corner of the pattern lies. */
export function bricks(c, s, ox, oy, w, h, x0 = 0, y0 = 0) {
  tiles ??= [1, 0.5, 0.25].map((l) => ({ l, p: c.createPattern(brickTile(l), 'repeat') }));
  const at = clamp(-Math.log2(s), 0, 2), lo = Math.min(1, Math.floor(at)), mix = smooth(at - lo);
  const lay = ({ l, p }, a) => { p.setTransform(new DOMMatrix([s / l, 0, 0, s / l, ox, oy])); c.globalAlpha = a; c.fillStyle = p; c.fillRect(x0, y0, w, h); c.globalAlpha = 1; };
  if (mix < 1) lay(tiles[lo], 1); if (mix > 0) lay(tiles[lo + 1], mix);
}

/* ---------- the room that all six share ---------- */
const DAY = { wall: '#f3cb84', cone: '#ffdf9e', hot: 'rgba(255,240,202,.6)', side: '#d9a45a', ceil: '#a8672f', edge: '#7c4520', skirt: '#dca159', skirtTop: '#fbe0a8', gap: '#a86c35', floor: '#c98a4b', plank: '#c28243', pool: 'rgba(236,178,112,.55)', lip: '#96592a', lamp: '#fffbe8' };
const NIGHT = { wall: '#21100b', cone: null, side: '#170a07', ceil: '#130705', edge: '#0d0403', skirt: '#1b0c08', skirtTop: '#2c1610', gap: '#150805', floor: '#2b150d', plank: '#27120b', pool: null, lip: '#1b0b07', lamp: '#3d2a22' };
/** The bare room as shapes, sharp at any size. */
export function bare(c, lit) {
  const T = lit ? DAY : NIGHT;
  rect(c, T.wall, 0, 0, 960, 520);
  if (T.cone) { poly(c, T.cone, [404, 26], [556, 26], [985, 505], [-25, 505]); poly(c, T.hot, [446, 26], [514, 26], [742, 505], [218, 505]); }
  rect(c, T.skirt, 0, 468, 960, 34); rect(c, T.skirtTop, 0, 466, 960, 4); rect(c, T.gap, 0, 497, 960, 5);
  rect(c, T.floor, 0, 500, 960, 140);
  for (let i = -9; i < 9; i++) { // boards run towards the wall
    const a = 480 + i * 74, b = a + 74, f = (x) => 480 + (x - 480) * 1.34;
    if (i & 1) poly(c, T.plank, [a, 502], [b, 502], [f(b), 622], [f(a), 622]);
    poly(c, T.gap, [a - 0.7, 502], [a + 0.7, 502], [f(a) + 1.4, 622], [f(a) - 1.4, 622]);
  }
  if (T.pool) oval(c, T.pool, 480, 552, 400, 44);
  rect(c, T.lip, 0, 622, 960, 18); rect(c, T.skirt, 0, 620, 960, 3);
  poly(c, T.side, [0, 0], [18, 26], [18, 502], [0, 540]); poly(c, T.side, [960, 0], [942, 26], [942, 502], [960, 540]);
  poly(c, T.ceil, [0, 0], [960, 0], [942, 26], [18, 26]); rect(c, T.edge, 0, 0, 960, 9);
  // the lamp: a flat dish against the ceiling
  poly(c, lit ? '#5c2414' : '#0d0403', [452, 20], [508, 20], [530, 42], [430, 42]); round(c, T.lamp, 432, 40, 96, 7, 3.5);
  if (lit) { const g = c.createRadialGradient(480, 44, 0, 480, 44, 120); g.addColorStop(0, 'rgba(255,252,232,.75)'); g.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = g; c.fillRect(340, 44, 280, 130); }
}
const kept = {};
/** Printed shade for a room: thick in the corners, thin in the middle. */
function shade(lit) {
  return kept['s' + lit] ??= stipple(1200, 800, lit ? [150, 74, 24] : [0, 0, 0], lit ? 0.24 : 0.34, (x, y) => {
    const u = x / 1.25, v = y / 1.25; if (v > 622) return 0.1;
    const far = Math.hypot((u - 480) / 620, (v - 210) / 430), under = v > 500 ? 0.1 + 0.3 * Math.abs(u - 480) / 480 : 0;
    return clamp((far - (lit ? 0.5 : 0.42)) * (lit ? 0.6 : 0.7), 0.012, 0.55) + under * 0.7;
  }, 11);
}
function backdrop(c, lit, big) {
  if (big) { bare(c, lit); c.globalAlpha = clamp(1 - (big - 1.25) / 1.6); if (c.globalAlpha > 0) c.drawImage(shade(lit), 0, 0, 960, 640); c.globalAlpha = 1; return; }
  if (!kept[lit]) { const cv = kept[lit] = canvas(1200, 800), k = cv.getContext('2d'); k.scale(1.25, 1.25); bare(k, lit); k.drawImage(shade(lit), 0, 0, 960, 640); }
  c.drawImage(kept[lit], 0, 0, 960, 640);
}
/** Dust in the lamplight, the only thing that never stops moving. */
const MOTES = (() => { const d = rng(17); return Array.from({ length: 26 }, () => ({ x: d(), y: d(), r: 1.4 + 1.7 * d(), fall: 0.012 + 0.02 * d(), sway: 0.02 + 0.03 * d(), w: 0.5 + 0.8 * d(), p: d() * TAU })); })();
function motes(c, t, a) {
  for (const m of MOTES) {
    const v = (m.y + m.fall * t) % 1, y = 70 + 400 * v, u = m.x + m.sway * Math.sin(m.w * t + m.p) - 0.5, x = 480 + u * lerp(120, 960, v);
    oval(c, `rgba(255,253,240,${(a * Math.sin(Math.PI * v) * (0.6 + 0.4 * Math.sin(1.3 * t + m.p * 3))).toFixed(3)})`, x, y, m.r);
  }
}
const FLOORSHADE = 'rgba(96,48,16,.42)';

/* ---------- 1. a chair, and a lit phone on it ---------- */
/** The phone's screen in room units: its lower left corner, its turn, and its rectangle there. Exactly 9 to 16. */
export const PHONE = { x: 436, y: 330, turn: -0.06, sx: 2, sy: -198, sw: 106, sh: 106 * 16 / 9 };
export function chair(c, { breath = 0, picture = null, corner = 9 } = {}) {
  const FAR = '#8b4a27', MAIN = '#5a2213', SUN = '#86401f', DEEP = '#38110a', light = picture ? 0.5 : 0.8 + 0.2 * breath;
  glow(c, 492, 246, 222 + 18 * breath, [0, `rgba(240,254,250,${0.9 * light})`], [0.45, `rgba(240,252,238,${0.42 * light})`], [1, 'rgba(246,250,226,0)']);
  oval(c, FLOORSHADE, 500, 523, 170, 11);
  poly(c, FAR, [414, 350], [430, 350], [426, 508], [418, 508]); poly(c, FAR, [560, 350], [576, 350], [573, 508], [565, 508]); rect(c, FAR, 424, 428, 140, 9);
  poly(c, MAIN, [383, 160], [403, 158], [412, 332], [409, 520], [394, 520], [390, 332]); poly(c, SUN, [383, 160], [389, 159], [396, 332], [398, 520], [394, 520], [390, 332]);
  round(c, MAIN, 366, 140, 54, 26, 9); round(c, SUN, 369, 142, 48, 8, 4);
  poly(c, MAIN, [578, 344], [602, 344], [597, 520], [584, 520]); poly(c, SUN, [578, 344], [584, 344], [588, 520], [584, 520]);
  round(c, MAIN, 384, 330, 224, 24, [6, 12, 12, 6]); round(c, SUN, 386, 330, 218, 7, 3.5); rect(c, DEEP, 392, 350, 208, 5);
  if (!picture) { c.save(); c.globalAlpha = 0.75 * light; round(c, '#eafcff', 446, 330, 122, 6, 3); c.restore(); }
  c.save(); c.translate(PHONE.x, PHONE.y); c.rotate(PHONE.turn);
  round(c, '#7a5a52', -9, -206, 122, 206, 16); round(c, '#190a08', -6, -206, 122, 206, 15);
  within(c, (p) => p.roundRect(PHONE.sx, PHONE.sy, PHONE.sw, PHONE.sh, corner), () => {
    if (picture) c.drawImage(picture, PHONE.sx, PHONE.sy, PHONE.sw, PHONE.sh);
    else { rect(c, fade(c, 0, -198, 60, -10, [0, '#ffffff'], [0.55, '#f0fdff'], [1, '#cdeef4']), PHONE.sx, PHONE.sy, PHONE.sw, PHONE.sh); round(c, 'rgba(25,40,50,.8)', 41, -193, 28, 7, 3.5); round(c, 'rgba(60,110,125,.35)', 35, -17, 40, 3.4, 1.7); }
  });
  c.restore();
}

/* ---------- 2. a bowl, still rocking ---------- */
export function bowl(c, { tilt = 0 } = {}) {
  const R = 300, x = 480 + R * tilt; // it rolls on its round foot
  oval(c, FLOORSHADE, x + 6, 524, 128, 10);
  c.save(); c.translate(x, 520 - R); c.rotate(tilt); c.translate(-480, R - 520);
  const body = (p) => { p.moveTo(330, 400); p.bezierCurveTo(340, 462, 374, 508, 420, 514); p.quadraticCurveTo(480, 526, 540, 514); p.bezierCurveTo(586, 508, 620, 462, 630, 400); p.closePath(); };
  within(c, body, () => {
    rect(c, '#54190f', 320, 390, 320, 140);
    fill(c, '#7c2b1a', (p) => { p.moveTo(320, 390); p.lineTo(430, 390); p.bezierCurveTo(420, 460, 440, 500, 462, 530); p.lineTo(320, 530); });
    fill(c, '#360e08', (p) => { p.moveTo(640, 390); p.lineTo(572, 390); p.bezierCurveTo(566, 460, 540, 500, 505, 530); p.lineTo(640, 530); });
    c.strokeStyle = '#f3cb84'; c.lineWidth = 9; c.beginPath(); c.ellipse(480, 432, 160, 24, 0, 0, Math.PI); c.stroke();
    rect(c, 'rgba(30,6,3,.35)', 400, 508, 160, 12);
  });
  oval(c, '#a63a2a', 480, 400, 152, 22); oval(c, '#c65640', 478, 398.5, 148, 19.5); oval(c, '#46140c', 480, 401.5, 138, 16);
  within(c, (p) => p.ellipse(480, 401.5, 138, 16, 0, 0, TAU), () => oval(c, '#7d2519', 496, 391, 140, 15));
  c.restore();
  for (const [px, r, a] of [[690, 9, 0.2], [724, 12, 1.1], [764, 10, 2.4]]) {
    oval(c, FLOORSHADE, px + 2, 523, r * 1.3, 4); oval(c, '#6b2f17', px, 521 - r * 0.8, r * 1.12, r * 0.86, a * 0.2); oval(c, '#94502a', px - r * 0.25, 520 - r * 1.05, r * 0.62, r * 0.36, a * 0.2);
  }
}

/* ---------- 3. a black feather in the air ---------- */
const quill = (u) => { const a = (1 - u) ** 2, b = 2 * u * (1 - u), d = u * u; return [a * 232 + b * 90 + d * -176, a * 20 + b * -20 + d * 6]; };
const vane = (() => { // the two halves of the vane, with the splits that a used feather has
  const side = (sign, wide, splits) => { const pts = []; for (let i = 0; i <= 90; i++) {
    const v = i / 90, u = 0.2 + 0.8 * v, [x, y] = quill(u), [x2, y2] = quill(u + 0.002), L = Math.hypot(x2 - x, y2 - y) || 1, tx = (x2 - x) / L, ty = (y2 - y) / L;
    let w = wide * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + 0.96 * v ** 0.72)), 0.62) * (1 - 0.24 * v); for (const [at, deep] of splits) w *= 1 - deep * Math.exp(-(((v - at) / 0.011) ** 2));
    pts.push([x - ty * w * sign * -1 + tx * w * 0.62, y + tx * w * sign * -1 + ty * w * 0.62, x, y]);
  } return pts; };
  return [side(1, 47, [[0.3, 0.5], [0.34, 0.35], [0.63, 0.45]]), side(-1, 34, [[0.45, 0.55], [0.76, 0.35]])];
})();
export function feather(c, { x = 500, y = 330, turn = -0.4 } = {}) {
  const near = clamp((y - 120) / 380);
  oval(c, `rgba(96,48,16,${0.12 + 0.36 * near ** 2})`, x, 524, lerp(230, 185, near), lerp(15, 8, near));
  c.save(); c.translate(x, y); c.rotate(turn);
  const spine = (p) => { for (let i = 0; i <= 40; i++) p[i ? 'lineTo' : 'moveTo'](...quill(i / 40)); };
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = '#6d4b44'; c.lineWidth = 2.4; for (let i = 0; i < 16; i++) { const [a, b] = quill(0.13 + i * 0.006), s = i % 2 ? 1 : -1; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a - 10, b + s * 14, a - 6 - i * 1.6, b + s * (18 + (i * 7) % 11)); c.stroke(); }
  vane.forEach((pts, k) => {
    fill(c, k ? '#3b1a1d' : '#1d0809', (p) => { p.moveTo(pts[0][2], pts[0][3]); pts.forEach((q) => p.lineTo(q[0], q[1])); [...pts].reverse().forEach((q) => p.lineTo(q[2], q[3])); });
    c.strokeStyle = k ? 'rgba(20,5,6,.55)' : 'rgba(120,82,92,.5)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 5; i < pts.length - 4; i += 3) { const q = pts[i]; c.moveTo(q[2], q[3]); c.lineTo(lerp(q[2], q[0], 0.9), lerp(q[3], q[1], 0.9)); } c.stroke();
  });
  fill(c, 'rgba(140,104,116,.4)', (p) => { vane[0].slice(20, 72).forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](lerp(q[2], q[0], 0.72), lerp(q[3], q[1], 0.72))); vane[0].slice(20, 72).reverse().forEach((q) => p.lineTo(lerp(q[2], q[0], 0.46), lerp(q[3], q[1], 0.46))); });
  c.strokeStyle = '#c79b78'; c.lineWidth = 4.6; c.beginPath(); spine(c); c.stroke(); c.strokeStyle = '#f0d3ac'; c.lineWidth = 1.6; c.beginPath(); spine(c); c.stroke();
  c.restore();
}

/* ---------- 4. a tank, a mirror and a rock ---------- */
const GRAINS = (() => { const d = rng(4); return Array.from({ length: 420 }, (_, i) => ({ i: i % 3, a: d() * TAU, v: 24 + 130 * d() ** 1.25, r: 1 + 2.4 * d() ** 2.2, k: 1.7 + 2.2 * d(), fall: 4 + 15 * d(), tone: d(), late: d() * 0.1 })); })();
const PUFFS = (() => { const d = rng(9); return Array.from({ length: 27 }, (_, i) => ({ i: i % 3, a: d() * TAU, v: 20 + 70 * d(), r: 16 + 26 * d(), late: d() * 0.1 })); })();
/** t: seconds, only for the water. glint: 0 to 1 across the mirror. scrapes: seconds since each of the three scratches began. */
export function tank(c, { t = 0, glint = -1, scrapes = [], label = 0 } = {}) {
  oval(c, FLOORSHADE, 480, 530, 420, 13);
  within(c, (p) => p.rect(108, 100, 744, 416), () => {
    rect(c, fade(c, 0, 100, 0, 516, [0, '#e2efe0'], [0.45, '#cfe3d2'], [1, '#b4d3c1']), 108, 100, 744, 416);
    fill(c, '#bcd9c8', (p) => { p.moveTo(108, 470); p.lineTo(108, 300); p.bezierCurveTo(150, 250, 190, 300, 214, 360); p.bezierCurveTo(262, 330, 320, 380, 350, 440); p.lineTo(560, 470); p.bezierCurveTo(600, 330, 660, 250, 716, 262); p.bezierCurveTo(770, 230, 830, 280, 852, 330); p.lineTo(852, 470); });
    fill(c, '#a9cdb9', (p) => { p.moveTo(380, 480); p.bezierCurveTo(420, 400, 470, 396, 500, 440); p.bezierCurveTo(540, 420, 560, 450, 600, 480); });
    for (let i = 0; i < 5; i++) { const x = 170 + i * 150 + 16 * Math.sin(t * 0.8 + i * 1.7), w = 34 + 14 * Math.sin(t * 0.6 + i * 2.3); poly(c, fade(c, 0, 110, 0, 480, [0, 'rgba(255,255,244,.5)'], [1, 'rgba(255,255,244,0)']), [x, 108], [x + w, 108], [x + w - 80, 490], [x - 130, 490]); }
    fill(c, '#d9ba7c', (p) => { p.moveTo(108, 462); p.bezierCurveTo(250, 436, 380, 476, 520, 462); p.bezierCurveTo(660, 446, 780, 440, 852, 456); p.lineTo(852, 520); p.lineTo(108, 520); });
  });
  // the mirror leans on the glass and shows only water
  c.save(); c.translate(250, 474); c.transform(1, -0.1, -0.05, 1, 0, 0);
  poly(c, 'rgba(90,60,24,.22)', [-60, 6], [96, 6], [150, 18], [-20, 22]);
  round(c, '#4a1a10', -72, -264, 154, 274, 10); round(c, '#8a4527', -72, -264, 146, 268, 9); round(c, '#4a1a10', -62, -254, 134, 254, 5);
  within(c, (p) => p.roundRect(-57, -249, 124, 244, 3), () => {
    rect(c, fade(c, 0, -249, 0, -5, [0, '#f6fcf3'], [0.6, '#dcece0'], [0.8, '#c4dccb'], [0.81, '#dcc189'], [1, '#cfae70']), -57, -249, 124, 244);
    poly(c, 'rgba(255,255,255,.55)', [-57, -96], [-57, -168], [30, -249], [67, -249]); poly(c, 'rgba(255,255,255,.4)', [-57, -40], [-57, -66], [67, -190], [67, -160]);
    if (glint >= 0 && glint <= 1) { const x = lerp(-240, 230, glint); poly(c, 'rgba(255,255,255,.95)', [x, -5], [x + 46, -5], [x + 136, -249], [x + 90, -249]); poly(c, 'rgba(255,255,255,.7)', [x + 60, -5], [x + 74, -5], [x + 164, -249], [x + 150, -249]); }
  });
  c.restore();
  if (glint > 0 && glint < 1) { const a = Math.sin(Math.PI * glint) ** 2, X = 306, Y = 222, L = 58 * a; fill(c, `rgba(255,255,255,${a})`, (p) => { for (let i = 0; i < 8; i++) { const r = i % 2 ? L * 0.13 : L, b = i * TAU / 8; p[i ? 'lineTo' : 'moveTo'](X + r * Math.cos(b), Y + r * Math.sin(b)); } }); }
  // the rock
  const rock = (p) => { p.moveTo(498, 492); p.bezierCurveTo(500, 420, 520, 352, 566, 322); p.bezierCurveTo(604, 298, 640, 304, 672, 312); p.bezierCurveTo(726, 326, 752, 372, 762, 416); p.bezierCurveTo(772, 448, 780, 470, 778, 492); p.closePath(); };
  within(c, rock, () => {
    rect(c, '#5b2a1d', 480, 290, 320, 210); poly(c, '#7b3f2b', [490, 500], [516, 380], [560, 318], [640, 296], [664, 326], [596, 400], [566, 500]); poly(c, '#935038', [530, 372], [566, 318], [634, 300], [606, 330], [556, 372]);
    poly(c, '#40190f', [690, 300], [800, 380], [800, 500], [650, 500], [716, 420]); poly(c, '#4e2217', [664, 326], [690, 310], [716, 420], [650, 500], [630, 440]);
  });
  within(c, (p) => p.rect(108, 100, 744, 416), () => {
    fill(c, '#e9cd95', (p) => { p.moveTo(108, 488); p.bezierCurveTo(230, 470, 330, 500, 470, 490); p.bezierCurveTo(560, 478, 640, 496, 760, 484); p.bezierCurveTo(800, 480, 830, 482, 852, 486); p.lineTo(852, 520); p.lineTo(108, 520); });
    c.strokeStyle = 'rgba(176,128,66,.5)'; c.lineWidth = 3; c.lineCap = 'round'; for (const [x, y, w] of [[150, 504, 60], [300, 500, 44], [420, 506, 70], [800, 502, 34], [690, 507, 50]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 6, x + w, y); c.stroke(); }
    // sand and scrapings: thrown out fast, stopped by the water, then hanging there and thinning
    for (const g of PUFFS) {
      const s = (scrapes[g.i] ?? -1) - g.late; if (s <= 0) continue; const go = g.v * (1 - Math.exp(-2.4 * s)), a = 0.2 * ramp(s, 0, 0.12) * (1 - ramp(s, 0.5, 2.6)); if (a <= 0) continue;
      const x = 560 + g.i * 20 + Math.cos(g.a) * go - 14 * s, y = 424 + g.i * 9 + Math.sin(g.a) * go * 0.6 + 6 * s; glow(c, x, y, g.r * (1.1 + 0.9 * (1 - Math.exp(-1.6 * s))), [0, `rgba(226,192,128,${a})`], [0.5, `rgba(226,192,128,${a * 0.6})`], [1, 'rgba(226,192,128,0)']);
    }
    for (const g of GRAINS) {
      const s = (scrapes[g.i] ?? -1) - g.late; if (s <= 0) continue; const go = g.v * (1 - Math.exp(-g.k * s)) / g.k * 2.3, a = 0.95 * ramp(s, 0, 0.06) * (1 - ramp(s, 0.6 + g.tone * 0.6, 2.4 + g.tone * 0.8)); if (a <= 0) continue;
      const x = 566 + g.i * 21 + Math.cos(g.a) * go - 24 * (1 - Math.exp(-s)), y = 412 + g.i * 10 + Math.sin(g.a) * go * 0.7 + g.fall * s * (0.5 + 0.5 * s);
      c.globalAlpha = a; oval(c, g.tone < 0.4 ? '#b98a48' : g.tone < 0.8 ? '#f0d7a4' : '#7a3f27', x, Math.min(y, 500), g.r); c.globalAlpha = 1;
    }
  scrapes.forEach((s, i) => { if (s <= 0) return; const p = smooth(clamp(s / 0.13)), x = 552 + i * 25, y = 404 + i * 14; c.save(); c.translate(x, y); c.rotate(-0.42); fill(c, '#ffeccb', (q) => { q.moveTo(0, 0); q.quadraticCurveTo(50 * p, -10, 104 * p, -2); q.quadraticCurveTo(50 * p, 7, 0, 0); }); c.restore(); });
    for (let i = 0; i < 9; i++) { const u = (t * 0.17 + i / 9) % 1, y = 470 - 350 * u, x = 812 + 9 * Math.sin(u * 15 + i * 2), r = 3 + 4 * ((i * 0.37) % 1) + 2 * u; oval(c, 'rgba(255,255,255,.75)', x, y, r); oval(c, 'rgba(178,212,194,.9)', x + r * 0.18, y + r * 0.18, r * 0.66); }
    fill(c, 'rgba(255,255,250,.85)', (p) => { p.moveTo(108, 100); for (let x = 108; x <= 852; x += 12) p.lineTo(x, 124 + 2.6 * Math.sin(x * 0.031 + t * 1.9) + 1.6 * Math.sin(x * 0.054 - t * 1.3)); p.lineTo(852, 100); });
    poly(c, 'rgba(255,255,255,.17)', [700, 100], [786, 100], [560, 520], [474, 520]); poly(c, 'rgba(255,255,255,.12)', [806, 100], [830, 100], [604, 520], [580, 520]);
  });
  rect(c, 'rgba(255,255,255,.55)', 108, 112, 5, 398); rect(c, 'rgba(255,255,255,.35)', 847, 112, 5, 398);
  round(c, DARK, 92, 506, 776, 20, 5); rect(c, '#6b2a18', 96, 506, 768, 5);
  round(c, DARK, 92, 50, 776, 66, 8); round(c, '#5c2414', 92, 50, 776, 9, [8, 8, 0, 0]); rect(c, '#fff7dc', 108, 112, 744, 6);
  if (label > 0) { c.globalAlpha = label; c.font = '700 45px "Alegreya Sans"'; c.textAlign = 'center'; c.fillStyle = CREAM; c.fillText('cleaner wrasse', 480, 99); c.globalAlpha = 1; }
}

/* ---------- 5. three wooden balls and a tally ---------- */
const CHALK = (() => { const d = rng(5); return Array.from({ length: 125 }, () => [d() * 6 - 3, d() * 8 - 4, d() * 5 - 2.5, d() * 8 - 4]); })();
let rough;
function tally(c, count) {
  if (count <= 0) return; rough ??= stipple(1200, 420, [0, 0, 0], 1, () => 0.17, 12);
  const cv = kept.tally ??= canvas(1200, 420), k = cv.getContext('2d'); k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, 1200, 420); k.scale(1.25, 1.25); k.lineCap = 'round'; k.strokeStyle = '#97301f';
  for (let i = 0; i < Math.ceil(count); i++) {
    const g = Math.floor(i / 5), j = i % 5, X = 122 + (g % 12) * 61.5, Y = 108 + Math.floor(g / 12) * 104, [a, b, d, e] = CHALK[i], p = clamp(count - i);
    const L = j < 4 ? [X + j * 11 + a, Y + b, X + j * 11 + d, Y + 60 + e] : [X - 9 + a, Y + 49 + b, X + 43 + d, Y + 10 + e];
    k.lineWidth = 6; k.beginPath(); k.moveTo(L[0], L[1]); k.lineTo(lerp(L[0], L[2], p), lerp(L[1], L[3], p)); k.stroke();
  }
  k.globalCompositeOperation = 'destination-out'; k.setTransform(1, 0, 0, 1, 0, 0); k.drawImage(rough, 0, 0); k.globalCompositeOperation = 'source-over'; // chalk on plaster is never solid
  c.drawImage(cv, 0, 0, 960, 336);
}
function ball(c, x, roll, [base, sun, deep, grain]) {
  const r = 46, y = 520 - r; oval(c, FLOORSHADE, x + 5, 523, r * 1.02, 8);
  within(c, (p) => p.arc(x, y, r, 0, TAU), () => {
    rect(c, base, x - r, y - r, 2 * r, 2 * r); oval(c, sun, x - 10, y - 13, r * 0.86);
    c.save(); c.translate(x, y); c.rotate(roll); c.strokeStyle = grain; c.lineCap = 'round';
    c.lineWidth = 3.4; for (const [q, off] of [[0.62, -7], [0.24, -4]]) { c.beginPath(); c.ellipse(off, 0, r * q, r * 1.02, 0.18, 0, TAU); c.stroke(); }
    c.lineWidth = 2.6; c.beginPath(); c.arc(r * 0.95, -r * 0.1, r * 0.55, 2, 4.4); c.stroke(); oval(c, grain, -8, 3, 5, 8, 0.2); c.restore();
    c.globalAlpha = 0.5; fill(c, deep, (p) => { p.arc(x, y, r + 1, 0, TAU); p.arc(x - 13, y - 17, r * 1.02, 0, TAU, true); }); c.globalAlpha = 1;
    oval(c, 'rgba(255,244,214,.6)', x - 17, y - 24, 11, 7, -0.6);
  });
}
const OAK = ['#c98a4b', '#dba463', '#7d4720', 'rgba(136,78,34,.62)'], PEAR = ['#b5702e', '#cb8842', '#6b3512', 'rgba(100,48,16,.7)'];
export function balls(c, { count = 117, x = 340, third = 780 } = {}) {
  tally(c, count); ball(c, 190, 0.7, OAK); ball(c, third, 2.1 + (third - 780) / 46, OAK); ball(c, x, x / 46, PEAR);
}

/* ---------- 6. the shutter, and what is behind it ---------- */
export function shutter(c, open) {
  if (open >= 1) return; const h = 644 * (1 - open), S = 46;
  within(c, (p) => p.rect(0, 0, 960, h), () => {
    for (let y = h - 40 - S * 15; y < h; y += S) { rect(c, fade(c, 0, y, 0, y + S, [0, '#8d6a5d'], [0.12, '#a07b6c'], [0.2, '#6d4d43'], [0.62, '#5a3d35'], [0.86, '#3e2722'], [1, '#2a1713']), 0, y, 960, S + 1); }
    rect(c, fade(c, 0, 0, 960, 0, [0, 'rgba(30,8,4,.5)'], [0.3, 'rgba(255,210,160,.1)'], [0.52, 'rgba(255,220,170,.16)'], [0.75, 'rgba(30,8,4,.05)'], [1, 'rgba(30,8,4,.5)']), 0, 0, 960, h);
    rect(c, fade(c, 0, 0, 0, 90, [0, 'rgba(20,4,2,.75)'], [1, 'rgba(20,4,2,0)']), 0, 0, 960, 90);
    rect(c, '#2a1713', 0, h - 40, 960, 40); rect(c, '#8d6a5d', 0, h - 40, 960, 6); rect(c, '#160907', 0, h - 7, 960, 7);
    round(c, '#160907', 396, h - 31, 168, 18, 9); round(c, BRASS, 400, h - 31, 160, 11, 5.5); round(c, '#ffe9a8', 404, h - 30, 152, 4, 2);
  });
}

/* ---------- one room in its place ---------- */
/**
 * k: 0 to 5. (X, Y) is its corner on the screen and s its scale. o.lit: 0 dark to 1. o.big: draw the walls as shapes, for scales above 1.25.
 * o.draw(c) draws what is in it, in room units. o.t moves the dust.
 */
export function room(c, X, Y, s, { lit = 1, big = 0, draw, t = 0 } = {}) {
  c.save(); c.translate(X, Y); c.scale(s, s);
  rect(c, '#1e0704', -18, -18, 996, 676); rect(c, '#5c1a10', -18, 651, 996, 7); // the thickness of the wall, and the sill
  c.beginPath(); c.rect(0, 0, 960, 640); c.clip();
  if (lit < 1) backdrop(c, false, 0); if (lit > 0) { c.globalAlpha = lit; backdrop(c, true, big); c.globalAlpha = 1; motes(c, t, lit); }
  draw?.(c); c.restore();
}

/* ---------- brass ---------- */
const bar = (c, x, y, w, h) => { const flat = w > h, n = flat ? h : w, part = (col, a, b) => flat ? rect(c, col, x, y + n * a, w, n * (b - a)) : rect(c, col, x + n * a, y, n * (b - a), h); part(BRASS, 0, 1); part('#ffe594', 0.12, 0.34); part('#d79a30', 0.72, 0.9); part('#8f5a17', 0.9, 1); };
/** The lift: a brass frame round the box (x, y, w, h). near: 0 in frame one, 1 at a stop, where a row of six lamps shows the floor. */
export function lift(c, x, y, w, h, near, floor = 0, lamps = 1) {
  const n = lerp(11, 16, near), head = lerp(14, 34, near), out = lerp(5, 7, near);
  c.fillStyle = 'rgba(30,6,3,.34)'; c.fillRect(x - out, y - 1, w + 2 * out, lerp(5, 20, near)); c.fillRect(x - out - n, y + h + out + n, w + 2 * (out + n), lerp(4, 16, near));
  bar(c, x - out - n, y - out - head, n, h + 2 * out + head + n); bar(c, x + w + out, y - out - head, n, h + 2 * out + head + n);
  bar(c, x - out - n, y + h + out, w + 2 * (out + n), n); bar(c, x - out - n, y - out - head, w + 2 * (out + n), head);
  const cx = x + w / 2, k = lerp(0.34, 1, near); poly(c, '#8f5a17', [cx - 46 * k, y - out - head], [cx + 46 * k, y - out - head], [cx + 16 * k, y - out - head - 30 * k], [cx - 16 * k, y - out - head - 30 * k]); poly(c, BRASS, [cx - 42 * k, y - out - head], [cx + 34 * k, y - out - head], [cx + 11 * k, y - out - head - 28 * k], [cx - 13 * k, y - out - head - 28 * k]);
  if (near > 0.5) { c.globalAlpha = ramp(near, 0.6, 1); const my = y - out - head / 2; for (let i = 0; i < 6; i++) { const mx = cx + (i - 2.5) * 40, on = clamp(1 - Math.abs(floor - i) * 2.4) * lamps; oval(c, '#7a4a12', mx, my, 10.5); oval(c, '#3a1a08', mx, my, 8.5); if (on > 0) { c.save(); c.globalAlpha *= on; glow(c, mx, my, 30, [0, 'rgba(255,250,220,.9)'], [0.4, 'rgba(255,240,180,.4)'], [1, 'rgba(255,230,150,0)']); oval(c, '#fffbe6', mx, my, 8); c.restore(); } } c.globalAlpha = 1; }
}
/** A steel rope from y0 to y1, w wide. bend bows it sideways; run moves its strands. */
export function rope(c, x, y0, y1, w, bend = 0, run = 0) {
  const at = (y) => x + bend * Math.sin(Math.PI * clamp((y - y0) / (y1 - y0 || 1)));
  const line = (col, lw, off = 0) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'butt'; c.beginPath(); for (let i = 0; i <= 12; i++) { const y = lerp(y0, y1, i / 12); c[i ? 'lineTo' : 'moveTo'](at(y) + off, y); } c.stroke(); };
  line('#1c0906', w); if (w < 5) return;
  c.strokeStyle = '#6a4a40'; c.lineWidth = w * 0.24; c.beginPath(); for (let y = y0 - w * 2 + ((run % (w * 1.5)) + w * 1.5) % (w * 1.5); y < y1; y += w * 1.5) if (y > y0) { const X = at(y); c.moveTo(X - w * 0.42, y + w * 0.5); c.lineTo(X + w * 0.42, y - w * 0.3); } c.stroke();
}

/* ---------- the works of the lift, seen only from far off. In the pixels of frame one ---------- */
export function works(c, { turn = 0, weight = 1330 } = {}) {
  for (const x of [349, 655]) { rect(c, '#2a0b07', x, 0, 6, 1562); rect(c, '#8d5a4a', x + 1, 0, 1.6, 1562); for (let y = 72; y < 1540; y += 177) rect(c, '#2a0b07', x - 4, y, 14, 7); }
  rect(c, 'rgba(30,6,3,.35)', 330, 1574, 350, 12); rect(c, '#2a0b07', 330, 1560, 350, 14); rect(c, '#8d5a4a', 330, 1560, 350, 2.5);
  c.strokeStyle = '#2a0b07'; c.lineWidth = 4; for (const x of [440, 570]) { c.beginPath(); for (let i = 0; i <= 5; i++) c.lineTo(x + (i % 2 ? 11 : -11), 1560 - i * 8); c.stroke(); rect(c, '#2a0b07', x - 15, 1516, 30, 5); }
  // the counterweight
  rope(c, 685, 110, weight, 3.4); rect(c, 'rgba(30,6,3,.35)', 670, weight + 8, 46, 126); rect(c, '#2a0b07', 662, weight, 46, 128); for (let i = 0; i < 5; i++) { rect(c, '#5b3a31', 665, weight + 4 + i * 24.6, 40, 20); rect(c, '#8d6a5d', 665, weight + 4 + i * 24.6, 40, 3); }
  // the wheel that carries both
  c.save(); c.translate(595, 112); oval(c, 'rgba(30,6,3,.3)', 6, 12, 92); rect(c, '#2a0b07', -9, -140, 18, 140);
  c.rotate(turn); c.strokeStyle = '#2a0b07'; c.lineWidth = 15; c.beginPath(); c.arc(0, 0, 82, 0, TAU); c.stroke(); c.strokeStyle = '#8d5a4a'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 77, 0, TAU); c.stroke();
  c.strokeStyle = '#2a0b07'; c.lineWidth = 9; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(78 * Math.cos(i * TAU / 6), 78 * Math.sin(i * TAU / 6)); c.stroke(); } oval(c, '#2a0b07', 0, 0, 20); oval(c, BRASS, 0, 0, 10); oval(c, '#8f5a17', 0, 0, 4); c.restore();
}

/* ---------- the dial on the last wall. On-screen pixels, centre (505, 850), radius 330 ---------- */
export function dial(c, { drawn = 1, p = 0, alpha = 1 } = {}) {
  if (drawn <= 0 || alpha <= 0) return; const cx = 505, cy = 850, R = 330, end = Math.PI * (1 + smooth(drawn)); c.save(); c.globalAlpha = alpha;
  glow(c, cx, cy - 60, 520, [0, `rgba(255,201,74,${0.13 * drawn})`], [1, 'rgba(255,201,74,0)']);
  c.fillStyle = `rgba(70,34,18,${0.5 * drawn})`; c.beginPath(); c.arc(cx, cy, R, Math.PI, end); c.lineTo(cx, cy); c.fill();
  const arc = (r, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(cx, cy, r, Math.PI, end); c.stroke(); };
  arc(R, 18, BRASS); arc(R + 4, 4, '#ffe594'); arc(R - 7, 4, '#a96d1e');
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 + i / 10), on = ramp(drawn, i / 11, i / 11 + 0.12); if (!on) continue; const L = (i % 5 ? 24 : 44) * on; c.strokeStyle = BRASS; c.lineWidth = i % 5 ? 6 : 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); c.lineTo(cx + Math.cos(a) * (R - 22 - L), cy + Math.sin(a) * (R - 22 - L)); c.stroke(); }
  const grow = ramp(drawn, 0.45, 1), a = Math.PI * (1 + p);
  c.translate(cx, cy); c.rotate(a); c.globalAlpha = alpha * 0.45; poly(c, '#0c0302', [-44 * grow, 4], [0, -2], [292 * grow, 10], [292 * grow, 13], [0, 22], [-44 * grow, 18]); c.globalAlpha = alpha;
  poly(c, '#ffe9b4', [-46 * grow, -8], [0, -10], [296 * grow, -2], [296 * grow, 0], [-46 * grow, 0]); poly(c, '#d9a95c', [-46 * grow, 0], [296 * grow, 0], [296 * grow, 2], [0, 10], [-46 * grow, 8]);
  oval(c, '#8f5a17', 0, 2, 30 * grow); oval(c, BRASS, 0, 0, 27 * grow); oval(c, '#ffe594', -4, -4, 15 * grow); oval(c, '#7a4a12', 0, 0, 7 * grow); c.restore();
}
