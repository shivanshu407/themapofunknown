/*
 * Every time and every position in the film, in one place. The pictures (film.js) import it. The sound (sound.py) reads it as JSON:
 *   node cues.mjs > cues.json
 *
 * The film is one strip of paper that slides up under a pen. A place on the strip is c, in pixels. pos(t) is the c that is under the pen at
 * time t, so anything at c is drawn at frame height  PEN + c - pos(t).  On the first roll c is 200 px a year, counted from the kick.
 */
export const FPS = 60, LENGTH = 76, PEN = 1000, YEAR = 200;
export const KICK = 1982.122;                         // 14 February 1982, the day of the kick, is t = 0
export const STOP = 44.857;                           // 24 December 2026, the day the site's page was checked: 16,384 days later
export const LINE = 215, JUMP = 200;                  // where the blue pen starts, and how far the kick takes it
export const LONDON = { x: 800, jump: 110, down: 2.878, kick: 3.48, stamp: 3.66, up: 3.878 };
export const C = (year) => (year - KICK) * YEAR;

// ---------------------------------------------------------------- voice and captions
/** Where each spoken line starts. Lengths are measured by say.py and end up in timings.json. */
export const CAPTION_Y = 1288;                       // top of the caption strip, clear of the dates printed above it when the paper stops
export const VOICE = { v1: 0.6, v2: 4.1, v3: 7, v4: 10.6, v5: 17.4, v6: 22.3, v7: 25.7, v8: 30.2, v9: 37, v10: 45.6, v11: 51.7, v12: 53.7, v13: 57, v14: 61.7, v15: 66.1, v16: 68.5 };
const V = VOICE;
/** [from, to, 'line one', 'line two']. The changes inside a spoken line sit in its pauses, measured on the wavs. */
export const CAPTIONS = [
  [V.v1, 2.9, 'Nobody was in the room.'],
  [V.v2, 6.92, 'It was Valentine\u2019s Day', 'at Stanford.'],
  [V.v3, 10.5, 'Cut a magnet in half', 'and you get two magnets.'],
  [V.v4, V.v4 + 1.56, 'But a single pole,'],
  [V.v4 + 1.56, V.v4 + 4.46, 'passing through a', 'superconducting loop,'],
  [V.v4 + 4.46, 17.3, 'would leave a step this size.'],
  [V.v5, V.v5 + 2.58, 'This paper is a scale model.'],
  [V.v5 + 2.58, 22.2, 'One second is one year.'],
  [V.v6, 25.62, 'You have been waiting', 'since 1982.'],
  [V.v7, V.v7 + 1.88, 'Bigger loops were built.'],
  [V.v7 + 1.88, 30.08, 'One in London jumped, once.'],
  [V.v8, V.v8 + 2.9, 'Just one, anywhere,', 'would explain why'],
  [V.v8 + 2.9, 36.4, 'electric charge comes', 'in equal steps.'],
  [V.v9, 38.58, 'Watch the pen.'],
  [V.v10, V.v10 + 1.92, 'Nothing has followed.'],
  [V.v10 + 1.92, V.v10 + 3.18, 'One point.'],
  [V.v10 + 3.18, 51.6, 'You can rule any line', 'you like through it.'],
  [V.v11, 53.6, 'It may have been a pole.'],
  [V.v12, 56.5, 'It may have been', 'a knock on the bench.'],
  [V.v13, 60.6, 'These are real dates,', 'if nothing slips.'],
  [V.v14, 65.36, 'On this map, twenty-three', 'questions have one.']
];
/** Captions on the page for this question, and the address, have places of their own: { at: [from, to], x, y, w, size, text }. */
export const LABELS = [
  { at: [V.v15, 67.72], x: 380, y: 290, w: 500, size: 60, text: 'This one has none.' },
  { at: [V.v16, 72.18], x: 62, y: 288, w: 900, size: 58, text: 'But somebody is working on it now.' },
  { at: [72.9, 99], x: 225, y: CAPTION_Y, w: 735, size: 58, text: 'themapofunknown.vercel.app' }
];

