// Film 05, One of These Lines Is False. Chalk until 37.35 s, then the site itself. All times come from score.mjs, all loops and squares from geo.mjs.
import { clamp, lerp, ramp, rng, fonts, frames, type } from '/videos/kit/kit.js';
import * as geo from './geo.mjs';
import { measure, along } from './measure.mjs';
import { AT, CUE, TEXT, WIPES, FLY, ROWS, STOP, pen, front, zoom } from './score.mjs';
import { W, H, sheet, board, line, dot, square, wipe, wiped, edge, peel, WHITE, YELLOW, PINK } from './chalk.js';

const film = document.getElementById('film').getContext('2d');
const [marks, m] = sheet(W, H, { alpha: false }), [dust, u] = sheet(W / 2, H / 2, { alpha: false }), [off, o] = sheet();
const slate = board();

// ---------------------------------------------------------------- small movements
const quick = (x) => { x = clamp(x); return 1 - (1 - x) ** 2.4; };                                  // quick start, soft stop: how a hand draws
const pull = (x) => { x = clamp(x); return x < 0.12 ? x * x * 3.6 : 0.05184 + 0.94816 * (1 - (1 - (x - 0.12) / 0.88) ** 1.9); }; // the same with the chalk set down first
const gone = (x) => clamp(x) ** 2.2;
const away = (age, d) => age < 0 ? 0 : Math.exp(-age / d);                                          // struck, then dying down
const nudge = (age) => age < 0 || age > 0.24 ? 0 : Math.sin(Math.PI * quick(age / 0.24));            // out and back once
/** A place and a size for a drawing whose middle is (505, 880). Lines get thinner more slowly than the drawing gets smaller. */
const view = (s, x, y) => ({ s, x, y, at: ([a, b]) => [x + (a - 505) * s, y + (b - 880) * s], w: (w, least = 3.4) => Math.max(least * (s < 1 ? 1 : 0), w * s ** 0.55) });
const HERE = view(1, 505, 880), THUMB = 0.3;
const mix = (a, b, f) => a.map((p, i) => [lerp(p[0], b[i][0], f), lerp(p[1], b[i][1], f)]);

// ---------------------------------------------------------------- writing
function words(id, t, { dx = 0, dy = 0, grow = 1, v, p = 1 } = {}) {
  for (const s of pen(id)) {
    if (t < s.a) continue;
    let pts = s.pts, w = s.w;
    if (v) { pts = pts.map(v.at); w *= v.s; } else if (dx || dy || grow !== 1) { const [cx, cy] = pen(id)[0].pts[0]; pts = pts.map(([x, y]) => [cx + (x - cx) * grow + dx, cy + (y - cy) * grow + dy]); }
    if (s.dot) dot(m, pts[0][0], pts[0][1], w * 0.62, s.c, p * 1.05);
    else line(m, pts, { c: s.c, w, p: p * 1.04, to: s.b > s.a ? quick((t - s.a) / (s.b - s.a)) : 1, seed: s.seed });
  }
}

// ---------------------------------------------------------------- the drawings
const copies = [0, 1, 2, 3, 4, 5].map(geo.copy);
/** Where on a loop (as a point number with a fraction) a corner sits. */
const seat = (loop, [x, y]) => { let best = 1e9, at = 0; loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], dx = b[0] - a[0], dy = b[1] - a[1], f = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)), d = Math.hypot(a[0] + dx * f - x, a[1] + dy * f - y); if (d < best) { best = d; at = i + f; } }); return at; };
const seats = geo.settling.map((q, k) => q.map((c) => seat(copies[k], c)));
const sat = (loop, s) => { const n = loop.length, i = Math.floor(s), a = loop[((i % n) + n) % n], b = loop[(((i + 1) % n) + n) % n], f = s - i; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; };
/** The yellow loop and its square at step k plus f of the way to the next. The corners ride along the line, so they are on it at every moment. */
function settle(k, f) {
  if (f <= 0 || k > 4) return { loop: copies[k], q: geo.settling[k] };
  const loop = mix(copies[k], copies[k + 1], f), n = loop.length;
  return { loop, q: seats[k].map((a, c) => { let b = seats[k + 1][c]; if (b - a > n / 2) b -= n; if (a - b > n / 2) b += n; return sat(loop, lerp(a, b, f)); }) };
}
const JAG = { c: WHITE, p: 0.96, closed: true, seed: 4 };

