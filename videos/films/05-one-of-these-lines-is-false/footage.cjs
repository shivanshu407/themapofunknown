// The site's part of the film in one take: the blank sheet, the loop, the site's own square, the fall and the flight to its light.
//   node videos/films/05-one-of-these-lines-is-false/footage.cjs      writes <scratch>/site/00000.jpg on. Needs the site at http://localhost:3100
const path = require('node:path');
const { live } = require(path.join(__dirname, '../../kit/film.cjs'));
const OUT = process.env.FILM_SCRATCH ?? '/tmp/films/05';
(async () => {
  const { drawn } = await import('./geo.mjs');
  console.log(await live({ out: `${OUT}/site/`, fps: 60, width: 360, path: '/', hide: '#panel, #foot, #hint, #welcome' }, async (s) => {
    // The faint loop draws itself over and over. Run on, unfilmed, until the sheet is bare, so that the wipe uncovers its beginning.
    const bare = () => s.page.evaluate(() => { const c = document.getElementById('sheet'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] !== d[0] || d[i + 2] !== d[2]) return false; return true; });
    for (let i = 0; i < 500 && !(await bare()); i++) await s.page.clock.runFor(16);
    await s.roll(1.75);                                  // shot 12: the sheet behind the wipe
    await s.drag(drawn, 2.2);                            // shot 13
    await s.roll(3.2);                                   // shot 14: the film holds the last of these, because at 3.4 s the site changes its sentence
    await s.tap('#intro-fall'); await s.roll(2.3);       // shot 15
    await s.open('inscribed-square'); await s.roll(6.4); // shots 16 and 17
  }));
})().catch((e) => { console.error(e); process.exit(1); });
