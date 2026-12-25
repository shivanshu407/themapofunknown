// Stay Awake. Draws one frame of the film. Times are in cues.json, the lids in lids.js, everything outside them in snow.js.
import { clamp, lerp, ramp, smooth, fonts, frames } from '/videos/kit/kit.js';
import { drawLids, lids, LID } from './lids.js';
import { outside } from './snow.js';
import cue from './cues.json' with { type: 'json' };

const x = document.getElementById('film').getContext('2d');
const PINK = '#ff8abb', SAND = '#f2dfa7', FOAM = '#eaf6f5', LILAC = '#b9a9dd';
const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
const site = {}, where = {}; let way;
// The site pieces: the first frame of the film each one is seen in, and how many frames there are. As in site.cjs.
const SHOTS = { lid: [260, 120], sleep: [806, 124], cells: [933, 154], silence: [1090, 155], map: [1248, 289] };

window.ready = (async () => {
  const face = async (name, url, d) => document.fonts.add(await new FontFace(name, `url(${url})`, d).load());
  await Promise.all([fonts(300, 500, 700), face('Alegreya', '/node_modules/@fontsource-variable/alegreya/files/alegreya-latin-wght-italic.woff2', { weight: '400 900', style: 'italic' })]);
  for (const n in SHOTS) site[n] = frames(`/assets/site/${n}`, SHOTS[n][1]);
  for (const n of ['sleep', 'cells', 'silence']) where[n] = await get(`/assets/site/${n}.json`);
  way = (await get('/assets/site/map.json'))[0];
})();

/* ---------- words ---------- */
/** One line, centred on cx. *Word* is set in pink. */
function line(s, cx, y, { size = 66, weight = 700, fill = '#fff', outline = 14, colour = LID, alpha = 1 } = {}) {
  x.save(); x.globalAlpha = alpha; x.font = `${weight} ${size}px "Alegreya Sans"`; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.textAlign = 'left';
  const bits = s.split('*'), wide = bits.map((b) => x.measureText(b).width); let at = cx - wide.reduce((a, b) => a + b, 0) / 2; const from = at;
  if (outline) { x.strokeStyle = colour; x.lineWidth = outline; bits.forEach((b, i) => { x.strokeText(b, at, y); at += wide[i]; }); at = from; }
  bits.forEach((b, i) => { x.fillStyle = i % 2 ? PINK : fill; x.fillText(b, at, y); at += wide[i]; }); x.restore();
}
const come = (f, a) => clamp((f - a + 1) / 3); // words arrive in three frames
/** A name in the site's own hand: Alegreya italic with a soft dark halo. */
function name(s, px, y, { size = 54, weight = 600, fill = FOAM, align = 'left', alpha = 1, plate = false } = {}) {
  if (alpha <= 0) return; x.save(); x.globalAlpha = alpha; x.font = `italic ${weight} ${size}px "Alegreya"`; x.textAlign = align; x.textBaseline = 'alphabetic';
  if (plate) { const w = x.measureText(s).width, l = align === 'left' ? px : align === 'right' ? px - w : px - w / 2; x.save(); x.filter = 'blur(11px)'; x.fillStyle = 'rgba(6,30,50,.78)'; x.beginPath(); x.roundRect(l - 16, y - size * 0.8, w + 32, size * 1.12, 20); x.fill(); x.restore(); }
  x.fillStyle = fill; for (const b of [22, 12, 5]) { x.shadowColor = 'rgba(7,28,48,.95)'; x.shadowBlur = b; x.fillText(s, px, y); } x.restore();
}
const label = (k, f, draw) => { const [a, b, s] = cue.labels[k]; if (f >= a && f < b) draw(s, come(f, a)); };