const drawings = {
  first(t, v) { line(m, geo.first, { c: WHITE, w: 11, closed: true, seed: 2 }); square(m, geo.firstSquare, { c: YELLOW, w: 10, r: 0, seed: 3 });
    geo.firstSquare.forEach(([x, y], i) => { const a = t - CUE.corners[i]; dot(m, x, y, 17 + 11 * away(a, 0.13), YELLOW); if (a > 0 && a < 0.36) flare(x, y, a / 0.36); }); },
  one(t, v) {
    line(m, v === HERE ? geo.smooth : geo.smooth.map(v.at), { c: WHITE, w: v.w(11), closed: true, seed: 6, to: pull((t - CUE.smooth[0]) / (CUE.smooth[1] - CUE.smooth[0])), from: 0 });
    if (t < CUE.thrown[0]) return;
    const f = quick((t - CUE.thrown[0]) / (CUE.thrown[1] - CUE.thrown[0] - 0.02)), e = 1 - f, there = t >= CUE.thrown[1], c = geo.smoothSquare.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]);
    const q = there ? geo.smoothSquare : geo.smoothSquare.map(([x, y]) => { const a = e * 1.15, k = 1 - 0.16 * e, dx = (x - c[0]) * k, dy = (y - c[1]) * k; return [c[0] + dx * Math.cos(a) - dy * Math.sin(a) - 120 * e, c[1] + dx * Math.sin(a) + dy * Math.cos(a) + 90 * e]; });
    square(m, q.map(v.at), { c: YELLOW, w: v.w(10), p: there ? 1 : lerp(0.5, 0.8, f), r: there ? v.w(17) * (1 + 0.55 * away(t - CUE.thrown[1], 0.1)) : 0, seed: 8 });
  },
  two(t, v) {
    const jag = v === HERE ? geo.jagged : geo.jagged.map(v.at);
    line(m, jag, { ...JAG, w: v.w(5.8), to: pull((t - CUE.jagged[0]) / (CUE.jagged[1] - CUE.jagged[0])) });
    CUE.copies.forEach(([a, b], i) => { const next = CUE.copies[i + 1]?.[0] ?? 1e9, old = CUE.copies.filter(([s]) => s > a && t > s).length, left = i ? 1 - ramp(t, AT.three, AT.three + 0.25) : 1;
      line(m, v === HERE ? copies[i] : copies[i].map(v.at), { c: YELLOW, w: v.w([6, 7, 8][i]), closed: true, seed: 20 + i, to: pull((t - a) / (b - a)), p: lerp(1, 0.5, ramp(t, next, next + 0.3)) * (old > 1 ? lerp(1, 0.8, ramp(t, CUE.copies[2][0], CUE.copies[2][0] + 0.3)) : 1) * left }); });
  },
  three(t, v) {
    const at = CUE.jumps.filter((s) => t >= s).length, k = Math.max(0, at - 1), f = at ? quick((t - CUE.jumps[at - 1]) / CUE.jump) : 0, now = at ? (f < 1 ? settle(k, f) : settle(at, 0)) : settle(0, 0), P = (q) => v === HERE ? q : q.map(v.at);
    line(m, P(geo.jagged), { ...JAG, w: v.w(5.8) }); line(m, P(now.loop), { c: YELLOW, w: v.w(6), p: 0.5 - 0.024 * Math.min(5, k + f), closed: true, seed: 20 });
    if (t < CUE.three) return;
    const others = (0.55 + 0.35 * away(t - CUE.three, 0.12)) * (1 - 0.86 * ramp(t, CUE.pick + 0.04, CUE.pick + 0.32));
    if (t < CUE.pick + 0.32) geo.rubbedOut.forEach((q, i) => square(m, q, { c: YELLOW, w: 5, p: others, r: 8, seed: 40 + i * 5 }));
    const lit = t >= CUE.pick;
    for (let c = 0; c < 4; c++) { // where each corner has been
      const been = geo.settling.slice(0, f < 1 && at ? k + 1 : at).map((q) => v.at(q[c])); if (!been.length || t < CUE.jumps[0]) continue;
      const trail = [...been, v.at(now.q[c])]; for (let i = 0; i + 1 < trail.length; i++) line(m, [trail[i], trail[i + 1]], { c: PINK, w: v.w(7.5), p: 1.05, seed: 60 + c * 9 + i }); been.forEach(([x, y]) => dot(m, x, y, v.w(10.5, 4), PINK));
    }
    const hit = Math.max(away(t - CUE.pick, 0.1), at && at < 5 ? 0.5 * away(t - CUE.jumps[at - 1] - CUE.jump, 0.07) : 0);
    square(m, P(now.q), { c: YELLOW, w: lit ? v.w(10) : 5, p: lit ? 1 : others, r: lit ? v.w(17) * (1 + 0.5 * (t >= CUE.pick ? hit : 0)) : 8, seed: 50 });
  },
  four(t, v) {
    const n = 6 * clamp((t - CUE.swing[0]) / (CUE.swing[1] - CUE.swing[0])); if (t < CUE.swing[0]) return;
    const step = Math.floor(n + 1e-9), f = n - step, now = Math.min(6, step + quick(f)), there = n >= 6;
    for (let k = 0; k < Math.min(6, step + 1); k++) if (now > k + 0.02 || there) square(m, geo.swinging(0.62 ** k).map(v.at), { c: YELLOW, w: v.w(5), p: 0.34 + 0.045 * k, seed: 70 + k * 4 });
    square(m, geo.swinging(0.62 ** now).map(v.at), { c: YELLOW, w: v.w(10), p: there ? 1 : lerp(0.6, 0.95, now / 6), r: there ? v.w(17) * (1 + 0.55 * away(t - CUE.swing[1], 0.1)) : 0, seed: 100 });
  }
};
/** Short strokes that fly out round a tapped corner. */
function flare(x, y, a) { const r = 30 + 40 * quick(a), l = 26 * Math.sin(Math.PI * quick(a)) + 2; for (let i = 0; i < 8; i++) { const h = i * Math.PI / 4 + 0.24, c = Math.cos(h), s = Math.sin(h); line(m, [[x + r * c, y + r * s], [x + (r + l) * c, y + (r + l) * s]], { c: YELLOW, w: 7 * (1 - 0.5 * a), p: 1.1 * (1 - a * a), seed: i }); } }

