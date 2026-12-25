// The storm, the snow, the nest and the bird: flat cut paper, everything seeded, every picture a pure function of the frame.
import { rng, clamp } from '/videos/kit/kit.js';
import cue from './cues.json' with { type: 'json' };
const W = 1080, H = 1920, TAU = Math.PI * 2;
const canvas = (w = W, h = H) => Object.assign(document.createElement('canvas'), { width: w, height: h });
/** Draws once, keeps the picture. */
const once = (paint, w, h) => { let c; return () => { if (!c) { c = canvas(w, h); paint(c.getContext('2d')); } return c; }; };

/* ---------- storm ---------- */
// The sky is wind: long scarves of cut paper, blunt in front and drawn out behind, on three tiles that slide at their own speed.
const TILE = 2700;
const bank = (seed, count, top, bottom, long, thick, colours) => once((c) => {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const X = ((i + 0.6 * r()) / count) * TILE, y = top + (bottom - top) * ((i * 0.618 + 0.15 * r()) % 1), w = long * (0.65 + 0.7 * r()), h = thick * (0.6 + 0.8 * r()), dip = w * 0.05, col = colours[i % colours.length];
    for (const dx of [-TILE, 0, TILE]) {
      const x = X + dx; c.fillStyle = col; c.beginPath(); c.moveTo(x - w, y - dip);
      c.bezierCurveTo(x - w * 0.62, y - dip - h * 0.25, x - w * 0.4, y - h * 1.15, x - w * 0.16, y - h * 0.72); c.bezierCurveTo(x - w * 0.02, y - h * 0.5, x + h * 0.75, y - h * 0.1, x + h * 0.1, y + h * 0.52);
      c.bezierCurveTo(x - w * 0.06, y + h * 0.86, x - w * 0.2, y + h * 0.1, x - w * 0.36, y + h * 0.3); c.bezierCurveTo(x - w * 0.55, y + h * 0.5, x - w * 0.7, y - dip * 0.2, x - w, y - dip); c.fill();
    }
  }
}, TILE, 700);
const BANKS = [[bank(3, 9, 240, 470, 900, 74, ['#3a2d5c', '#443569']), 1.1], [bank(8, 10, 300, 540, 760, 50, ['#57467f', '#4f3f77', '#604f8a']), 2.3], [bank(21, 11, 330, 560, 620, 26, ['#7c6ba6', '#6f5e99']), 4.2]];

/** How far the wind has carried things by frame f. Gusts are bumps in its speed: [frame, extra speed, width], the same ones the sound uses. */
const GUSTS = cue.gusts;
const blown = (f) => GUSTS.reduce((s, [c, a, w]) => s + a * w * Math.tanh((f - c) / w), f);

