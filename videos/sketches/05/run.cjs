const { chromium } = require('playwright'); const fs = require('fs');
const src = fs.readFileSync('/tmp/tom2/sq/chalk.cjs', 'utf8'); const lib = src.slice(src.indexOf("const cv ="), src.indexOf("  // the battlement"));
const face = `@font-face{font-family:PH;src:url(data:font/woff2;base64,${fs.readFileSync('/tmp/tom2/fonts/node_modules/@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2').toString('base64')})}`;
(async () => {
  const G = await import('./geo.mjs'), O = await import('/tmp/tom2/sq/geo.mjs');
  const L = [0,1,2,3,4,5,6].map((J) => O.Square.find(O.rough(J, J > 4 ? 1600 : 800)).map((f) => f.corners));
  const chain = [[[695,672],[754,1111],[315,1171],[256,731]],[[723,711],[705,1147],[269,1130],[286,693]],[[736,708],[699,1160],[247,1122],[285,671]],[[740,687],[733,1156],[264,1150],[270,680]],[[742,681],[738,1158],[261,1153],[266,676]],[[742,683],[738,1157],[263,1153],[268,678]]];
  const sl = G.siteLoop(); console.log('site loop bbox', [0,1].map((q) => [Math.min(...sl.map((p) => p[q])), Math.max(...sl.map((p) => p[q]))].map(Math.round)), 'squares', O.Square.find(sl.map(p=>p.map(v=>v/3))).map((f) => JSON.stringify(f.corners.map((c) => c.map((v) => +(v * 3).toFixed(1))))));
  const c = G.curl({}); console.log('curl points', c.line.length, 'crosses', G.crosses(G.curl({ n: 9, min: 9 }).line));
  const data = { SL: sl, all: L, R: [0,1,2,3,4,5,6].map((J) => O.rough(J, 900)), chain };
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.setContent(`<style>${face}body{margin:0}canvas{display:block}</style><canvas id=c width=1080 height=1920></canvas><p style="font:9px PH">a</p>`); await p.evaluate(() => document.fonts.ready);
  await p.evaluate((d) => { Object.assign(window, d); }, data); await p.addScriptTag({ content: lib + ';' + fs.readFileSync('geo.mjs', 'utf8').replace(/export /g, '') });
  const shot = async (n, f, a) => { const r = await p.evaluate(f, a); if (r) console.log(n, JSON.stringify(r)); await p.screenshot({ path: n + '.png', clip: { x: 0, y: 0, width: 1080, height: 1920 } }); };
  const Q = [[657,682],[753,1108],[327,1204],[231,778]];
  await shot('1hook', (Q) => { board(); const w = [word('Four lines of proof.', 60, 355, 112), word('One is false.', 60, 475, 112)]; G.font = '112px PH'; const a = 60 + G.measureText('One is ').width, z = 60 + G.measureText('One is false').width; line([[a, 506], [(a + z) / 2, 498], [z, 505]], PK, 10); w.push(a, z); line(SL, WH, 11, true); sq(Q, YE, 10, 1, 17); ['1', '2', '3', '4'].forEach((s, i) => word(s, 170 + i * 223, 1440, 150, WH, 'center')); return w; }, Q);
  // line 3: k = 0..5; at each step the copy, its three squares, the kept one, and the dots left behind
  for (const [k, stage] of [[0, 0], [0, 1], [1, 1], [3, 1], [5, 1]]) await shot(`l3_${k}${stage}`, ([k, stage]) => { board(); word('3', 60, 350, 110); word('Take their squares. Pick well,', 140, 340, 78); word('and the corners settle.', 140, 425, 78); line(R[6], WH, 5, true, 0.85); if (k < 5) line(R[k], YE, 6, true, 0.55);
    if (!stage) all[k].forEach((q) => sq(q, YE, 5, 0.55, 9)); else { for (let j = 0; j < k; j++) chain[j].forEach(([x, y]) => dot(x, y, 8, PK, 0.9)); for (let c = 0; c < 4; c++) if (k) line(chain.slice(0, k + 1).map((q) => q[c]), PK, 4, false, 0.9); sq(chain[k], YE, 10, 1, 16); } }, [k, stage]);
  for (const z of [1, 2.2, 5]) await shot(`wild_${z}`, (z) => { board(); word('On the wildest loops,', 60, 350, 100); word('maybe they all do.', 60, 455, 100); const lam = 0.72, k0 = Math.max(0, Math.floor(Math.log(z) / Math.log(1 / lam)) - 3), n = k0 + 26, c = curl({ zoom: z, k0: z > 1 ? k0 : 0, n }), M = ([x, y]) => [505 + x * z, 960 + y * z]; line(c.line.map(M), WH, 8, z === 1); c.teeth.forEach((q, i) => { const s = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) * z; if (s > 3) sq(q.map(M), YE, Math.max(3, Math.min(10, s / 12)), 1, Math.max(2, Math.min(16, s / 8))); }); dot(505, 960, 6, YE); word('a sketch', 505, 1440, 60, WH, 'center', 0.8); return [c.line.length, c.teeth.length]; }, z);
  await b.close();
})();
