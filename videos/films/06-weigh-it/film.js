// Film 06, Weigh It. Draws any frame from its time alone. Filmed by videos/kit/canvas.cjs with --assets <scratch>:
//   /assets/galaxy/g1..g5   from galaxy.py       /assets/site   from footage.cjs       every time comes from cues.json
import { clamp, lerp, smooth, ramp, fonts, frames, said } from '/videos/kit/kit.js';

const W = 1080, H = 1920, canvas = document.getElementById('film'), c = canvas.getContext('2d', { alpha: false });
const NIGHT = '#080a0f', FOAM = '#eaf6f5', INK = '#10212b', BAND = '#071b31', MAGENTA = '#c2186b', PINK = '#ff8abb', CREAM = '#fff6dc', BLUE = '#1c6f92';
const TOP = 146, FOOT = 1768;                                  // the site's heading ends and its bottom bar begins here
let cue, site, page, bare, heading, foot, strip, run, galaxy;

// ------------------------------------------------------------------ the measured galaxy, the same 43 rows as in galaxy.py
// distance in kpc, measured speed, gas speed, star speed for one solar mass per solar luminosity
const D = [[.32, 24.4, 0, 63.28], [.64, 43.3, 0, 73.66], [.96, 45.5, 0, 78.98], [1.28, 58.5, .35, 82.7], [1.61, 68.8, .15, 84.22], [1.93, 76.9, -.05, 83.17], [2.24, 82, -.47, 87.04], [2.57, 86.9, -.95, 88.91], [2.89, 97.6, -1.43, 88.98], [3.21, 100, -1.14, 93.81], [3.54, 107, -.39, 101.22], [3.85, 113, .36, 108.53], [4.17, 117, 1.52, 115.51], [4.5, 119, 3.07, 120.51], [4.82, 127, 4.63, 125.42], [5.15, 132, 6.02, 129.4], [5.46, 134, 7.16, 133.15], [5.78, 137, 8.31, 136.45], [6.1, 140, 9.46, 139.41], [6.43, 142, 10.61, 141.85], [6.74, 144, 11.77, 142.32], [7.06, 146, 12.87, 140.94], [8.04, 147, 16.39, 135.68], [9.04, 148, 20.03, 130.79], [10.04, 152, 23.68, 128.1], [11.04, 155, 27.08, 126.67], [12.05, 156, 30.11, 124.98], [14.05, 157, 34.48, 118.12], [16.07, 153, 36.43, 108.22], [18.13, 153, 37.76, 101.1], [20.05, 154, 39.83, 96.4], [22.12, 153, 40.92, 91.56], [24.03, 150, 41.77, 87.03], [26.1, 149, 43.71, 82.67], [28.16, 148, 45.41, 79.06], [30.08, 146, 45.29, 76.07], [32.14, 147, 44.56, 73.27], [34.06, 148, 44.81, 70.91], [36.12, 148, 45.9, 68.62], [38.19, 149, 46.75, 66.59], [40.1, 150, 47.48, 64.84], [42.17, 150, 48.93, 63.1], [44.08, 149, 47.84, 61.63]];
const held = (stars) => D.map(([, , gas, star]) => Math.sqrt(gas * Math.abs(gas) + stars / 37.6 * star * star));      // the speed that stars and gas can hold
const chart = (r, v) => [2.7 * (63 + 6 * r), 2.7 * (379.625 - .81667 * v)];                                           // where the site draws it, page at scrollTop 963
const TILT = 14 * Math.PI / 180, sky = D.map(([r]) => [575 + 13.4 * r * Math.sin(TILT), 960 + 13.4 * r * Math.cos(TILT)]);   // galaxy.py's cam(0, -r, 0)
const dots = D.map(([r, v]) => chart(r, v)), curve = held(19).map((v, i) => chart(D[i][0], v));
/** How far along a line of points each one is, from 0 to 1. */
const along = (p) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return s.map((x) => x / s.at(-1)); };
/** Near the core the points stand closer than their own width. There each has less glow, so that together they are no brighter. */
const apart = sky.map((p, i) => clamp(Math.hypot(p[0] - sky[Math.max(0, i - 1)][0], p[1] - sky[Math.max(0, i - 1)][1]) / 22, .12, 1));
const dotsAt = along(dots), curveAt = along(curve);