// ---------------------------------------------------------------- the shots
/** The view of a drawing that is on its way out to the left. */
const leaving = (t, f) => { const e = gone((t - f.t) / f.d); return view(lerp(1, THUMB, clamp((t - f.t) / f.d * 1.15) ** 0.8), lerp(505, -200, e), 880); };
const textView = (v) => ({ s: v.s, at: v.at });

function hook(t) { drawings.first(t, HERE); }
function hookWords(t) {
  words('title', t); CUE.numerals.forEach((s, i) => words(`big${i + 1}`, t, { dy: -15 * nudge(t - s), p: 1 + 0.2 * away(t - s, 0.1) }));
  const U = CUE.underline; if (t > U[0]) line(m, [[352, 506], [400, 502.5], [458, 501], [512, 502], [565, 504]], { c: PINK, w: 11, to: pull((t - U[0]) / (U[1] - U[0])), seed: 9, p: 1.05 });
}
/** A numbered line with its drawing, whole or on its way out. */
function numbered(n, t, draw, fly) { const v = fly && t >= fly.t ? leaving(t, fly) : HERE; words(`n${n}`, t, v === HERE ? {} : { v: textView(v) }); words(`line${n}`, t, v === HERE ? {} : { v: textView(v) }); draw(t, v); if (n === 4) words('qed', t); }

