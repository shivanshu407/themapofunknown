// The chart paper: grain, printed grid, sprocket holes, and the light that falls on it. Everything here is drawn once, when the page loads.
import { rng } from '/videos/kit/kit.js';
export const W = 1080, H = 1920, TILE = 2000;         // the paper repeats every ten years
export const PINK = [243, 201, 196];
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.x = c.getContext('2d', { willReadFrequently: true }); return c; };

/** Fine grain, longer fibres and a slow mottle, as one field that repeats down the paper. About 1 is one step of grain. */
function grain() {
  const r = rng(7), n = W * TILE, g = new Float32Array(n), h = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = r() + r() + r() - 1.5;
  for (let pass = 0; pass < 1; pass++) {              // soft enough that sliding a third of a pixel does not make it sparkle
    for (let y = 0; y < TILE; y++) for (let x = 0; x < W; x++) { const i = y * W; h[i + x] = (g[i + Math.max(0, x - 1)] + 2 * g[i + x] + g[i + Math.min(W - 1, x + 1)]) / 4; }
    for (let y = 0; y < TILE; y++) { const a = ((y + TILE - 1) % TILE) * W, b = y * W, c = ((y + 1) % TILE) * W; for (let x = 0; x < W; x++) g[b + x] = (h[a + x] + 2 * h[b + x] + h[c + x]) / 4 * 3.2; }
  }
  const f = canvas(W, TILE), x = f.x; x.fillStyle = '#808080'; x.fillRect(0, 0, W, TILE); x.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const a = r() * Math.PI, l = 6 + 22 * r() ** 2, X = r() * W, Y = r() * TILE, b = (r() - 0.5) * 1.6, light = r() < 0.55; x.strokeStyle = light ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.12)'; x.lineWidth = 1 + r();
    for (const o of [-TILE, 0, TILE]) { x.beginPath(); x.moveTo(X, Y + o); x.quadraticCurveTo(X + Math.cos(a) * l / 2 - b * l / 3, Y + o + Math.sin(a) * l / 2 + b * l / 3, X + Math.cos(a) * l, Y + o + Math.sin(a) * l); x.stroke(); }
  }
  const d = x.getImageData(0, 0, W, TILE).data;
  const M = 25, mw = Math.ceil(W / M) + 2, mh = TILE / M, m = Float32Array.from({ length: mw * mh }, () => r() * 2 - 1), s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < TILE; y++) {
    const v = y / M, j = Math.floor(v), q = s(v - j), A = (j % mh) * mw, B = ((j + 1) % mh) * mw;
    for (let X = 0; X < W; X++) { const u = X / M, i = Math.floor(u), p = s(u - i); g[y * W + X] += (d[(y * W + X) * 4] - 128) / 9 + 0.55 * ((m[A + i] * (1 - p) + m[A + i + 1] * p) * (1 - q) + (m[B + i] * (1 - p) + m[B + i + 1] * p) * q); }
  }
  return g;
}

/**
 * The strip moves 10/3 of a pixel a frame, so its height is always one of three fractions. One tile is made for each, exactly, and laid on whole
 * pixels. Nothing is resampled while it moves, and the grid and the grain keep the same sharpness in every frame.
 */
