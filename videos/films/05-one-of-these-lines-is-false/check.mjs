// Is every square in the film a square, and are its four corners on its line?   node check.mjs
import * as geo from './geo.mjs';
const seg = ([x, y], a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * f - x, a[1] + dy * f - y); };
const off = (p, line) => Math.min(...line.map((a, i) => seg(p, a, line[(i + 1) % line.length])));
const crooked = (q) => { const s = q.map((p, i) => Math.hypot(p[0] - q[(i + 1) % 4][0], p[1] - q[(i + 1) % 4][1])), d = [0, 1].map((i) => Math.hypot(q[i][0] - q[i + 2][0], q[i][1] - q[i + 2][1])); return Math.max(...s, ...d.map((x) => x / Math.SQRT2)) - Math.min(...s, ...d.map((x) => x / Math.SQRT2)); };
let bad = 0;
const say = (name, q, line, scale = 1) => { const o = Math.max(...q.map((p) => off(p, line))) * scale, c = crooked(q) * scale; if (o > 2 || c > 2.5) bad++; console.log(`${name.padEnd(34)} corners off the line by at most ${o.toFixed(2)} px, sides differ by ${c.toFixed(2)} px${o > 2 || c > 2.5 ? '   <-- BAD' : ''}`); };
say('1, 2  the loop of the site', geo.firstSquare, geo.first); say('3     the smooth loop', geo.smoothSquare, geo.smooth);
geo.settling.forEach((q, k) => say(`5     step ${k}, the picked square`, q, geo.copy(k))); geo.rubbedOut.forEach((q, k) => say(`5     rubbed out ${k + 1}`, q, geo.copy(0)));
for (const Z of [1, 2.2, 5.07]) { const { line, teeth } = geo.curl(Z); teeth.slice(0, 12).forEach((q, k) => { if (k % 4 === 0) say(`10    zoom ${Z}, tooth ${k}`, q, line, Z); }); }
// the copies come closer, as line 2 says
const gap = [0, 1, 2, 3, 4, 5].map((J) => Math.round(Math.max(...geo.copy(J).map((p) => off(p, geo.jagged))))); console.log('copies are at most', gap.join(', '), 'px from the jagged loop');
// a loop never crosses itself
const cross = (L) => { let n = 0; const s = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); for (let i = 0; i < L.length; i++) for (let j = i + 2; j < L.length; j++) { if (!i && j === L.length - 1) continue; const a = L[i], b = L[i + 1], c = L[j], d = L[(j + 1) % L.length]; if (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) n++; } return n; };
for (const [n, L] of [['first (without the last nib width, where the ends overlap)', geo.first.slice(0, -4)], ['smooth', geo.smooth], ['jagged', geo.jagged], ['curl', geo.curl(1, 0, 14).line]]) { const c = cross(L); if (c) bad++; console.log(`${n} crosses itself ${c} times`); }
process.exit(bad ? 1 : 0);
