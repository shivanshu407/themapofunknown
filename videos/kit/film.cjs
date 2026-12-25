/*
 * Films The Map of the Unknown in portrait, frame by frame, at exactly the right speed however slow the computer is.
 *
 * Before: in the top folder of this repository,  npm ci && npm i --no-save playwright && npm run build && node scripts/dev-server.mjs dist 3100 &
 * Demo:   node videos/kit/film.cjs /tmp/out     (writes dive.mp4, fall.mp4 and read.mp4)
 *
 * const { cinema, live } = require(process.cwd() + '/videos/kit/film.cjs');
 *
 * cinema(opts, async (cam) => {...})  the bare sea with a camera you steer yourself. Nothing on it moves unless you ask.
 *   cam.shot(seconds, (t, s) => ({ u, th }))   t runs 0 to 1. u: 0 map from above, 0.19 mountain from the side, 0.36 just under water, 1 sea floor.
 *                                              th: angle in radians. cam.seas = { cosmos: angle, ... } is the middle of each sea.
 *   cam.lights()                               where every light is now, in frame pixels: [{ id, x, y, shown }]
 * live(opts, async (site) => {...})   the site as a visitor sees it, with its own flights, drawing and experiments.
 *   site.roll(seconds)                         let the site run and film it
 *   site.tap(selector)   site.scrollTo(px, seconds)   site.drag([[x, y], ...], seconds)   site.page (Playwright)
 *   site.open('eels')                          fly to a mystery
 * opts: { out: 'x.mp4' (a film) or 'folder/' (one JPEG a frame, 00000.jpg on, to draw under captions with canvas.cjs), fps: 30, width: 432, path: '/?map', hide: true|false|'css selectors', base: 'http://localhost:3100', css: '' }
 *   width 360 to 432 gives the phone layout with big type; 1080 gives a wide view with small type. Output is always 1080x1920.
 * Environment, for a computer with a graphics card: FILM_GPU=1 draws with the card instead of in software, FILM_CHANNEL=msedge or chrome uses an installed browser.
 */
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const { H264, TO709 } = require('./canvas.cjs');
const once = (e, n) => new Promise((r) => e.once(n, r));
const BARE = '.hud, #panel, #labels, #hint, #welcome, #trail, #skip, #compass, #tools, #foot, #bar, #depth { display: none !important; }';