// ------------------------------------------------------------------ type. Every block of words is drawn once and kept.
const kept = new Map();
function words(lines, { x = 60, y, size = 64, lead = size * 1.125, weight = 500, shade = false }) {
  const key = JSON.stringify([lines, x, y, size, weight, shade]);
  if (!kept.has(key)) {
    const o = new OffscreenCanvas(W, 420), q = o.getContext('2d'), up = y - size - 60; q.font = `${weight} ${size}px "Alegreya Sans"`; q.fillStyle = FOAM;
    const all = () => lines.forEach((s, i) => q.fillText(s, x, y - up + i * lead));
    if (shade) { q.shadowColor = NIGHT; for (const b of [40, 18, 18]) { q.shadowBlur = b; all(); } q.shadowColor = 'transparent'; }
    all(); kept.set(key, [o, up]);
  }
  const [o, up] = kept.get(key); c.drawImage(o, 0, up);
}
/** The counter: figures in cells of one width, so that nothing shakes as they change. */
function counter(n) {
  c.save(); c.font = '700 54px "Alegreya Sans"'; c.fillStyle = FOAM;
  const cell = Math.max(...'0123456789'.split('').map((d) => c.measureText(d).width)), s = String(n);
  const all = () => { c.textAlign = 'center'; [...s].forEach((d, i) => c.fillText(d, 60 + cell * (i + .5), 1472)); c.textAlign = 'left'; c.fillText('million years', 60 + cell * s.length + 13, 1472); };
  c.shadowColor = NIGHT; for (const b of [40, 18, 18]) { c.shadowBlur = b; all(); } c.shadowColor = 'transparent'; all(); c.restore();
}
const label = (s) => words([s], { y: 1408, size: 54, shade: true });

