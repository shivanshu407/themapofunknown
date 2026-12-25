/*
 * Draws a piece of the black and white half.   node videos/films/08-stops-at-38/grey.cjs out.mp4 from to scratch_folder
 * The same as canvas.cjs, and joins with its pieces, except for one thing: it hands only the brightness to the encoder. The kit's change of
 * colour range rounds a grey to 127 where 128 is neutral, and that shows as a breath of green in thin white lines on black.
 */
const { chromium } = require('playwright'), { spawn } = require('node:child_process'), { once } = require('node:events');
const { serve, H264 } = require('../../kit/canvas.cjs');
const [out, from, to, assets] = process.argv.slice(2), FPS = 30;
(async () => {
  const t0 = Date.now(), s = await serve(assets), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } }); page.on('pageerror', (e) => { console.error(e.message); process.exit(1); });
  await page.goto(`http://127.0.0.1:${s.address().port}/videos/films/08-stops-at-38/film.html`); await page.evaluate(async () => { await window.ready; await document.fonts.ready; });
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-vf', 'extractplanes=y,scale=in_range=pc:out_range=tv,format=yuv420p', ...H264(FPS), '-threads', '2', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const a = Math.round(from * FPS), b = Math.round(to * FPS);
  for (let f = a; f < b; f++) {
    const jpg = await page.evaluate(async ([t, f]) => { await window.draw(t, f); return document.getElementById('film').toDataURL('image/jpeg', 0.97).slice(23); }, [f / FPS, f]);
    if (!ff.stdin.write(Buffer.from(jpg, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end(); const [code] = await once(ff, 'close'); await browser.close(); s.close(); if (code) process.exit(code);
  console.log(JSON.stringify({ out, frames: b - a, took: Math.round((Date.now() - t0) / 1000) }));
})();