async function start(o) {
  const w = o.width ?? 432, h = Math.round(w * 16 / 9), fps = o.fps ?? 30;
  const browser = await chromium.launch({ channel: process.env.FILM_CHANNEL || undefined, args: [...(process.env.FILM_GPU ? ['--use-angle=default', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--hide-scrollbars'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1080 / w, hasTouch: w < 760, isMobile: w < 760, locale: 'en-GB' });
  const page = await ctx.newPage();
  const folder = o.out.endsWith('/'); if (folder) fs.mkdirSync(o.out, { recursive: true });
  const ff = folder ? null : spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-vf', TO709, ...H264(fps), '-movflags', '+faststart', o.out], { stdio: ['pipe', 'inherit', 'inherit'] });
  let n = 0;
  const frame = async () => { const b = await page.screenshot({ type: 'jpeg', quality: 95 }); if (folder) fs.writeFileSync(path.join(o.out, `${String(n).padStart(5, '0')}.jpg`), b); else if (!ff.stdin.write(b)) await once(ff.stdin, 'drain'); n++; };
  const stop = async () => { if (ff) { ff.stdin.end(); await once(ff, 'close'); } await browser.close(); return { file: o.out, frames: n, seconds: n / fps }; };
  const css = () => page.addStyleTag({ content: '/**/' + (o.hide === true ? BARE : typeof o.hide === 'string' ? `${o.hide} { display: none !important; }` : '') + (o.css ?? '') });
  return { page, fps, frame, stop, css, base: o.base ?? 'http://localhost:3100', w, h };
}

async function cinema(o, run) {
  const s = await start({ hide: true, ...o }), { page, fps } = s;
  await page.goto(`${s.base}/?still&map`); await page.waitForFunction(() => window.stage?.world.built, null, { timeout: 120000 }); await s.css();
  const seas = await page.evaluate(() => Object.fromEntries(stage.data.seas.map((x) => [x.id, x.mid])));
  await run({
    page, seas, frame: s.frame,
    async shot(sec, at) {
      const N = Math.max(1, Math.round(sec * fps));
      for (let i = 0; i < N; i++) { const p = at(N > 1 ? i / (N - 1) : 0, i / fps); await page.evaluate(([p, dt]) => { stage.world.jump(p.u, p.th); stage.world.step(dt); }, [p, 1 / fps]); await s.frame(); }
    },
    lights: () => page.evaluate((k) => stage.data.questions.map((q) => { const m = stage.world.mark(q.id), r = m?.getBoundingClientRect(); return { id: q.id, shown: !!m, x: r ? r.x * k : null, y: r ? r.y * k : null }; }), 1080 / s.w)
  });
  return s.stop();
}

async function live(o, run) {
  const s = await start(o), { page, fps } = s;
  await page.clock.install(); await page.goto(s.base + (o.path ?? '/?map'));
  await page.waitForTimeout(o.settle ?? 6000); await s.css(); // the ground is built in the background
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  const step = async (dt) => {
    await page.clock.runFor(dt);
    // CSS movement does not follow the page's clock, so it is stepped by hand.
    await page.evaluate((dt) => { for (const a of document.getAnimations()) { if (a.playState === 'finished') continue; a.pause(); const end = a.effect?.getComputedTiming().endTime ?? 0, t = (Number(a.currentTime) || 0) + dt; if (Number.isFinite(end) && t >= end) a.finish(); else a.currentTime = t; } }, dt);
  };
  let owed = 0; // whole milliseconds only, so the clock never drifts from the film
  const tick = async () => { owed += 1000 / fps; const d = Math.floor(owed); owed -= d; await step(d); await s.frame(); };
  const roll = async (sec) => { for (let i = 0; i < Math.round(sec * fps); i++) await tick(); };
  const ease = (t) => t * t * (3 - 2 * t);
  await run({
    page, roll, tick, frame: s.frame,
    tap: (sel) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error(`nothing matches ${q}`); e.click(); }, sel),
    open: (id) => page.evaluate((id) => { location.hash = id; }, id),
    async scrollTo(px, sec, sel = '#panel-scroll') { const a = await page.evaluate((q) => document.querySelector(q).scrollTop, sel), N = Math.max(1, Math.round(sec * fps)); for (let i = 1; i <= N; i++) { await page.evaluate(([q, y]) => { document.querySelector(q).scrollTop = y; }, [sel, a + (px - a) * ease(i / N)]); await tick(); } },
    /** Draw or drag with the pointer. Points are in page pixels, that is, the width you asked for by 16/9 of it. */
    async drag(pts, sec) { const N = Math.max(2, Math.round(sec * fps)); await page.mouse.move(...pts[0]); await page.mouse.down(); for (let i = 1; i <= N; i++) { const k = (i / N) * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(k)), f = k - j; await page.mouse.move(pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f); await tick(); } await page.mouse.up(); }
  });
  return s.stop();
}
module.exports = { cinema, live };

if (require.main === module) (async () => {
  const dir = process.argv[2] ?? '/tmp/film'; require('node:fs').mkdirSync(dir, { recursive: true });
  const e = (t) => t * t * (3 - 2 * t), t0 = Date.now();
  const say = (x) => console.log(JSON.stringify(x), Math.round((Date.now() - t0) / 1000) + ' s');
  await Promise.all([
    cinema({ out: `${dir}/dive.mp4` }, (c) => c.shot(3, (t) => ({ u: 0.19 + 0.81 * e(t), th: c.seas.ocean - 0.4 + 0.5 * t }))).then(say),
    live({ out: `${dir}/fall.mp4`, path: '/' }, async (s) => {
      const L = Array.from({ length: 80 }, (_, i) => { const a = -1.9 + (i / 79) * 6.24, r = 120 * (1 + 0.14 * Math.sin(3 * a + 1) + 0.09 * Math.sin(5 * a)); return [216 + r * Math.cos(a), 350 + r * 1.15 * Math.sin(a)]; });
      await s.roll(0.3); await s.drag(L, 1.6); await s.roll(1.6); await s.tap('#intro-fall'); await s.roll(4);
    }).then(say),
    live({ out: `${dir}/read.mp4` }, async (s) => { await s.roll(0.5); await s.open('eels'); await s.roll(2.5); await s.scrollTo(900, 2); }).then(say)
  ]);
})().catch((e) => { console.error(e); process.exit(1); });