/* ---------- 4: the inside of an eyelid ---------- */
const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const dim = make(1080, 1920);
async function nap(f) {
  const i = f - cue.nap[0], c = dim.getContext('2d'), fade = Math.min(ramp(i, 2, 22), ramp(119 - i, 0, 5));
  // each footstep outside is felt more than heard: everything drops a little and comes back
  const thud = cue.steps.reduce((s, t, n) => { const d = f - t * 30; return d < 0 || d > 12 ? s : s + (3 + 2.4 * n) * Math.exp(-d / 3) * Math.cos(d * 1.5); }, 0);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(await site.lid(i), 0, 0, 1080, 1920);
  c.globalCompositeOperation = 'multiply'; c.fillStyle = '#a58cf0'; c.fillRect(0, 0, 1080, 1920);
  x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.24 * fade; x.drawImage(dim, -10, -10 + thud, 1100, 1956); x.restore();
  const n = Math.floor(i / 30), into = i - n * 30;
  x.save(); x.globalAlpha = into < 3 ? (into + 1) / 3 : 1; x.font = '300 240px "Alegreya Sans"'; x.fillStyle = '#7f6cb0'; x.textAlign = 'center'; x.fillText(String(n + 1), 505, 960 + thud); x.restore();
  label('peeking', f, (s, a) => line(s, 505, 1130 + thud, { size: 60, weight: 500, fill: LILAC, outline: 0, alpha: a }));
}

/* ---------- 7: ten lamps on the inside of the upper lid ---------- */
function lamps(f) {
  const L = cue.lamps, away = 1 - ramp(f, 764, 794); if (f < L.lit || away <= 0) return;
  const y = 760 + (lids(f).u - 1010) * 0.6;   // skin higher up the lid moves less than its edge
  for (let i = 0; i < L.count; i++) {
    const on = L.lit + i * L.litEvery, off = L.out + i * L.outEvery, X = 127 + i * 84; if (f < on) continue;
    const up = clamp((f - on + 1) / 4), left = f < off ? 1 : 0, ember = f < off ? 1 : Math.exp(-(f - off + 1) / 2.6), glow = up * (left ? 1 + 0.35 * Math.exp(-(f - on) / 5) + 0.05 * Math.sin(f * 0.9 + i * 2) : ember * 0.75);
    if (glow > 0.01) { const g = x.createRadialGradient(X, y, 4, X, y, 66); g.addColorStop(0, `rgba(255,205,130,${0.55 * glow})`); g.addColorStop(0.45, `rgba(255,186,110,${0.16 * glow})`); g.addColorStop(1, 'rgba(255,186,110,0)'); x.fillStyle = g; x.fillRect(X - 66, y - 66, 132, 132); }
    x.fillStyle = '#2a2038'; x.globalAlpha = away * up; x.beginPath(); x.arc(X, y, 13, 0, 7); x.fill(); x.globalAlpha = 1;
    if (left || ember > 0.03) { x.save(); x.globalAlpha = up * (left ? 1 : ember); x.fillStyle = '#ffe2b0'; x.beginPath(); x.arc(X, y, left ? 17 : 8 + 9 * ember, 0, 7); x.fill(); x.restore(); }
  }
}

/* ---------- 9 to 11: under water ---------- */
const along = (path, i) => { const a = Math.floor(i), b = Math.min(path.length - 1, a + 1); return [0, 1].map((k) => lerp(path[a][k], path[b][k], i - a)); };
const NAMES = { sleep: ['Sleep', 'Complex Cells', 3.15], cells: ['Complex Cells', 'The Great Silence', 4.3], silence: ['The Great Silence', 'Complex Cells', 4.6] };
async function water(shot, f) {
  const i = f - SHOTS[shot][0], w = where[shot][clamp(i, 0, SHOTS[shot][1] - 1)], [here, next, at] = NAMES[shot];
  x.drawImage(await site[shot](i), 0, 0, 1080, 1920);
  const open = ramp(i, 3, 11), e = along(w.trail, at); name(next, e[0], e[1] + 15, { size: 50, weight: 500, fill: PINK, align: 'center', plate: true, alpha: open });
  name(here, w.light[0] + 48, w.light[1] + 16, { size: shot === 'silence' ? 47 : 54, plate: true, alpha: open });      // the long name has to end before x 950
}

