/* Films the experiment on the site for shots 10 to 12: phone layout, 20 frames a second, played at 60, so three times real speed.
 *   node videos/films/02-one-of-these-comes-back/site.cjs      (the site must be running on http://localhost:3100)
 * Writes <scratch>/site/00000.jpg on, and site.json: which frame is what, where things are (in film pixels), and the result in the site's own words. */
const fs = require('node:fs'), path = require('node:path');
const { live } = require(path.resolve(__dirname, '../../kit/film.cjs'));
const OUT = process.env.SCRATCH || '/tmp/films/02', box = '#panel [data-xp="arrow-of-time"]', K = 3; // 360 page pixels are 1080 film pixels
fs.rmSync(`${OUT}/site`, { recursive: true, force: true });

live({ out: `${OUT}/site/`, fps: 20, width: 360, path: '/?map#arrow-of-time' }, async (s) => {
  const { page } = s, at = {}; let n = 0;
  const roll = async (frames) => { await s.roll(frames / 20); n += frames; };
  const says = () => page.evaluate((q) => document.querySelector(`${q} .xp-result`).textContent, box);
  const press = (name) => page.evaluate(([q, name]) => [...document.querySelectorAll(`${q} button`)].find((b) => b.textContent === name).click(), [box, name]);
  const until = async (words) => { while (!(await says()).includes(words)) await roll(1); };
  const places = () => page.evaluate(([q, K]) => {
    const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => +(v * K).toFixed(1)); }, x = document.querySelector(q), b = [...x.querySelectorAll('button')];
    return { stage: r(x.querySelector('.xp-stage')), canvas: r(x.querySelector('canvas')), go: r(b[0]), plain: r(b[1]), nudge: r(b[2]), result: r(x.querySelector('.xp-result')) };
  }, [box, K]);

  await page.waitForSelector(box);
  const top = await page.evaluate((q) => { const p = document.querySelector('#panel-scroll'); return document.querySelector(`${q} .xp-stage`).getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop - 14; }, box);
  await s.scrollTo(top, 0.1); n += 2; await roll(20);
  at.rest = n - 1; at.restPlaces = await places();
  at.go = n; await press('Let go'); await until('Spread out.'); at.spread = n - 1; at.spreadSays = await says();
  at.nudge = n; await press('Reverse, but nudge one particle by a hair');
  await s.scrollTo(top + 90, 1.5); n += 30; await until('made it back'); at.back = n - 1;
  await roll(4); at.end = n - 1; at.endPlaces = await places(); at.says = await says();
  fs.writeFileSync(`${OUT}/site.json`, JSON.stringify(at, null, 1)); console.log(JSON.stringify(at));
  if (!at.says.startsWith('23 particles of 300')) throw new Error(`the site says: ${at.says}`);
}).then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e); process.exit(1); });
