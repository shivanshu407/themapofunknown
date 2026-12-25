/*
 * The child's handwriting, letter by letter, as the strokes a hand makes. Not a font: no two letters come out the same, and it is written, not uncovered.
 * Units: a capital is 1 high, y goes up from the line, x goes right. "|" lifts the crayon, a point given twice is a corner.
 */
import { rng } from '/videos/kit/kit.js';
import { stroke } from './crayon.js';

const LETTERS = {
  a: [0.56, '.45,.5 .24,.62 .04,.44 .05,.14 .22,0 .4,.14 .46,.42 | .46,.62 .45,.2 .54,0'],
  b: [0.52, '0,1 .02,.5 .03,.01 | .03,.36 .2,.6 .43,.44 .42,.12 .22,-.02 .03,.1'],
  d: [0.57, '.45,.48 .26,.61 .04,.42 .05,.12 .22,-.02 .43,.14 | .47,1 .46,.5 .48,0'],
  e: [0.52, '.05,.32 .25,.33 .43,.37 .38,.56 .21,.63 .04,.44 .04,.18 .2,0 .43,.1'],
  g: [0.55, '.45,.48 .25,.62 .04,.44 .06,.16 .24,.03 .43,.2 | .47,.61 .47,.1 .42,-.26 .22,-.37 .03,-.25'],
  h: [0.53, '0,1 .01,.5 .02,0 | .02,.34 .18,.58 .36,.5 .42,.25 .43,0'],
  i: [0.2, '.06,.58 .06,.3 .08,0 | .05,.83 .08,.8'],
  k: [0.5, '0,1 .01,.5 .02,0 | .4,.6 .04,.25 .04,.25 .24,.12 .44,-.02'],
  l: [0.2, '.05,1 .05,.5 .07,0'],
  m: [0.74, '.02,.58 .03,0 | .03,.36 .16,.59 .3,.48 .32,0 | .32,.36 .46,.59 .6,.48 .63,0'],
  n: [0.54, '.02,.58 .03,0 | .03,.33 .2,.6 .39,.48 .43,.2 .44,0'],
  o: [0.53, '.26,.61 .06,.46 .04,.16 .22,-.01 .42,.14 .44,.42 .27,.62 .14,.56'],
  p: [0.53, '.02,.58 .03,.1 .02,-.38 | .03,.38 .22,.61 .44,.44 .42,.12 .22,-.01 .04,.12'],
  r: [0.4, '.02,.58 .03,0 | .03,.3 .15,.53 .36,.57'],
  s: [0.45, '.37,.5 .2,.63 .05,.5 .14,.34 .31,.25 .36,.1 .2,-.02 .02,.09'],
  t: [0.44, '.19,.92 .18,.4 .22,.04 .37,.05 | .0,.6 .38,.63'],
  u: [0.54, '.03,.58 .04,.2 .17,-.01 .35,.08 .43,.32 | .44,.58 .44,.2 .47,0'],
  w: [0.68, '.0,.58 .15,.02 .15,.02 .3,.44 .3,.44 .45,.02 .45,.02 .6,.6'],
  y: [0.5, '.02,.58 .22,.12 | .44,.6 .22,.12 .05,-.36'],
  D: [0.64, '.03,1 .04,0 | .0,.98 .38,.88 .53,.5 .38,.1 .0,.01'],
  E: [0.58, '.04,1 .03,.5 .05,0 | .02,.98 .46,1 | .04,.52 .37,.54 | .04,.02 .48,.0'],
  H: [0.62, '.0,1 .02,0 | .5,1 .49,0 | .0,.5 .52,.53'],
  K: [0.6, '.02,1 .03,0 | .48,.98 .05,.42 .05,.42 .52,0'],
  N: [0.62, '.02,0 .03,1 .03,1 .47,.0 .47,.0 .5,1.02'],
  O: [0.68, '.32,1 .06,.76 .03,.28 .28,-.01 .55,.24 .56,.72 .34,1.01 .18,.95'],
  S: [0.54, '.04,.84 .22,1 .42,.84 .34,.6 .12,.44 .04,.2 .24,-.01 .45,.14'], // the wrong way round
  T: [0.6, '.28,1 .29,0 | .0,.99 .56,.97'],
  W: [0.82, '.0,1 .18,0 .18,0 .35,.7 .35,.7 .54,0 .54,0 .72,1.02'],
  Y: [0.6, '.0,1 .27,.48 | .55,1 .27,.48 .2,.24 .16,0'],
  0: [0.58, '.26,1 .05,.72 .04,.26 .25,0 .46,.24 .48,.72 .3,1.01 .16,.95'],
  2: [0.6, '.05,.8 .22,1 .43,.86 .36,.52 .03,.02 .03,.02 .52,.05'],
  3: [0.58, '.04,.9 .26,1.01 .44,.82 .34,.6 .16,.54 .16,.54 .42,.46 .48,.2 .27,0 .02,.12'],
  9: [0.56, '.45,.76 .27,1 .06,.84 .1,.58 .3,.52 .45,.72 | .47,.9 .45,.4 .38,0'],
  ' ': [0.36, '']
};

const parse = (s) => s.split('|').filter((x) => x.trim()).map((x) => x.trim().split(/\s+/).map((p) => p.split(',').map(Number)));

/**
 * One line of writing. o: { x, y (the line it stands on), cap (height of a capital), col, w, seed, from, dur, rise (slope of the line), align, press, squeeze, gap }
 * Returns strokes, timed one after another with the crayon lifted between them.
 */
export function write(text, o) {
  const R = rng((o.seed ?? 1) * 577 + 3), cap = o.cap, sq = o.squeeze ?? 1, gap = o.gap ?? 0.15, near = (k) => (R() - 0.5) * 2 * k, parts = []; let pen = 0;
  for (const ch of text) {
    const [wide, lines] = LETTERS[ch], a = near(0.075), k = 1 + near(0.075), up = near(0.045), c = Math.cos(a), s = Math.sin(a);
    for (const line of parse(lines)) {
      let was = null, moved = null;
      parts.push(line.map((p) => { if (was && was[0] === p[0] && was[1] === p[1]) return moved; was = p; const x = (p[0] + near(0.014)) * k, y = (p[1] + near(0.016)) * k; return (moved = [(pen + (x * c - y * s) * sq) * cap, -(x * s + y * c + up) * cap]); }));
    }
    pen += (wide * k + gap + near(0.03)) * sq;
  }
  const wide = (pen - gap * sq) * cap, left = o.x - (o.align === 'right' ? wide : o.align === 'center' ? wide / 2 : 0), rise = o.rise ?? 0;
  const lines = parts.map((p) => { let was, now; return p.map((q) => { if (q === was) return now; was = q; return (now = [left + q[0], o.y + q[1] - q[0] * rise]); }); });
  const w = o.w ?? cap * 0.125, made = lines.map((p, i) => stroke(p, { col: o.col, w, seed: (o.seed ?? 1) * 100 + i, hand: 0.25, press: o.press ?? 1.12, step: 3, from: 0, dur: 1 }));
  if (o.from === undefined) return made.map((s) => Object.assign(s, { from: -99, dur: 0.1, to: -98.9 }));
  const lift = 0.16 * cap, all = made.reduce((n, s) => n + s.len + cap * 0.15, lift * (made.length - 1)), per = o.dur / all; let t = o.from;
  for (const s of made) { s.from = t; s.dur = (s.len + cap * 0.15) * per; s.to = s.from + s.dur; t = s.to + lift * per; }
  made.wide = wide; made.left = left; return made;
}