// ---------------------------------------------------------------- the strip
/** What lies on the strip after the first roll. The joints are covered by tape. */
const sheetA = C(2036.85), jointB = sheetA + 1770, sheetB = jointB + 10, MARGIN = 80, jointC = sheetB + MARGIN * 2 + 1920 + 10;
export const STRIP = { sheetA, endA: jointB - 10, jointB, sheetB, MARGIN, endB: jointC - 10, jointC, roll2: 1973.75 };
/** Years printed on the second roll, at place c. */
export const year2 = (c) => STRIP.roll2 + (c - jointC) / YEAR;

/** Speed of the paper, straight between these keys: [time, pixels a second]. One second is one year until STOP. */
const RUN = 400, stops = { a: sheetA + PEN - 230, b: sheetB + MARGIN + PEN, c: jointC + (KICK - 3.1 - STRIP.roll2) * YEAR };
const atRun = YEAR * STOP + RUN * (4.7 - 0.06);       // where the strip is at 60.9
const v1 = (stops.a - atRun - 0.06 * RUN) / 0.58, v2 = (stops.b - stops.a) / 0.48, v3 = (stops.c - stops.b - 0.06 * YEAR) / 0.58;
const KEYS = [[-1, YEAR], [STOP, YEAR], [STOP, 0], [56.2, 0], [56.32, RUN], [60.9, RUN], [61.02, v1], [61.48, v1], [61.6, 0], [65.4, 0], [65.52, v2], [65.88, v2], [66, 0], [72.2, 0], [72.32, v3], [72.78, v3], [72.9, YEAR], [99, YEAR]];
export const speed = (t) => { let i = KEYS.length - 2; while (i > 0 && KEYS[i][0] > t) i--; const [a, u] = KEYS[i], [b, v] = KEYS[i + 1]; return b > a ? u + (v - u) * (t - a) / (b - a) : v; };
export const pos = (t) => {
  let p = -YEAR;
  for (let i = 0; i + 1 < KEYS.length; i++) { const [a, u] = KEYS[i], [b, v] = KEYS[i + 1]; if (t <= a) break; const e = Math.min(b, t); p += (e - a) * (u + (b > a ? u + (v - u) * (e - a) / (b - a) : v)) / 2; }
  return p;
};
/** The moment place c passes the pen, between two times. */
const when = (c, a, b) => { for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (pos(m) < c) a = m; else b = m; } return (a + b) / 2; };
/** One tick for each year line that passes the pen while the scale can be read. */
export const TICKS = [
  ...Array.from({ length: 44 }, (_, i) => ({ year: 1983 + i, t: 1983 + i - KICK })),
  ...Array.from({ length: 10 }, (_, i) => ({ year: 2027 + i, t: when(C(2027 + i), 56.2, 61.5) })),
  ...[1980, 1981, 1982].map((year) => ({ year, t: LENGTH + year - KICK }))
];
/** Dates printed on the chart, all from the site's Coming up list. */
export const DATES = { 2027: 'Euclid tests dark energy', 2028: 'A drill leaves for Mars', 2030: 'The whole sea floor, mapped', 2035: 'LISA, to hear black holes', 2036: 'LiteBIRD, to test inflation' };

// ---------------------------------------------------------------- single events
export const END_STAMP = [[45.66, '24 December 2026'], [46.3, '16,384 days'], [47.08, 'one step']];
export const LIFT = 47.42, TAP = 48.02, GONE = 48.72;  // the blue pen lifts, makes its one dot, and leaves
export const DOT = { x: 700, r: 17 };
export const KNOCK = 56.2, KNOCK2 = 56.31;
export const RETURN = [72.24, 72.58];                  // the pen comes back over the last sheet and touches down
/** Seconds into the filmed page: see footage.cjs. Frame 60 is shown at 65.4. */
export const PAGE = { first: 60, from: 65.4, count: 510, flick: [67.7, 68.5], long: 900 + 4592 - 3700, top: 728, head: 162, foot: 1750 };