const sky = once((c) => { const g = c.createLinearGradient(0, 60, 0, 560); g.addColorStop(0, '#2a1f45'); g.addColorStop(1, '#7d6ba6'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }, W, 760);

/* ---------- land ---------- */
const horizon = (x) => { const t = x / W; return 560 * (1 - t) ** 2 + 2 * 522 * t * (1 - t) + 585 * t * t; };
const land = once((c) => {
  const hill = (pts, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(-10, 700); c.lineTo(-10, pts[0][1]); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], m = (a[0] + b[0]) / 2; c.bezierCurveTo(m, a[1], m, b[1], b[0], b[1]); } c.lineTo(1090, 700); c.fill(); };
  hill([[-10, 520], [150, 498], [330, 530], [560, 541], [760, 520], [930, 503], [1090, 524]], '#a394c4');      // ice cap, far
  hill([[-10, 548], [120, 536], [300, 549], [620, 548], [800, 546], [980, 541], [1090, 556]], '#c4b8de');      // ice cap, nearer
  c.fillStyle = '#5b4a80'; for (const [x, y, w, h] of [[884, 520, 46, 15], [926, 517, 30, 21], [962, 524, 40, 11], [176, 516, 38, 15], [140, 521, 28, 9]]) { c.beginPath(); c.moveTo(x - w / 2, y + 6); c.lineTo(x - w * 0.16, y - h); c.lineTo(x + w * 0.1, y - h * 0.55); c.lineTo(x + w * 0.24, y - h * 0.8); c.lineTo(x + w / 2, y + 7); c.fill(); }   // bare rock
  let g = c.createLinearGradient(0, 540, 0, H); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#f8f6fc'); g.addColorStop(1, '#d9d2ea');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 560); c.quadraticCurveTo(540, 522, W, 585); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  // ridges the wind has cut in the snow: a thin lit lip over a pale shadow
  const r = rng(12);
  for (let i = 0; i < 34; i++) {
    const d = (i + r()) / 34, y = 606 + 1000 * d ** 1.35, x = r() * 1240 - 80, w = (90 + r() * 190) * (0.45 + d), h = (5 + r() * 9) * (0.5 + 1.3 * d);
    if (y < horizon(clamp(x, 0, W)) + 26) continue;
    c.fillStyle = ['#ebe5f5', '#efeaf8', '#e6dff2'][i % 3]; c.beginPath(); c.moveTo(x - w / 2, y); c.bezierCurveTo(x - w * 0.2, y - h * 1.1, x + w * 0.2, y - h * 0.5, x + w / 2, y - h * 0.2); c.bezierCurveTo(x + w * 0.2, y + h * 0.9, x - w * 0.15, y + h * 0.7, x - w / 2, y); c.fill();
  }
  // the colony, a long way off
  for (let i = 0; i < 30; i++) {
    const x = 640 + r() * 420 * (0.4 + 0.6 * r()), y = horizon(x) + 4 + r() * 20, s = 0.8 + (y - horizon(x)) / 34;
    c.save(); c.translate(x, y); c.scale(s * (r() < 0.5 ? -1 : 1), s); c.fillStyle = '#75659c'; c.beginPath(); c.ellipse(0, -8, 3.6, 8, 0.05, 0, TAU); c.fill(); c.beginPath(); c.arc(0.6, -17, 3, 0, TAU); c.fill(); c.fillStyle = '#f4f1fa'; c.beginPath(); c.ellipse(1.5, -7, 2, 6, 0.05, 0, TAU); c.fill(); c.restore();
  }
});

