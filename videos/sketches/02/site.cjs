const { live } = require('/mnt/project-files/videos/kit/film.cjs');
const css = '#panel-foot{} ';
live({ out: '/tmp/tom2/site/box.mp4', fps: 20, width: 360, path: '/?map#arrow-of-time' }, async (s) => {
  const { page, roll } = s, sel = '#panel [data-xp="arrow-of-time"]', T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
  const press = (name) => page.evaluate(([q, n]) => [...document.querySelectorAll(q + ' button')].find((b) => b.textContent === n).click(), [sel, name]);
  const said = () => page.evaluate((q) => document.querySelector(q + ' .xp-result').textContent, sel);
  const where = () => page.evaluate((q) => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 3)); }, k = document.querySelector(q); return JSON.stringify({ canvas: r(k.querySelector('canvas')), let: r(k.querySelectorAll('button')[0]), nudge: r(k.querySelectorAll('button')[2]), says: r(k.querySelector('.xp-result')) }); }, sel);
  await page.waitForSelector(sel);
  const top = await page.evaluate((q) => { const s = document.querySelector('#panel-scroll'); return document.querySelector(q + ' .xp-stage').getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 14; }, sel);
  await s.scrollTo(top, 0.1); await roll(1); log(top, await where());
  await page.screenshot({ path: 'a.png' });
  await press('Let go'); let n = 0; while (!(await said()).startsWith('Spread out')) { await roll(0.05); n++; } log('spread after frames', n, await said());
  await page.screenshot({ path: 'b.png' });
  await press('Reverse, but nudge one particle by a hair'); n = 0;
  await s.scrollTo(top + 90, 1.5); n += 30;
  while (!(await said()).includes('made it back')) { await roll(0.05); n++; } log('back after frames', n, await said(), await where());
  await roll(0.2); await page.screenshot({ path: 'c.png' });
}).then((r) => console.log(r));