// ---------------------------------------------------------------- pencil
// A stroke is { ink, w, pts: [[x, c, t], ...] }: where the point is, and when. Speed, and so the sound, follows from that.
export const STROKES = [];
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, seed = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i + seed * 57) * (1 - u) + hash(i + 1 + seed * 57) * u) * 2 - 1; };
const smooth = (t) => t * t * (3 - 2 * t);
/** A place on the strip that is at frame height y at time t. */
const put = (y, t) => y - PEN + pos(t);

/** Evenly spaced points along a line of points. */
function along(p, step = 5) {
  const out = [p[0]]; let left = step;
  for (let i = 1; i < p.length; i++) {
    let [x, y] = p[i - 1]; const [X, Y] = p[i]; let d = Math.hypot(X - x, Y - y);
    while (d >= left) { const k = left / d; x += (X - x) * k; y += (Y - y) * k; d -= left; left = step; out.push([x, y]); }
    left -= d;
  }
  const e = p.at(-1), z = out.at(-1); if (Math.hypot(e[0] - z[0], e[1] - z[1]) > 0.5) out.push(e);
  return out;
}
/** Draws a line of points from time a to time b, a little unsteady, slow at both ends. */
function stroke(p, a, b, { w = 5, ink = 'pencil', shake = 1, tag } = {}) {
  const q = along(p), n = q.length - 1, seed = STROKES.length + 1;
  STROKES.push({ ink, w, tag, a, b, pts: q.map(([x, c], i) => {
    const k = i / n; let lo = 0, hi = 1; for (let j = 0; j < 22; j++) { const m = (lo + hi) / 2; if (smooth(m) < k) lo = m; else hi = m; }
    return [x + shake * noise(i * 0.16, seed), c + shake * noise(i * 0.16, seed + 400), a + (b - a) * (n ? lo : 0)];
  }) });
}
const ellipse = (x, c, rx, ry, from = -2.2, turns = 1.06, tilt = 0) => Array.from({ length: 73 }, (_, i) => { const a = from + turns * 2 * Math.PI * i / 72, g = 1 + 0.02 * Math.sin(a * 1.5 + rx), u = rx * g * Math.cos(a), v = ry * g * Math.sin(a); return [x + u * Math.cos(tilt) - v * Math.sin(tilt), c + u * Math.sin(tilt) + v * Math.cos(tilt)]; });

