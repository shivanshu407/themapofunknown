import { Square, rough, smooth1, CX, CY } from './geo.mjs';
const near = (S, q) => { let best = null, bd = 1e9; for (const f of S) for (let k = 0; k < 4; k++) { const c = f.corners.map((_, i) => f.corners[(i + k) % 4]); const d = Math.max(...c.map((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]))); if (d < bd) { bd = d; best = c; } } return best; };
const R = (c) => JSON.stringify(c.map((p) => p.map((v) => Math.round(v))));
const L = [0, 1, 2, 3, 4, 5, 6].map((J) => Square.find(rough(J, J > 4 ? 1600 : 800)));
let q = L[6][0].corners, ch = [q]; for (let J = 5; J >= 0; J--) { q = near(L[J], q); ch.unshift(q); } ch.forEach((c, J) => console.log('copy', J, R(c), Math.round(Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]))));
// how far is copy J from the rough loop (same angle)?
const big = rough(6, 1600); for (let J = 0; J < 6; J++) { const c = rough(J, 1600); console.log('gap', J, Math.max(...c.map((p, i) => Math.hypot(p[0] - big[i][0], p[1] - big[i][1]))).toFixed(0)); }
// crossing test
for (const J of [0, 3, 6]) console.log('crosses', J, Square.close(rough(J, 400)).crosses); console.log('smooth1 crosses', Square.close(smooth1(400)).crosses);
// zigzag: teeth shrink by lam towards P; path = A0 B0 A1 B1 ... P then round and back
for (const lam of [0.6, 0.62, 0.65]) for (const [A, B] of [[[-420, -170], [-345, 170]], [[-420, -200], [-330, 200]], [[-420, -230], [-335, 210]]]) {
  const z = []; for (let k = 0; k < 14; k++) { const m = lam ** k; z.push([A[0] * m, A[1] * m], [B[0] * m, B[1] * m]); }
  const arc = Array.from({ length: 60 }, (_, i) => { const t = -0.0 + (i + 1) / 61 * 2 * Math.PI; return null; });
  // close far away on a huge outer loop so that every small square found belongs to the teeth
  const P = [...z, [0, 0], [600, 0], [900, -900], [-900, -900], [-900, -300]];
  const sc = 400 / 1; const F = []; // look for squares locally: sample pairs on teeth 0..2
  const seg = z.slice(0, 7), near2 = (Q, p) => Square.nearest(Q, p);
  let best = null; const N = 700, pts = []; let len = 0; const cum = [0]; for (let i = 0; i + 1 < seg.length; i++) { len += Math.hypot(seg[i + 1][0] - seg[i][0], seg[i + 1][1] - seg[i][1]); cum.push(len); }
  const at = (t) => { let i = 0; while (i + 2 < cum.length && cum[i + 1] < t) i++; const f = (t - cum[i]) / (cum[i + 1] - cum[i]); return [seg[i][0] + f * (seg[i + 1][0] - seg[i][0]), seg[i][1] + f * (seg[i + 1][1] - seg[i][1])]; };
  const dl = (p) => { let d = 1e9; for (let i = 0; i + 1 < seg.length; i++) { const a = seg[i], b = seg[i + 1], ux = b[0] - a[0], uy = b[1] - a[1]; let f = ((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / (ux * ux + uy * uy); f = Math.max(0, Math.min(1, f)); d = Math.min(d, Math.hypot(a[0] + f * ux - p[0], a[1] + f * uy - p[1])); } return d; };
  const c = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i === j) continue; const p = at(i / N * len), r = at(j / N * len), ux = r[0] - p[0], uy = r[1] - p[1], l = Math.hypot(ux, uy); if (l < 60) continue; const e = Math.max(dl([r[0] - uy, r[1] + ux]), dl([p[0] - uy, p[1] + ux])); if (e < 1.2) c.push([e, l, p, r]); }
  c.sort((x, y) => x[0] - y[0]); console.log(lam, JSON.stringify(A), JSON.stringify(B), c.length, c.slice(0, 3).map((x) => [x[0].toFixed(2), x[1].toFixed(0), R([x[2], x[3]])].join(' ')).join(' | '));
}