/* ---------- nest: pebbles, the egg, your own feet. The same picture in every shot ---------- */
const blob = (c, x, y, rx, ry, turn, bumps) => { c.beginPath(); const n = bumps.length, p = bumps.map((k, i) => { const a = (i / n) * TAU, X = Math.cos(a) * rx * k, Y = Math.sin(a) * ry * k; return [x + X * Math.cos(turn) - Y * Math.sin(turn), y + X * Math.sin(turn) + Y * Math.cos(turn)]; }); const m = (i, j) => [(p[i % n][0] + p[j % n][0]) / 2, (p[i % n][1] + p[j % n][1]) / 2]; c.moveTo(...m(0, 1)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(...p[i % n], ...m(i, i + 1)); c.closePath(); };
const FOOT = new Path2D('M-40 330 L-34 250 C-42 196 -64 150 -79 92 C-88 58 -86 34 -68 30 C-52 28 -44 46 -39 74 C-35 92 -27 90 -25 72 C-23 34 -17 0 0 0 C17 0 23 34 25 72 C27 90 35 92 39 74 C44 46 52 28 68 30 C86 34 88 58 79 92 C64 150 42 196 34 250 L40 330 Z');
const nest = once((c) => {
  const r = rng(7), stones = Array.from({ length: 70 }, (_, i) => { const a = ((i + r() * 0.8) / 70) * TAU * 3, d = 0.84 + (i % 3) * 0.12 + r() * 0.06; return { x: 540 + Math.cos(a) * 330 * d, y: 1560 + Math.sin(a) * 120 * d, rx: 31 + r() * 20, ry: 21 + r() * 12, turn: (r() - 0.5) * 0.9, b: Array.from({ length: 7 }, () => 0.94 + r() * 0.24), k: i % 4 }; }).sort((p, q) => p.y - q.y);
  const stone = (s) => {
    c.fillStyle = 'rgba(66,50,104,.34)'; blob(c, s.x + 5, s.y + 9, s.rx * 1.04, s.ry * 1.04, s.turn, s.b); c.fill();
    blob(c, s.x, s.y, s.rx, s.ry, s.turn, s.b); c.fillStyle = ['#8475a6', '#9f93bd', '#6c5f8a', '#9085ae'][s.k]; c.fill(); c.save(); c.clip();
    c.fillStyle = ['#9c8ebc', '#b8add2', '#83769f', '#aa9fc6'][s.k]; blob(c, s.x - s.rx * 0.2, s.y - s.ry * 0.42, s.rx * 0.94, s.ry * 0.86, s.turn, s.b); c.fill(); c.restore();
  };
  c.fillStyle = '#cdc3e2'; c.beginPath(); c.ellipse(540, 1572, 392, 158, 0, 0, TAU); c.fill();
  c.fillStyle = '#a698c4'; c.beginPath(); c.ellipse(540, 1562, 318, 112, 0, 0, TAU); c.fill();
  c.fillStyle = '#9586b6'; c.beginPath(); c.ellipse(556, 1574, 210, 66, 0, 0, TAU); c.fill();
  stones.filter((s) => s.y < 1585).forEach(stone);
  // the egg
  c.fillStyle = 'rgba(66,50,104,.42)'; c.beginPath(); c.ellipse(560, 1562, 112, 30, 0, 0, TAU); c.fill();
  const egg = new Path2D('M540 1328 C594 1328 636 1406 636 1472 C636 1534 594 1572 540 1572 C486 1572 444 1534 444 1472 C444 1406 486 1328 540 1328 Z');
  c.fillStyle = '#fff6e2'; c.fill(egg); c.save(); c.clip(egg);
  c.fillStyle = '#dccfe0'; c.fillRect(440, 1320, 200, 260); c.fillStyle = '#f0e4e2'; c.beginPath(); c.ellipse(520, 1440, 104, 122, -0.12, 0, TAU); c.fill(); c.fillStyle = '#fff6e2'; c.beginPath(); c.ellipse(508, 1428, 94, 112, -0.12, 0, TAU); c.fill(); c.fillStyle = '#fffdf8'; c.beginPath(); c.ellipse(500, 1392, 30, 42, 0.3, 0, TAU); c.fill(); c.restore();
  // your feet
  for (const m of [-1, 1]) {
    c.save(); c.translate(540 + m * 230, 1450); c.rotate(m * 0.1); c.save(); c.translate(7, 11); c.fillStyle = 'rgba(66,50,104,.4)'; c.fill(FOOT); c.restore();
    c.fillStyle = '#1b1129'; c.fill(FOOT); c.lineCap = 'round'; c.strokeStyle = '#34254c'; c.lineWidth = 5;
    for (const [x, y, w, t] of [[-67, 62, 9, -0.2], [-62, 84, 10, -0.2], [-55, 106, 10, -0.2], [0, 36, 10, 0], [0, 60, 11, 0], [0, 84, 11, 0], [0, 108, 11, 0], [67, 62, 9, 0.2], [62, 84, 10, 0.2], [55, 106, 10, 0.2]]) { c.save(); c.translate(x, y); c.rotate(t); c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, 5, w, 0); c.stroke(); c.restore(); }
    c.fillStyle = '#07040d'; for (const [x, y, t] of [[-71, 36, -0.22], [0, 8, 0], [71, 36, 0.22]]) { c.save(); c.translate(x, y); c.rotate(t); c.beginPath(); c.moveTo(-10, 4); c.quadraticCurveTo(-7, -16, 1, -25); c.quadraticCurveTo(9, -14, 10, 4); c.closePath(); c.fill(); c.restore(); }
    c.restore();
  }
  stones.filter((s) => s.y >= 1585).forEach(stone);
});

