// The one cue list of the film. The page draws from it and sound.py plays from it (through score.json), so a tap is seen and heard on the same frame.
//   node score.mjs score.json      writes every sound with its time
import { write } from './letters.mjs';
import { measure } from './measure.mjs';
import * as geo from './geo.mjs';

export const LONG = 55, FPS = 60;
export const AT = { hook: 0, claim: 3, one: 6.3, two: 9.6, three: 13.3, four: 17.4, pause: 21.4, verdict: 26.6, shrink: 29, wild: 31.7, out: 35.1, paper: 37.35, pen: 39.1, found: 41.3, fall: 46.35, dive: 48.65 };

const steps = (a, b, n, r) => Array.from({ length: n }, (_, k) => a + (b - a) * (1 - r ** k) / (1 - r ** (n - 1)));
export const CUE = {
  underline: [0.30, 0.90], numerals: [1.40, 1.72, 2.04, 2.36],
  corners: [4.60, 4.85, 5.10, 5.35],
  smooth: [6.45, 7.35], thrown: [7.45, 8.25],
  jagged: [9.90, 10.70], copies: [[10.80, 11.35], [11.50, 12.05], [12.20, 12.75]],
  three: 13.80, pick: 14.40, jumps: [14.90, 15.30, 15.70, 16.05, 16.40], jump: 0.15,
  swing: [17.90, 19.10],
  numeralsAgain: [22.60, 23.50, 24.40, 25.30], ticks: [26.70, 27.15, 27.60], tick: 0.24, strike: [28.15, 28.31],
  slide: [29.15, 29.55], nine: steps(29.55, 31.15, 9, 0.8),
  wild: [31.88, 32.50], teeth: steps(32.55, 33.20, 12, 0.84), push: [33.40, 35.10], collapse: [35.10, 35.50], drift: [35.75, 36.85],
  penDown: 39.10, penUp: 41.30, button: 42.40, press: [46.10, 46.35], ring: 51.08
};
/** How far the picture has pushed in on the dot. */
export const zoom = (t) => 2.6 ** (Math.min(CUE.push[1], Math.max(CUE.push[0], t)) - CUE.push[0]);
/** The moments in the push when one more tooth has come up out of the dot. */
export const fresh = Array.from({ length: 5 }, (_, k) => CUE.push[0] + (k + 0.5) * Math.log(1 / 0.72) / Math.log(2.6)).filter((t) => t < CUE.push[1] - 0.05);

/** The eraser. bands: which heights it cleans; none means all of the board. */
export const WIPES = [
  { t: 3.00, d: 0.40, bands: [[230, 532], [1262, 1500]] }, { t: 6.30, d: 0.40 }, { t: 13.30, d: 0.34, bands: [[230, 480]] }, { t: 21.40, d: 0.36 },
  { t: 29.00, d: 0.40 }, { t: 31.70, d: 0.36 }, { t: 35.10, d: 0.30, bands: [[230, 500]] }, { t: 37.35, d: 0.40, board: true }
];
export const front = (w, t) => { const u = Math.min(1, Math.max(0, (t - w.t) / w.d)); return -190 + 1700 * (0.75 * u + 0.25 * u * u * (3 - 2 * u)); };
/** Whole drawings that shrink and leave to the left. */
export const FLY = [{ t: 9.60, d: 0.35 }, { t: 17.40, d: 0.35 }];