/* ---------- 12: the whole map, and the way you came ---------- */
const DOWN = 34; // the map sits a little lower than the site has it, so that no light is under the captions
async function map(f) {
  x.save(); x.translate(0, DOWN); x.drawImage(await site.map(f - SHOTS.map[0]), 0, 0, 1080, 1920);
  const [a, b] = cue.wayDrawn, all = [...way[0], ...way[1].slice(1)], d = [0]; for (let i = 1; i < all.length; i++) d.push(d[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
  const end = d.at(-1), mid = d[way[0].length - 1], go = end * ramp(f, a, b), pts = [];
  for (let i = 0; i < all.length; i++) { if (d[i] <= go) pts.push(all[i]); else { const k = (go - d[i - 1]) / (d[i] - d[i - 1]); pts.push([0, 1].map((n) => lerp(all[i - 1][n], all[i][n], k))); break; } }
  x.save(); x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.shadowColor = 'rgba(7,28,48,.8)'; x.shadowBlur = 12; x.strokeStyle = SAND; x.lineWidth = 5; x.stroke(); x.shadowBlur = 0;
  if (go < end) { const [X, Y] = pts.at(-1), g = x.createRadialGradient(X, Y, 1, X, Y, 34); g.addColorStop(0, 'rgba(255,244,205,.95)'); g.addColorStop(0.3, 'rgba(242,223,167,.45)'); g.addColorStop(1, 'rgba(242,223,167,0)'); x.fillStyle = g; x.fillRect(X - 34, Y - 34, 68, 68); }
  x.restore();
  // when the line reaches a light it rings once, and the name comes up
  const when = (dist) => { for (let q = a; q <= b; q++) if (end * ramp(q, a, b) >= dist - 1) return q; return b; };
  const stops = [[all[0], a, 'Sleep', 950, 1425, 'right'], [all[way[0].length - 1], when(mid), 'Complex Cells', 590, 1311, 'left'], [all.at(-1), b, 'The Great Silence', 488, 1455, 'right']];
  for (const [[X, Y], t, s, nx, ny, align] of stops) {
    const k = (f - t) / 26; if (k < 0) continue;
    if (k < 1) { x.save(); x.strokeStyle = SAND; x.globalAlpha = (1 - k) ** 1.5; x.lineWidth = 5 - 3 * k; x.beginPath(); x.arc(X, Y, 10 + 46 * (1 - (1 - k) ** 3), 0, 7); x.stroke(); x.restore(); }
    x.save(); x.fillStyle = '#fffbe9'; x.beginPath(); x.arc(X, Y, 8, 0, 7); x.fill(); x.restore();
    name(s, nx, ny, { size: 50, weight: 500, align, alpha: smooth(clamp((f - t + 1) / 9)), plate: true });
  }
  x.restore();
}

/* ---------- one frame ---------- */
const COVER = 1600;
window.draw = async (t, f) => {
  const cover = f >= COVER; if (cover) f = 388;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; x.fillStyle = LID; x.fillRect(0, 0, 1080, 1920);
  const [n0, n1] = cue.nap, back = cue.return + 5;            // from here the film is already its own beginning
  if (f >= n0 && f <= n1) await nap(f);
  else {
    if (f < 802) outside(x, f); else if (f < 931) await water('sleep', f); else if (f < 1088) await water('cells', f); else if (f < 1246) await water('silence', f); else if (f < back) await map(f); else outside(x, f - cue.frames);
    label('flies', f, (s, a) => { const [X, Y] = where.sleep[f - 806].light; line(s, clamp(X, 360, 650), Y + 158, { size: 56, weight: 500, outline: 12, colour: 'rgba(4,20,36,.85)', fill: FOAM, alpha: a }); });
    label('island', f, (s, a) => line(s, 400, 680, { size: 58, weight: 500, fill: LID, outline: 0, alpha: a }));
    drawLids(x, f);
    if (f >= cue.slit[0] && f < 800) lamps(f);
  }
  label('days', f, (s, a) => line(s, 505, 900, { size: 56, weight: 500, fill: LILAC, outline: 0, alpha: a }));
  label('published', f, (s, a) => line(s, 505, 900, { size: 56, weight: 500, fill: LILAC, outline: 0, alpha: a }));
  label('address', f, (s, a) => line(s, 505, 320, { size: 60, weight: 500, fill: FOAM, outline: 0, alpha: a }));
  label('trails', f, (s, a) => line(s, 505, 488, { alpha: a }));
  const c = cue.captions.find(([a, b]) => f >= a && f < b);
  if (c && !cover) c.slice(2).forEach((s, i) => line(s, 505, 412 + i * 76, { alpha: come(f, c[0]) }));
  const title = cover || f < 46 ? 1 : f >= 1548 ? (f - 1547) / 8 : 0;
  if (title) line('Stay awake.', cover ? 390 : 505, 430, { size: 104, alpha: title, outline: 0 });
};
