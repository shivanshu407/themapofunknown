const { chromium } = require('playwright'); const fs = require('fs');
const sim = fs.readFileSync('sim.mjs', 'utf8').replace(/export /g, '');
const F = '/home/user/themapofunknown/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-';
const face = [500, 700, 800].filter((w) => fs.existsSync(`${F}${w}-normal.woff2`)).map((w) => `@font-face{font-family:AS;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`${F}${w}-normal.woff2`).toString('base64')})}`).join('');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(`<style>${face}body{margin:0}canvas{display:block}</style><canvas id=c width=1080 height=1920></canvas><p style="font:500 9px AS">a</p><p style="font:700 9px AS">a</p>`);
  await p.addScriptTag({ content: sim + `
  const g = document.getElementById('c').getContext('2d'), Y = '#f5b417', K = '#1a140a', M = '#c2186b';
  const BIG = () => box({ H: 1820, S: 10, speed: 1.5, pts: eggPoints({ cx: 512, cy: 819, rx: 287, top: 410, bot: 330, gap: 8.2 }) });
  const EGG = eggPoints({ cx: 512, cy: 335, rx: 164, top: 235, bot: 185, gap: 8.2 }), SMALL = () => box({ H: 620, S: 10, speed: 1.5, pts: EGG });
  function bg(c = Y) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = c; g.fillRect(0, 0, 1080, 1920); }
  function grains(pts, X, YY, s, R, c = K) { g.fillStyle = c; g.beginPath(); for (const [x, y] of pts) { g.moveTo(X + x * s + R, YY + y * s); g.arc(X + x * s, YY + y * s, R, 0, 7); } g.fill(); }
  function frame(X, YY, w, h) { g.strokeStyle = K; g.lineWidth = 5; g.strokeRect(X, YY, w, h); }
  function text(s, x, y, size, o = {}) { g.font = (o.w || 500) + ' ' + size + 'px AS'; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; const m = g.measureText(s).width; if (o.plate) { const L = g.textAlign === 'center' ? x - m / 2 : x; g.fillStyle = o.plate; g.fillRect(L - 18, y - size * 0.62, m + 36, size * 1.2); } g.fillStyle = o.c || K; g.fillText(s, x, y); return Math.round(m); }
  ` });
  const shot = async (name, f, a) => { const r = await p.evaluate(f, a); if (r !== undefined && r !== null) console.log(name, JSON.stringify(r)); await p.screenshot({ path: name + '.png', clip: { x: 0, y: 0, width: 1080, height: 1920 } }); };
  await p.evaluate(() => document.fonts.ready);
  // opening
  await p.evaluate(() => { window.O = BIG().run(2000).reverse(); while (O.t > 420) O.step(); });
  const op = (k) => (async () => shot('s01_' + k, (k) => { while (O.t > k && O.dir < 0 && O.t > 0) O.step(); bg(); grains(O.xy(), 0, 0, 1080 / 1024, 4.6); text('This is not', 505, 1330, 84, { w: 700, plate: Y }); text('playing backwards.', 505, 1425, 84, { w: 700, plate: Y }); return [O.t, O.home()]; }, k))();
  for (const k of [420, 240, 100, 0]) await op(k);
  await shot('s02_burst', () => { for (let i = 0; i < 130; i++) O.step(); bg(); grains(O.xy(), 0, 0, 1080 / 1024, 4.6); text('And neither is this.', 505, 1378, 84, { w: 700, plate: Y }); return O.t; });
  // two boxes
  const two = () => { window.TB = (A, B, cap, size = 66) => { bg(); const s = 960 / 1024; grains(A, 60, 250, s, 4.2); grains(B, 60, 1001, s, 4.2); frame(60, 250, 960, 581); frame(60, 1001, 960, 581); if (cap) { const L = cap.split('/'); L.forEach((l, i) => text(l, 505, 916 + (i - (L.length - 1) / 2) * 74, size, { w: size > 80 ? 700 : 500 })); } }; };
  await p.evaluate(two);
  await shot('s03_two', () => { TB(EGG, EGG, 'Same egg, twice.'); });
  await shot('s04_two', () => { const A = SMALL().run(90); TB(A.xy(), A.xy(), 'One of these is coming back./Pick one.'); });
  await p.evaluate(() => { window.A = SMALL().run(1600); window.B = SMALL().run(1600); });
  const arrows = (sgn) => { const q = A.xy(), s = 960 / 1024; TB(q, q, 'So turn every grain around,/and it goes home.'); g.strokeStyle = K; g.lineWidth = 2; for (const oy of [250, 1001]) { g.save(); g.beginPath(); g.rect(60, oy, 960, 581); g.clip(); g.beginPath(); for (let i = 0; i < A.n; i++) { const vx = (A.x[i] - A.px[i]) / ONE, vy = (A.y[i] - A.py[i]) / ONE; const x = 60 + q[i][0] * s, y = oy + q[i][1] * s; g.moveTo(x, y); g.lineTo(x + sgn * vx * 14, y + sgn * vy * 14); } g.stroke(); g.restore(); } };
  await shot('s05_arrows', arrows, 1);
  // zoom
  const zoom = ([k, moved]) => { bg(); const den = k < 8 ? 10 ** k : 67108864, bar = 200, R = bar * den / 204.8, ex = 540 + (moved ? bar : 0); g.fillStyle = K; if (R < 5e4) { g.beginPath(); g.arc(ex - R, 760, R, 0, 7); g.fill(); } else g.fillRect(0, 0, ex, 1920); g.fillStyle = moved ? '#fff' : K; g.fillRect(540, 1010, bar, 8); g.fillRect(540, 990, 6, 48); g.fillRect(734, 990, 6, 48); const w = text('1 / ' + den.toLocaleString('en-GB'), 560, 1090, 60, { a: 'left', w: 700, plate: Y }); text('But in one box,', 505, 1340, 66, { plate: Y }); text('one grain has been moved.', 505, 1418, 66, { plate: Y }); return [k, R, w]; };
  await shot('s06_z2', zoom, [2, 0]); await shot('s06_z3', zoom, [3, 0]); await shot('s06_z8', zoom, [8, 0]); await shot('s06_z8m', zoom, [8, 1]);
  // the bet and the rewind
  await shot('s07_bet', () => { TB(A.xy(), B.xy(), 'TOP OR BOTTOM?', 110); });
  await p.evaluate(() => { A.reverse(); B.reverse(); window.m = A.middle(); A.nudge(m); });
  const rew = (t) => { while (A.t > t) { A.step(); B.step(); } TB(A.xy(), B.xy(), 'TOP OR BOTTOM?', 110); return A.t; };
  await shot('s08_r600', rew, 600); await shot('s08_r300', rew, 300); await shot('s08_r150', rew, 150);
  await shot('s09_reveal', () => { while (A.t > 0) { A.step(); B.step(); } TB(A.xy(), B.xy(), 'Every grain home.'); const s = 960 / 1024, x = 60 + A.x[m] / ONE * s, y = 250 + A.y[m] / ONE * s; g.fillStyle = M; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeStyle = M; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 26, 0, 7); g.stroke(); text(A.home() + ' home', 90, 770, 60, { a: 'left', w: 700, c: Y, plate: K }); text(B.home().toLocaleString('en-GB') + ' home', 90, 1521, 60, { a: 'left', w: 700, c: Y, plate: K }); return [m, Math.round(x), Math.round(y), A.home(), B.home(), A.near(10)]; });
  // yesterday, today, tomorrow
  await p.evaluate(() => { window.THREE = (a, b, c, cap, no) => { bg(); const s = 545 / 1024; [a, b, c].forEach((q, i) => { const y = 250 + i * 355; if (q) { grains(q, 405, y, s, 2.7); frame(405, y, 545, 330); } if (q) text(['Yesterday', 'Today', 'Tomorrow'][i], 60, y + 165, 62, { a: 'left', w: 700 }); }); cap.split('/').forEach((l, i, L) => text(l, 505, 1412 + (i - (L.length - 1) / 2) * 74, 66)); }; });
  for (const T0 of [40, 60, 80]) await shot('s10_v' + T0, (T0) => { const N = SMALL().run(T0), F = SMALL().run(T0).forget(99).run(320), Bk = SMALL().run(T0).forget(99).reverse().run(320); THREE(Bk.xy(), N.xy(), F.xy(), 'By the same count,/yesterday was messier too.'); }, T0);
  await shot('s11_true', () => { const N = SMALL().run(60), F = SMALL().run(60).forget(99).run(320); THREE(EGG, N.xy(), F.xy(), 'It wasn’t. Yesterday,/there was an egg.'); });
  await b.close();
})();