/** One-line handwriting. Each letter is [width, 'path', ...]; x-height 50, capitals 78, y down. */
const HAND = {
  N: [48, 'M1 0 L3 -77 L43 1 L46 -78'], S: [46, 'M42 -67 C35 -82 6 -84 5 -60 C5 -38 44 -44 43 -19 C42 5 9 5 1 -14'], 1: [24, 'M2 -60 L17 -77 L17 0'],
  y: [40, 'M3 -50 C5 -30 10 -14 19 -8', 'M37 -50 C32 -24 22 10 5 26'], e: [40, 'M4 -27 C14 -25 30 -28 36 -32 C35 -56 3 -58 3 -25 C3 4 30 5 38 -11'],
  a: [42, 'M34 -42 C22 -58 2 -46 3 -22 C4 4 25 5 33 -20', 'M35 -50 C33 -30 33 -4 43 -2'], r: [32, 'M4 -50 L6 0', 'M5 -27 C9 -44 18 -53 30 -47'],
  o: [42, 'M22 -50 C-3 -51 -3 1 19 1 C43 1 42 -51 18 -49'], n: [40, 'M4 -50 L5 0', 'M5 -28 C10 -54 34 -60 34 -30 L36 0'],
  p: [42, 'M4 -50 L6 28', 'M5 -30 C12 -58 41 -54 39 -25 C37 4 12 6 6 -12'], l: [18, 'M5 -82 L6 -10 C7 1 12 1 16 -3'],
  c: [38, 'M34 -41 C23 -58 2 -48 3 -23 C4 5 27 4 36 -11'], h: [40, 'M4 -82 L5 0', 'M5 -26 C10 -53 34 -58 34 -30 L36 0'],
  g: [42, 'M34 -42 C22 -58 2 -46 3 -22 C4 3 25 3 33 -20', 'M35 -50 L35 8 C34 33 9 32 3 17']
};
function trace(path) {
  const n = path.match(/[MLC]|-?[\d.]+/g), out = []; let i = 0, cmd, x = 0, y = 0; const num = () => Number(n[i++]);
  while (i < n.length) {
    if (/[MLC]/.test(n[i])) cmd = n[i++];
    if (cmd !== 'C') { x = num(); y = num(); out.push([x, y]); continue; }
    const [a, b, c, d, e, f] = [num(), num(), num(), num(), num(), num()];
    for (let k = 1; k <= 14; k++) { const t = k / 14, u = 1 - t; out.push([u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * e, u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * f]); }
    x = e; y = f;
  }
  return out;
}
const widthOf = (word, s) => [...word].reduce((w, l) => w + (l === ' ' ? 26 : HAND[l][0] + 7) * s, -7 * s);
/** Writes a word from time a to time b. (x, c) is the start of its base line; angle turns it. */
function write(word, x, c, s, a, b, { angle = 0, ...o } = {}) {
  const jobs = []; let at = 0;
  for (const l of word) { if (l === ' ') { at += 26 * s; continue; } for (const d of HAND[l].slice(1)) jobs.push(trace(d).map(([u, v]) => { const X = at + u * s, Y = v * s; return [x + X * Math.cos(angle) - Y * Math.sin(angle), c + X * Math.sin(angle) + Y * Math.cos(angle)]; })); at += (HAND[l][0] + 7) * s; }
  const len = jobs.map((p) => p.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 12 * s)), all = len.reduce((m, n) => m + n); let t = a;
  jobs.forEach((p, i) => { const d = (b - a) * len[i] / all; stroke(p, t, t + d * 0.86, { shake: 0.5, ...o }); t += d; });
}

// 7.0  a magnet, a saw, two magnets. The bars are boxes seen from a little above.
function bar(x, c, w, h, a, b) {
  const d = [20, -18], l = x, r = x + w, t = c - h / 2, m = c + h / 2, s = (b - a) / 3;
  stroke([[l, t], [l, m], [r, m], [r, t], [l - 3, t + 1]], a, a + s * 1.9);
  stroke([[l, t], [l + d[0], t + d[1]], [r + d[0], t + d[1]], [r + d[0], m + d[1]], [r, m]], a + s * 1.9, b - 0.03);
  stroke([[r, t], [r + d[0], t + d[1]]], b - 0.03, b + 0.03);
}
const one = put(1150, 7), two = one + 165;
bar(545, one, 330, 80, 7, 7.52);
write('N', 582, one + 27, 0.7, 7.5, 7.72); write('S', 800, one + 27, 0.7, 7.74, 7.96);
{ // the saw goes down with its teeth, and comes back up with its back
  const x = 706, top = one - 128, end = one + 74, teeth = []; for (let i = 0; i <= 22; i++) teeth.push([x + (i % 2 ? 11 : 0) + i * 0.4, top + (end - top) * i / 22]);
  stroke(teeth, 8.1, 8.32, { shake: 0.4, tag: 'saw' }); stroke([[x + 9, end], [x + 24, end - 4], [x + 48, top + 2], [x, top]], 8.36, 8.6, { shake: 0.6, tag: 'sawback' });
  stroke([[x + 2, top], [x - 4, top - 34], [x + 18, top - 52], [x + 44, top - 44], [x + 48, top + 1]], 8.6, 8.76); stroke(ellipse(x + 22, top - 22, 11, 10), 8.74, 8.84);
}
bar(508, two, 176, 80, 8.8, 9.12); bar(730, two, 176, 80, 9.08, 9.4);
write('N', 529, two + 26, 0.66, 9.32, 9.46); write('S', 630, two + 26, 0.66, 9.46, 9.6); write('N', 751, two + 26, 0.66, 9.6, 9.74); write('S', 852, two + 26, 0.66, 9.74, 9.88);

