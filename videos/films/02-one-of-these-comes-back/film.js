// Draws One of These Comes Back, one frame at a time. Filmed by videos/kit/canvas.cjs, with the scratch folder served as /assets/.
// Grains are never moved here: every position comes from simulate.mjs. What moves by hand is boxes, strips and the camera.
import { clamp, lerp, ramp, smooth, rng, frames, said } from '/videos/kit/kit.js';
import { T, CAPTIONS, frame } from './cues.js';

const YOLK = '#f5b417', BLACK = '#1a140a', MAGENTA = '#c2186b', W = 1080, H = 1920;
const g = document.getElementById('film').getContext('2d');
const out = (t) => 1 - (1 - t) ** 3, inOut = (t) => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;           // a quick ease-out, and one for the camera
const canvas = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ---------- what is loaded ---------- */
let info, runs = {}, heading, site, page, gasBox;
async function load() {
  // The 1 of Alegreya Sans is a small capital I unless lining figures are asked for.
  await Promise.all([500, 700].map(async (w) => document.fonts.add(await new FontFace('Sans', `url(/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-${w}-normal.woff2)`, { weight: String(w), featureSettings: '"lnum" 1' }).load())));
  const get = async (f) => { const r = await fetch(`/assets/${f}`); if (!r.ok) throw new Error(`no ${f}`); return r; };
  info = await (await get('sim/runs.json')).json(); page = await (await get('site.json')).json();
  await Promise.all(['big', 'out', 'bottom', 'top', 'breaks', 'tomorrow', 'counted', 'real', 'wall'].map(async (n) => { runs[n] = new Uint16Array(await (await get(`sim/${n}.bin`)).arrayBuffer()); }));
  heading = new Float32Array(await (await get('sim/heading.bin')).arrayBuffer());
  site = frames('/assets/site', page.end + 1); gasBox = await onYellow(await site(page.rest));
}
window.ready = load();

/** Where the grains of a run are at film frame f. Before the run they wait in their first places, after it in their last. */
const at = (name, f) => { const { first, frames, n } = info[name], i = clamp(f - first, 0, frames - 1); return runs[name].subarray(i * n * 2, (i + 1) * n * 2); };

/* ---------- printing ---------- */
const paper = (c = YOLK) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
/** Plain discs. (X, Y) is the corner of the box, s pixels a unit, R the radius in pixels. */
function grains(xy, X, Y, s, R, c = g) {
  c.fillStyle = BLACK;
  for (let i = 0; i < xy.length;) {
    c.beginPath();
    for (const end = Math.min(xy.length, i + 400); i < end; i += 2) { const x = X + (xy[i] / 32 - 64) * s, y = Y + (xy[i + 1] / 32 - 64) * s; c.moveTo(x + R, y); c.arc(x, y, R, 0, 6.2832); }
    c.fill();
  }
}
/** A box with a black outline and grains in it. */
function box(xy, X, Y, w, h, R, line = 5, c = g) {
  c.save(); c.beginPath(); c.rect(X, Y, w, h); c.clip(); c.fillStyle = YOLK; c.fillRect(X, Y, w, h); grains(xy, X, Y, w / 1024, R, c); c.restore();
  c.strokeStyle = BLACK; c.lineWidth = line; c.strokeRect(X, Y, w, h);
}
const font = (size, w) => { g.font = `${w} ${size}px Sans`; };
/** One line of type, y at its middle. o: { w: weight, a: align, c: colour, plate: colour of a patch that hugs it } */
function type(s, x, y, size, o = {}) {
  font(size, o.w ?? 500); g.textAlign = o.a ?? 'center'; g.textBaseline = 'middle';
  if (o.plate) { const m = g.measureText(s).width; g.fillStyle = o.plate; g.fillRect((g.textAlign === 'center' ? x - m / 2 : x) - 18, y - size * 0.62, m + 36, size * 1.2); }
  g.fillStyle = o.c ?? BLACK; g.fillText(s, x, y);
}
/** Several lines: all the patches first, so that no patch cuts into a neighbour's letters. */
function lines(list, x, y, size, lead, o = {}) {
  if (o.plate) list.forEach((s, i) => s && type(s, x, y + i * lead, size, { ...o, c: 'transparent' }));
  list.forEach((s, i) => s && type(s, x, y + i * lead, size, { ...o, plate: undefined }));
}
/** The caption of the moment. Two lines sit at y and y + 74, a line alone at `one`, by default between them. */
function caption(t, y, x = 540, one = y + 37) {
  const c = said(CAPTIONS, t); if (!c) return;
  const [a, b, later] = c, wide = c.includes('The laws behind everyday matter');                                 // the one line that would leave the safe area at full size
  lines(b ? [a, later && t < later - 1e-6 ? '' : b] : [a], x, b ? y : one, wide ? 63 : 66, 74, { plate: YOLK });
}
/** A magenta ring that closes on (x, y) and is there at second `on`. */
function ring(t, on, x, y, R, { from = 130, took = 0.35, line = 7 } = {}) {
  const p = ramp(t, on - took, on, out); if (p <= 0) return;
  g.strokeStyle = MAGENTA; g.lineWidth = line; g.globalAlpha = clamp(p * 3); g.beginPath(); g.arc(x, y, lerp(from, R, p), 0, 6.2832); g.stroke(); g.globalAlpha = 1;
}

