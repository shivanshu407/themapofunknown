/* What the child draws. Every function returns strokes; `at` is when the hand begins, in seconds of film. */
import { rng } from '/videos/kit/kit.js';
import { stroke, WHITE, YELLOW, PINK, BLUE, GREEN, TAN, DARK, DIM } from './crayon.js';

/** A ring as a child closes one: past where it began, and not quite on it. */
export const round = (cx, cy, rx, ry = rx, o = {}) => { const n = o.n ?? 12, a0 = o.start ?? -1.3, turn = 6.283 + (o.past ?? 0.35), out = []; for (let i = 0; i <= n; i++) { const a = a0 + turn * i / n, d = 1 + (i / n - 0.5) * (o.spiral ?? 0.05); out.push([cx + rx * d * Math.cos(a), cy + ry * d * Math.sin(a)]); } return out; };

/** Where the upright line x crosses a run of points, or null. */
const heightAt = (pts, x) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; if (x >= a[0] && x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return null; };

export const EYE = [430, 770];
export function shark() {
  const back = [[-60, 640], [60, 560], [260, 470], [520, 420], [800, 400], [1140, 410]], belly = [[-60, 1010], [40, 1080], [200, 1150], [460, 1210], [760, 1240], [1140, 1250]], R = rng(3), out = [];
  // Colouring in: up and down without lifting, round the eye, in a hurry, over the line here and short of it there.
  let slant = 0.3; const lean = (x, y) => x - (y - 800) * slant; let run = [], up = false;
  const flush = () => { if (run.length > 2) out.push(stroke(run, { col: DIM, w: 17, seed: 300 + out.length, press: 0.6 + R() * 0.24, hand: 1, step: 9 })); run = []; };
  for (let x = -230; x < 1330;) {
    let top = 0, foot = 0; for (let k = 0, y = 500; k < 4; k++) { y = heightAt(back, Math.max(-60, Math.min(1139, lean(x, y)))) ?? 500; top = y; } for (let k = 0, y = 1150; k < 4; k++) { y = heightAt(belly, Math.max(-60, Math.min(1139, lean(x, y)))) ?? 1150; foot = y; }
    top += 26 - R() * 34; foot += -30 + R() * 36; if (R() < 0.12) top += 40; if (R() < 0.12) foot -= 50;
    const cut = []; for (let y = 560; y < 1000; y += 6) { const dx = lean(x, y) - EYE[0], dy = y - EYE[1]; if ((dx / 172) ** 2 + (dy / 162) ** 2 < 1) cut.push(y); }
    const ends = cut.length ? [[top, cut[0] - R() * 14], [cut.at(-1) + R() * 14, foot]] : [[top, foot]];
    if (ends.length > 1) { flush(); for (const [a, b] of ends) if (b - a > 25) out.push(stroke([[lean(x, a), a], [lean(x, (a + b) / 2) + 4, (a + b) / 2], [lean(x, b), b]], { col: DIM, w: 17, seed: 500 + out.length, press: 0.62 + R() * 0.2, hand: 1 })); }
    else { const line = up ? [foot, top] : [top, foot]; run.push([lean(x, line[0]), line[0]], [lean(x, line[0]), line[0]], [lean(x, (top + foot) / 2) + (R() - 0.5) * 14, (top + foot) / 2], [lean(x, line[1]), line[1]]); up = !up; if (R() < 0.08) { flush(); x += 12; } }
    slant = Math.max(0.16, Math.min(0.42, slant + (R() - 0.5) * 0.07)); x += 17 + R() * R() * 30; if (R() < 0.05) x += 16;
  }
  flush();
  out.push(stroke(back, { w: 16, seed: 1, hand: 1.9 }), stroke(belly, { w: 16, seed: 2, hand: 1.9 }));
  out.push(stroke([[884, 404], [930, 330], [1006, 262], [1006, 262], [1010, 330], [1046, 402]], { w: 15, seed: 3, hand: 1.6 })); // a fin, too small and too far back
  // The mouth, with seven teeth, all in a row and none the same
  const lip = [[14, 992], [70, 1030], [150, 1058], [330, 1082], [486, 1040]]; out.push(stroke(lip, { w: 14, seed: 4, hand: 1.6 }));
  const teeth = [[70, 26, 40], [122, 30, 46], [180, 28, 38], [236, 34, 54], [298, 28, 40], [350, 30, 48], [402, 26, 34]];
  teeth.forEach(([x, w, h], i) => { const y = heightAt(lip, x), z = heightAt(lip, x + w); out.push(stroke([[x, y], [x + w * 0.45, y + h], [x + w * 0.45, y + h], [x + w, z]], { w: 9, seed: 10 + i, hand: 0.5 })); });
  // Five gills, crowded up against the edge of the page
  for (let i = 0; i < 5; i++) out.push(stroke([[972 + i * 27 + (i % 2) * 5, 640 - i * 6 + (i % 3) * 16], [957 + i * 27, 764], [974 + i * 26, 884 - (i % 2) * 30]], { w: 11, seed: 20 + i }));
  return out;
}