const PAUSED = { t: 21.4 };
/** The four rows. The first three drawings come back from the left, the fourth shrinks into its place. */
function rows(t, only) {
  const last = [drawings.one, (t, v) => { line(m, geo.jagged.map(v.at), { ...JAG, p: 1, w: 3.8 }); line(m, copies[0].map(v.at), { c: YELLOW, w: 4.4, closed: true, seed: 21 }); }, drawings.three, drawings.four];
  for (let i = 0; i < 4; i++) {
    const a = PAUSED.t + 0.03 + 0.05 * i, e = quick((t - a) / 0.36), dx = 6 * nudge(t - CUE.numeralsAgain[i]);
    const v = i < 3 ? view(THUMB, lerp(-200, 275, e) + dx, ROWS[i]) : view(lerp(1, THUMB, quick((t - PAUSED.t) / 0.45)), lerp(505, 275, quick((t - PAUSED.t) / 0.45)) + dx, lerp(880, ROWS[3], quick((t - PAUSED.t) / 0.45)));
    if (only !== 'words' && (i === 3 || t > a)) last[i]([9, AT.three - 0.1, 17, 21][i], v);
    if (only === 'drawings') continue;
    words(`row${i + 1}n`, t, { dx, p: 1 + 0.15 * away(t - CUE.numeralsAgain[i], 0.12) }); words(`row${i + 1}`, t, { dx });
    const answered = i < 3 ? CUE.ticks[i] : CUE.strike[0]; if (t < answered + 0.12) words(`ask${i + 1}`, t, { dx, p: 1 - ramp(t, answered, answered + 0.12) });
    if (i < 3 && t > CUE.ticks[i]) { const y = ROWS[i]; line(m, [[60, y - 6], [72, y + 14], [86, y + 36], [102, y - 2], [126, y - 46], [152, y - 80]], { c: PINK, w: 15, to: quick((t - CUE.ticks[i]) / CUE.tick), seed: 90 + i, p: 1.1 }); }
  }
  words('which', t); words('here', t);
  if (t > CUE.strike[0]) line(m, [[424, 1424], [560, 1386], [700, 1340], [830, 1292], [938, 1246]], { c: PINK, w: 17, to: quick((t - CUE.strike[0]) / (CUE.strike[1] - CUE.strike[0])), seed: 97, p: 1.15 });
}
/** Nine squares, each growing out of the one before. The first is the false line's own. */
function nine(t) {
  const N = CUE.nine, f = quick((t - CUE.slide[0]) / (CUE.slide[1] - CUE.slide[0]));
  const v = view(THUMB, 275, ROWS[3]), small = geo.swinging(0.62 ** 6).map(v.at); // where the row left it
  const thick = (k) => Math.max(3.4, 10 * 0.62 ** (k * 0.42)), fat = (k) => Math.max(0, 17 * 0.62 ** (k * 0.72));
  if (t < N[0]) { const c = [[small[0], small[2]]].map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])[0], x = lerp(c[0], 505, f), y = lerp(c[1], 920, f), s0 = Math.hypot(small[1][0] - small[0][0], small[1][1] - small[0][1]), s = lerp(s0, 594, f), a = 0.5 * 0.62 ** 6 * (1 - f);
    return square(m, [0, 1, 2, 3].map((i) => { const h = -Math.PI / 4 + a + i * Math.PI / 2; return [x + s * Math.SQRT1_2 * Math.cos(h), y + s * Math.SQRT1_2 * Math.sin(h)]; }), { c: YELLOW, w: lerp(v.w(10), 10, f), r: lerp(v.w(17), 17, f), seed: 100 }); }
  for (let k = 0; k < 9; k++) {
    const from = k ? N[k - 1] + (N[k] - N[k - 1]) * 0.25 : 0; if (k && t < from) break;
    const g = k ? quick((t - from) / (N[k] - from)) : 1, there = t >= N[k];
    square(m, geo.shrinking(k - 1 + g), { c: YELLOW, w: lerp(thick(k - 1), thick(k), g), p: there ? 1 : 0.8, r: k < 7 && there ? fat(k) * (1 + 0.5 * away(t - N[k], 0.07)) : 0, seed: 110 + 4 * k });
  }
  dot(m, 505, 920, 14 * quick((t - N[8]) / 0.1), YELLOW);
}
const SPOT = 14; // the dot's radius, on the board and as ink
const still = geo.curl(1);
const ways = { back: still.line.slice(0, still.tip + 1).reverse(), out: still.line.slice(still.tip) };
/** The wildest loop: out of the dot both ways, then the squares, then the push that never gets anywhere. */
function wild(t) {
  const Z = zoom(t), fall = t > CUE.collapse[0] ? 1 - gone((t - CUE.collapse[0]) / (CUE.collapse[1] - CUE.collapse[0])) ** 0.7 : 1, S = Z * fall;
  const put = ([x, y]) => [505 + x * S, 920 + y * S];
  if (t < CUE.wild[1]) { const f = ((t - CUE.wild[0]) / (CUE.wild[1] - CUE.wild[0])), g = clamp(f) ** 1.5; if (f > 0) { line(m, (ways.b2 ??= ways.back.map(put)), { c: WHITE, w: 8, to: g, seed: 5 }); line(m, (ways.o2 ??= ways.out.map(put)), { c: WHITE, w: 8, to: g, seed: 7 }); } }
  else if (S > 0.01) {
    const { line: pts, teeth } = t < CUE.push[0] ? still : geo.curl(Z), w = 8 * Math.min(1, 0.25 + fall);
    line(m, t < CUE.push[0] ? (ways.all ??= pts.map(put)) : pts.map(put), { c: WHITE, w, closed: true, seed: 5 });
    teeth.forEach((q, k) => {
      const born = CUE.teeth[Math.min(k, 11)]; if (t < born - 0.09) return;
      const s = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) * S; if (s < 2.2) return;
      const f = quick((t - born + 0.09) / 0.09), c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], big = 1 + 0.7 * (1 - f);
      square(m, q.map(([x, y]) => put([c[0] + (x - c[0]) * big, c[1] + (y - c[1]) * big])), { c: YELLOW, w: clamp(s / 11, 2.4, 10), p: 0.35 + 0.65 * f, r: clamp(s / 7.5, 1.6, 17) * (1 + 0.4 * away(t - born, 0.08) * (f >= 1)), seed: 130 + k * 4 });
    });
  }
}
/** The drawing passes behind the words, never through them. */
function clearWords(t) {
  m.globalCompositeOperation = 'source-over';
  const g = m.createLinearGradient(0, 480, 0, 640); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = g; m.fillRect(0, 0, W, 640);
  if (t > TEXT.sketch.a && t < AT.out + 0.1) { m.save(); m.translate(505, 1457); m.scale(1, 0.36); const q = m.createRadialGradient(0, 0, 90, 0, 0, 200); q.addColorStop(0, '#000'); q.addColorStop(0.55, 'rgba(0,0,0,.92)'); q.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = q; m.fillRect(-210, -210, 420, 420); m.restore(); }
  m.globalCompositeOperation = 'lighten';
}
function spot(t) { const e = ramp(t, ...CUE.drift, (x) => x * x * x * (x * (6 * x - 15) + 10)); dot(m, lerp(505, 393, e), lerp(920, 621, e), SPOT, YELLOW); }

