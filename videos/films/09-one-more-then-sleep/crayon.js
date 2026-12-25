/*
 * Wax crayon on toothy paper.
 *
 * A stroke is a line with a hand behind it. It is laid down as pressure, and the paper decides where the wax sticks: hard in the middle of the line
 * nearly everything is covered, at its edges only the peaks of the tooth are. Eight times a second every stroke is drawn afresh, a little off, on the same paper.
 *   const s = stroke([[x, y], ...], { col, w, seed, from, dur })     a line through the points
 *   const wax = new Wax(paper); wax.draw(ctx, strokes, t, view)       draws what exists of them at time t. view: { x, y, k } moves and enlarges the page
 */
import { clamp, rng } from '/videos/kit/kit.js';
export const W = 1080, H = 1920, BEATS = 8;
export const WHITE = '#f3efe2', YELLOW = '#ffd34d', PINK = '#ff8fa8', BLUE = '#9fc8ff', GREEN = '#8fd6a0', TAN = '#d8b98c', DARK = '#0b0d2b', DIM = '#7d95d6';

export const canvas = (w = W, h = H, read = false) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: read })]; };

/** The tooth of sugar paper: heights from 0 to 255, every height equally common, so that pressure p covers a share p of the paper. */
export function makeTooth() {
  const R = rng(5), n = new Float32Array(W * H);
  const layer = (sx, sy, k) => { // smooth noise with cells sx by sy
    const gw = Math.ceil(W / sx) + 2, gh = Math.ceil(H / sy) + 2, g = Float32Array.from({ length: gw * gh }, R);
    for (let y = 0; y < H; y++) { const v = y / sy, j = v | 0, b = v - j, B = b * b * (3 - 2 * b); for (let x = 0; x < W; x++) { const u = x / sx, i = u | 0, a = u - i, A = a * a * (3 - 2 * a), p = j * gw + i; n[y * W + x] += k * ((g[p] * (1 - A) + g[p + 1] * A) * (1 - B) + (g[p + gw] * (1 - A) + g[p + gw + 1] * A) * B); } }
  };
  layer(1.6, 1.6, 0.55); layer(3.6, 3.2, 1); layer(9, 2.6, 0.4); layer(2.6, 11, 0.28); layer(46, 40, 0.24);
  for (let i = 0; i < 2600; i++) { // short fibres, lying anyhow
    let x = R() * W, y = R() * H, a = R() * 6.283; const k = R() < 0.5 ? -0.35 : 0.4;
    for (let s = 0, l = 14 + R() * 40; s < l; s++) { x += Math.cos(a); y += Math.sin(a); a += (R() - 0.5) * 0.25; if (x >= 0 && y >= 0 && x < W && y < H) n[(y | 0) * W + (x | 0)] += k; }
  }
  const lo = -0.6, hi = 3.4, bins = new Uint32Array(4096), bin = (v) => clamp(((v - lo) / (hi - lo)) * 4095 | 0, 0, 4095);
  for (const v of n) bins[bin(v)]++; let sum = 0; const rank = bins.map((c) => { sum += c; return (sum / n.length) * 255; });
  const out = new Uint8ClampedArray(W * H); n.forEach((v, i) => { out[i] = rank[bin(v)]; });
  const [c, x] = canvas(W, H, true), d = x.createImageData(W, H); for (let i = 0; i < out.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = out[i]; d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); return { heights: out, canvas: c };
}