// ---------------------------------------------------------------- handwriting: [first stroke, last stroke], lines of [text, x, baseline, size, align]
const T = (id, a, b, c, ...lines) => ({ id, a, b, c, lines });
export const ROWS = [500, 778, 1056, 1334];
const ROW = [['Every smooth loop', 'has a square on it.'], ['Smooth loops can', 'copy any loop, closer', 'and closer.'], ['Take their squares.', 'Pick well, and the', 'corners settle.'], ['Squares that settle', 'always settle into', 'a square.']];
export const TEXT = Object.fromEntries([
  T('title', -9, -8, 'W', ['Four lines of proof.', 60, 355, 118], ['One is false.', 60, 475, 118]),
  ...[0, 1, 2, 3].map((i) => T(`big${i + 1}`, -9, -8, 'W', [String(i + 1), 170 + 223 * i, 1440, 150, 'center'])),
  T('claim', 3.08, 3.95, 'W', ['Claim: every loop', 60, 350, 96], ['has a square on it.', 60, 450, 96]),
  T('corners', 4.60, 5.40, 'Y', ['all four corners', 505, 1370, 66, 'center']),
  T('n1', 6.38, 6.52, 'W', ['1', 60, 350, 110]), T('line1', 6.42, 7.24, 'W', ['Every smooth loop', 140, 340, 78], ['has a square on it.', 140, 425, 78]),
  T('n2', 9.76, 9.90, 'W', ['2', 60, 350, 110]), T('line2', 9.80, 10.62, 'W', ['Smooth loops can copy any', 140, 340, 78], ['loop, closer and closer.', 140, 425, 78]),
  T('n3', 13.38, 13.52, 'W', ['3', 60, 350, 110]), T('line3', 13.42, 14.24, 'W', ['Take their squares. Pick well,', 140, 340, 77], ['and the corners settle.', 140, 425, 77]),
  T('n4', 17.56, 17.70, 'W', ['4', 60, 350, 110]), T('line4', 17.60, 18.42, 'W', ['Squares that settle always', 140, 340, 78], ['settle into a square.', 140, 425, 78]),
  T('which', 21.50, 21.84, 'W', ['Which one?', 60, 330, 104]), T('here', 21.82, 22.10, 'P', ['Pause here.', 560, 330, 72]),
  ...ROWS.flatMap((y, i) => [T(`row${i + 1}n`, 21.70 + 0.05 * i, 21.84 + 0.05 * i, 'W', [String(i + 1), 60, y + 40, 120]),
    T(`row${i + 1}`, 21.60 + 0.05 * i, 21.94 + 0.05 * i, 'W', ...ROW[i].map((s, j) => [s, 440, y + 20 + (j - (ROW[i].length - 1) / 2) * 66, 62])),
    T(`ask${i + 1}`, CUE.numeralsAgain[i], CUE.numeralsAgain[i] + 0.10, 'P', ['?', 114, y + 6, 74])]),
  T('point', 29.10, 29.92, 'W', ['Squares can shrink', 60, 350, 104], ['to a point.', 60, 460, 104]),
  T('wildest', 31.80, 32.62, 'W', ['On the wildest loops,', 60, 350, 100], ['maybe they all do.', 60, 455, 100]),
  T('sketch', 32.60, 32.95, 'W', ['a sketch', 505, 1476, 60, 'center']),
  T('rule', 35.17, 35.49, 'W', ['Nobody can rule that out.', 60, 350, 84])
].map((x) => [x.id, x]));
// Q.E.D.: three letters and one proud full stop
const QED = write('Q.E.D.', 505, 1420, 120, { align: 'center', seed: 12 }), QT = [[20.20, 20.42], [20.42, 20.45], [20.48, 20.68], [20.68, 20.71], [20.74, 20.94], [21.04, 21.06]];
export const STOP = { t: 21.04, at: QED[5].strokes[0][0] };

/** Every stroke of a piece of writing: { pts, w, c, a, b (from, to), dot }. Letters start one after the other and each takes its time, as fast writing looks. */
const pens = new Map();
export function pen(id) {
  if (pens.has(id)) return pens.get(id);
  const out = [], x = TEXT[id];
  const letter = (l, size, c, a, b) => { const len = l.strokes.map((s) => s.length < 2 ? size * 0.05 : measure(s).len + size * 0.08), all = len.reduce((p, q) => p + q, 0); let u = a; l.strokes.forEach((s, i) => { const v = u + (b - a) * len[i] / all; out.push({ pts: s, w: size * 0.088, c, a: u, b: u + (v - u) * 0.94, dot: s.length < 2, seed: out.length + 1 }); u = v; }); };
  if (id === 'qed') QED.forEach((l, i) => letter(l, 120, 'W', ...QT[i]));
  else {
    const all = x.lines.flatMap(([s, px, y, size, align], j) => [...write(s, px, y, size, { align, seed: id.length * 7 + s.length + j }).map((l) => ({ ...l, size })), { ch: ' ', strokes: [], w: size * 0.5 }]); all.pop();
    const wide = all.reduce((n, l) => n + l.w, 0), each = all.length < 2 ? x.b - x.a : Math.min(0.16, (x.b - x.a) * 0.34); let s = 0;
    for (const l of all) { const a = x.a + (x.b - x.a - each) * (all.length < 2 ? 0 : s / (wide - all[all.length - 1].w || 1)); if (l.strokes.length) letter(l, l.size, x.c, a, a + each * (l.ch.match(/[.,]/) ? 0.4 : 1)); s += l.w; }
  }
  pens.set(id, out); return out;
}
TEXT.qed = { id: 'qed', a: 20.20, b: 21.06, c: 'W' };