/* ---------- 1  one egg, the whole frame ---------- */
function one(t, f) {
  paper(); grains(at('big', f), 0, 0, W / 1024, 4.6);
  const o = { w: 700, plate: YOLK };
  if (t < T.whole + 0.35) lines(['This is not', 'playing backwards.'], 540, 1329, 84, 95, o); else if (t >= 3.2 - 1e-6) lines(['And neither is this.'], 540, 1374, 84, 0, o);
}

/* ---------- 2, 3, 5, 6  two boxes ---------- */
const TOP = 250, BOTTOM = 1001, BW = 960, BH = 581;
function two(a, b) { paper(); box(a, 60, TOP, BW, BH, 4.2); box(b, 60, BOTTOM, BW, BH, 4.2); }
const plate = (s, y) => type(s, 98, y + 58, s.includes('home') ? 60 : 54, { w: s.includes('home') ? 700 : 500, a: 'left', c: YOLK, plate: BLACK });

function twice(t, f) {
  const xy = at('out', f); two(xy, xy);
  const long = ramp(t, T.hairs, T.hairs + 0.45, out);
  if (long > 0) {
    const turn = Math.PI * ramp(t, T.swing, T.swing + 0.35, inOut), c = Math.cos(turn), s = Math.sin(turn), k = BW / 1024, L = 14 * k * long;
    for (const Y of [TOP, BOTTOM]) {
      g.save(); g.beginPath(); g.rect(60, Y, BW, BH); g.clip(); g.strokeStyle = BLACK; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < xy.length; i += 2) { const x = 60 + (xy[i] / 32 - 64) * k, y = Y + (xy[i + 1] / 32 - 64) * k, u = heading[i] * L, v = heading[i + 1] * L; g.moveTo(x, y); g.lineTo(x + u * c - v * s, y + u * s + v * c); }
      g.stroke(); g.restore();
    }
    for (const Y of [TOP, BOTTOM]) { g.strokeStyle = BLACK; g.lineWidth = 5; g.strokeRect(60, Y, BW, BH); }
  }
  if (t < T.labelsGo) { plate('A simulation', TOP); plate('A simulation', BOTTOM); }
  caption(t, 879);
}
function bet(t, f) {
  two(at('top', f), at('bottom', f));
  if (t < 30.6 - 1e-6) type('TOP OR BOTTOM?', 540, 916, 110, { w: 700 }); else caption(t, 879);
  if (t >= 30.6 - 1e-6) plate(`${info.homeBottom.toLocaleString('en-GB')} home`, BOTTOM);
  if (t >= 32.15 - 1e-6) {
    plate(`${info.homeTop} home`, TOP);
    const e = at('top', f), k = BW / 1024, x = 60 + (e[info.moved * 2] / 32 - 64) * k, y = TOP + (e[info.moved * 2 + 1] / 32 - 64) * k;
    g.fillStyle = MAGENTA; g.beginPath(); g.arc(x, y, 9, 0, 6.2832); g.fill(); ring(t, 32.4, x, y, 26, { from: 110, took: 0.25, line: 6 });
  }
}