/* ---------- lines ---------- */
/** A smooth line through the points, as short steps. A point given twice is a corner. */
export function through(pts, step = 5) {
  const runs = [[pts[0]]]; for (let i = 1; i < pts.length; i++) { const p = pts[i], q = pts[i - 1]; if (p[0] === q[0] && p[1] === q[1]) runs.push([p]); else runs.at(-1).push(p); }
  const out = [];
  for (const r of runs) {
    if (r.length < 2) { out.push(r[0]); continue; }
    for (let i = 0; i < r.length - 1; i++) {
      const b = r[i], c = r[i + 1], a = r[i - 1] ?? [2 * b[0] - c[0], 2 * b[1] - c[1]], d = r[i + 2] ?? [2 * c[0] - b[0], 2 * c[1] - b[1]], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
      const at = (j, t) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      for (let k = i ? 1 : 0; k <= n; k++) out.push([at(0, k / n), at(1, k / n)]);
    }
  }
  return out;
}
/** Slow random wandering along a line: one value every `every` pixels, eased between. */
const wander = (R, every, len) => { const v = Array.from({ length: Math.ceil(len / every) + 3 }, () => R() * 2 - 1); return (s) => { const u = s / every, i = u | 0, f = u - i, e = f * f * (3 - 2 * f); return v[i] * (1 - e) + v[i + 1] * e; }; };

/**
 * o: { col, w, seed, from (when the hand starts, seconds), dur (or speed, px a second), hand (how much the hand wobbles, 0 to 1), press (0 to 1), corner }
 * Without `from` the line has always been there.
 */
