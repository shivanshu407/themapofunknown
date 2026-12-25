/*
 * Turns a page that draws one frame at a time into a film. For everything that is not the site itself (that is film.cjs).
 *
 * The page has one <canvas id="film" width="1080" height="1920"> and sets
 *   window.draw = (t, frame) => {...}   draws the whole frame for time t in seconds. May be async. Must not depend on the frame before it.
 *   window.ready = promise              optional: fonts, pictures and simulations are loaded
 * Pages are served from the top of the repository, so /node_modules/@fontsource/... and /videos/... work as addresses.
 * --assets <folder> serves a scratch folder as /assets/..., for site frames made by film.cjs. kit.js has the small helpers for drawing.
 *
 *   node videos/kit/canvas.cjs videos/films/04/film.html out.mp4 --fps 30 --from 0 --to 69 --jobs 2
 *   node videos/kit/canvas.cjs videos/films/04/film.html stills/ --still 0,1.5,26.95          one full-size JPEG for each time
 *   node videos/kit/canvas.cjs videos/films/04/film.html sheet.jpg --sheet 0,69,1 --cols 8     small frames in one picture: from, to, step
 * --dom 1 photographs the page and not the canvas, for pages made of HTML or SVG. Slower.
 * --jobs splits the film into pieces drawn side by side and joined without encoding again.
 */
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), os = require('node:os');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
/** H.264 settings shared by every piece of every film, so that pieces can be joined with -c copy. */
const H264 = (fps) => ['-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(fps), '-g', String(fps * 2), '-video_track_timescale', '90000', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
const TO709 = 'scale=1080:1920:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p';

function serve(assets) {
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), top = assets && p.startsWith('/assets/') ? path.resolve(assets) : ROOT;
    const f = path.join(top, top === ROOT ? p : p.slice(7));
    if (!f.startsWith(top + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      if (p !== '/favicon.ico') console.error(`page: ${p} is missing${/^\/(node_modules|src\/generated)\//.test(p) ? '. Run npm ci and npm run build first.' : ''}`);
      r.writeHead(404); return r.end();
    }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(s)));
}

async function open(browser, port, file, o) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { console.error('page:', e.message); process.exitCode = 1; });
  page.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/${path.relative(ROOT, path.resolve(file)).split(path.sep).join('/')}`);
  await page.evaluate(async () => { await window.ready; await document.fonts.ready; });
  const grab = async (f, fps) => {
    if (o.dom) { await page.evaluate(([t, f]) => window.draw(t, f), [f / fps, f]); return page.screenshot({ type: 'jpeg', quality: 95 }); }
    const s = await page.evaluate(async ([t, f, w]) => {
      await window.draw(t, f); let c = document.getElementById('film');
      if (w) { const d = window.__small ??= document.createElement('canvas'); d.width = w; d.height = Math.round(w * 16 / 9); const x = d.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, d.width, d.height); c = d; }
      return c.toDataURL('image/jpeg', 0.95).slice(23);
    }, [f / fps, f, o.small ?? 0]);
    return Buffer.from(s, 'base64');
  };
  return { page, grab };
}

/** Frames first to last-1 of a page, as one piece of film. */
async function piece(port, file, out, fps, first, last, o) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
  const { grab } = await open(browser, port, file, o);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-vf', TO709, ...H264(fps), '-threads', '2', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const shut = new Promise((ok, no) => ff.on('close', (c) => c ? no(new Error(`ffmpeg stopped with ${c}`)) : ok()));
  for (let f = first; f < last; f++) if (!ff.stdin.write(await grab(f, fps))) await new Promise((r) => ff.stdin.once('drain', r));
  ff.stdin.end(); await shut; await browser.close();
}

/** Joins pieces made with the same settings. The picture is not encoded again. */
function join(pieces, out) {
  const list = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'join-')), 'list.txt');
  fs.writeFileSync(list, pieces.map((p) => `file '${path.resolve(p)}'`).join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' });
}

async function render(file, out, { fps = 30, from = 0, to, jobs = 1, dom = false, assets } = {}) {
  const a = Math.round(from * fps), b = Math.round(to * fps), t0 = Date.now(), s = await serve(assets), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
  const cut = Array.from({ length: jobs + 1 }, (_, i) => a + Math.round((b - a) * i / jobs)), names = cut.slice(1).map((_, i) => path.join(dir, `${i}.mp4`));
  await Promise.all(names.map((n, i) => piece(s.address().port, file, n, fps, cut[i], cut[i + 1], { dom })));
  join(names, out); s.close(); fs.rmSync(dir, { recursive: true });
  return { out, frames: b - a, seconds: (b - a) / fps, took: Math.round((Date.now() - t0) / 1000) };
}

async function stills(file, times, { fps = 30, dom = false, small = 0, assets } = {}) {
  const s = await serve(assets), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'] });
  const { grab } = await open(browser, s.address().port, file, { dom, small }), got = [];
  for (const t of times) got.push(await grab(Math.round(t * fps), fps));
  await browser.close(); s.close(); return got;
}
module.exports = { render, stills, join, serve, H264, TO709 };

if (require.main === module) (async () => {
  const [file, out, ...rest] = process.argv.slice(2), o = {};
  for (let i = 0; i < rest.length; i += 2) o[rest[i].slice(2)] = rest[i + 1];
  const fps = Number(o.fps ?? 30), dom = o.dom === '1', assets = o.assets;
  if (o.still) {
    fs.mkdirSync(out, { recursive: true }); const ts = o.still.split(',').map(Number);
    (await stills(file, ts, { fps, dom, assets })).forEach((b, i) => fs.writeFileSync(path.join(out, `${ts[i].toFixed(2).padStart(6, '0')}.jpg`), b));
  } else if (o.sheet) {
    const [a, b, d] = o.sheet.split(',').map(Number), ts = []; for (let t = a; t < b - 1e-6; t += d) ts.push(+t.toFixed(4));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sheet-')), cols = Number(o.cols ?? 8);
    (await stills(file, ts, { fps, dom, assets, small: 270 })).forEach((x, i) => fs.writeFileSync(path.join(dir, `${String(i).padStart(4, '0')}.jpg`), x));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(dir, '%04d.jpg'), '-vf', `scale=270:480,tile=${cols}x${Math.ceil(ts.length / cols)}:padding=6`, '-frames:v', '1', '-q:v', '3', out], { stdio: 'inherit' });
    fs.rmSync(dir, { recursive: true }); console.log(`${ts.length} frames, left to right, ${a} s to ${ts.at(-1)} s, ${d} s apart`);
  } else console.log(JSON.stringify(await render(file, out, { fps, dom, assets, from: Number(o.from ?? 0), to: Number(o.to), jobs: Number(o.jobs ?? 1) })));
})().catch((e) => { console.error(e); process.exit(1); });