/** What each sweep of the eraser takes away, in the order of WIPES. */
const taken = [
  (t) => hookWords(t),
  (t) => { words('claim', t); words('corners', t); hook(t); },
  (t) => { words('n2', t); words('line2', t); },
  (t) => { words('n4', t); words('line4', t); words('qed', t); },
  (t) => { rows(t); },
  (t) => { words('point', t); nine(t); },
  (t) => { if (t >= AT.out) { wild(t); clearWords(t); } words('wildest', t); // the drawing is not wiped: it falls into the dot
    words('sketch', t, { p: 1 - ramp(t, AT.out, AT.out + 0.15) }); },
  (t) => { words('rule', t); spot(t); }
];
/** What is drawn on the board now, apart from what is being wiped off it. */
function present(t) {
  if (t < AT.claim) { hookWords(t); hook(t); }
  else if (t < AT.one) { hook(t); words('claim', t); words('corners', t); }
  else if (t < AT.two) numbered(1, t, drawings.one);
  else if (t < AT.three) { if (t < FLY[0].t + FLY[0].d) numbered(1, t, drawings.one, FLY[0]); numbered(2, t, drawings.two); }
  else if (t < AT.four) { if (t < CUE.three) drawings.two(t, HERE); else drawings.three(t, HERE); words('n3', t); words('line3', t); }
  else if (t < AT.pause) { if (t < FLY[1].t + FLY[1].d) numbered(3, t, drawings.three, FLY[1]); numbered(4, t, drawings.four); }
  else if (t < AT.shrink) rows(t);
  else if (t < AT.wild) { nine(t); words('point', t); }
  else if (t < AT.out) { wild(t); clearWords(t); dot(m, 505, 920, SPOT, YELLOW); words('wildest', t); words('sketch', t); }
  else { if (t >= WIPES[6].t + WIPES[6].d && t < CUE.collapse[1]) { wild(t); clearWords(t); } spot(t); words('rule', t); }
}