/* ---------- 4  the smallest move there is ---------- */
const SHARE = [100, 1e3, 1e4, 1e5, 1e6, 1e7, 67108864], BAR = 200;
function zoom(t) {
  paper();
  let z = Math.log10(SHARE[0]), now = 0; T.clicks.forEach((c, i) => { if (i && t >= c - 1e-6) { z = lerp(Math.log10(SHARE[i - 1]), Math.log10(SHARE[i]), ramp(t, c, c + 0.3, out)); now = i; } });
  const N = 10 ** z, R = BAR * N / 204.8, edge = 540 + BAR * ramp(t, T.moved, T.moved + 0.12, out);
  const grain = new Path2D(); if (R < 5e4) grain.arc(edge - R, 760, R, 0, 6.2832); else grain.rect(0, 0, edge, H);
  g.fillStyle = BLACK; g.fill(grain);
  // The ruler grows with the view: the old bar runs out of the frame as the next, ten times finer, opens to its place. White where the black covers it.
  const ruler = (c) => {
    g.fillStyle = c;
    for (let i = Math.max(0, now - 1); i <= now; i++) { const l = BAR * N / SHARE[i]; if (i < now && l > 540) continue; g.fillRect(540, 1006, l, 8); g.fillRect(540, 986, 6, 48); g.fillRect(540 + l - 6, 986, 6, 48); }
    type(`1 / ${SHARE[now].toLocaleString('en-GB')}`, 560, 1090, 60, { w: 700, a: 'left', c });
  };
  ruler(BLACK); if (edge > 541) { g.save(); g.clip(grain); g.beginPath(); g.rect(537, 0, W, H); g.clip(); ruler('#fff'); g.restore(); }
  caption(t, 1340);
}

/* ---------- 7  the wall ---------- */
const COLS = 6, ROWS = 17, TILE = { x: (c) => 21 + 176 * c, y: (r) => 24 + 111 * r, w: 162, h: 98 }, HOME = { c: 3, r: 7 };
let wallStill, tiles;
/** Which saved state a tile shows: 0 is the egg, 1 the top box just as the bet left it, then 100 more. */
const state = (c, r) => { if (c === HOME.c && r === HOME.r) return 0; if (c === HOME.c && r === HOME.r - 1) return 1; const i = r * COLS + c; return 2 + i - (i > (HOME.r - 1) * COLS + HOME.c) - (i > HOME.r * COLS + HOME.c); };
const tile = (i) => runs.wall.subarray(i * info.wall.n * 2, (i + 1) * info.wall.n * 2);
function wall(t) {
  const p = ramp(t, T.wall, T.wallStill, (u) => out(u ** 1.3));  // off quickly, so that the egg is clear of the caption when the voice starts
  if (p >= 1) {
    if (!wallStill) { wallStill = canvas(); const c = wallStill.getContext('2d'); c.fillStyle = YOLK; c.fillRect(0, 0, W, H); for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) box(tile(state(k, r)), TILE.x(k), TILE.y(r), TILE.w, TILE.h, 1.05, 2, c); }
    g.drawImage(wallStill, 0, 0);
  } else {
    paper();
    // The view shrinks about the one point that takes the bottom box straight to its tile. The rows start a little further apart, because the two boxes did.
    const Z0 = BW / TILE.w, Z = Z0 ** (1 - p), cx = (TILE.x(HOME.c) * Z0 - 60) / (Z0 - 1), cy = (TILE.y(HOME.r) * Z0 - BOTTOM) / (Z0 - 1), gap = (BOTTOM - TOP - 111 * Z0) * (Z - 1) / (Z0 - 1);
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
      const far = r < HOME.r - 1 ? r - HOME.r : r > HOME.r ? r - HOME.r + 1 : r - HOME.r, x = cx + (TILE.x(k) - cx) * Z, w = TILE.w * Z, h = TILE.h * Z;
      const y = cy + (TILE.y(r) - cy) * Z + (r - HOME.r) * gap + (far === r - HOME.r && r >= HOME.r - 1 && r <= HOME.r ? 0 : Math.sign(far) * 240 * ((Z - 1) / (Z0 - 1)) ** 2);
      if (x < W + 3 && x + w > -3 && y < H + 3 && y + h > -3) box(tile(state(k, r)), x, y, w, h, 1.05 * 4 ** (1 - p), 2 * 2.5 ** (1 - p));
    }
  }
  caption(t, 1310); if (t >= T.notToScale - 1e-6) type('not to scale', 540, 1465, 54, { plate: YOLK });
}

