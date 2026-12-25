const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  async function run(name, vp, dsf, mobile, base, opts = {}) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dsf, isMobile: mobile, hasTouch: mobile, locale: 'en-GB', reducedMotion: opts.calm ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage(); await p.goto(base); await p.waitForTimeout(2500);
    const root = p.locator('[data-xp="arrow-of-time"]'); 
    try { await root.waitFor({ timeout: 40000 }); } catch (e) { console.log(name, 'no xp', p.url(), (await p.locator('body').innerText()).slice(0, 300)); await ctx.close(); return; }
    await root.scrollIntoViewIfNeeded();
    const say = () => root.locator('.xp-result').innerText();
    const btn = (n) => root.getByRole('button', { name: n });
    const press = async (n) => mobile ? btn(n).tap() : btn(n).click();
    const until = (re) => p.waitForFunction((s) => new RegExp(s).test(document.querySelector('[data-xp="arrow-of-time"] .xp-result').innerText), re, { timeout: 180000, polling: 100 });
    const out = [];
    const seq = opts.seq ?? ['nudge'];
    for (const [i, s] of seq.entries()) {
      if (i && opts.reload) { await p.reload(); await p.waitForTimeout(2500); await root.waitFor(); await root.scrollIntoViewIfNeeded(); }
      const t0 = Date.now();
      if (i && !opts.reload) await press('Start again'); else await press('Let go');
      if (s.startsWith('early')) { await p.waitForTimeout(+s.slice(5)); } else await until('Spread out');
      const t1 = Date.now();
      if (i === 0 && opts.shot) await p.screenshot({ path: opts.shot + '-spread.png' });
      await press(s === 'plain' ? 'Reverse every particle' : 'Reverse, but nudge one particle by a hair');
      await until('made it back|Perfect|Not exact');
      out.push(`${s}: ${(await say()).replace(/\n/g, ' ')} [out ${((t1 - t0) / 1000).toFixed(1)}s back ${((Date.now() - t1) / 1000).toFixed(1)}s]`);
      if (i === 0 && opts.shot) await p.screenshot({ path: opts.shot + '-done.png' });
    }
    console.log(name, p.url(), '\n   ' + out.join('\n   ')); await ctx.close();
  }
  const U = 'http://localhost:3100/q/arrow-of-time';
  await run('PHONE 390x844', { width: 390, height: 844 }, 3, true, U, { shot: 'phone' });
  await run('PHONE 360x640', { width: 360, height: 640 }, 2, true, U, {});
  await run('WIDE 1440x900', { width: 1440, height: 900 }, 1, false, U, { shot: 'wide' });
  await run('MAP PANEL phone 432x768', { width: 432, height: 768 }, 2.5, true, 'http://localhost:3100/?map#arrow-of-time', { shot: 'panel' });
  await run('second goes, no reload', { width: 390, height: 844 }, 1, true, U, { seq: ['nudge', 'nudge', 'nudge', 'nudge'] });
  await run('plain first then nudge', { width: 390, height: 844 }, 1, true, U, { seq: ['plain', 'nudge'] });
  await run('reload each time', { width: 390, height: 844 }, 1, true, U, { seq: ['nudge', 'nudge'], reload: true });
  await run('early 3s', { width: 390, height: 844 }, 1, true, U, { seq: ['early3000'] });
  await run('early 5s', { width: 390, height: 844 }, 1, true, U, { seq: ['early5000'] });
  await run('reduced motion', { width: 390, height: 844 }, 1, true, U, { calm: true });
  await b.close();
})();
