// Every loop and every square of the film, in frame pixels. The numbers are the script's: the corners were found by the site's own square finder.
// Used by the page (film.html), by the footage script and by check.mjs, so that chalk, ink and check all speak of the same line.

/** What the pointer draws on the site, in page pixels at 360 wide. It starts at (131, 207), which is (393, 621) in the frame. */
const P = [[131,207],[144,193],[161,185],[173,181],[188,190],[203,209],[209,222],[224,229],[239,233],[255,242],[266,257],[287,267],[297,288],[300,310],[286,337],[271,350],[258,359],[244,378],[227,383],[213,380],[191,377],[182,373],[172,372],[159,383],[146,388],[127,397],[105,402],[81,406],[56,399],[53,374],[55,351],[56,324],[54,308],[57,288],[69,273],[77,259],[86,247],[95,230],[103,222],[123,211],[134,205]];
/** A smooth curve through the points, five steps from each to the next. */
export const drawn = [];
for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < 5; j++) {
  const t = j / 5, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
  drawn.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
}
drawn.push(P[P.length - 1]);

/** Shots 1 and 2: the loop of the site, and the square the site finds on it. */
export const first = drawn.map(([x, y]) => [3 * x, 3 * y]);
export const firstSquare = [[656.7, 681.6], [752.8, 1107.7], [326.7, 1203.8], [230.6, 777.7]];

const T = (n) => Array.from({ length: n }, (_, i) => (i / n + 0.625) * 2 * Math.PI); // round from the top left, where the chalk is set down
const at = (r, t) => [505 + 336 * r * Math.cos(t), 880 + 315 * r * Math.sin(t)];

/** Shot 3 and the first thumbnail. */
export const smooth = T(400).map((t) => at(1 + 0.12 * Math.sin(2 * t + 6.2) + 0.09 * Math.sin(3 * t + 2.4) + 0.05 * Math.sin(5 * t + 0.5), t));
export const smoothSquare = [[854, 847], [595.8, 1219.4], [223.5, 961.1], [481.7, 588.8]];

/** Shots 4 and 5: one sum, stopped early for a smooth copy, late for the jagged loop. Point i of every copy belongs to point i of the jagged one. */
export const copy = (J) => T(1600).map((t) => { let r = 1, f = 3; for (let j = 0; j <= J; j++) { r += 0.15 * 0.6 ** j * Math.sin(f * t + 1.3 * j * j + 0.5); f = 2 * f + 1; } return at(r, t); });
export const jagged = copy(6);
/** Shot 5: the picked square on copy(0) to copy(5), the same corner first each time, and the two on copy(0) that are rubbed out. */
export const settling = [
  [[695, 672], [754, 1111], [315, 1171], [256, 731]], [[723, 711], [705, 1147], [269, 1130], [286, 693]], [[736, 708], [699, 1160], [247, 1122], [285, 671]],
  [[740, 687], [733, 1156], [264, 1150], [270, 680]], [[742, 681], [738, 1158], [261, 1153], [266, 676]], [[742, 683], [738, 1157], [263, 1153], [268, 678]]];
export const rubbedOut = [[[534, 1147], [208, 850], [505, 524], [831, 821]], [[369, 550], [763, 748], [565, 1142], [171, 944]]];

const box = (cx, cy, side, turn) => [0, 1, 2, 3].map((i) => { const t = -Math.PI / 4 + turn + (i * Math.PI) / 2, r = side * Math.SQRT1_2; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
/** Shot 6: seven squares swinging into one. e runs from 1 to 0.62 ** 6. */
export const swinging = (e) => box(505 + 90 * e, 860 - 40 * e, 400 + 120 * e, 0.5 * e);
/** Shot 9: square k of nine, each 0.62 times the one before and turned a little. */
export const shrinking = (k) => box(505, 920, 594 * 0.62 ** k, 0.22 * k);

const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], q = [0.72 * Math.cos(0.42), 0.72 * Math.sin(0.42)];
/** Shot 10: a wild loop curling into the dot, in pixels round the dot, before zooming. Tooth k is tooth 0 shrunk by 0.72 and turned by 0.42 radians, k times.
 *  Z is the zoom (it sets how fine the crinkle must be), k0 the first tooth that is still in the frame. teeth[i] = four corners, all on the line. */
export function curl(Z = 1, k0 = 0, n = k0 + 26, R = 380, phi = 2.6) {
  const a0 = [R * Math.cos(phi), R * Math.sin(phi)], a1 = mul(a0, q), v = [(a1[0] - a0[0]) * 0.62, (a1[1] - a0[1]) * 0.62], o = [v[1], -v[0]];
  const tooth = [a0, [a0[0] + o[0], a0[1] + o[1]], [a0[0] + o[0] + v[0], a0[1] + o[1] + v[1]], [a0[0] + v[0], a0[1] + v[1]]];
  const line = [], teeth = [], h = (s) => { const x = Math.sin(s * 12.9898 + 4.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const go = (p, r, s, f = 0.25) => { // crinkle: push the middle aside, then do it again
    const dx = r[0] - p[0], dy = r[1] - p[1]; if (Math.hypot(dx, dy) * Z < 4) return line.push(r);
    const m = [(p[0] + r[0]) / 2 - dy * h(s) * f, (p[1] + r[1]) / 2 + dx * h(s) * f]; go(p, m, s * 1.37 + 1.1, f); go(m, r, s * 1.61 + 2.3, f);
  };
  const S = [[1, 0]]; for (let k = 0; k < n; k++) S.push(mul(S[k], q));
  line.push(mul(a0, S[k0]));
  for (let k = k0; k < n; k++) { const t = tooth.map((p) => mul(p, S[k])); teeth.push(t); go(t[0], t[1], 1.3); go(t[1], t[2], 2.7); go(t[2], t[3], 3.9); go(t[3], mul(a0, S[k + 1]), 5.1); }
  const tip = line.length; // the innermost point: the dot
  const back = S.map((p) => mul([-a0[0], -a0[1]], p)); line.push(back[n]); for (let k = n; k > k0; k--) go(back[k], back[k - 1], 7.7, k === 1 ? 0.06 : 0.25); // out again on the far side
  if (!k0) { const arc = Array.from({ length: 15 }, (_, i) => { const t = (i / 14) * Math.PI, r = R * (1 + 0.16 * Math.sin(t) ** 0.7); return [r * Math.cos(phi + Math.PI + t), r * Math.sin(phi + Math.PI + t)]; }); for (let i = 0; i < 14; i++) go(arc[i], arc[i + 1], 11 + i, i ? 0.25 : 0.06); }
  return { line, teeth, tip };
}