// ---------------------------------------------------------------- dust
/** The ghosts: what the eraser spread and could not lift. One pale picture for each wipe, made when it is first needed. */
const ghosts = [];
function ghost(i) {
  if (ghosts[i]) return ghosts[i];
  m.globalCompositeOperation = 'source-over'; m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'lighten'; taken[i](WIPES[i].t - 1e-3);
  const [c, g] = sheet(W / 2, H / 2, { willReadFrequently: true }), [d, h] = sheet(W / 2, H / 2, { alpha: false });
  g.drawImage(marks, 0, 0, W / 2, H / 2); const im = g.getImageData(0, 0, W / 2, H / 2), p = im.data;
  for (let j = 0; j < p.length; j += 4) { const [w, y, k] = [p[j], p[j + 1], p[j + 2]]; p[j] = Math.min(255, 0.95 * w + y + k); p[j + 1] = Math.min(255, 0.94 * w + 0.85 * y + 0.62 * k); p[j + 2] = Math.min(255, 0.89 * w + 0.35 * y + 0.72 * k); }
  g.putImageData(im, 0, 0); h.fillStyle = '#000'; h.fillRect(0, 0, W / 2, H / 2); h.globalCompositeOperation = 'lighter';
  h.globalAlpha = 0.5; h.drawImage(c, 0, 0); for (let s = 0; s < 14; s++) { h.globalAlpha = 0.075 * (1 - s / 16); h.drawImage(c, 6 + s * 9, -(s * 0.9)); } // the sweep, left to right
  // each wipe leaves two more long smears of its own
  const r = rng(200 + i); for (let s = 0; s < 2; s++) { const y = (WIPES[i].bands?.[0] ?? [500, 1500]), b = lerp(y[0], y[1], r()) / 2; h.globalAlpha = 0.55; h.save(); h.translate(r() * 540, b); h.rotate(-0.13); h.scale(1, 0.12 + 0.08 * r()); const q = h.createRadialGradient(0, 0, 20, 0, 0, 330); q.addColorStop(0, 'rgba(243,240,228,.5)'); q.addColorStop(1, 'rgba(243,240,228,0)'); h.fillStyle = q; h.fillRect(-340, -340, 680, 680); h.restore(); }
  return (ghosts[i] = d);
}
function powder(t) {
  const past = WIPES.map((w, i) => i).filter((i) => WIPES[i].t <= t && !WIPES[i].board), pics = past.map(ghost);
  const key = past.length && t > WIPES[past.at(-1)].t + 1.2 ? `${past.length}` : `${t}`; if (key === powder.key) return key; powder.key = key;
  u.globalCompositeOperation = 'source-over'; u.globalAlpha = 1; u.fillStyle = '#000'; u.fillRect(0, 0, W / 2, H / 2); u.globalCompositeOperation = 'lighter';
  past.forEach((i, j) => {
    const w = WIPES[i], age = t - w.t; let a = 0.042; for (const k of past.slice(j + 1)) a *= lerp(1, 0.4, clamp((t - WIPES[k].t) / WIPES[k].d)); a += 0.10 * Math.exp(-Math.max(0, age - w.d) / 0.22) * (age < 1.2 ? 1 : 0);
    u.save(); if (age < w.d + 0.1) { u.scale(0.5, 0.5); u.beginPath(); wiped(u, front(w, t), i, 0, H, 20, 60); u.clip(); u.scale(2, 2); } u.globalAlpha = a; u.drawImage(pics[j], 0, 0); u.restore();
  });
  const live = WIPES.findIndex((w) => t >= w.t && t < w.t + w.d); // the dust the felt is pushing along
  if (live >= 0) { const w = WIPES[live], x = front(w, t); u.save(); u.scale(0.5, 0.5); for (const [y0, y1] of w.bands ?? [[0, H]]) for (let y = y0; y < y1; y += 12) { const k = edge(x, y, live), g = 0.05 + 0.05 * Math.abs(Math.sin(y * 0.37 + live)); u.globalAlpha = g; const q = u.createLinearGradient(k - 230, 0, k + 26, 0); q.addColorStop(0, 'rgba(243,240,228,0)'); q.addColorStop(0.85, 'rgba(243,240,228,1)'); q.addColorStop(1, 'rgba(243,240,228,0)'); u.fillStyle = q; u.fillRect(k - 230, y, 256, 12); } u.restore(); }
  return key;
}

