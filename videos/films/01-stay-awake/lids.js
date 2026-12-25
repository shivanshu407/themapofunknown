// The eyelids. They are the only cut in the film, so they get real timing: the upper lid does most of the work, it flattens
// and then bows the other way as it comes down, the lower lid follows late, and both smear a little when they are quick.
export const LID = '#0d0817';
const SEAM = 1236, BOW = 74;                     // where the lids meet, and how far the closed line sags in the middle
export const SNOW = [300, 1720], SITE = [230, 1780];

// Tracks of [frame, upper lid, lower lid], at the middle of the picture. SHUT is where a blink takes both.
const SHUT = [SEAM + 16, SEAM - 16], K = [];
const at = (f, u, l) => K.push([f, u, l]);
const mix = (a, b, k) => a + (b - a) * k;
/** A blink that starts closing at a, is shut from s to e, and is open again at o. `from` and `to` are the open positions. */
function blink(a, s, e, o, from, to, late = 0.75) {
  const n = s - a, m = o - e;
  at(a - 0.6, ...from);
  const down = n > 3 ? [0.10, 0.36, 0.70, 0.90, 0.965] : n === 3 ? [0.24, 0.72, 0.965] : [0.46, 0.95];
  down.slice(0, n).forEach((k, i) => at(a + i, mix(from[0], SEAM, k), mix(from[1], SEAM, i === n - 1 ? k - 0.01 : k * late)));
  at(s - 0.42, ...SHUT); at(e + 0.42, ...SHUT);
  const up = m >= 9 ? [0.95, 0.84, 0.66, 0.47, 0.31, 0.19, 0.105, 0.05, 0.018, 0.004] : m === 5 ? [0.80, 0.42, 0.17, 0.05, 0.008] : [0.62, 0.2, 0.03];
  up.slice(0, m).forEach((k, i) => at(e + 1 + i, mix(to[0], SEAM, k), mix(to[1], SEAM, k * (i ? 0.85 : 1))));
  at(e + m + 1, ...to);
}
// snow
at(0, ...SNOW); at(5, ...SNOW); at(22, 322, 1698); at(39, 345, 1675);
blink(42, 45, 47, 52, [345, 1675], SNOW);
at(70, 302, 1718); at(98, 330, 1694); at(112, 352, 1672);
blink(116, 119, 121, 126, [352, 1672], SNOW);
at(160, 304, 1716); at(198, 322, 1700);
at(214, 660, 1525); at(219, 730, 1492); at(222, 700, 1506); at(225, 330, 1690); at(228, 276, 1738); at(233, 300, 1720);   // half down, and caught
at(246, 780, 1462); at(249, 836, 1440); at(251, 790, 1456);                                                               // down again, a weaker catch
at(254, 812, 1448); at(255, 880, 1420); at(256, 965, 1370); at(257, 1070, 1312); at(258, 1150, 1272); at(259, 1200, 1250); at(259.58, ...SHUT);
at(379.42, ...SHUT);
[0.955, 0.86, 0.68, 0.46, 0.27, 0.13, 0.05, 0.0, -0.028].forEach((k, i) => at(380 + i, mix(300, SEAM, k), mix(1720, SEAM, k)));  // wide awake
at(396, 270, 1748); at(440, 288, 1732); at(456, 296, 1724);
blink(460, 462, 463, 466, [297, 1723], SNOW); at(478, 300, 1720);
blink(488, 490, 491, 494, [304, 1716], SNOW); at(506, 300, 1720);
blink(516, 518, 519, 522, [304, 1716], SNOW); at(530, 306, 1714); at(539, 340, 1690);
at(541, 470, 1610); at(543, 760, 1400); at(545, 965, 1210); at(546, 1004, 1184); at(548, 1012, 1178); at(556, 1006, 1182);                // fighting it
at(588, 1024, 1176); at(606, 1036, 1172); at(612, 1034, 1172); at(615, 1000, 1186); at(622, 1006, 1182); at(648, 1030, 1174); at(668, 1040, 1170);
at(690, 1034, 1172); at(696, 1002, 1186); at(716, 1012, 1180); at(736, 1020, 1176);
at(740, 800, 1300); at(743, 655, 1390); at(746, 632, 1406); at(752, 640, 1400); at(764, 648, 1396); at(790, 800, 1345);
at(796, 850, 1330); at(797, 930, 1312); at(798, 1100, 1282); at(799, 1204, 1252); at(799.58, ...SHUT);
// under water
at(805.42, ...SHUT);
[0.955, 0.85, 0.66, 0.45, 0.27, 0.14, 0.06, 0.02, 0.004].forEach((k, i) => at(806 + i, mix(SITE[0], SEAM, k), mix(SITE[1], SEAM, k)));
at(818, ...SITE); at(870, 236, 1774); at(915, ...SITE);
blink(927, 930, 932, 937, SITE, SITE); at(990, 236, 1774); at(1060, ...SITE);
blink(1084, 1087, 1089, 1094, SITE, SITE); at(1150, 236, 1774); at(1220, ...SITE);
blink(1242, 1245, 1247, 1252, SITE, SITE);
at(1440, ...SITE); at(1470, 262, 1750); at(1496, 330, 1700); at(1508, 372, 1672); at(1513, 300, 1722); at(1529, 372, 1670);
blink(1532, 1537, 1544, 1554, [384, 1662], SNOW); at(1556, ...SNOW);

