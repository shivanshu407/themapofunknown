/*
 * The site itself, for 51.5 s to 65.1 s of the film. Run from the top of the repository with the site on port 3100.
 *   node videos/films/03-the-middle-of-the-night/footage.cjs /tmp/films/03        writes site/00000.jpg on, and site.json
 * Three stretches are kept: the light and the page coming up (a), the flick (b), and the page dropping away (c).
 * Between b and c the page stands still, so film.js holds the last frame of b.
 */
const fs = require('node:fs'), path = require('node:path');
const { live } = require(process.cwd() + '/videos/kit/film.cjs');
const top = process.argv[2] ?? '/tmp/films/03';
const FPS = 30, WARM = 6; // seconds thrown away while the site's own camera is still flying
const HIDE = '#labels .mark:not([data-id="milky-seas"]), #labels .sea, #labels .rung, #bar, #foot, #depth, #trail, #hint, #welcome';

/** cubic-bezier(0.2, 0.8, 0.2, 1), as in the site's map.css */
const ease = (x) => { if (x >= 1) return 1; let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (.6 * (1 - m) * m + m ** 3 < x) a = m; else b = m; } return 2.4 * (1 - a) ** 2 * a + 3 * (1 - a) * a * a + a ** 3; };

(async () => {
  const out = path.join(top, 'site/');
  fs.rmSync(out, { recursive: true, force: true });
  const note = { fps: FPS };
  await live({ out, width: 360, path: '/?map#milky-seas', hide: HIDE, css: '*:focus{outline:none!important}#panel{transition:none!important}' }, async (s) => {
    let n = 0; const tick = async () => { await s.tick(); n++; };
    const st = await s.page.addStyleTag({ content: '/**/' });
    const panel = (pct, tall = 62) => st.evaluate((e, [p, h]) => { e.textContent = `#panel{transform:translateY(${p}%)!important;height:${h}dvh!important}`; }, [pct, tall]);
    await panel(110);
    for (let i = 0; i < WARM * FPS; i++) await tick();
    note.a = n;
    for (let i = 0; i < 24; i++) await tick();
    for (let i = 0; i <= 20; i++) { await panel(110 * (1 - i / 20) ** 3); await tick(); }
    for (let i = 0; i < 30; i++) await tick();
    note.b = n;
    // The flick, one step a frame as s.scrollTo does it. The site makes the page taller as it is scrolled, from 62 to 100 per cent in 0.45 s, with a CSS transition
    // that would run in real time between our frames. So it is switched off and the same curve is set by hand. The top of the page is noted for film.js.
    note.tops = []; const from = await s.page.evaluate(() => document.querySelector('#panel-scroll').scrollTop);
    for (let i = 1; i <= 18; i++) {
      const t = i / 18; await panel(0, 62 + 38 * ease(i / FPS / .45)); await s.page.evaluate((y) => { document.querySelector('#panel-scroll').scrollTop = y; }, from + (1478 - from) * t * t * (3 - 2 * t)); await tick();
      note.tops.push(await s.page.evaluate(() => Math.round(document.querySelector('#panel').getBoundingClientRect().top * 3)));
    }
    note.held = n - 1;
    note.c = n;
    for (let i = 1; i <= 9; i++) { await panel(110 * (i / 9) ** 2, 100); await tick(); }
    for (let i = 0; i < 24; i++) await tick();
    note.end = n;
  });
  fs.writeFileSync(path.join(top, 'site.json'), JSON.stringify(note, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
