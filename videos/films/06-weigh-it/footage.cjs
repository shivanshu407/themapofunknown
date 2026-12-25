/*
 * Film 06: everything that comes from the site, http://localhost:3100. Nothing on the site is changed.
 *   node videos/films/06-weigh-it/footage.cjs [/tmp/films/06]
 * Writes into <scratch>/site/
 *   run/00000.jpg ...    shots 5 and 6, one JPEG for each frame of film named in site.json "runs"
 *   page.png             shot 4: the page at rest.  bare.png: the same with the 43 dots left out, so that ours can land in their places
 *   s1501.png ...        the page from the read-out down to the fourth idea, in overlapping pieces. film.html scrolls these itself
 *   site.json            where the words we underline and the handles we touch are, in pixels of film
 */
const fs = require('node:fs'), path = require('node:path');
const { live } = require(path.resolve(__dirname, '../../kit/film.cjs'));
const cue = JSON.parse(fs.readFileSync(path.join(__dirname, 'cues.json'), 'utf8'));
const out = path.join(process.argv[2] ?? process.env.FILM_SCRATCH ?? '/tmp/films/06', 'site'); fs.mkdirSync(out, { recursive: true });
const css = '#panel-scroll .measure{padding-right:48px!important}';                       // keeps the site's own words left of x 950
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const between = (t, [a, b]) => ease((t - a) / (b - a)), F = cue.fps;

live({ out: path.join(out, 'run') + '/', width: 400, css }, async (s) => {
  const p = s.page, k = 1080 / 400;
  const at = (y) => p.evaluate((y) => { document.querySelector('#panel-scroll').scrollTop = y; }, y);
  const stars = (v) => p.evaluate((v) => { const e = document.querySelectorAll('.xp input[type=range]')[0]; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const still = async (name) => { await p.clock.runFor(700); await p.evaluate(() => { for (const a of document.getAnimations()) try { a.finish(); } catch {} }); await p.screenshot({ path: path.join(out, name + '.png') }); };
  const boxes = (sel) => p.evaluate(([sel, k]) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map((n) => +(n * k).toFixed(1)); }), [sel, k]);
  /** The boxes of a run of words, one for each line it is broken over. */
  const words = (phrase, root) => p.evaluate(([phrase, root, k]) => {
    const w = document.createTreeWalker(document.querySelector(root), NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const i = n.data.indexOf(phrase); if (i < 0) continue; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + phrase.length); return [...r.getClientRects()].filter((q) => q.width > 1).map((q) => [q.x, q.y, q.right, q.bottom].map((v) => +(v * k).toFixed(1))); }
    return null;
  }, [phrase, root, k]);

  await s.open('dark-matter'); await p.clock.runFor(6000); await at(300); await p.clock.runFor(1500);      // the first scroll makes the page full height
  await at(963); await p.clock.runFor(700);
  const site = { chart: await boxes('.xp canvas'), stars: await boxes('.xp input[type=range]'), runs: [] };

  // The site draws a measured dot as a circle 3 px in radius. For one still that one call draws nothing; then it is put back.
  await p.evaluate(() => { const c = CanvasRenderingContext2D.prototype; window.__arc = c.arc; c.arc = function (x, y, r, ...a) { return r === 3 ? undefined : window.__arc.call(this, x, y, r, ...a); }; });
  await stars(cue.stars[0]); await still('bare');
  await p.evaluate(() => { CanvasRenderingContext2D.prototype.arc = window.__arc; });
  await stars(cue.stars[0]); await still('page');

  // Shot 5, then shot 6. A run is a stretch of film with something moving on the page: [first frame, last frame, number of its first JPEG].
  let shot = 0; const weigh = (x) => stars(Math.round(cue.stars[0] + (cue.stars[1] - cue.stars[0]) * x));
  const run = async (a, b, each) => { const i = Math.ceil(a * F), j = Math.ceil(b * F); site.runs.push([i, j, shot]); for (let f = i; f <= j; f++, shot++) { await each(f / F, f); await s.tick(); } };
  await run(cue.drag[0], cue.drag[1] + .7, (t) => t <= cue.drag[1] + .04 && weigh(between(t, cue.drag)));
  await run(cue.back[0], cue.halo - .9, async (t, f) => {
    if (t <= cue.back[1] + .04) await weigh(1 - between(t, cue.back));
    if (t >= cue.up[0]) await at(963 + 70 * between(t, cue.up));
    if (f === Math.ceil(cue.tap * F)) { site.toggle = await boxes('.xp-switch'); await s.tap('.xp-switch'); }
  });
  await still('fits'); site.halo = await boxes('.xp input[type=range]');

  site.strip = [1501, 2051, 2601, 3151, 3496];
  for (const y of site.strip) { await at(y); await still('s' + y); if (y === 1501) site.about = await words('nothing about what it is', '#panel'); if (y === 3496) { site.nodm = await words('with no dark matter at all', '#panel'); site.fourth = await words('Different gravity', '#panel'); } }
  fs.writeFileSync(path.join(out, 'site.json'), JSON.stringify(site, null, 1)); console.log(JSON.stringify(site));
}).then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e); process.exit(1); });