// ------------------------------------------------------------------ marks laid over the page
/** Part of a line, from its beginning to the share k of its length. */
function trace(p, at, k, width, colour, head = 0) {
  if (k <= 0) return; let tip = p[0]; c.save(); c.strokeStyle = colour; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...p[0]);
  for (let i = 1; i < p.length; i++) { const q = clamp((k - at[i - 1]) / (at[i] - at[i - 1])); c.lineTo(...(tip = [lerp(p[i - 1][0], p[i][0], q), lerp(p[i - 1][1], p[i][1], q)])); if (q < 1) break; }
  c.stroke(); if (head) { c.fillStyle = colour; c.beginPath(); c.arc(...tip, head, 0, 7); c.fill(); } c.restore();
}
function underline(t, [a, b], rules, colour) {                  // rules: [x from, x to, y], drawn one after another as if by one hand
  const long = rules.reduce((s, r) => s + r[1] - r[0], 0); let done = long * clamp((t - a) / (b - a));
  c.save(); c.strokeStyle = colour; c.lineWidth = 5; c.lineCap = 'round';
  for (const [x0, x1, y] of rules) { const w = Math.min(done, x1 - x0); if (w > 0) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); } done -= w; }
  c.restore();
}
function bracket(x, from, to, k, fade) {                        // stands on the dot and reaches for the curve
  if (k <= 0 || fade <= 0) return; const y = lerp(from, to, k), s = 13;
  c.save(); c.globalAlpha = fade; c.strokeStyle = MAGENTA; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - s, from); c.lineTo(x + s, from); c.moveTo(x, from); c.lineTo(x, y); c.moveTo(x - s, y); c.lineTo(x + s, y); c.stroke(); c.restore();
}
/** A fingertip. down: 0 in the air, 1 pressing. */
function finger(x, y, alpha, down) {
  if (alpha <= 0) return; const r = lerp(56, 44, down);
  c.save(); c.globalAlpha = alpha; c.shadowColor = `rgba(16,33,43,${lerp(.22, .34, down)})`; c.shadowBlur = lerp(34, 16, down); c.shadowOffsetY = lerp(16, 4, down);
  c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = 3; c.strokeStyle = 'rgba(16,33,43,.55)'; c.stroke();
  c.shadowColor = 'transparent'; c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x, y, r - 3, 0, 7); c.stroke(); c.restore();
}
function glow(x, y, r, a) { if (a <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,240,205,${a})`); g.addColorStop(.35, `rgba(255,232,185,${a * .45})`); g.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }

// ------------------------------------------------------------------ the shots
const sky43 = (t) => {                                          // 13.20 to 14.75: the points light up from the core outwards
  D.forEach((_, i) => {
    const age = t - lerp(...cue.points, i / 42); if (age < 0) return; const [x, y] = sky[i], pop = Math.exp(-age / .09);
    glow(x, y, 30 + 26 * pop, (.5 + .5 * pop) * apart[i]); c.fillStyle = 'rgba(8,10,15,.16)'; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill();
  });
  D.forEach((_, i) => { const age = t - lerp(...cue.points, i / 42); if (age < 0) return; c.fillStyle = CREAM; c.beginPath(); c.arc(...sky[i], 9 * ramp(age, -.04, .05) * (1 + .7 * Math.exp(-age / .08)), 0, 7); c.fill(); });
};
function flight(t) {                                            // 14.75 to 15.65: the same points become the site's dots
  const [a, b] = cue.wayIn, lag = .16, at = (i, t) => { const s = a + lag * (1 - dotsAt[i]), k = ramp(t, s, s + b - a - lag); return [lerp(sky[i][0], dots[i][0], k), lerp(sky[i][1], dots[i][1], k), k]; };
  const u = clamp((t - a) / (b - a)), ink = ramp(u, .38, .54), halo = 1 - ramp(u, .55, .85), r = lerp(9, 8.1, u);
  D.forEach((_, i) => { const [x, y] = at(i, t); glow(x, y, 30, .5 * halo * apart[i]); });
  // Ink comes up inside a cream rim: half way, on grey, a plain mixture of the two colours would be lost.
  const pass = (width, colour, alpha) => {
    if (alpha <= 0) return; c.save(); c.globalAlpha = alpha; c.lineCap = 'round'; c.strokeStyle = colour; c.lineWidth = width;
    D.forEach((_, i) => { const p = at(i, t - 1 / 120), q = at(i, t + 1 / 120); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0] + .01, q[1]); c.stroke(); }); c.restore();       // a quarter of a frame of blur each way
  };
  pass(2 * r + 6 * ink, CREAM, halo); pass(2 * r * ink, INK, ink > 0 ? 1 : 0);
}
const dot = (i, size) => { c.fillStyle = INK; c.beginPath(); c.arc(...dots[i], 8.1 * size, 0, 7); c.fill(); };
function dotsAndLine(t) {                                       // 15.65 to 22.15
  const [a, b] = cue.swell, w = .16;
  D.forEach((_, i) => { const x = (t - lerp(a + w, b - w, dotsAt[i])) / w; if (Math.abs(x) < 1) dot(i, 1 + (1 + Math.cos(Math.PI * x)) / 6); });
  const k = clamp((t - cue.line[0]) / (cue.line[1] - cue.line[0])), fade = 1 - ramp(t, ...cue.lineGone); if (k <= 0 || fade <= 0) return;
  c.save(); c.globalAlpha = fade; trace(curve, curveAt, lerp(k, smooth(k), .5), 9, BLUE, 11); D.forEach((_, i) => i < 24 && dot(i, 1)); c.restore();
}
function hand(t) {                                              // the finger in shots 5 and 6
  const x = (v) => 2.7 * (29 + 3.14 * v), [lo, hi] = [x(cue.stars[0]), x(cue.stars[1])], y = 1302, [d0, d1] = cue.drag, [b0, b1] = cue.back, tap = cue.tap;
  if (t < d1 + .4) return finger(lerp(lo, hi, ramp(t, d0, d1)), y, ramp(t, d0 - .3, d0 - .1) * (1 - ramp(t, d1 + .1, d1 + .35)), ramp(t, d0 - .22, d0) * (1 - ramp(t, d1 + .05, d1 + .3)));
  if (t < b0 - .35 || t > tap + .6) return;
  const go = ramp(t, b1 + .1, tap - .3), px = lerp(lerp(hi, lo, ramp(t, b0, b1)), 115, go), py = lerp(y, 1259, go) - 30 * Math.sin(Math.PI * go);
  const down = ramp(t, b0 - .2, b0) * (1 - ramp(t, b1, b1 + .2)) + ramp(t, tap - .16, tap) * (1 - ramp(t, tap + .1, tap + .3));
  const q = (t - tap) / .45; if (q > 0 && q < 1) { c.save(); c.globalAlpha = .5 * (1 - q); c.strokeStyle = MAGENTA; c.lineWidth = 4; c.beginPath(); c.arc(115, 1259, 44 + 40 * smooth(q), 0, 7); c.stroke(); c.restore(); }
  finger(px, py, ramp(t, b0 - .33, b0 - .1) * (1 - ramp(t, tap + .15, tap + .42)), down);
}
const scroll = (t) => { let y = 1501; for (const [a, b, from, to] of cue.moves) if (t >= a) y = lerp(from, to, ramp(t, a, b)); return (y - 1501) * 2.7; };
function reading(t) {                                           // 39.20 to 56.60: the lower page, scrolled here so that fast moves can blur
  const a = scroll(t - 1 / 120), b = scroll(t + 1 / 120), n = Math.abs(b - a) < .5 ? 1 : clamp(Math.ceil(Math.abs(b - a) / 3), 2, 24);
  c.save(); c.beginPath(); c.rect(0, TOP, W, FOOT - TOP); c.clip();
  const [x0, , x1] = site.about[0];
  for (let i = 0; i < n; i++) {                                 // the mark under "nothing about what it is" belongs to the page and leaves with it
    const y = Math.floor(n === 1 ? scroll(t) : lerp(a, b, i / (n - 1))); c.globalAlpha = 1 / (i + 1); c.drawImage(strip, 0, TOP - y);
    if (y < 1200) underline(t, cue.underline, [[x0, x1, 1303 - y]], MAGENTA);
  }
  c.restore(); c.drawImage(heading, 0, 0); c.drawImage(foot, 0, FOOT);
  if (t >= cue.moves[3][1]) underline(t, cue.misread, [[site.nodm[0][0], site.nodm[0][2], 1398], [site.nodm[1][0], site.nodm[1][2], 1468]], PINK);
}
/** The solid ground of the captions. In shot 10 it grows 66 px with the page, or it would cut a heading in half. */
const band = (t, on = c) => { on.fillStyle = BAND; on.fillRect(0, TOP, W, 264 + 66 * ramp(t, ...cue.moves[3].slice(0, 2))); };
/** The site's own frame for a frame of film, holding the last one when nothing on the page moves. */
const played = async (f) => { const r = site.runs.findLast(([a]) => f >= a); return r ? run(r[2] + Math.min(f, r[1]) - r[0]) : page; };

window.draw = async (t, f) => {
  const F = cue.fps, n = (s) => Math.round(s * F), caption = said(cue.captions, t), [in0, in1] = cue.wayIn;
  const star = f < n(cue.letGo) ? ['g1', 0] : f < n(cue.real) ? ['g2', cue.letGo] : t < in1 ? ['g3', cue.real] : f >= n(cue.whole) ? ['g5', cue.whole] : f >= n(cue.halo) && f < n(cue.edge) ? ['g4', cue.halo] : null;
  c.globalAlpha = 1;
  if (star) {
    const i = f - n(star[1]); c.drawImage(await galaxy[star[0]](i), 0, 0);
    if (star[0] === 'g1' || star[0] === 'g3' && t < in0) label('measured speeds');
    if (star[0] === 'g2' || star[0] === 'g4') { label(star[0] === 'g2' ? 'simulation: stars and gas' : 'simulation: with the halo'); counter(10 * Math.round(60 * i / (n(star[0] === 'g2' ? cue.real - cue.letGo : cue.edge - cue.halo)))); }
    if (star[0] === 'g3' && t < in0) sky43(t);
    if (star[0] === 'g5' && t >= cue.address[0]) words([cue.address[2]], { y: 1440, shade: true });
  }
  if (!star || t >= in0 && t < in1) {
    if (t < in1) { c.globalAlpha = ramp(t, in0, in1 - .03); c.drawImage(bare, 0, 0); }
    else if (t < cue.edge) c.drawImage(await played(f), 0, 0);
    else reading(t);
    c.globalAlpha = 1; if (t >= in1) band(t);
    if (t < in1) flight(t); else if (t < cue.voice.v7) dotsAndLine(t);
    if (t >= cue.voice.v7 && t < cue.edge) {
      const gone = 1 - ramp(t, cue.voice.v9 - .1, cue.voice.v9 + .05), short = cue.captions.find((q) => q[2].startsWith('The outside'))[0];
      bracket(279, 707, 524, ramp(t, cue.voice.v8 + .1, cue.voice.v8 + .7), gone); bracket(884, 696, 785, ramp(t, short + .1, short + .6), gone); hand(t);
    }
  }
  if (caption) t < cue.voice.v2 - .1 ? words(caption, { y: 330, size: 82, lead: 92, shade: true }) : words(caption, { y: 312, lead: 72, shade: !!star && t < in0 || t >= cue.halo && t < cue.edge || t >= cue.whole });
};

window.ready = (async () => {
  const json = async (u) => (await fetch(u)).json(), img = async (u) => createImageBitmap(await (await fetch(u)).blob());
  [cue, site, page, bare] = await Promise.all([json('cues.json'), json('/assets/site/site.json'), img('/assets/site/page.png'), img('/assets/site/bare.png'), fonts(500, 700)]);
  { const o = new OffscreenCanvas(W, H), q = o.getContext('2d'); q.drawImage(bare, 0, 0); band(0, q); bare = o; }             // page and band come up as one picture
  galaxy = Object.fromEntries([['g1', 48], ['g2', 270], ['g3', 153], ['g4', 180], ['g5', 102]].map(([k, n]) => [k, frames(`/assets/galaxy/${k}`, n)]));
  const last = site.runs.at(-1); run = frames('/assets/site/run', last[2] + last[1] - last[0] + 1);
  // The lower page as one long picture. Its pieces overlap, and were compared there: the same but for one row of pixels at an edge.
  const parts = await Promise.all(site.strip.map((y) => img(`/assets/site/s${y}.png`))), cut = (p, y, h) => { const o = new OffscreenCanvas(W, h); o.getContext('2d').drawImage(p, 0, -y); return o; };
  strip = new OffscreenCanvas(W, FOOT - TOP + Math.floor((site.strip.at(-1) - 1501) * 2.7)); const q = strip.getContext('2d');
  parts.forEach((p, i) => q.drawImage(p, 0, TOP, W, FOOT - TOP, 0, Math.floor((site.strip[i] - 1501) * 2.7), W, FOOT - TOP));
  heading = cut(parts[0], 0, TOP); foot = cut(parts[0], FOOT, H - FOOT);
})();
