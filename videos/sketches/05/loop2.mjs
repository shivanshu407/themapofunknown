import { Square } from './geo.mjs'; import fs from 'fs';
let r = 11; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
const N = 40, pts = [];
for (let i = 0; i < N; i++) { const t = -1.95 + i / N * 2 * Math.PI, w = 1 + 0.17 * Math.sin(2 * t + 2.0) + 0.16 * Math.sin(3 * t + 0.6) + 0.07 * Math.sin(5 * t + 2.6) + 0.05 * Math.sin(8 * t + 1); pts.push([Math.round(166 + 102 * w * Math.cos(t) + (rnd() - 0.5) * 7), Math.round(300 + 112 * w * Math.sin(t) + (rnd() - 0.5) * 7)]); }
pts.push([pts[0][0] + 3, pts[0][1] - 2]); // a hand never closes it exactly
export const spline = (P, k = 5) => { const o = []; for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < k; j++) { const t = j / k, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } o.push(P[P.length - 1]); return o; };
const S = spline(pts), c = Square.close(S), f = Square.find(S);
console.log(JSON.stringify(pts)); console.log('smooth pts', S.length, 'crosses', c.crosses, 'gap', c.gap.toFixed(1), 'x', Math.min(...S.map((p) => p[0])).toFixed(0), Math.max(...S.map((p) => p[0])).toFixed(0), 'y', Math.min(...S.map((p) => p[1])).toFixed(0), Math.max(...S.map((p) => p[1])).toFixed(0));
console.log(f.map((q) => [q.side.toFixed(1), JSON.stringify(q.corners.map((p) => p.map(Math.round)))].join(' ')).join('\n'));
fs.writeFileSync('loop.json', JSON.stringify(S));
