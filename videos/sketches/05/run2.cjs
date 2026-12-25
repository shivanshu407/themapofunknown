const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('/tmp/tom2/sq/chalk.cjs', 'utf8'); const lib = src.slice(src.indexOf("const cv ="), src.indexOf("  // the battlement"));
const face = `@font-face{font-family:PH;src:url(data:font/woff2;base64,${fs.readFileSync('/tmp/tom2/fonts/node_modules/@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2').toString('base64')})}`;
const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.setContent(`<style>${face}body{margin:0}canvas{display:block}</style><canvas id=c width=1080 height=1920></canvas><p style="font:9px PH">a</p>`); await p.evaluate(() => document.fonts.ready);
  await p.addScriptTag({ content: lib + ';' + fs.readFileSync('geo.mjs', 'utf8').replace(/export /g, '') });
  const shot = async (n, f, a) => { const r = await p.evaluate(f, a); if (r) console.log(n, JSON.stringify(r)); await p.screenshot({ path: n + '.png', clip: { x: 0, y: 0, width: 1080, height: 1920 } }); };
  for (const z of [1, 1.8, 5]) await shot(`wild_${z}`, (z) => { board(); const lam = 0.72, k0 = z > 1 ? Math.max(0, Math.floor(Math.log(z) / Math.log(1 / lam)) - 3) : 0, n = k0 + 26, c = curl({ R: 380, rough: 0.28, zoom: z, k0, n }), M = ([x, y]) => [505 + x * z, 920 + y * z];
    line(c.line.map(M), WH, 8, k0 === 0); c.teeth.forEach((q) => { const s = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) * z; if (s > 3) sq(q.map(M), YE, Math.max(3, Math.min(10, s / 12)), 1, Math.max(2, Math.min(16, s / 8))); }); dot(505, 920, 6, YE);
    const g = G.createLinearGradient(0, 480, 0, 640); g.addColorStop(0, '#1f4438'); g.addColorStop(1, '#1f443800'); G.fillStyle = g; G.fillRect(0, 0, 1080, 640); word('On the wildest loops,', 60, 350, 100); word('maybe they all do.', 60, 455, 100); word('a sketch', 505, 1440, 60, WH, 'center', 0.8); }, z);
  // the last wipe: the board comes off and the site is behind it
  await shot('wipe', async (u) => { board(); word('Nobody can rule that out.', 60, 350, 84, WH, 'left', 0.5); const i = new Image(); i.src = u; await i.decode(); G.save(); G.beginPath(); G.moveTo(0, 0); for (let y = 0; y <= 1920; y += 6) G.lineTo(600 - y * 0.12 + 14 * Math.sin(y / 31) + 8 * Math.sin(y / 7), y); G.lineTo(0, 1920); G.clip(); G.drawImage(i, 0, 0); G.restore(); dot(393, 621, 14, YE); }, img('/tmp/tom2/sq/i_0blank.png'));
  await b.close();
})();