export function eye() {
  const [x, y] = EYE, out = [stroke(round(x, y, 150, 141), { col: YELLOW, w: 18, seed: 31 }), stroke(round(x + 3, y + 2, 111, 105, { start: 0.6 }), { col: YELLOW, w: 9, seed: 32 })], spiral = [];
  for (let i = 0; i <= 74; i++) { const a = i * 0.62, r = 60 * (1 - i / 80); spiral.push([x + 2 + r * Math.cos(a), y + 1 + r * 0.98 * Math.sin(a)]); }
  out.push(stroke(spiral, { col: DARK, w: 19, seed: 33, press: 1.6, hand: 0.5 }), stroke(round(x + 2, y + 1, 63, 62, { start: 2 }), { w: 9, seed: 34, hand: 0.5, press: 1.5 }), stroke([[401, 752], [408, 741], [415, 748], [406, 755], [409, 747]], { w: 15, seed: 35, press: 2.6, hand: 0 }));
  return out;
}
/** The blink: two drawings, one a beat: half shut, and shut (then the eye itself is not drawn). The lids are the colour of the shark. */
export function blink(n) {
  const [x, y] = EYE, out = [], lid = n ? 1 : 0.42, R = rng(60 + n);
  for (let i = 0; i < 11; i++) { const dx = -128 + i * 25.5, top = y - Math.sqrt(1 - (dx / 150) ** 2) * 138, foot = y - 138 + lid * 138 + (1 - (dx / 150) ** 2) * (n ? 30 : 26) * lid; out.push(stroke([[x + dx + 8, top], [x + dx - 4, foot]], { col: DIM, w: 24, seed: 610 + i + n * 20, press: 1.5, hand: 0.3 })); }
  if (n) for (let i = 0; i < 9; i++) { const dx = -108 + i * 27, foot = y + Math.sqrt(1 - (dx / 150) ** 2) * 132; out.push(stroke([[x + dx + 6, y + 30 - R() * 8], [x + dx - 4, foot]], { col: DIM, w: 24, seed: 660 + i, press: 1.5, hand: 0.3 })); }
  const arc = [[x - 146, y + 6], [x - 70, y - 138 + lid * 158], [x + 6, y - 138 + lid * 172], [x + 80, y - 138 + lid * 156], [x + 147, y + 2]]; out.push(stroke(arc, { w: 14, seed: 680 + n }));
  if (n) for (let i = 0; i < 5; i++) out.push(stroke([[x - 92 + i * 46, y + 24 + (2 - Math.abs(2 - i)) * 5], [x - 104 + i * 52, y + 62 + (2 - Math.abs(2 - i)) * 8]], { w: 10, seed: 690 + i, hand: 0.2 }));
  out.push(stroke(round(x, y, 150, 141), { col: YELLOW, w: 18, seed: 31 })); return out;
}

