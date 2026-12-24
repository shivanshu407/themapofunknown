// Draws the share picture of every mystery with the site itself, into public/og/. Needs Playwright with Chromium, which is not a dependency:
//   npm run build && npm run pictures            all of them
//   npm run pictures -- dark-matter eels         only these
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createDevServer } from './dev-server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/map.json'), 'utf8'));
const only = process.argv.slice(2);
const app = createDevServer(path.join(root, 'dist'), (req, res) => { res.writeHead(503); res.end('{}'); });
const url = await new Promise((done) => app.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${app.address().port}`)));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${url}/?still&map`);
await page.waitForFunction(() => window.stage?.world.built);
await page.addStyleTag({ content: `.hud, #panel { display: none !important; }
  #pic { position: fixed; inset: 0; z-index: 50; font-family: var(--serif); color: var(--ink); }
  #pic .top { background: var(--sheet); border-bottom: 4px solid var(--ink); padding: 44px 60px 34px; min-height: 270px; display: flex; align-items: flex-end; }
  #pic h1 { font-weight: 600; line-height: 1.02; letter-spacing: -0.02em; text-wrap: balance; }
  #pic .low { position: absolute; left: 60px; right: 60px; bottom: 34px; display: flex; justify-content: space-between; align-items: flex-end; color: var(--foam); }
  #pic b { display: block; font-variant-numeric: lining-nums; font-size: 104px; line-height: 0.8; font-weight: 600; letter-spacing: -0.03em; }
  #pic .y { font: 500 31px/1.15 var(--sans); } #pic .n { font: 600 31px/1 var(--serif); }
  #pic .low > * { -webkit-text-stroke: 7px rgb(6 27 47 / 0.6); paint-order: stroke fill; }` });
fs.mkdirSync(path.join(root, 'public/og'), { recursive: true });
const shots = [...data.questions.map((q) => ({ id: q.id, title: q.question, years: q.years, claimed: q.status === 'claimed' })), { id: 'map', title: 'Everything nobody knows, and how long nobody has known it.' }].filter((s) => !only.length || only.includes(s.id));
for (const s of shots) {
  await page.evaluate(async (s) => {
    document.getElementById('pic')?.remove(); const w = stage.world, q = stage.data.questions.find((x) => x.id === s.id);
    const el = document.createElement('div'); el.id = 'pic'; const top = document.createElement('div'); top.className = 'top'; const h = document.createElement('h1'); h.textContent = s.title; h.style.fontSize = s.title.length > 62 ? '62px' : s.title.length > 40 ? '72px' : '84px'; top.append(h); el.append(top);
    const low = document.createElement('div'); low.className = 'low'; const y = document.createElement('div'); y.className = 'y';
    if (q) { const b = document.createElement('b'); b.textContent = q.years.toLocaleString('en-GB'); y.append(b, q.years === 1 ? 'year' : 'years', s.claimed ? ' since it was asked. An answer is being checked.' : '. Nobody knows.'); } else y.append('66 mysteries of nature. Dive in.');
    const n = document.createElement('div'); n.className = 'n'; n.textContent = 'The Map of the Unknown'; low.append(y, n); el.append(low); document.body.append(el);
    const cover = top.offsetHeight;
    w.panel(0, -cover / 2);
    if (q) { w.portrait?.(q); } else { w.panel(0, -cover / 2 + 40); w.jump(0.2, stage.data.seas[0].mid); }
    w.step(0.016); w.step(2); w.step(0.016);
  }, s);
  await page.screenshot({ path: path.join(root, 'public/og', `${s.id}.jpg`), type: 'jpeg', quality: 80 });
}
await browser.close();
console.log(`${shots.length} pictures drawn`); process.exit(0);
