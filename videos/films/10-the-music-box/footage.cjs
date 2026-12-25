/*
 * Films the site for film 10, one JPEG for each frame of the film, so that frame 700 of the footage is frame 700 of the film.
 *
 *   node footage.cjs turn.json out/map/ map 0 1680          the bare mountain, frames 0 to 1679
 *   node footage.cjs turn.json out/end/ site 1662 1800      the same view with the site's own words on it, for the last shot
 *   ... --only 12,500,1600                                  a few stills
 * Any stretch can be filmed alone: the site's clock is set to the first frame before it starts.
 */
const fs = require('node:fs'), path = require('node:path');
const { cinema } = require(path.resolve(__dirname, '../../kit/film.cjs'));

(async () => {
  const [turn, out, kind, a, b, , only] = process.argv.slice(2), { FPS, up, whale } = await import('./scene.mjs');
  const angle = JSON.parse(fs.readFileSync(turn)), site = kind === 'site', want = only ? only.split(',').map(Number) : Array.from({ length: b - a }, (_, i) => +a + i);
  fs.mkdirSync(out, { recursive: true });
  await cinema({ out: path.join(out, 'tmp/'), width: site ? 432 : 540, hide: !site }, async ({ page }) => {
    // Left alone for five seconds the site begins to turn by itself, and it would do so here too. That is taken off again, or the
    // picture would run ahead of the string: by a pixel or two in every frame, and by hundreds after a jump in time.
    let clock = 0, idle = 0;
    const step = (f, dt) => {
      idle += dt;
      return page.evaluate(([th, lift, w, dt]) => {
        const { world } = stage; world.panel(0, lift); world.jump(0.19, th);
        world.scene.children.find((o) => o.userData.at).userData.at(th + w); world.step(dt);
      }, [angle[f] - (idle > 5 ? dt * 0.035 : 0), up(f / FPS) / (site ? 2.5 : 2), whale(f / FPS), dt]);
    };
    const show = async (f) => { if (f / FPS - clock > 0.05) await step(f, f / FPS - clock - 1 / FPS); await step(f, Math.max(0, Math.min(1 / FPS, f / FPS - clock))); clock = f / FPS; };
    if (site) await page.evaluate(() => stage.world.reserve([0, 510, 432, 100]));   // the site keeps its names out of this place, where our last words stand
    if (site) for (let i = 0; i < 6; i++) { await show(want[0]); await page.waitForTimeout(250); } // the flags fade in
    for (const f of want) {
      await show(f);
      fs.writeFileSync(path.join(out, `${String(f).padStart(5, '0')}.jpg`), await page.screenshot({ type: 'jpeg', quality: 95 }));
    }
  });
  fs.rmSync(path.join(out, 'tmp'), { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