// 10.6  a superconducting loop, a lone pole that falls through it, and a wire that makes a step the size of the blue one
export const LOOP = { x: 670, c: put(1180, 10.65), rx: 75, ry: 30 };
export const POLE = { r: 29, from: LOOP.c - 118, to: LOOP.c + 150, a: 13, b: 14, seen: 12.3 };
export const WIRE = { x: 560, step: 200, at: 15.6, tip: 985, end: 17.25 };
stroke(ellipse(LOOP.x, LOOP.c, 75, 30, -2.6), 10.65, 11.12, { shake: 0.6 }); stroke(ellipse(LOOP.x, LOOP.c, 66, 23, -2.6), 11.1, 11.5, { shake: 0.6, w: 3.5 });
/** The pole is drawn round (0, 0), because it moves. */
export const POLE_STROKES = STROKES.length; stroke(ellipse(0, 0, 29, 29, -1.8, 1.08), 12.25, 12.6, { shake: 0.6, tag: 'pole' }); write('N', -14, 16, 0.6, 12.62, 12.9, { tag: 'pole' });
export const poleAt = (t) => POLE.from + (POLE.to - POLE.from) * smooth(Math.min(1, Math.max(0, (t - POLE.a) / (POLE.b - POLE.a))));
{ // the wire keeps level with the pen, so its speed is the paper's
  const pts = [], x0 = LOOP.x - 73, t0 = LOOP.c + PEN - WIRE.tip, tip = (t) => pos(t) + WIRE.tip - PEN;
  for (let t = t0 / YEAR; t < WIRE.end; t += 0.02) {
    const c = tip(t), down = (c - LOOP.c) / 90, s = t - WIRE.at, bend = x0 + (WIRE.x - x0) * smooth(Math.min(1, Math.max(0, down)));
    pts.push([bend + (s > 0 ? WIRE.step * (1 - Math.exp(-s / 0.035) * Math.cos(2 * Math.PI * s / 0.14)) : 0) + 0.8 * noise(c * 0.05, 9), c, t]);
  }
  STROKES.push({ ink: 'pencil', w: 5, tag: 'wire', a: pts[0][2], b: pts.at(-1)[2], pts });
}

// 19.8  the bracket is drawn at the pen, from one year line to the next, so it takes exactly one second
{
  const a = C(2002), b = C(2003), lag = (PEN - WIRE.tip) / YEAR, pts = [];
  stroke([[868, a], [899, a]], 2002 - KICK + lag - 0.12, 2002 - KICK + lag - 0.01, { tag: 'bracket' });
  for (let c = a; c <= b; c += 4) pts.push([900 + 0.8 * noise(c * 0.05, 3), c, c / YEAR + lag]);
  STROKES.push({ ink: 'pencil', w: 5, tag: 'bracket', a: pts[0][2], b: pts.at(-1)[2], pts });
  stroke([[899, b], [868, b]], 2003 - KICK + lag, 2003 - KICK + lag + 0.1, { tag: 'bracket' });
  write('1 year', 866 - widthOf('1 year', 0.8), (a + b) / 2 + 20, 0.8, 21.02, 21.62);
}
// 20.9  a red ring round every year that passes, from 2003 to 2007
for (let y = 2003; y <= 2007; y++) stroke(ellipse(127, C(y) + 46, 86, 39, -2.4 + 0.2 * noise(y, 5), 1.1, -0.05 + 0.03 * noise(y, 6)), y - KICK, y - KICK + 0.3, { ink: 'red', shake: 1.4 });

// 25.7  bigger loops, seen like the first one, and London's one step beside them
{
  const c = put(1130, 25.75), x = 680;
  [[70, 28, 25.75, 26.08], [120, 48, 26.17, 26.52], [170, 68, 26.6, 27.0]].forEach(([rx, ry, a, b]) => stroke(ellipse(x, c, rx, ry, -2.5), a, b, { w: 6 }));
  stroke([[884, c - 62], [884, c]], 27.98, 28.4, { ink: 'green', w: 6, shake: 0.6 }); stroke([[884, c], [932, c]], 28.5, 28.56, { ink: 'green', w: 6, shake: 0.4 }); stroke([[932, c], [932, c + 62]], 28.58, 29.0, { ink: 'green', w: 6, shake: 0.6 });
}

