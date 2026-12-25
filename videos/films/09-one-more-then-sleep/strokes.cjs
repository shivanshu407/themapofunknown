/* Writes down every crayon stroke in the film (when, how long, how far), so that sound.py can scratch each one.   node strokes.cjs strokes.json */
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');
const { serve } = require('../../kit/canvas.cjs');
(async () => {
  const s = await serve(process.env.FILM_SCRATCH ?? '/tmp/films/09'), b = await chromium.launch(), p = await b.newPage();
  await p.goto(`http://127.0.0.1:${s.address().port}/${path.relative(path.resolve(__dirname, '../../..'), __dirname)}/film.html`);
  const all = await p.evaluate(async () => { await window.ready; return window.strokes(); });
  fs.writeFileSync(process.argv[2], JSON.stringify(all)); console.log(`${all.length} strokes, ${all.filter((x) => x.name === 'arrows').length / 2} arrows`);
  await b.close(); s.close();
})().catch((e) => { console.error(e); process.exit(1); });
