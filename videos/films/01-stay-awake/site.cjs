/*
 * Films the five pieces of the real site that this film needs, as JPEG frames plus one JSON of where things are on screen.
 *   node videos/films/01-stay-awake/site.cjs [--only sleep,map] [--still 1]
 * Writes $FILM_TMP/site/<name>/00000.jpg ... and $FILM_TMP/site/<name>.json : [{ light: [x, y], trail: [[x, y], ...] }, ...]
 * --still films only the first, middle and last frame of each shot, into site-stills/.
 */
const path = require('node:path'), fs = require('node:fs');
const { cinema } = require(path.resolve(__dirname, '../../kit/film.cjs'));
const TMP = process.env.FILM_TMP ?? '/tmp/films/01', argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(`--${n}`); return i < 0 ? undefined : argv[i + 1]; };
const STILL = !!arg('still'), only = arg('only')?.split(',');

/** The first and last frame of the film in which each piece can be seen. film.js uses the same numbers. */
const SHOTS = {
  lid: { from: 260, to: 379 },
  sleep: { from: 806, to: 929, id: 'sleep', next: 'complex-cells', in: 7 },
  cells: { from: 933, to: 1086, id: 'complex-cells', next: 'are-we-alone', came: 'sleep', in: 6 },
  silence: { from: 1090, to: 1244, id: 'are-we-alone', next: 'complex-cells', came: 'complex-cells', in: 5 },
  map: { from: 1248, to: 1536 }
};
module.exports = { SHOTS };

// Names swap sides when the camera slides, so all of them are hidden here and film.js sets the ones it needs in the site's own type.
const hide = '#bar,#foot,#hint,#welcome,#trail,#skip,#depth,#panel,#compass,#tools,#labels';

/** Runs in the page. Takes hold of the camera the site has already placed, so that a shot can arrive and leave along a trail. */
function rig({ id, next, came }) {
  const w = stage.world; let cam;
  w.scene.onBeforeRender = (r, s, c) => { cam = c; };
  if (id) { w.open(id); w.hot(next, true); } w.step(1 / 30);
  const q = Object.fromEntries(stage.data.questions.map((x) => [x.id, x.pos])), own = cam.lookAt; window.push = { in: 0, out: 0, back: 0 };
  // toward: a unit step from this light to another one, flattened a little so the camera does not dive into the hill
  const toward = (a, b) => { const v = [0, 1, 2].map((i) => q[b][i] - q[a][i]), n = Math.hypot(...v); return v.map((x) => x / n); };
  const IN = came ? toward(id, came) : [0, 1, 0], OUT = next && id ? toward(id, next) : [0, 0, 0];
  cam.lookAt = function (x, y, z) {
    const p = this.position, k = 1 + push.back, t = [x, y, z].map((v, i) => v + IN[i] * push.in + OUT[i] * push.out);
    p.set(x + (p.x - x) * k + IN[0] * push.in + OUT[0] * push.out, y + (p.y - y) * k + IN[1] * push.in + OUT[1] * push.out, z + (p.z - z) * k + IN[2] * push.in + OUT[2] * push.out);
    return own.call(this, ...t);
  };
  window.where = () => {
    const at = (p) => { const v = p.clone().project(cam); return v.z < 1 ? [+((v.x + 1) * 540).toFixed(1), +((1 - v.y) * 960).toFixed(1)] : null; }, trails = [];
    w.scene.traverse((o) => { if (o.userData?.path && o.userData.to === next) trails.push(o.userData.path.map(at).filter(Boolean)); });
    return { trail: trails[0] ?? [], light: trails[0]?.[0] ?? null };
  };
  for (let i = 0; i < 60; i++) w.step(1 / 30);
}

const glide = (s) => Math.exp(-s * 4);                      // arriving: fast at first, then settling
const leave = (left) => left > 0.3 ? 0 : ((0.3 - left) / 0.3) ** 2; // leaving: only the last third of a second, as the lids come down

async function film(name) {
  const s = SHOTS[name], N = s.to - s.from + 1, rows = [], out = `${TMP}/${STILL ? 'site-stills' : 'site'}/${name}/`;
  await cinema({ out, hide }, async (c) => {
    if (s.id) await c.page.evaluate(`(${rig})(${JSON.stringify(s)})`);
    else if (name === 'map') {
      await c.page.evaluate(() => { window.map = () => { stage.world.jump(0, 4.2); stage.world.step(1 / 30); }; for (let i = 0; i < 30; i++) map(); });
      // The way you came, measured on the real map. The film draws it, so it can grow.
      rows.push(await c.page.evaluate(() => {
        const w = stage.world; let cam; w.scene.onBeforeRender = (r, s, c) => { cam = c; };
        w.setWake(['sleep', 'complex-cells', 'are-we-alone']); map();
        const at = (p) => { const v = p.clone().project(cam); return [+((v.x + 1) * 540).toFixed(1), +((1 - v.y) * 960).toFixed(1)]; }, got = [];
        w.scene.traverse((o) => { if (o.userData?.wait === 0 && o.geometry?.parameters?.path) got.push(o.geometry.parameters.path.getPoints(80).map(at)); });
        w.setWake([]); map(); return got;
      }));
    }
    for (let i = 0; i < N; i++) {
      const t = i / 30, on = !STILL || i === 0 || i === N >> 1 || i === N - 1;
      if (name === 'map') await c.page.evaluate(() => map());
      else if (name === 'lid') await c.page.evaluate((k) => { stage.world.jump(0.86 + 0.12 * k, 3.0 + 0.05 * k); stage.world.step(1 / 30); }, i / (N - 1));
      else {
        const p = { in: s.in * glide(t), back: 0.16 * glide(t) - 0.045 * (t / (N / 30)), out: 3.4 * leave((N - 1 - i) / 30) };
        rows.push(await c.page.evaluate(([p, dt]) => { window.push = p; stage.world.step(dt); return where(); }, [p, 1 / 30]));
      }
      if (on) await c.frame();
    }
  });
  fs.writeFileSync(out.slice(0, -1) + '.json', JSON.stringify(rows)); return name;
}

if (require.main === module) (async () => {
  const t0 = Date.now();
  for (const n of only ?? Object.keys(SHOTS)) console.log(await film(n), Math.round((Date.now() - t0) / 1000) + ' s');
})().catch((e) => { console.error(e); process.exit(1); });