/** Crumbs that fall. Every one is thrown at a known time from a known place, so any frame can be drawn alone. */
const INK = { [WHITE]: '243,240,228', [YELLOW]: '255,217,90', [PINK]: '255,157,184' };
const crumbs = (() => {
  const r = rng(41), all = [], puffs = [];
  const tap = (t, x, y, c, n = 16, v = 1) => { puffs.push({ t, x, y, c, v }); for (let i = 0; i < n; i++) { const a = r() * 6.283, s = (40 + 190 * r() * r()) * v; all.push({ t, x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.8 - 60 * v, r: 1.1 + 2 * r() * r() * v, c, d: 0.45 + 0.5 * r() }); } };
  const along_ = (pts, closed, a, b, ease, c, rate, w = 6) => { const q = measure(pts, closed); for (let t = a; t < b; t += 1 / rate) { const [x, y] = along(q, q.len * ease((t - a) / (b - a))); all.push({ t, x: x + (r() - 0.5) * w, y: y + w / 2, vx: (r() - 0.5) * 50, vy: 10 + 40 * r(), r: 0.9 + 1.1 * r(), c, d: 0.45 + 0.5 * r() }); } };
  CUE.numerals.forEach((t, i) => tap(t, 170 + 223 * i, 1400, WHITE, 22)); along_([[352, 506], [458, 501], [565, 504]], false, ...CUE.underline, pull, PINK, 50);
  CUE.corners.forEach((t, i) => tap(t, ...geo.firstSquare[i], YELLOW, 12, 0.8));
  along_(geo.smooth, true, ...CUE.smooth, pull, WHITE, 80); geo.smoothSquare.forEach((p) => tap(CUE.thrown[1], ...p, YELLOW, 12));
  along_(geo.jagged, true, ...CUE.jagged, pull, WHITE, 110); CUE.copies.forEach(([a, b], i) => along_(copies[i], true, a, b, pull, YELLOW, 60));
  geo.settling[0].forEach((p) => tap(CUE.pick, ...p, YELLOW, 12)); CUE.jumps.slice(0, 4).forEach((t, i) => geo.settling[i + 1].forEach((p) => tap(t + CUE.jump, ...p, YELLOW, 6 - i, 0.6)));
  geo.swinging(0.62 ** 6).forEach((p) => tap(CUE.swing[1], ...p, YELLOW, 12)); tap(STOP.t, ...STOP.at, WHITE, 30, 1.5);
  CUE.numeralsAgain.forEach((t, i) => tap(t, 86, ROWS[i], WHITE, 18)); CUE.ticks.forEach((t, i) => tap(t + CUE.tick, 152, ROWS[i] - 80, PINK, 8, 0.7));
  tap(CUE.strike[1], 936, 1247, PINK, 46, 2.1); for (let i = 0; i < 5; i++) all.push({ t: CUE.strike[1], x: 930, y: 1250, vx: -120 + 190 * r(), vy: -260 * r() - 60, r: 4 + 4 * r(), c: PINK, d: 1.1 }); // the chalk snaps
  CUE.nine.forEach((t, k) => geo.shrinking(k).forEach((p) => k < 6 && tap(t, ...p, YELLOW, 8 - k, 0.8 - 0.1 * k)));
  WIPES.forEach((w, n) => { for (let i = 0; i < 70; i++) { const b = (w.bands ?? [[0, H]]), [y0, y1] = b[Math.floor(r() * b.length)], y = lerp(y0, y1, r()), k = r(), x = edge(front(w, w.t + w.d * k), y, n); if (x > 0 && x < W) all.push({ t: w.t + w.d * k, x, y, vx: 60 + 240 * r(), vy: 20 + 60 * r(), r: 0.9 + 1.4 * r(), c: WHITE, d: 0.4 + 0.6 * r() }); } });
  return { all, puffs };
})();
function falling(g, t) {
  for (const p of crumbs.puffs) { const a = (t - p.t) / 0.45; if (a < 0 || a >= 1) continue; const r = (18 + 58 * quick(a)) * p.v ** 0.6, q = g.createRadialGradient(p.x, p.y + 10 * a, 0, p.x, p.y + 10 * a, r); q.addColorStop(0, `rgba(${INK[p.c]},${0.22 * (1 - a) ** 1.6})`); q.addColorStop(1, `rgba(${INK[p.c]},0)`); g.fillStyle = q; g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r + 20); }
  for (const p of crumbs.all) { const a = t - p.t; if (a < 0 || a >= p.d) continue; const k = (1 - Math.exp(-5 * a)) / 5; g.fillStyle = `rgba(${INK[p.c]},${(0.85 * (1 - (a / p.d) ** 2)).toFixed(3)})`; const x = p.x + p.vx * k, y = p.y + p.vy * k + 340 * a * a, r = p.r / 2; if (r < 1) g.fillRect(x - r, y - r, p.r, p.r); else { const h = p.x * 7 + a * 5; g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(x + r * (1 + 0.4 * Math.sin(p.y + i * 9)) * Math.cos(h + i * 1.257), y + r * (1 + 0.4 * Math.sin(p.y + i * 9)) * Math.sin(h + i * 1.257)); g.fill(); } }
}

// ---------------------------------------------------------------- frames
function blackboard(t, g) {
  const key = powder(t), n = WIPES.findIndex((w) => t >= w.t && t < w.t + w.d && !w.board);
  m.globalCompositeOperation = 'source-over'; m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'lighten';
  if (n >= 0) {
    taken[n](t); wipe(m, front(WIPES[n], t), n, WIPES[n].bands ?? [[0, H]]); m.globalCompositeOperation = 'lighten';
  }
  present(t); g.drawImage(slate.show(marks, dust, key), 0, 0); falling(g, t);
}
const site = frames('/assets/site', 948);
/** The site's own frames. The last one before its sentence changes is held until we fall. */
const reel = (t) => t < AT.found + 3.2 ? Math.min(428, Math.round((t - AT.paper) * 60)) : t < AT.fall ? 428 : 429 + Math.round((t - AT.fall) * 60);
/** The site turns its light down in one step when a mystery is opened. The film lets the water darken towards that over the last of the fall, below the shore. */
const SHORE = [[47.77, 880], [47.97, 800], [48.17, 665], [48.37, 460], [48.57, 250], [48.65, 200]]; // how low the sand reaches, read off the frames
function sink(t) {
  if (t < 47.8 || t >= AT.dive) return;
  const f = ramp(t, 47.8, AT.dive), i = Math.max(1, SHORE.findIndex(([s]) => s >= t)), [a, ya] = SHORE[i - 1], [b, yb] = SHORE[i], y = lerp(ya, yb, clamp((t - a) / (b - a))), q = film.createLinearGradient(0, y - 60, 0, y + 130), to = [0.51, 0.545, 0.545].map((k) => Math.round(255 * lerp(1, k, f)));
  q.addColorStop(0, '#fff'); q.addColorStop(1, `rgb(${to})`); film.save(); film.globalCompositeOperation = 'multiply'; film.fillStyle = q; film.fillRect(0, y - 60, W, H - y + 60); film.restore();
}
const INKED = '#10212b', FOAM = '#eaf6f5', LIT = '#ff8abb';

