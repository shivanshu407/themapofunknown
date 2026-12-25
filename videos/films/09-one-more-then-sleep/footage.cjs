/*
 * Films the real site for "One More, Then Sleep", as JPEG frames in the scratch folder.
 *   node footage.cjs sea     sea/00000.jpg on: the sink and the rise in one take, and sea/lights.json: where the eight oldest lights are in every frame
 *   node footage.cjs phone   phone/00000.jpg on: the site as a visitor has it, over the map, then the press on "Take me somewhere"
 * sea --test  films a handful of frames spread over the shot.
 */
const path = require('node:path'), fs = require('node:fs');
const { cinema, live } = require(path.resolve(__dirname, '../../kit/film.cjs'));
const cues = JSON.parse(fs.readFileSync(path.join(__dirname, 'cues.json'))), { sink, rise, sea, phone } = cues.site;
const OUT = process.env.FILM_SCRATCH ?? '/tmp/films/09', test = process.argv.includes('--test'), FPS = 30;
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

/** Where the camera is at film time t. One take: down the slope, a rest, up to the map, a hold. */
function camera(t) {
  if (t < rise.from) { const e = smooth((t - sink.from) / (sink.to - sink.from)); return { u: sink.u[0] + (sink.u[1] - sink.u[0]) * e, th: sink.th[0] + (sink.th[1] - sink.th[0]) * e }; }
  const e = smooth((t - rise.from) / (rise.to - rise.from)); return { u: rise.u[0] + (rise.u[1] - rise.u[0]) * e, th: sink.th[1] };
}

async function filmSea() {
  const out = `${OUT}/${test ? 'sea-test' : 'sea'}/`, N = Math.round((sea.to - sea.from) * FPS), every = test ? 30 : 1, rows = [];
  const r = await cinema({ out, width: 432, hide: '#bar, #panel, #hint, #welcome, #trail, #skip, #compass, #tools, #foot, #labels' }, async (c) => {
    // The pink tag is only rewritten on every third step, so each frame takes three steps and draws the last.
    await c.page.evaluate(() => {
      const r = stage.world.renderer, draw = r.render, tag = document.querySelector('#depth'); let cam, quiet = false; tag.style.transition = 'none';
      r.render = (s, k) => { cam = k; if (!quiet) draw.call(r, s, k); };
      window.moment = (p, dt) => { quiet = true; stage.world.jump(p.u, p.th); stage.world.step(dt); stage.world.step(0); quiet = false; stage.world.step(0); return cam; };
    });
    // The tag reads wrong years for the first thirty or so steps of a new page, so the way down is gone over once before filming.
    for (let i = 0; i <= 60; i++) await c.page.evaluate((p) => { moment(p, 1 / 30); }, camera(sink.from + (sink.to - sink.from) * i / 60));
    for (let i = 0; i < N; i += every) {
      const t = sea.from + i / FPS, tag = 1 - clamp((t - sink.tagOut[0]) / (sink.tagOut[1] - sink.tagOut[0]));
      rows.push(await c.page.evaluate(([p, dt, tag, ids]) => {
        const cam = moment(p, dt), V = cam.position.constructor, label = document.querySelector('#depth');
        if (tag < 1) label.style.opacity = tag; if (tag <= 0) label.style.display = 'none';
        return Object.fromEntries([['tag', label.textContent], ...ids.map((id) => { const v = new V(...stage.data.questions.find((q) => q.id === id).pos).project(cam); return [id, [+((v.x + 1) * 540).toFixed(1), +((1 - v.y) * 960).toFixed(1), v.z < 1 ? 1 : 0]]; })]);
      }, [camera(t), 1 / FPS, tag, cues.rings.map((r) => r.id)]));
      await c.frame();
    }
  });
  fs.writeFileSync(`${out}lights.json`, JSON.stringify(rows)); return r;
}

async function filmPhone() {
  const out = `${OUT}/phone/`; let start = 0;
  const r = await live({ out, width: 360, path: '/?map', css: '*:focus{outline:none!important}' }, async (s) => {
    const before = async (sec) => { await s.roll(sec); start += Math.round(sec * FPS); };   // on the way to the map, not used in the film
    await s.open('ageing'); await before(4); await s.tap('#panel-close'); await before(1.5); await s.page.keyboard.press('Home');
    await s.page.evaluate(() => document.activeElement?.blur()); await before(2);   // or the light just read about keeps its question open over the other names
    await s.roll(phone.press - phone.from);
    // The button is random and skips what has been visited. The dice are borrowed for one click, so that it lands on the whales.
    await s.page.evaluate(({ id, seen }) => { const L = MOTU.data.questions.filter((q) => !seen.includes(q.id)), i = L.findIndex((q) => q.id === id), R = Math.random;
      Math.random = () => (i + 0.5) / L.length; document.querySelector('#drift').click(); Math.random = R;
      for (const a of document.getAnimations()) if (a.playState === 'running') { a.pause(); a.currentTime = 0; } // the page's rise starts now, and waits for the film
    }, { id: 'whale-song', seen: ['ageing'] });
    await s.roll(0.5);
    const got = await s.page.evaluate(() => document.querySelector('#panel').getAttribute('aria-label') + ' | ' + location.hash);
    if (!got.endsWith('#whale-song')) throw new Error('landed on ' + got);
    await s.roll(phone.to - phone.press - 0.5);
  });
  fs.writeFileSync(`${out}start.json`, JSON.stringify({ start })); return r;
}

(async () => { const t0 = Date.now(); console.log(JSON.stringify(await (process.argv[2] === 'phone' ? filmPhone() : filmSea())), Math.round((Date.now() - t0) / 1000) + ' s'); })().catch((e) => { console.error(e); process.exit(1); });
