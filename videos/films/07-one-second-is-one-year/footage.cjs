/*
 * The two pages of the site that are taped into the strip, as JPEG frames.
 *   node videos/films/07-one-second-is-one-year/footage.cjs still   the Coming up list, one frame        -> $SCRATCH/coming/
 *   node videos/films/07-one-second-is-one-year/footage.cjs work    the page for this question, 60 fps   -> $SCRATCH/work/
 * The site must be running on http://localhost:3100 (node scripts/dev-server.mjs dist 3100).
 */
const path = require('node:path'), fs = require('node:fs');
const { live } = require(path.resolve(__dirname, '../../kit/film.cjs'));
const SCRATCH = process.env.SCRATCH ?? '/tmp/films/07', CALM = '*:focus,*:focus-visible{outline:none!important}';

/** The last row of Coming up, 10 px under the tabs. Nothing on this page moves. */
const still = () => live({ out: `${SCRATCH}/coming/`, width: 360, path: '/?map', css: `.coming{padding-bottom:900px}${CALM}` }, async (s) => {
  await s.tap('#menu'); await s.page.clock.runFor(1500); await s.tap('#tab-next'); await s.page.clock.runFor(1500);
  const row = await s.page.evaluate(() => {
    const pane = document.querySelector('#pane'), rows = [...pane.querySelectorAll('.coming *')].filter((e) => !e.children.length && e.textContent.trim() === '2036');
    const e = rows.at(-1); pane.scrollTop += e.getBoundingClientRect().top - pane.getBoundingClientRect().top - 10;
    return { text: e.closest('li, a, button, article')?.innerText, date: e.getBoundingClientRect().top * 3 };
  });
  console.log(row); await s.page.clock.runFor(600); await s.roll(1 / 30);
});

/** The camera settles for 4 s unfilmed and LEAD s filmed, then the top of the page, one flick, and the three groups. Seconds must match PAGE in cues.mjs. */
const FPS = 60, LEAD = 1, TOP = 2.3, FLICK = 0.8, HOLD = 4.4, FROM = 900, TO = 3700, END = 4592;
const work = () => live({ out: `${SCRATCH}/work/`, width: 360, fps: FPS, path: '/?map#magnetic-monopoles', css: CALM }, async (s) => {
  await s.page.clock.runFor(4000); await s.roll(LEAD + TOP);
  // The middle of the flick jumps from 900 to 3700, so that nothing between is ever a readable frame.
  const N = Math.round(FLICK * FPS), ease = (t) => t * t * (3 - 2 * t), long = FROM + END - TO;
  for (let i = 1; i <= N; i++) {
    const d = long * ease(i / N);
    await s.page.evaluate((y) => { document.querySelector('#panel-scroll').scrollTop = y; }, d < FROM ? d : d + TO - FROM); await s.tick();
  }
  await s.roll(HOLD);
});

const which = process.argv[2]; fs.mkdirSync(SCRATCH, { recursive: true });
({ still, work })[which]().then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e); process.exit(1); });