async function website(t) {
  film.drawImage(await site(reel(t)), 0, 0, W, H); sink(t);
  if (t < CUE.penDown + 0.4) { film.fillStyle = INKED; film.beginPath(); film.arc(393, 621, lerp(SPOT, 4.4, ramp(t, CUE.penDown, CUE.penDown + 0.35)), 0, 7); film.fill(); } // the dot, now ink
  if (t >= CUE.press[0] && t < CUE.press[1] + 0.1) { const f = quick((t - CUE.press[0]) / (CUE.press[1] - CUE.press[0])); film.strokeStyle = `rgba(194,24,107,${clamp((t - CUE.press[0]) / 0.06) * (1 - clamp((t - CUE.press[1]) / 0.05))})`; film.lineWidth = lerp(6, 11, f); film.beginPath(); film.arc(540, 1570, lerp(190, 62, f), 0, 7); film.stroke(); }
  if (t >= 47 && t < AT.dive + 0.2) {
    const a = ramp(t, 47, 47.2) * (1 - ramp(t, AT.dive, AT.dive + 0.2)); film.save(); film.globalAlpha = a; film.translate(400, 1372); film.scale(1, 0.34); const q = film.createRadialGradient(0, 0, 60, 0, 0, 560); q.addColorStop(0, 'rgba(7,27,49,.72)'); q.addColorStop(0.6, 'rgba(7,27,49,.5)'); q.addColorStop(1, 'rgba(7,27,49,0)'); film.fillStyle = q; film.fillRect(-600, -600, 1300, 1200); film.restore();
    film.save(); film.globalAlpha = a; type(film, ['66 open questions'], { x: 60, y: 1400, size: 84, weight: 600, family: 'Alegreya', fill: FOAM }); film.restore();
  }
  if (t >= AT.dive) {
    const a = ramp(t, AT.dive, AT.dive + 0.35), q = film.createLinearGradient(0, 700, 0, H); q.addColorStop(0, 'rgba(7,27,49,0)'); q.addColorStop(200 / 1220, 'rgba(7,27,49,.62)'); q.addColorStop(820 / 1220, 'rgba(7,27,49,.62)'); q.addColorStop(1, 'rgba(7,27,49,.3)');
    film.save(); film.globalAlpha = a; film.fillStyle = q; film.fillRect(0, 700, W, H - 700); film.restore();
    const say = (from, lines, o) => { const f = ramp(t, from, from + 0.3); if (f > 0) { film.save(); film.globalAlpha = f; type(film, lines, { x: 60, family: 'Alegreya', weight: 600, size: 84, lead: 94, ...o, y: o.y + 14 * (1 - f) }); film.restore(); } };
    say(AT.dive + 0.05, ['Every loop you can', 'draw has one.'], { y: 948, fill: FOAM });
    say(51, ['The one that might not,', 'no pen can draw.'], { y: 1173, fill: LIT });
    say(51.4, ['themapofunknown.vercel.app'], { y: 1462, family: 'Alegreya Sans', weight: 700, size: 66, fill: FOAM });
  }
}
window.draw = async (t) => {
  film.setTransform(1, 0, 0, 1, 0, 0); film.globalAlpha = 1;
  if (t < AT.paper) return blackboard(t, film);
  await website(t);
  const w = WIPES[7], x = front(w, t); if (t >= w.t + w.d) return;
  // The last sweep takes the board itself. It is lifted off like the chalk was, and the sheet is behind it.
  o.globalCompositeOperation = 'source-over'; blackboard(t, o); peel(o, x, 7);
  film.save(); film.shadowColor = 'rgba(16,33,43,.5)'; film.shadowBlur = 26; film.shadowOffsetX = -7; film.shadowOffsetY = 4; film.drawImage(off, 0, 0); film.restore(); falling(film, t);
};
window.ready = fonts(700);