export function hat() {
  const out = [stroke([[262, 474], [300, 398], [372, 236], [372, 236], [418, 344], [454, 440]], { col: PINK, w: 14, seed: 41 }), stroke([[256, 474], [328, 480], [402, 460], [460, 432]], { col: PINK, w: 14, seed: 42 })];
  out.push(stroke([[298, 414], [342, 432], [426, 372]], { col: YELLOW, w: 11, seed: 43 }), stroke([[326, 344], [356, 362], [402, 318]], { col: YELLOW, w: 11, seed: 44 }));
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3, r = 26 + (i % 3) * 7; out.push(stroke([[372, 222], [372 + r * Math.cos(a), 222 + r * Math.sin(a)]], { col: YELLOW, w: 9, seed: 45 + i, hand: 0.2 })); }
  return out;
}

/* ---------- the two animals ---------- */
const BODY = [[-190, 70], [-168, 0], [-120, -60], [-40, -90], [40, -95], [112, -72], [170, -30], [228, 14], [235, 45], [206, 66], [170, 80], [60, 92], [-60, 94], [-150, 90], [-196, 64]], TAIL = [[-190, 60], [-240, 22], [-290, 20], [-322, 52], [-352, 66]], LEGS = [-120, -60, 70, 120];
/** The outline both share. With `at`, it is drawn in `dur` seconds; without, it is there. */
export function body(cx, cy, col, at, dur) {
  const put = (p) => p.map(([x, y]) => [cx + x, cy + y]), parts = [[BODY, 13], [TAIL, 11], ...LEGS.map((x, i) => [[[x, 86], [x + 4 - i * 2, 122 + (i % 2) * 7], [x + 28, 125 + (i % 2) * 7]], 11]), [round(160, 4, 7, 7, { n: 7, spiral: 1.2, past: 5 }), 10]];
  const made = parts.map(([p, w], i) => stroke(put(p), { col, w, seed: 700 + i })); if (at === undefined) return made;
  const all = made.reduce((n, s) => n + s.len + 40, 0); let t = at; for (const s of made) { s.from = t; s.dur = dur * s.len / all; s.to = s.from + s.dur; t = s.to + dur * 40 / all; } return made;
}
export function mouseOnly(cx, cy, at, dur) {
  const R = rng(8), out = [stroke(round(cx + 92, cy - 108, 40, 37, { start: 1.9 }), { w: 12, seed: 720, from: at, dur: 0.2 })];
  for (const [a, b] of [[-6, 88], [6, 92], [18, 86]]) out.push(stroke([[cx + 226, cy + 34 + a * 0.4], [cx + 226 + b * 0.62, cy + 28 + a * 1.5]], { w: 7, seed: 721 + a, hand: 0.3, from: at + 0.22 + (a + 6) * 0.004, dur: 0.05 }));
  for (let i = 0; i < 46; i++) { const u = i / 45, x = cx - 150 + u * 316 + (R() - 0.5) * 30, y = cy + 62 - Math.sin(u * 2.9 + 0.12) * 134 * ((i * 0.618) % 1); out.push(stroke([[x, y], [x - 12 - R() * 10, y + 15 + R() * 9]], { col: TAN, w: 8, seed: 730 + i, hand: 0.2, from: at + 0.34 + i * (dur - 0.34) / 46, dur: 0.02 })); }
  return out;
}
export function ratOnly(cx, cy, at, dur) {
  const out = [], n = [[-104, 96, -14], [-44, 118, -18], [22, 108, -12]], step = dur / 5; let t = at;
  for (const [x, h, b] of n) { out.push(stroke([[cx + x, cy - 58], [cx + x + b, cy - 58 + h * 0.5], [cx + x + b * 0.2, cy - 58 + h]], { col: PINK, w: 8, seed: 770 + x, from: t, dur: step * 0.7 })); t += step; }
  for (const x of [204, 178]) { out.push(stroke([[cx + x, cy + 64], [cx + x + 6, cy + 122], [cx + x + 6, cy + 122], [cx + x + 22, cy + 120], [cx + x + 22, cy + 120], [cx + x + 20, cy + 56]], { w: 9, seed: 780 + x, hand: 0.3, from: t, dur: step * 0.75 })); t += step; }
  return out;
}

