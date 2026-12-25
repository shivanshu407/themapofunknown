const { chromium } = require('playwright'); const fs = require('fs');
const F = '/home/user/themapofunknown/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-';
const face = [500, 700].map((w) => `@font-face{font-family:AS;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`${F}${w}-normal.woff2`).toString('base64')})}`).join('');
const sim = fs.readFileSync('/tmp/tom2/final/egg.mjs', 'utf8').replace(/export /g, ''); const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.setContent(`<style>${face}body{margin:0}canvas{display:block}</style><canvas id=c width=1080 height=1920></canvas><p style="font:500 9px AS">a</p><p style="font:700 9px AS">a</p>`); await p.evaluate(() => document.fonts.ready);
  await p.addScriptTag({ content: sim + `
  const g = document.getElementById('c').getContext('2d'), Y = '#f5b417', K = '#1a140a';
  const mk = () => gas(SMALL.pts, SMALL.H);
  function bg() { g.fillStyle = Y; g.fillRect(0, 0, 1080, 1920); }
  function grains(pts, X, YY, s, R) { g.fillStyle = K; g.beginPath(); for (const [x, y] of pts) { g.moveTo(X + x * s + R, YY + y * s); g.arc(X + x * s, YY + y * s, R, 0, 7); } g.fill(); }
  function text(s, x, y, size, o = {}) { g.font = (o.w || 500) + ' ' + size + 'px AS'; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; const m = g.measureText(s).width; if (o.plate) { const L = g.textAlign === 'center' ? x - m / 2 : x; g.fillStyle = o.plate; g.fillRect(L - 18, y - size * 0.62, m + 36, size * 1.2); } g.fillStyle = o.c || K; g.fillText(s, x, y); return Math.round(m); }
  const YS = { Yesterday: 250, Today: 605, Tomorrow: 960 };
  function row(name, st, word, struck) { const y = YS[name], s = 545 / 1024; grains(st.xy(), 405, y, s, 2.7); g.strokeStyle = K; g.lineWidth = 5; g.strokeRect(405, y, 545, 330); text(name, 60, y + (word ? 128 : 165), 62, { a: 'left', w: 700 }); if (word) { const m = text(word, 60, y + 206, 62, { a: 'left' }); if (struck) { g.lineWidth = 9; g.beginPath(); g.moveTo(50, y + 212); g.lineTo(60 + m + 12, y + 204); g.stroke(); } return m; } }
  function cap(a, b) { return [text(a, 505, b ? 1375 : 1412, 66), b ? text(b, 505, 1449, 66) : 0]; }` });
  const shot = async (n, f, a) => { const r = await p.evaluate(f, a); if (r) console.log(n, JSON.stringify(r)); await p.screenshot({ path: n + '.png', clip: { x: 0, y: 0, width: 1080, height: 1920 } }); };
  await shot('t0', () => { bg(); const G = mk(); row('Today', G); cap('So tomorrow should be', 'messier than today.'); });
  await shot('t1', () => { bg(); const T = mk().run(60), M = mk().run(60).forget(99).run(320); row('Today', T); row('Tomorrow', M, 'messier'); return cap('So tomorrow should be', 'messier than today.'); });
  await shot('t2', () => { bg(); const T = mk().run(60), M = mk().run(60).forget(99).run(400); row('Today', T); row('Tomorrow', M, 'messier'); row('Yesterday', T); return cap('But the count works', 'just as well in reverse.'); });
  await shot('t3', () => { bg(); const T = mk().run(60), M = mk().run(60).forget(99).run(500), B = mk().run(60).forget(99).reverse().run(320); row('Today', T); row('Tomorrow', M, 'messier'); row('Yesterday', B, 'messier'); return cap('So yesterday should have been', 'messier than today.'); });
  await shot('t4', () => { bg(); const T = mk().run(60), M = mk().run(60).forget(99).run(600); row('Today', T); row('Tomorrow', M, 'messier'); row('Yesterday', T, 'messier', 1); return cap('It wasn\u2019t.'); });
  await shot('t5', () => { bg(); const T = mk().run(60), M = mk().run(60).forget(99).run(700), E = mk().run(60).reverse(); while (E.t > 0) E.step(); row('Today', T); row('Tomorrow', M, 'messier'); row('Yesterday', E, 'messier', 1); cap('Yesterday,', 'there was an egg.'); return E.home(); });
  await shot('end', async (u) => { const i = new Image(); i.src = u; await i.decode(); g.drawImage(i, 0, 0); g.fillStyle = K; g.fillRect(0, 612, 1080, 276); const w = [text('themapofunknown.vercel.app', 505, 712, 72, { w: 700, c: Y }), text('66 open questions', 505, 808, 60, { c: Y })]; w.push(text('First go, you will get', 505, 1010, 66, { plate: Y }), text('twenty-three as well.', 505, 1084, 66, { plate: Y })); return w; }, img('/tmp/tom2/site/c.png'));
  await b.close();
})();