/* ---------- 8, 9  yesterday, today, tomorrow ---------- */
const BX = 405, RW = 545, RH = 330, ROW = { Yesterday: 250, Today: 605, Tomorrow: 960 };
function row(name, xy, word, { dy = 0, strike = 0 } = {}) {
  const y = ROW[name] + dy; box(xy, BX, y, RW, RH, 2.7); type(name, 60, y + 128, 62, { a: 'left', w: 700 });
  if (word) type('messier', 60, y + 206, 62, { a: 'left' });
  if (strike > 0) { font(62, 500); const m = g.measureText('messier').width; g.strokeStyle = BLACK; g.lineWidth = 9; g.lineCap = 'butt'; g.beginPath(); g.moveTo(46, y + 214); g.lineTo(lerp(46, 60 + m + 16, strike), lerp(y + 214, y + 203, strike)); g.stroke(); }
}
/** A copy of Today slides out from under it, like a drawer. */
function drawer(name, xy, p, word) {
  if (p >= 1) return row(name, xy, word);
  const down = name === 'Tomorrow'; g.save(); g.beginPath(); if (down) g.rect(0, ROW.Today + RH + 2, W, H); else g.rect(0, 0, W, ROW.Today - 2); g.clip(); row(name, xy, word, { dy: (ROW.Today - ROW[name]) * (1 - p) }); g.restore();
}
function rowTomorrow(t, f) { if (t >= T.tomorrow) drawer('Tomorrow', at('tomorrow', f), ramp(t, T.tomorrow, T.tomorrowRuns, out), t >= T.tomorrowMessier - 1e-6); }
function rowYesterday(t, f) {
  if (t < T.yesterday) return;
  const p = ramp(t, T.yesterday, T.yesterday + 0.4, out);
  if (p < 1) drawer('Yesterday', at('breaks', 1e6), p, false);
  else if (t < T.wasnt - 1e-6) row('Yesterday', at('counted', f), t >= T.yesterdayMessier - 1e-6);
  else row('Yesterday', at('real', f), true, { strike: ramp(t, T.struck, T.struck + 0.13) });
}

function today(t, f) {
  paper();
  const p = ramp(t, T.drop + 0.03, T.today, out);
  if (p < 1) {
    tiles ??= Array.from({ length: COLS * ROWS }, (_, i) => { const c = canvas(TILE.w + 4, TILE.h + 4); box(tile(state(i % COLS, Math.floor(i / COLS))), 2, 2, TILE.w, TILE.h, 1.05, 2, c.getContext('2d')); return c; });
    const rnd = rng(8);
    tiles.forEach((c, i) => { const late = rnd() * 0.09, u = clamp((t - T.drop - late) / 0.26), k = i % COLS, r = Math.floor(i / COLS); if (state(k, r) && u < 1) g.drawImage(c, TILE.x(k) - 2, TILE.y(r) - 2 + H * u * u); });
    box(tile(0), lerp(TILE.x(HOME.c), BX, p), lerp(TILE.y(HOME.r), ROW.Today, p), lerp(TILE.w, RW, p), lerp(TILE.h, RH, p), lerp(1.05, 2.7, p), lerp(2, 5, p));
  } else { rowTomorrow(t, f); row('Today', at('breaks', f)); }
  caption(t, 1375, 505);
}
function turn(t, f) { paper(); rowTomorrow(t, f); rowYesterday(t, f); row('Today', at('breaks', f)); caption(t, 1375, 505); }