/* ---------- the bird. Flat black, one white glint, nothing else ---------- */
const BLACK = '#07040d';
// Side on, facing left, in a box 400 by 500 with its feet at 500.
const STAND = new Path2D('M19 150 C10 136 12 114 27 104 C40 96 55 95 66 91 C76 62 102 46 133 49 C164 52 185 74 190 104 C194 132 208 152 238 174 C288 208 328 254 357 302 C370 322 384 338 399 351 L368 346 L381 364 L350 354 L355 378 L314 360 C290 382 258 397 224 402 C221 424 220 446 221 470 C230 478 236 486 239 497 L172 499 C178 490 192 482 205 474 C204 450 202 428 198 404 C186 404 176 403 167 400 C167 424 168 446 170 470 C178 478 184 487 187 498 L118 500 C124 490 138 481 152 473 C151 446 148 420 143 392 C106 368 84 318 84 262 C84 222 93 196 90 166 C86 148 74 140 60 138 C48 137 38 136 31 133 C27 138 24 144 19 150 Z');
// Stalking, facing right, neck stretched out. The same bird, lower.
const STALK = new Path2D('M4 336 L60 316 C100 296 150 262 210 250 C262 240 312 250 352 238 C386 226 402 198 432 182 C460 167 492 170 510 188 C519 197 524 206 527 214 C546 217 566 224 579 237 C592 250 593 270 584 290 C581 276 575 268 564 266 C548 268 532 266 518 264 C500 264 488 270 478 282 C458 306 446 332 420 352 C398 370 376 382 352 391 C354 416 357 444 363 468 C374 474 388 482 396 494 L328 495 C332 486 337 478 345 471 C337 446 330 420 322 397 C304 399 288 399 272 397 C266 420 259 446 256 469 C265 476 276 484 282 495 L212 497 C218 487 227 478 237 471 C237 446 238 420 236 392 C194 382 152 360 116 342 L40 362 L66 342 Z');
// The head, right over you. Drawn in the picture's own pixels: the tip of the bill is at 512, 1140.
const NEAR = new Path2D('M1100 262 C1000 232 880 246 790 316 C712 378 666 468 656 560 C653 598 654 628 648 654 C640 672 624 682 608 698 C556 748 508 826 486 918 C470 994 480 1074 512 1140 C515 1106 525 1070 546 1046 C552 1050 558 1050 564 1046 C612 1012 676 936 716 850 C730 818 764 812 782 838 C818 894 836 990 876 1084 C918 1184 992 1258 1100 1298 Z');

function standing(c, path, x, feet, height, { mirror, wide = 400, glint, lean = 0 }) {
  const s = height / 500; c.save(); c.translate(x, feet - height); c.scale(s, s); if (mirror) { c.translate(wide, 0); c.scale(-1, 1); }
  // its shadow on the snow, one flat shape
  c.fillStyle = '#cfc5e3'; c.beginPath(); c.ellipse(path === STAND ? 214 : 330, 497, path === STAND ? 150 : 210, 13, 0, 0, TAU); c.fill();
  c.fillStyle = BLACK; c.fill(path); c.fillStyle = '#fff'; c.beginPath(); c.arc(glint[0], glint[1], 6, 0, TAU); c.fill(); c.restore();
}
function over(c, mirror) { c.save(); if (mirror) { c.translate(W, 0); c.scale(-1, 1); } c.fillStyle = BLACK; c.fill(NEAR); c.fillStyle = '#fff'; c.beginPath(); c.arc(768, 566, 15, 0, TAU); c.fill(); c.restore(); }
const BIRDS = {
  1: (c) => standing(c, STAND, 70, 1200, 660, { mirror: true, glint: [120, 86] }),
  2: (c) => standing(c, STAND, 330, 1290, 820, { glint: [120, 86] }),
  3: (c) => standing(c, STALK, -60, 1330, 860, { glint: [482, 214] }),
  4: (c) => over(c, false),
  5: (c) => over(c, true),
  6: (c) => standing(c, STAND, 230, 1318, 940, { glint: [120, 86] })
};
// Which bird stands there from which frame on. Every change falls in a frame with the lids shut.
const WHERE = [[-99, 1], [46, 2], [120, 3], [300, 4], [463, 5], [491, 6], [519, 4]];
const kept = new Map();
/** The bird and the nest of one shot, drawn once: this is why the bird cannot move. */
function scene(b) { if (!kept.has(b)) { const c = canvas(), x = c.getContext('2d'); BIRDS[b](x); x.drawImage(nest(), 0, 0); kept.set(b, c); } return kept.get(b); }