// ---------------------------------------------------------------- sound
/** k: tap (semi: semitones up, lock: with a clear note under it), line (a drawn stroke of len pixels), write, wipe, swish, snap, pen, low, wind, ping. g: loudness, x: where in the frame. */
export function sounds() {
  const S = [], add = (k, t, o) => S.push({ k, t: +t.toFixed(4), ...o });
  const L = (pts, c) => Math.round(measure(pts, c).len);
  add('line', CUE.underline[0], { d: 0.60, len: 420, squeak: true, g: 1, x: 460 });
  CUE.numerals.forEach((t, i) => add('tap', t, { semi: i * 2, g: 1, x: 170 + 223 * i }));
  for (const w of WIPES) add('wipe', w.t, { d: w.d, g: w.bands ? 0.8 : 1 });
  for (const id of Object.keys(TEXT)) { if (TEXT[id].a < 0 || id.startsWith('ask')) continue; for (const s of pen(id)) if (!(id === 'qed' && s.dot && s.a > 21)) add(s.dot ? 'dab' : 'write', s.a, { d: +(s.b - s.a).toFixed(4), len: s.dot ? 6 : Math.round(measure(s.pts).len), g: +(s.w / 7).toFixed(2), x: Math.round(s.pts[0][0]) }); }
  CUE.corners.forEach((t, i) => add('tap', t, { semi: 5 + i, g: 0.55, x: geo.firstSquare[i][0] }));
  add('line', CUE.smooth[0], { d: 0.90, len: L(geo.smooth, true), squeak: true, g: 1, x: 505 });
  add('swish', CUE.thrown[0], { d: 0.7, g: 0.6 }); add('tap', CUE.thrown[1], { semi: 0, g: 1, lock: true, x: 540 });
  for (const f of FLY) add('swish', f.t, { d: f.d, g: 0.8 });
  add('line', CUE.jagged[0], { d: 0.80, len: L(geo.jagged, true), scratch: true, g: 0.95, x: 505 });
  CUE.copies.forEach(([a, b], i) => add('line', a, { d: b - a, len: L(geo.copy(i), true), g: [0.85, 0.6, 0.42][i], x: 505 }));
  add('tap', CUE.three, { semi: 7, g: 0.4, x: 505 }); add('tap', CUE.pick, { semi: 0, g: 1.05, x: 505 });
  CUE.jumps.forEach((t, i) => add('tap', t + CUE.jump * 0.9, { semi: [4, 7, 9, 10, 10][i], g: [0.85, 0.75, 0.68, 0.62, 0.62][i], x: 505 }));
  for (let k = 0; k < 6; k++) add('swish', CUE.swing[0] + 0.2 * k, { d: 0.26, g: 0.62 - 0.07 * k });
  add('tap', CUE.swing[1], { semi: 0, g: 1, lock: true, x: 505 }); add('tap', STOP.t, { semi: -4, g: 1.5, x: STOP.at[0] });
  CUE.numeralsAgain.forEach((t, i) => add('tap', t, { semi: 0, g: 1.1, x: 90 }));
  CUE.ticks.forEach((t, i) => add('line', t, { d: CUE.tick, len: 190, g: 0.9, tick: true, x: 90 }));
  add('line', CUE.strike[0], { d: CUE.strike[1] - CUE.strike[0], len: 540, g: 1.9, hard: true, x: 680 }); add('snap', CUE.strike[1], { g: 1.2, x: 930 });
  CUE.nine.forEach((t, k) => add('tap', t, { semi: k * 1.5, g: 0.95 * 0.80 ** k, x: 505 }));
  add('line', CUE.wild[0], { d: 0.62, len: 2600, scratch: true, squeak: true, g: 0.9, x: 505 });
  // The taps that never arrive: one row for the twelve teeth, then one more each time a tooth comes up, each row fading in low and out high.
  CUE.teeth.forEach((t, k) => add('tap', t, { semi: k, g: 0.8 * 0.86 ** k, x: 300 + 17 * k }));
  add('fall', CUE.push[0], { d: CUE.push[1] - CUE.push[0], g: 0.6 });
  add('gather', CUE.collapse[0], { d: 0.36, g: 0.7 });
  add('paper', AT.paper + 0.12, { d: 0.5, g: 0.5 });
  add('pen', CUE.penDown, { d: CUE.penUp - CUE.penDown, g: 0.8 });
  add('tap', CUE.penUp + 0.58, { semi: 0, g: 0.6, lock: true, soft: true, x: 490 }); add('low', CUE.penUp + 0.58, { d: 3.6, g: 0.5 });
  add('swish', CUE.button, { d: 0.3, g: 0.25 }); add('tap', CUE.press[1] - 0.03, { semi: -5, g: 0.7, soft: true, x: 540 });
  add('wind', AT.fall, { d: 1.2 }); add('sea', AT.fall + 1.2, { d: LONG - AT.fall - 1.2 }); add('ping', CUE.ring, { g: 0.8, x: 583 });
  return S.sort((a, b) => a.t - b.t);
}
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('score.mjs')) { const fs = await import('node:fs'); const s = sounds(); fs.writeFileSync(process.argv[2], JSON.stringify({ long: LONG, silences: [[25.40, 26.60], [35.50, 37.35]], sounds: s })); console.log(`${s.length} sounds`); }