/** One hundred and three arrows, about fifteen a second. No two point the same way. */
export function arrows(from, to) {
  const R = rng(103), spots = [], cols = [WHITE, YELLOW, PINK, BLUE, GREEN], out = [];
  // Anywhere there is room: each takes the emptiest of a few places tried, as a child fills a page.
  for (let i = 0; i < 103; i++) { let best = null, far = -1; for (let k = 0; k < 60; k++) { const p = [78 + R() * 924, 306 + R() * 930], d = Math.min(1e9, ...spots.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))); if (d > far) { far = d; best = p; } } spots.push(best); }
  for (let n = 0; n < 40; n++) spots.forEach((p, i) => spots.forEach((q, j) => { const dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy); if (i !== j && d < 84) { p[0] = Math.max(74, Math.min(1006, p[0] + dx / d * (84 - d) * 0.25)); p[1] = Math.max(304, Math.min(1240, p[1] + dy / d * (84 - d) * 0.25)); } }));
  spots.forEach(([x, y], i) => {
    const a = i * 137.5 * Math.PI / 180, L = 30 + (R() - 0.5) * 8, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, t = from + (to - from) * i / (spots.length - 1), col = cols[(i * 3 + (i >> 2)) % 5], tip = [x + dx * L, y + dy * L], b = (R() - 0.5) * 10;
    out.push(stroke([[x - dx * L, y - dy * L], [x + nx * b, y + ny * b], tip], { col, w: 10, seed: 900 + i, hand: 0.3, from: t, dur: 0.045 }));
    out.push(stroke([[tip[0] - dx * 21 + nx * 17, tip[1] - dy * 21 + ny * 17], tip, tip, [tip[0] - dx * 20 - nx * 18, tip[1] - dy * 20 - ny * 18]], { col, w: 10, seed: 1100 + i, hand: 0.2, from: t + 0.05, dur: 0.045 }));
  });
  out.count = spots.length; return out;
}

/** The phone's edge: once round, corners cut, not quite meeting. */
export function frame(x, y, w, h, at, dur) {
  const r = 46; return [stroke([[x + r + 70, y - 3], [x + w / 2, y + 4], [x + w - r, y - 2], [x + w - 8, y + 10], [x + w + 1, y + r], [x + w + 6, y + h / 2], [x + w - 1, y + h - r], [x + w - 10, y + h - 8], [x + w - r, y + h + 2], [x + w / 2, y + h - 5], [x + r, y + h + 3], [x + 9, y + h - 9], [x - 2, y + h - r], [x - 6, y + h / 2], [x + 1, y + r], [x + 11, y + 9], [x + r, y - 4], [x + r + 96, y + 6]], { col: YELLOW, w: 16, seed: 51, from: at, dur })];
}

/** A hand with its thumb out, drawn round the thumb tip at 0, 0. Points are the outline, going round. */
export const HAND = [[330, 420], [250, 330], [176, 250], [120, 196], [62, 142], [18, 92], [-14, 40], [-22, 2], [2, -20], [34, -10], [66, 34], [112, 74], [150, 92], [150, 92], [120, 40], [104, -30], [112, -66], [142, -64], [158, -20], [182, 44], [182, 44], [176, -26], [184, -84], [214, -90], [230, -40], [240, 40], [240, 40], [246, -20], [266, -66], [294, -58], [296, -4], [294, 60], [294, 60], [312, 24], [340, 6], [360, 30], [352, 90], [346, 150], [380, 220], [440, 300]];
export function hand() {
  const nail = [[-10, 4], [4, -8], [20, 2], [24, 24], [10, 30], [-6, 20], [-11, 4]];
  return [stroke(HAND, { w: 14, seed: 91 }), stroke(nail, { col: PINK, w: 8, seed: 92, hand: 0.3 })];
}
