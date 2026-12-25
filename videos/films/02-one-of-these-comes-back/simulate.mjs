/* Computes every grain of every frame before anything is drawn, in the order it is shown.   node simulate.mjs   (about a minute)
 * Writes to <scratch>/sim/: one .bin a run (positions, 16 bits a number) and runs.json, which also has what sound.py needs: how fast the grains go. */
import fs from 'node:fs';
import { gas, BIG, SMALL, ONE } from './egg.mjs';
import { RUNS, FPS, frame, steps } from './cues.js';
const OUT = (process.env.SCRATCH || '/tmp/films/02') + '/sim'; fs.mkdirSync(OUT, { recursive: true });
const pack = (v) => Math.max(0, Math.min(65535, Math.round((v + 64) * 32)));                         // 1/32 of a unit is about 1/30 of a pixel
const info = {};

/** Brings g to `at` steps from the egg and writes where every grain is. Between two whole steps the place lies on the straight line between them. */
function place(g, at, to, k, sum) {
  while (g.dir > 0 ? g.t < at : g.t > at) g.step();
  const w = g.dir > 0 ? at - g.t + 1 : g.t + 1 - at; let v = 0;
  for (let i = 0; i < g.n; i++) {
    const x = (g.px[i] + (g.x[i] - g.px[i]) * w) / ONE, y = (g.py[i] + (g.y[i] - g.py[i]) * w) / ONE;
    to[k++] = pack(x); to[k++] = pack(y); v += Math.hypot(g.x[i] - g.px[i], g.y[i] - g.py[i]);
  }
  sum.push(v / g.n / ONE);                                                                            // mean speed, units a step
}
function film(name, g, run) {
  const a = frame(run[0][0]), b = frame(run.at(-1)[1]), xy = new Uint16Array((b - a + 1) * g.n * 2), v = [];
  for (let f = a; f <= b; f++) place(g, steps(run, f), xy, (f - a) * g.n * 2, v);
  const rate = v.map((s, i) => +(s * Math.abs(steps(run, a + i + 1) - steps(run, a + i))).toFixed(4)); // units a frame
  fs.writeFileSync(`${OUT}/${name}.bin`, xy); info[name] = { first: a, frames: b - a + 1, n: g.n, speed: rate }; console.log(name, `frames ${a} to ${b}, ${g.n} grains, ${g.home()} exactly home at the end`);
  return g;
}
const still = (name, sets) => { const xy = new Uint16Array(sets.flat(2).map(pack)); fs.writeFileSync(`${OUT}/${name}.bin`, xy); info[name] = { first: 0, frames: sets.length, n: sets[0].length }; };
const small = () => gas(SMALL.pts, SMALL.H);

const big = gas(BIG.pts, BIG.H).run(2000).reverse(); film('big', big, RUNS.big);
const out = film('out', small(), RUNS.out);
fs.writeFileSync(`${OUT}/heading.bin`, new Float32Array(Array.from({ length: out.n }, (_, i) => [(out.x[i] - out.px[i]) / ONE, (out.y[i] - out.py[i]) / ONE]).flat()));

// The bet. Both boxes are turned round. In the top one the grain nearest the middle is moved by one whole number.
const bottom = small().run(1600).reverse(), top = small().run(1600).reverse(), moved = top.middle(); top.nudge(moved);
film('bottom', bottom, RUNS.back); film('top', top, RUNS.back);
Object.assign(info, { grains: bottom.n, moved, homeBottom: bottom.home(), homeTop: top.home() });
if (bottom.home() !== 1711 || top.home() !== 0) throw new Error('the bet does not come out as the film says');

// The wall: 101 states of the same box, 40 steps apart, none of them an egg. The one above the egg is the top box, just as the bet left it.
const w = small().run(1600), wall = []; for (let i = 0; i < 101; i++) wall.push(w.run(40).xy());
still('wall', [SMALL.pts, top.xy(), ...wall]);

// Today, tomorrow and two yesterdays.
film('breaks', small(), RUNS.breaks);
film('tomorrow', small().run(60).forget(99), RUNS.tomorrow);
film('counted', small().run(60).forget(99).reverse(), RUNS.counted);
const real = film('real', small().run(60).reverse(), RUNS.real); info.homeReal = real.home();
if (real.home() !== 1711) throw new Error('the real yesterday is not an egg');

info.fps = FPS; fs.writeFileSync(`${OUT}/runs.json`, JSON.stringify(info));
console.log('grain', moved, 'ends at', top.x[moved] / ONE, top.y[moved] / ONE);