/* ---------- snow in the air ---------- */
const hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x51ed, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
// count, size, speed in pixels a frame, length of the tail in frames of travel, how solid, soft edge
const DEPTHS = [[210, 1.8, 8, 1.3, 0.75, 0], [96, 3.4, 15, 1.2, 0.95, 0], [18, 7.5, 30, 1.0, 0.8, 3]];
function flakes(x, f) {
  const p = blown(f), v = blown(f + 0.5) - blown(f - 0.5);
  DEPTHS.forEach(([n, size, speed, tail, solid, soft], d) => {
    const q = new Path2D(), span = W + 300;
    for (let i = 0; i < n; i++) {
      const k = 0.75 + hash(i, d) * 0.5, go = hash(i, d + 40) * span + p * speed * k, lap = Math.floor(go / span), X = go - lap * span - 150, slope = 0.17 + 0.1 * hash(i, d + 80);
      const y0 = hash(i, lap * 7 + d * 131 + 9) * (H + 300) - 280, Y = y0 + X * slope + Math.sin(f * 0.07 * k + i) * 7 * (d + 1), a = Math.atan(slope) + 0.05 * Math.sin(f * 0.05 + i);
      const r = size * (0.7 + 0.75 * hash(i, d + 5)), L = r * 1.5 + speed * k * v * tail;
      q.moveTo(X - L * Math.cos(a), Y - L * Math.sin(a)); q.lineTo(X + r * Math.sin(a), Y - r * Math.cos(a)); q.arc(X, Y, r, a - Math.PI / 2, a + Math.PI / 2); q.closePath();       // round in front, drawn out behind
    }
    x.save(); if (soft) x.filter = `blur(${soft}px)`;
    x.save(); x.translate(size * 0.7, size * 1.3); x.fillStyle = `rgba(108,90,158,${0.3 * solid})`; x.fill(q); x.restore();     // on white snow only this shadow shows
    x.fillStyle = `rgba(255,255,255,${solid})`; x.fill(q); x.restore();
  });
}
// Loose snow running along the ground: long low scarves of white and violet, thin as paper.
function drift(x, f) {
  const p = blown(f);
  for (let i = 0; i < 9; i++) {
    const span = W + 1100, go = hash(i, 300) * span + p * (9 + i * 2.4), lap = Math.floor(go / span), X = go - lap * span - 900, near = hash(i, lap + 333), y = 572 + near * near * 760, w = 380 + 420 * hash(i, lap + 301), h = 5 + 13 * near, s = Math.sin(f * 0.05 + i) * 6;
    x.fillStyle = i % 2 ? 'rgba(170,154,206,.20)' : 'rgba(255,255,255,.75)';
    x.beginPath(); x.moveTo(X, y); x.bezierCurveTo(X + w * 0.3, y - h * 2 + s, X + w * 0.6, y + h - s, X + w, y - h * 0.6); x.bezierCurveTo(X + w * 0.62, y + h * 2 - s, X + w * 0.3, y - h + s, X, y); x.fill();
  }
}

/** The whole view outside the eye at frame f. Frame -23 to -1 is the end of the film, running into frame 0. */
export function outside(x, f) {
  const b = WHERE.findLast(([from]) => f >= from)[1], p = blown(f);
  x.drawImage(sky(), 0, 0);
  for (const [tile, speed] of BANKS) { const o = ((p * speed) % TILE + TILE) % TILE; x.drawImage(tile(), o - TILE, 0); if (o < W) x.drawImage(tile(), o, 0); }
  x.drawImage(land(), 0, 0); drift(x, f);
  x.drawImage(scene(b), 0, 0);
  flakes(x, f);
}