export function paper() {
  const g = grain(), r = rng(3), wear = Float32Array.from({ length: 4096 }, () => 0.86 + 0.28 * r()), cover = (a, b, y) => Math.max(0, Math.min(b, y + 1) - Math.max(a, y));
  const vertical = Float32Array.from({ length: W }, (_, x) => (x % 40 === 19 || x % 40 === 20) ? 0.28 : 0);
  return [0, 1, 2].map((phase) => {
    const c = canvas(W, TILE), im = c.x.createImageData(W, TILE), d = im.data, f = phase / 3;
    const k = [-f * (1 - f) * (2 - f) / 6, (1 + f) * (1 - f) * (2 - f) / 2, (1 + f) * f * (2 - f) / 2, -(1 + f) * f * (1 - f) / 6]; // cubic, for the row at y - f
    for (let y = 0; y < TILE; y++) {
      const row = [1, 0, -1, -2].map((o) => ((y + o + TILE) % TILE) * W);
      let fine = 0, bold = 0; for (const o of [0, TILE]) { const n = Math.round((y - f) / 40) * 40; fine = Math.max(fine, cover(n - 1 + f, n + 1 + f, y)); const b = Math.round((y - f) / 200) * 200; bold = Math.max(bold, cover(b - 2 + f, b + 2 + f, y)); }
      for (let x = 0; x < W; x++) {
        const v = 1.006 + 0.0125 * (k[0] * g[row[0] + x] + k[1] * g[row[1] + x] + k[2] * g[row[2] + x] + k[3] * g[row[3] + x]);
        const w = wear[(x * 7 + y * 13 >> 3) & 4095], a = Math.max(vertical[x], 0.28 * fine) * w, b = 0.6 * bold * w, i = (y * W + x) * 4;
        for (let q = 0; q < 3; q++) { let s = PINK[q]; s += ([196, 92, 96][q] - s) * a; s += ([180, 60, 70][q] - s) * b; d[i + q] = s * v; }
        d[i + 3] = 255;
      }
    }
    c.x.putImageData(im, 0, 0);
    for (let y = -50; y <= TILE + 50; y += 100) for (const x of [25, W - 25]) hole(c.x, x, y + f);
    return c;
  });
}
/** A sprocket hole: the dark bed of the recorder seen through it, with the shadow of the paper's edge. */
function hole(x, X, Y) {
  x.save(); x.beginPath(); x.arc(X, Y, 11, 0, 7); x.fillStyle = '#5b4245'; x.fill(); x.clip();
  x.lineWidth = 9; x.strokeStyle = 'rgba(30,14,18,.5)'; x.beginPath(); x.arc(X + 2.5, Y + 4, 14.5, 0, 7); x.stroke(); x.restore();
  x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,240,236,.6)'; x.beginPath(); x.arc(X, Y, 11.7, 0.3, 2.6); x.stroke();
}

/** Light: the paper curls away at both sides, rises a little over the roller under the pen, and is dimmer far from the lamp. Multiply it. */
export function light() {
  const c = canvas(W, H), im = c.x.createImageData(W, H), d = im.data, r = rng(11);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x - 430) / 650, v = (y - 960) / 960, roll = Math.exp(-(((y - 960) / 210) ** 2));
    const l = 1 - 0.075 * Math.abs(u) ** 2.4 - 0.07 * v * v - 0.02 * (1 - roll), i = (y * W + x) * 4, n = r() - 0.5;
    d[i] = 255 * Math.min(1, l) + n; d[i + 1] = 255 * Math.min(1, l * 0.998) + n; d[i + 2] = 255 * Math.min(1, l * 0.994) + n; d[i + 3] = 255;
  }
  c.x.putImageData(im, 0, 0); return c;
}
/** The lamp closing in on the pen, for the wait. Multiply it. */
export function lamp() {
  const c = canvas(W, H), im = c.x.createImageData(W, H), d = im.data, r = rng(12);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = Math.hypot((x - 480) / 760, (y - 1010) / 900), l = 1 - 0.26 * Math.min(1, Math.max(0, q - 0.28)) ** 1.5, i = (y * W + x) * 4, n = r() - 0.5;
    d[i] = 255 * l + n; d[i + 1] = 252 * l + n + 3 * (l > 0.999); d[i + 2] = 251 * l + n + 4 * (l > 0.999); d[i + 3] = 255;
  }
  c.x.putImageData(im, 0, 0); return c;
}

/** Tiles of transparent noise. keep(n) gives the opacity for a noise value of 0 to 1. Used as masks, so that graphite and ink catch on the paper. */
export function mask(seed, size, soft, keep) {
  const r = rng(seed), n = size * size; let a = Float32Array.from({ length: n }, r); const w = (v) => (v + size) % size;
  for (let p = 0; p < soft; p++) { const b = new Float32Array(n); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let s = 0; for (const [i, j, k] of [[0, 0, 4], [1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1]]) s += k * a[w(y + j) * size + w(x + i)]; b[y * size + x] = s / 16; } a = b; }
  const sorted = Float32Array.from(a).sort(), lo = sorted[Math.floor(n * 0.02)], hi = sorted[Math.floor(n * 0.98)], c = canvas(size, size), im = c.x.createImageData(size, size);
  for (let i = 0; i < n; i++) im.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, keep((a[i] - lo) / (hi - lo))));
  c.x.putImageData(im, 0, 0); return c;
}