export function stroke(pts, o = {}) {
  const w = o.w ?? 12, seed = o.seed ?? 1, R = rng(seed * 7919 + 11), hand = o.hand ?? 1;
  let p = through(pts, o.step ?? 5), len = 0; const at = [0];
  for (let i = 1; i < p.length; i++) at.push(len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  if (hand) { const a = wander(R, 90, len), b = wander(R, 90, len), c = wander(R, 24, len), d = wander(R, 24, len), k = hand * Math.min(1, len / 160); p = p.map(([x, y], i) => [x + k * (a(at[i]) * 5 + c(at[i]) * 1.3), y + k * (b(at[i]) * 5 + d(at[i]) * 1.3)]); }
  const dur = o.dur ?? Math.max(0.05, len / (o.speed ?? 1150)), from = o.from ?? -99;
  return { p, at, len, w, col: o.col ?? WHITE, seed, press: o.press ?? 1, from, dur, to: from + dur, quiet: o.quiet ?? false };
}

/* ---------- laying it down ---------- */
export class Wax {
  constructor(tooth) {
    this.tooth = tooth; [this.layer, this.L] = canvas(W, H, true); [this.done, this.D] = canvas(); [this.live, this.V] = canvas(); [this.near, this.N] = canvas(W, H, true); this.key = '';
  }
  /** One stroke as pressure, up to `part` of its length, in the way the hand draws it on this beat. */
  press(s, part, beat, view) {
    const L = this.L, R = rng(s.seed * 131 + beat * 7907 + 5), end = s.len * part, k = Math.min(2.3, s.w * 0.17), dx = wander(R, 70, s.len), dy = wander(R, 70, s.len), jx = (R() - 0.5) * 1.6, jy = (R() - 0.5) * 1.6;
    let n = s.at.findIndex((a) => a > end); if (n < 0) n = s.p.length;
    const q = []; for (let i = 0; i < n; i++) q.push([s.p[i][0] + jx + dx(s.at[i]) * k, s.p[i][1] + jy + dy(s.at[i]) * k]);
    if (n < s.p.length && n > 0) { const f = (end - s.at[n - 1]) / (s.at[n] - s.at[n - 1] || 1); q.push([q[n - 1][0] + (s.p[n][0] - s.p[n - 1][0]) * f, q[n - 1][1] + (s.p[n][1] - s.p[n - 1][1]) * f]); }
    if (q.length === 1) q.push([q[0][0] + 0.1, q[0][1]]);
    L.strokeStyle = s.col; L.lineCap = L.lineJoin = 'round';
    for (const [wide, alpha, off] of [[1.12, 0.34, 0.05], [0.88, 0.46, 0.13], [0.62, 0.42, 0.2], [0.5, 0.36, 0.24]]) {
      const ox = (R() - 0.5) * 2 * off * s.w, oy = (R() - 0.5) * 2 * off * s.w;
      L.globalAlpha = Math.min(1, alpha * s.press); L.lineWidth = s.w * wide * (0.92 + R() * 0.16); L.beginPath(); q.forEach(([x, y], i) => (i ? L.lineTo(x + ox, y + oy) : L.moveTo(x + ox, y + oy))); L.stroke();
    }
    const m = s.w + 6, X = q.map((a) => a[0]), Y = q.map((a) => a[1]); // where it is on the screen
    return [(Math.min(...X) - m) * view.k + view.x, (Math.min(...Y) - m) * view.k + view.y, (Math.max(...X) + m) * view.k + view.x, (Math.max(...Y) + m) * view.k + view.y];
  }
  /** Lets the paper decide: turns the pressure in a box into wax on `out`. */
  settle(out, box, view) {
    const x0 = clamp(Math.floor(box[0]), 0, W), y0 = clamp(Math.floor(box[1]), 0, H), x1 = clamp(Math.ceil(box[2]), 0, W), y1 = clamp(Math.ceil(box[3]), 0, H), w = x1 - x0, h = y1 - y0; if (w < 1 || h < 1) return;
    const im = this.L.getImageData(x0, y0, w, h), d = im.data; let T = this.tooth.heights, row = W, base = y0 * W + x0, by = 1;
    if (view.k !== 1 || view.x || view.y) { // from nearer, the same tooth is larger, with smaller tooth inside it
      const N = this.N, c = this.tooth.canvas, f = clamp((view.k - 1) / 1.5) * 0.5; N.globalAlpha = 1; N.setTransform(view.k, 0, 0, view.k, view.x, view.y); N.drawImage(c, 0, 0);
      if (f) { N.globalAlpha = f; const k = view.k * 0.42; for (const X of [0, 1, 2]) for (const Y of [0, 1, 2]) { N.setTransform(k, 0, 0, k, view.x + X * W * k, view.y + Y * H * k); N.drawImage(c, 0, 0); } }
      N.setTransform(1, 0, 0, 1, 0, 0); T = N.getImageData(x0, y0, w, h).data; row = w; base = 0; by = 4;
    }
    const spread = view.k > 1 && by === 4 ? 1.25 : 1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0, t = (base + y * row) * by; x < w; x++, i += 4, t += by) {
      const p = d[i + 3]; if (!p) continue;
      const hgt = by === 4 ? (T[t] - 128) * spread + 128 : T[t], a = (p - (255 - hgt)) * 3.6 + 118; // how far the wax reaches down into this hollow
      if (a <= 0) { d[i + 3] = 0; continue; }
      const lit = 0.9 + hgt * 0.00055; d[i] *= lit; d[i + 1] *= lit; d[i + 2] *= lit; d[i + 3] = a > 250 ? 250 : a;
    }
    out.putImageData(im, x0, y0);
  }
  /** Everything in the list that has been drawn by time t. Finished strokes are kept for the length of a beat. */
  draw(x, strokes, t, view = { x: 0, y: 0, k: 1 }, id = '', alpha = 1) {
    const beat = Math.floor(t * BEATS + 1e-6), start = beat / BEATS, L = this.L, lay = (out, list) => {
      out.clearRect(0, 0, W, H); if (!list.length) return false;
      L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, W, H); L.setTransform(view.k, 0, 0, view.k, view.x, view.y); const box = [1e9, 1e9, -1e9, -1e9];
      for (const s of list) { const b = this.press(s, clamp((t - s.from) / s.dur), beat, view); box[0] = Math.min(box[0], b[0]); box[1] = Math.min(box[1], b[1]); box[2] = Math.max(box[2], b[2]); box[3] = Math.max(box[3], b[3]); }
      L.globalAlpha = 1; this.settle(out, box, view); return true;
    };
    const done = strokes.filter((s) => s.to <= start + 1e-6), live = strokes.filter((s) => s.to > start + 1e-6 && s.from < t), key = [id, beat, done.length, view.x, view.y, view.k].join();
    if (key !== this.key) { this.some = lay(this.D, done); this.key = key; }
    x.save(); x.globalAlpha = alpha; if (this.some) x.drawImage(this.done, 0, 0); if (lay(this.V, live)) x.drawImage(this.live, 0, 0); x.restore();
  }
}