/* ---------- 10  the beginning ---------- */
const CLIMB = 2400, LX = 677, BB = { x: 63, y: 207, w: 954, h: 671 };
/** The gas box of the website printed on the yellow: its cream becomes the yolk, its dark blue the black. */
async function onYellow(img) {
  const c = canvas(BB.w, BB.h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, BB.x, BB.y, BB.w, BB.h, 0, 0, BB.w, BB.h);
  const d = x.getImageData(0, 0, BB.w, BB.h), p = d.data, m = (300 * BB.w + 700) * 4, cream = p[m] + p[m + 1] + p[m + 2], yolk = [245, 180, 23], ink = [26, 20, 10];
  for (let i = 0; i < p.length; i += 4) { const v = clamp(((p[i] + p[i + 1] + p[i + 2]) / cream - 0.12) / 0.86); for (let k = 0; k < 3; k++) p[i + k] = lerp(ink[k], yolk[k], v); }
  x.putImageData(d, 0, 0); return c;
}
function beginning(t, f) {
  paper();
  const c = CLIMB * ramp(t, T.climb, T.arrive), up = c - CLIMB;
  if (c < H) { g.save(); g.translate(0, c); rowTomorrow(t, f); rowYesterday(t, f); row('Today', at('breaks', f)); g.restore(); }
  // The line runs ahead of the picture until it meets the box.
  const foot = ROW.Yesterday + c, long = Math.min(ROW.Yesterday + CLIMB - BB.y - BB.h, c + 90 * ramp(t, T.line, T.climb + 0.2)), tip = foot - long;
  if (long > 0) {
    g.fillStyle = BLACK; g.fillRect(LX - 2.5, tip, 5, long);
    for (let d = 120; d <= long && d < ROW.Yesterday + CLIMB - BB.y - BB.h - 20; d += 120) g.fillRect(LX - 17, foot - d - 2.5, 34, 5);
  }
  if (up > -900) {
    g.drawImage(gasBox, BB.x, BB.y + up); g.strokeStyle = BLACK; g.lineWidth = 5; g.strokeRect(BB.x, BB.y + up, BB.w, BB.h);
    type('The beginning', 100, 320 + up, 62, { a: 'left', w: 700 });
  }
  g.fillStyle = YOLK; g.fillRect(0, 1310, W, H);                                                                // everything below sinks behind the sheet with the words on it
}

/* ---------- 11, 12  the site ---------- */
let last;
async function website(t, f) {
  const go = frame(T.letGo), nudge = frame(T.nudge);
  const i = f < go ? page.rest : f < nudge ? Math.min(page.spread, page.go + f - go) : f < frame(T.result) ? Math.min(page.back - 1, page.nudge + f - nudge) : page.end;
  g.drawImage(await site(i), 0, 0, W, H);
  if (t < T.siteFull) {  // the yellow leaves, the box stays
    if (!last) { beginning(T.site, frame(T.site)); last = canvas(); last.getContext('2d').drawImage(g.canvas, 0, 0); g.drawImage(await site(i), 0, 0, W, H); }
    g.globalAlpha = 1 - ramp(t, T.site, T.siteFull); g.drawImage(last, 0, 0); g.globalAlpha = 1;
  }
  const press = (on, [x, y]) => { if (t < on + 0.14) ring(t, on, x, y, t < on ? 84 : 72, { from: 220, took: 0.45, line: t < on ? 7 : 13 }); };
  if (t < T.result) {
    press(T.letGo, [165, 1260]); press(T.nudge, [505, 1416]);
    const moved = 270 * smooth((f - nudge + 1) / 30);                                                          // site.cjs moves the page by this much in 30 frames, and the words go with it
    if (t >= T.letGo + 0.05) type('3 × speed', 735, 925 - moved, 54, { a: 'left', plate: YOLK });
    return t < T.nudge - 0.25 - 1e-6 ? caption(t, 1018, 540, 1068) : caption(t, 1018, 845, 1078 - moved);      // the last one stands right of the word the site writes on its graph
  }
  ring(t, T.result + 0.45, 83, 1283, 32, { from: 200, took: 0.4, line: 6 });
  g.fillStyle = YOLK; g.fillRect(-W * (1 - ramp(t, T.result, T.result + 0.35, out)), 888, W, 334);
  const p = ramp(t, T.address, T.address + 0.35, out);
  if (p > 0) {
    const x = W * (1 - p); g.fillStyle = BLACK; g.fillRect(x, 612, W, 276); type('themapofunknown.vercel.app', x + 540, 712, 68, { w: 700, c: YOLK });
    if (t >= T.count - 1e-6) type('66 open questions', 540, 808, 60, { c: YOLK });
  }
  caption(t, 1018);
}

/* ---------- the film ---------- */
window.draw = async (t, f) => {
  const e = 1e-6; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  if (t < T.two - e) one(t, f);
  else if (t < T.zoom - e) twice(t, f);
  else if (t < T.bet - e) zoom(t);
  else if (t < T.wall - e) bet(t, f);
  else if (t < T.drop - e) wall(t);
  else if (t < T.yesterday - e) today(t, f);
  else if (t < T.line - e) turn(t, f);
  else if (t < T.site - e) { beginning(t, f); caption(t, 1375, t < 51.65 ? 505 : 540); }
  else await website(t, f);
};