// 30.2  just one: the lone pole again. Then six equal steps, on the words "electric charge comes in equal steps"
{
  const c = put(1160, 30.3), x = 700; stroke(ellipse(x, c, 29, 29, -1.8, 1.08), 30.3, 30.64, { shake: 0.6 }); write('N', x - 14, c + 16, 0.6, 30.66, 30.94);
}
export const STAIRS = [33.11, 33.73, 34.44, 34.8, 35.08, 35.5];
{
  const c = put(1232, 33.11), x = 560;
  STAIRS.forEach((t, i) => stroke([[x + 50 * i, c - 50 * i], [x + 50 * i, c - 50 * (i + 1)], [x + 50 * (i + 1), c - 50 * (i + 1)]], t, t + (i < 5 ? Math.min(0.3, (STAIRS[i + 1] - t) * 0.85) : 0.3), { w: 6, shake: 0.5, tag: 'stairs' }));
  write('charge', x + 48, c - 116, 0.8, 34.0, 34.9, { angle: -Math.PI / 4 });
}

// 36.2  where the pen would go: an arrow one kick long, and a dashed line down the paper that stops before the last stamp
{
  const c = C(KICK + 36.95), end = C(2025.75), a = 36.6, b = 37.2, at = (y) => a + (b - a) * (y - c) / (end - c);
  stroke([[432, c], [600, c]], 36.2, 36.46, { shake: 0.6 }); stroke([[579, c - 15], [602, c], [579, c + 15]], 36.46, 36.58, { shake: 0.3 });
  write('one pole', 642, c + 14, 0.62, 36.62, 37.3);
  for (let y = c; y < end - 10; y += 46) STROKES.push({ ink: 'pencil', w: 5, tag: 'dash', a: at(y), b: at(y + 26), pts: [0, 13, 26].map((d) => [615 + 0.4 * noise(y + d, 2), y + d, at(y + d)]) });
}

// 48.9  forty lines through one point. The rule turns 58.5 degrees each time, which visits all forty and leaves them 4.5 degrees apart
export const STAR = []; {
  let t = 48.9;
  for (let i = 0; i < 40; i++) {
    const gap = Math.max(0.04, 0.75 * 0.7 ** i), a = (12 + 58.5 * i) * Math.PI / 180, c = YEAR * STOP, r = 450, d = Math.min(0.36, gap * 0.62), f = i % 2 ? -1 : 1;
    const e = [r + 9 * noise(i, 21), r + 9 * noise(i, 22)]; STAR.push({ t, angle: a, len: d });
    stroke([[DOT.x - f * e[0] * Math.cos(a), c - f * e[0] * Math.sin(a)], [DOT.x + f * e[1] * Math.cos(a), c + f * e[1] * Math.sin(a)]], t, t + Math.max(d, 0.034), { ink: 'star', w: 3, shake: 0.25, tag: 'star' });
    t += gap;
  }
}
/** The rule turns with the first lines and is then thrown off to the left; the last lines need no help. */
export const RULE = { in: 48.66, lines: 9, out: STAR[9].t };

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('cues.mjs')) {
  const speeds = []; for (let t = 0; t < LENGTH; t += 0.01) speeds.push(Math.round(speed(t)));
  console.log(JSON.stringify({ LENGTH, STOP, VOICE, LONDON, TICKS, KICK, LIFT, TAP, END_STAMP, KNOCK, KNOCK2, RETURN, RULE, STAR, POLE, speeds, joints: [STRIP.sheetA, STRIP.jointB, STRIP.jointC].map((c) => when(c, 58, 73)), strokes: STROKES.map(({ ink, tag, a, b, w, pts }) => ({ ink, tag, a, b, w, pts: pts.map((p) => p.map((v) => +v.toFixed(4))) })) }));
}
