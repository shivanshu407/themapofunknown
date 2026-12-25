/*
 * Asks the film page where every light and the string are on every beat, and when the gold wave reaches each light.
 *   node probe.cjs <scratch folder> out.json        sound.py and check.py read it, so that sound and picture cannot disagree
 */
const fs = require('node:fs'), path = require('node:path'), { chromium } = require('playwright'), { serve } = require('../../kit/canvas.cjs');
(async () => {
  const s = await serve(process.argv[2]), browser = await chromium.launch(), page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${s.address().port}/${path.relative(path.resolve(__dirname, '../../..'), path.join(__dirname, 'film.html')).split(path.sep).join('/')}`);
  await page.evaluate(() => window.ready);
  fs.writeFileSync(process.argv[3], JSON.stringify(await page.evaluate(() => ({ beats: window.beats(), answers: window.answers() })), null, 1));
  const near = await page.evaluate(() => window.clearance()); console.log('the string comes nearest to words, in pixels: ' + near.slice(0, 5).map((n) => `${n[0]} (frame ${n[1]}, ${n[2]})`).join(', '));
  await browser.close(); s.close();
})().catch((e) => { console.error(e); process.exit(1); });