// The keys are joined by curves that never overshoot (Fritsch and Carlson), so a still lid is still and a shut one stays shut.
K.sort((a, b) => a[0] - b[0]);
const slope = [1, 2].map((c) => {
  const d = K.slice(1).map((k, i) => (k[c] - K[i][c]) / (k[0] - K[i][0]));
  return K.map((k, i) => { if (!i || i === K.length - 1 || d[i - 1] * d[i] <= 0) return 0; const h0 = k[0] - K[i - 1][0], h1 = K[i + 1][0] - k[0], a = 2 * h1 + h0, b = h1 + 2 * h0; return (a + b) / (a / d[i - 1] + b / d[i]); });
});
function track(f, c) {
  let i = 0; while (i < K.length - 2 && f > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (f - a[0]) / h)), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * slope[c - 1][i] + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * slope[c - 1][i + 1];
}

/** Where the lids are at frame f, fractions allowed: middles u and l, and how far each edge bends, bu and bl. */
export function lids(f) {
  let u = track(f, 1), l = track(f, 2);
  const shut = u >= l - 1;
  if (!shut) { // a tired muscle trembles, only while it is holding the lid half way
    const tired = Math.min(1, Math.max(0, (u - 420) / 300)) * Math.min(1, Math.max(0, (SEAM - 60 - u) / 120));
    u += tired * 3.2 * (Math.sin(f * 1.93) + 0.6 * Math.sin(f * 1.27 + 1)); l += tired * 1.4 * Math.sin(f * 1.61 + 2);
  }
  const k = Math.min(1, Math.max(0, (u - 300) / (SEAM - 300))), j = Math.min(1, Math.max(0, (1720 - l) / (1720 - SEAM)));
  return { u, l, bu: mix(150, -BOW, k ** 1.45), bl: mix(150, BOW, j), shut };
}
/** True when no light at all gets in during frame f. */
export const closed = (f) => lids(f - 0.25).shut && lids(f + 0.25).shut;

// The arch is a touch fuller than a parabola and leans towards the nose. It runs 200 past the frame on every side.
function shape(c, { u, l, bu, bl }) {
  const e = 200, lid = (m, b, out) => { c.moveTo(-e, out); c.lineTo(-e, m + b * 1.5); c.lineTo(0, m + b); c.bezierCurveTo(300, m - b / 3, 770, m - b / 3, 1080, m + b); c.lineTo(1080 + e, m + b * 1.5); c.lineTo(1080 + e, out); c.closePath(); };
  c.beginPath(); lid(u, bu, -e); lid(l, -bl, 1920 + e); c.fill();
}
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let half, soft, wide;
const M = 40; // the working pictures reach this far past the frame, so that blurring never lightens its edges
/** Draws the lids of frame f over whatever is there. */
export function drawLids(x, f) {
  if (closed(f)) { x.fillStyle = LID; x.fillRect(0, 0, 1080, 1920); return; }
  const w2 = 540 + M, h2 = 960 + M, w8 = (1080 + 8 * M) / 8, h8 = (1920 + 8 * M) / 8;
  half ??= make(w2, h2); soft ??= make(w2, h2); wide ??= make(w8, h8);
  const N = 17, h = half.getContext('2d'), w = wide.getContext('2d'), s = soft.getContext('2d'), a = lids(f - 0.25), b = lids(f + 0.25), fast = Math.abs(a.u - b.u) + Math.abs(a.l - b.l);
  h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, w2, h2); h.setTransform(0.5, 0, 0, 0.5, M / 2, M / 2); h.fillStyle = '#fff'; h.globalCompositeOperation = 'lighter';
  if (fast < 2) shape(h, lids(f));
  else for (let i = 0; i < N; i++) { h.globalAlpha = 15 / 255; shape(h, lids(f - 0.25 + (0.5 * (i + 0.5)) / N)); }        // half a frame of shutter, 17 x 15 = 255
  h.globalAlpha = 1; h.globalCompositeOperation = 'source-over';
  // the shade a lid throws just ahead of its edge, because it is so close to the eye
  w.setTransform(1, 0, 0, 1, 0, 0); w.clearRect(0, 0, w8, h8); w.setTransform(0.125, 0, 0, 0.125, M / 2, M / 2); w.filter = 'blur(7px)'; w.fillStyle = LID; shape(w, lids(f)); w.filter = 'none';
  s.clearRect(0, 0, w2, h2); s.filter = 'blur(3px)'; s.drawImage(half, 0, 0); s.filter = 'none';
  s.globalCompositeOperation = 'source-in'; s.fillStyle = LID; s.fillRect(0, 0, w2, h2); s.globalCompositeOperation = 'source-over';
  x.save(); x.imageSmoothingQuality = 'high';
  x.globalAlpha = 0.42; x.drawImage(wide, -4 * M, -4 * M, 1080 + 8 * M, 1920 + 8 * M);
  x.globalAlpha = 1; x.drawImage(soft, -M, -M, 1080 + 2 * M, 1920 + 2 * M); x.restore();
}
