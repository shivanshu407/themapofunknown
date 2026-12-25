// loops for film 05
export const P5 = [[131,207],[144,193],[161,185],[173,181],[188,190],[203,209],[209,222],[224,229],[239,233],[255,242],[266,257],[287,267],[297,288],[300,310],[286,337],[271,350],[258,359],[244,378],[227,383],[213,380],[191,377],[182,373],[172,372],[159,383],[146,388],[127,397],[105,402],[81,406],[56,399],[53,374],[55,351],[56,324],[54,308],[57,288],[69,273],[77,259],[86,247],[95,230],[103,222],[123,211],[134,205]];
export const siteLoop = () => { const P = P5, loop = []; for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < 5; j++) { const t = j / 5, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; loop.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } loop.push(P[P.length - 1]); return loop.map(([x, y]) => [x * 3, y * 3]); };
// the curl: teeth on a spiral that runs into (0,0). Tooth k is tooth 0 times q^k, q = lam * e^(i th)
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
export function curl({ R = 440, lam = 0.72, th = 0.42, phi = 2.6, share = 0.62, zoom = 1, k0 = 0, n = 40, min = 4, rough = 0.16 }) {
  const q = [lam * Math.cos(th), lam * Math.sin(th)], a0 = [R * Math.cos(phi), R * Math.sin(phi)], a1 = mul(a0, q), v = [(a1[0] - a0[0]) * share, (a1[1] - a0[1]) * share];
  const out = [v[1], -v[0]]; // to the outer side
  const add = (p, r) => [p[0] + r[0], p[1] + r[1]], T0 = [a0, add(a0, out), add(add(a0, out), v), add(a0, v)];
  const h = (s) => { const x = Math.sin(s * 12.9898 + 4.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const split = (p, r, seed, acc, f = rough) => { const dx = r[0] - p[0], dy = r[1] - p[1], L = Math.hypot(dx, dy); if (L * zoom < min) { acc.push(r); return; } const o = h(seed) * f, m = [(p[0] + r[0]) / 2 - dy * o, (p[1] + r[1]) / 2 + dx * o]; split(p, m, seed * 1.37 + 1.1, acc, f); split(m, r, seed * 1.61 + 2.3, acc, f); };
  const line = [], teeth = []; let qk = [1, 0]; for (let k = 0; k < k0; k++) qk = mul(qk, q);
  const seg = (p, r, s, f) => split(p, r, s, line, f);
  // inwards
  line.push(mul(T0[0], qk)); for (let k = k0; k < n; k++) { const t = T0.map((p) => mul(p, qk)); teeth.push(t); seg(t[0], t[1], 1.3); seg(t[1], t[2], 2.7); seg(t[2], t[3], 3.9); const nx = mul(qk, q); seg(t[3], mul(T0[0], nx), 5.1); qk = nx; }
  const inn = line.length; // back out on the opposite side
  let qb = [1, 0]; const pts = []; for (let k = 0; k <= n; k++) { pts.push(mul([-a0[0], -a0[1]], qb)); qb = mul(qb, q); } pts.reverse(); const from = pts.length - 1 - k0; line.push(pts[0]); for (let i = 0; i < from; i++) seg(pts[i], pts[i + 1], 7.7, i === n - 1 ? 0.06 : rough);
  if (k0 === 0) { const M = 14, arc = Array.from({ length: M + 1 }, (_, i) => { const t = i / M * Math.PI, a = phi + Math.PI + t; const r = R * (1 + 0.16 * Math.sin(t) ** 0.7); return [r * Math.cos(a), r * Math.sin(a)]; }); for (let i = 0; i < M; i++) seg(arc[i], arc[i + 1], 11 + i, i ? rough : 0.06); }
  return { line, teeth };
}
export const crosses = (L) => { let c = 0; const N = L.length; for (let i = 0; i + 1 < N; i++) for (let j = i + 2; j + 1 < N; j++) { if (i === 0 && j === N - 2) continue; const [a, b, p, q] = [L[i], L[i + 1], L[j], L[j + 1]]; const o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); if (o(a, b, p) * o(a, b, q) < 0 && o(p, q, a) * o(p, q, b) < 0) c++; } return c; };
