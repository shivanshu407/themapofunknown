// The Middle of the Night. draw(t) makes any frame from nothing. All times come from cues.json, which the sound uses too.
import { clamp, lerp, smooth, ramp, rng, fonts, frames, type } from '/videos/kit/kit.js';
import { makeSea } from './sea.js';
import { drawShip, LIGHT } from './ship.js';

const W = 1080, H = 1920, FPS = 30, film = document.getElementById('film'), x = film.getContext('2d');
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const NIGHT = '#04070a', PAPER = '#f2f7f6', INK = '#10212b';
let cue, coast, site, note, sea;

// ---------------------------------------------------------------- the camera
const FOC = 960 / Math.tan(20 * Math.PI / 180), LONG = 150, TOP = 2442000;       // 40 degrees tall; a 150 m hull; 1,000 km across the frame
const PITCH = Math.atan(260 / FOC), HIGH = 130;
const SHIP0 = [-19.2, 659.4], D0 = Math.hypot(SHIP0[0], SHIP0[1], HIGH);          // where her middle is in frame one, from the camera
const LAMP = [579.8, 458.6];                                                     // the site's light, read from the footage. The fall ends on it
const WATER = [122, 64];                                                        // bare water off her bow, that the fall aims at
const PATCH = [59260, -41670];                                                   // middle of the patch from the ship, metres: 659, 972 in the frame from orbit

/** Camera for: tilt under the horizon, distance, and the pixel where the point (wx, wz) of the water must be. */
function look(tilt, dist, [px, py], [wx, wz] = [0, 0]) {
  const c = Math.cos(tilt), s = Math.sin(tilt), a = (px - 540) / FOC, b = (py - 960) / FOC, n = Math.hypot(a, b, 1) / dist;
  const cam = [wx - a / n, (b * c + s) / n, wz - (c - b * s) / n];
  const on = (X, Y, Z) => { const u = X - cam[0], v = Y - cam[1], w = Z - cam[2], d = Math.max(.01, -v * s + w * c); return [540 + FOC * u / d, 960 + FOC * (-v * c - w * s) / d, FOC / d]; };
  return { tilt, dist, cam, cs: [c, s], on };
}
const FIRST = [(() => { const d = SHIP0[1] * Math.cos(PITCH) + HIGH * Math.sin(PITCH); return 540 + SHIP0[0] / d * FOC; })(), 960 + FOC * Math.tan(Math.atan(HIGH / SHIP0[1]) - PITCH)];

// How fast the fall goes, in e-folds of the zoom per second. One curve from orbit to the last points, so the speed never breaks at the surface.
const KNOTS = [[27.4, 0], [28.15, 3.3], [29.7, 2.1], [33.2, 2.1], [33.9, 2.4], [35.35, .12], [37.4, .06], [40, .03], [43, 0]];
const STEP = 1 / 240, fallen = [0];
for (let i = 1, t = 27.4; t < 43.2; i++, t += STEP) { const j = Math.max(1, KNOTS.findIndex((k) => k[0] > t)), [a, u] = KNOTS[j - 1], [b, v] = KNOTS[j] ?? [99, 0]; fallen[i] = fallen[i - 1] + STEP * lerp(u, v, smooth((t - a) / (b - a))); }
const drop = (t) => { const i = clamp((t - 27.4) / STEP, 0, fallen.length - 1), k = Math.floor(i); return lerp(fallen[k], fallen[Math.min(k + 1, fallen.length - 1)], i - k); };

function camera(t) {
  const [a, b] = cue.climb;
  if (t < b) {
    const s = smooth(clamp((t - a) / (b - a))), gain = FIRST[0] + 90 * ramp(t, 2.5, 10.6), k = ramp(t, a, 15.6);
    return look(lerp(PITCH, Math.PI / 2, ramp(t, a, 15.4)), D0 * (TOP / D0) ** s, [lerp(gain, 595, k), lerp(FIRST[1], 927, k)]);
  }
  const f = drop(t), k = ramp(t, 27.4, 30.4), p = ramp(f, 0, 2.5);
  return look(Math.PI / 2, TOP * Math.exp(-f), [lerp(595, LAMP[0], k), lerp(927, LAMP[1], k)], [WATER[0] * p, WATER[1] * p]);
}

// ---------------------------------------------------------------- the glow
const eased = (t) => ramp(t, ...cue.edge);
/** How far the edge has come towards us, chosen so that it crosses the frame evenly and not the water. e: 0 frame one, 1 out of the frame. */
function edgeShift(e) {
  const y0 = 1190, g = (y) => HIGH / Math.tan(PITCH + Math.atan((y - 960) / FOC)), dz = g(y0 + e * 1130) - g(y0);
  return [dz * .405, dz * .737]; // the line slopes, so part of its way down the frame is made by going left
}
/** Outline of the patch: 1,024 radii in metres. An ellipse 1.75 by 0.62 with nine sines on it (seed 7), scaled to 15,400 square kilometres. */
function outline() {
  const n = 1024, R = rng(7), am = Array.from({ length: 9 }, (_, i) => [(R() - .5) * .34 / (1 + i * .35), R() * 6.28]), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { const f = i / n * 2 * Math.PI; r[i] = (1 + am.reduce((s, [a, p], j) => s + a * Math.sin((j + 2) * f + p), 0)) / Math.hypot(Math.cos(f) / 1.75, Math.sin(f) / .62); }
  let area = 0; for (let i = 0; i < n; i++) area += .5 * r[i] * r[(i + 1) % n] * Math.sin(2 * Math.PI / n);
  const k = Math.sqrt(15400e6 / area); return r.map((v) => v * k);
}

/** Two thin arms, and between them the grey line that the hull leaves. All of it lies on the water, so the camera does the rest. */
function wake(c, cam, t, white) {
  const x0 = -.47 * LONG, grow = lerp(420, 1500, ramp(t, 0, 15)), shade = white ? '96,120,126' : '150,170,175', far = 1 - ramp(cam.dist, 3000, 60000, (v) => v), low = lerp(.3, 1, Math.sin(cam.tilt));
  for (const [spread, wide, alpha, start] of [[0, 11, .16, 0], [.004, 6, .17, 0], [-.004, 2.6, .2, 0], [.17, 1.4, .24, 7], [-.17, 1.4, .24, 7]]) {
    const row = []; for (let i = 0; i <= 40; i++) { const u = i / 40, d = grow * u ** 1.6, wander = (Math.sin(d * .031 + spread * 9) + .6 * Math.sin(d * .083 + 2)) * 2.2 * u, p = cam.on(x0 - d, 0, Math.sign(spread) * start + d * spread + wander), half = Math.max(.7, wide * (.55 + 1.5 * u) * p[2] * low / 2); row.push([p[0], p[1], half, (1 - u) ** 1.5]); }
    for (let i = 1; i < row.length; i++) {
      const [ax, ay, ah, av] = row[i - 1], [bx, by, bh] = row[i]; if (ax < -300 && bx < -300) break;
      const n = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / n, ny = (bx - ax) / n;
      c.fillStyle = `rgba(${shade},${(alpha * av * far).toFixed(4)})`; c.beginPath(); c.moveTo(ax + nx * ah, ay + ny * ah); c.lineTo(bx + nx * bh, by + ny * bh); c.lineTo(bx - nx * bh, by - ny * bh); c.lineTo(ax - nx * ah, ay - ny * ah); c.fill();
    }
  }
}

function ship(c, cam, t) {
  const on = (a, y, z) => cam.on((a - .5) * LONG, y * LONG, z * LONG), size = LONG * FOC / cam.dist;
  if (size > 14) drawShip(c, on, Math.sin(cam.tilt) - .12);
  else { // a dash, then a dot of 3 px until 19 s
    const a = t < 25 ? 1 - ramp(t, 18.6, 19.3) : ramp(size, .5, 2), [px, py] = cam.on(0, 0, 0), w = Math.max(3, size), h = Math.max(2.4, size * .15);
    c.fillStyle = `rgba(3,5,6,${a})`; c.beginPath(); c.roundRect(px - w / 2, py - h / 2, w, h, h / 2); c.fill();
  }
  const [lx, ly] = on(...LIGHT), r = clamp(95 * size / 590, 0, 95), a = clamp(size / 30 - .2);
  if (a > 0 && r > 1) {
    const g = c.createRadialGradient(lx, ly, 0, lx, ly, r), i = a * (.96 + .04 * Math.sin(t * 2.1));
    g.addColorStop(0, `rgba(255,232,196,${i})`); g.addColorStop(.09, `rgba(255,222,170,${i})`); g.addColorStop(.17, `rgba(255,214,150,${.62 * i})`); g.addColorStop(.36, `rgba(255,204,132,${.22 * i})`); g.addColorStop(1, 'rgba(255,200,130,0)');
    c.fillStyle = g; c.fillRect(lx - r, ly - r, 2 * r, 2 * r);
  }
}

function land(c, cam) {
  if (FOC / cam.dist > .02) return; // the frame is still under 54 km wide
  c.save(); c.lineJoin = 'round';
  for (const ring of coast) { c.beginPath(); ring.forEach(([X, Z], i) => { const [u, v] = cam.on(X, 0, Z); i ? c.lineTo(u, v) : c.moveTo(u, v); }); c.closePath(); c.fillStyle = '#0b1115'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(200,215,215,.55)'; c.stroke(); }
  c.restore();
}

/** The one bright line of the satellite's scan, over sea, glow and land alike. */
function scanLine(y, a) {
  const g = x.createLinearGradient(0, y - 130, 0, y + 7); g.addColorStop(0, 'rgba(200,225,220,0)'); g.addColorStop(.93, `rgba(200,225,220,${.10 * a})`); g.addColorStop(.965, `rgba(236,248,245,${.9 * a})`); g.addColorStop(1, 'rgba(200,225,220,0)');
  x.save(); x.globalCompositeOperation = 'screen'; x.fillStyle = g; x.fillRect(0, y - 130, W, 137); x.restore();
}

/** Light spills from the white over whatever is dark beside it. */
const [tiny, ty] = canvas(135, 240), [soft, sy] = canvas(135, 240);
function bloom(amount, blur = 5) {
  ty.imageSmoothingQuality = 'high'; ty.globalCompositeOperation = 'copy'; ty.drawImage(film, 0, 0, 135, 240);
  sy.globalCompositeOperation = 'copy'; sy.filter = `blur(${blur}px)`; sy.drawImage(tiny, 0, 0); sy.filter = 'none';
  x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = amount; x.imageSmoothingQuality = 'high'; x.drawImage(soft, 0, 0, W, H); x.restore();
}

// ---------------------------------------------------------------- 0 to 33.4 s: ship, climb, orbit, fall
const [layer, ly] = canvas(W, H);
function drawWorld(t, frame, opt = {}) {
  const cam = camera(t), up = t < 27.4, size = LONG * FOC / cam.dist, falling = !up ? drop(t) : 0;
  const [mx, my] = cam.on(0, 0, 0), scan = up ? ramp(t, 18.5, 19.6) : 1 - ramp(t, 27.4, 28.0);
  const [ba, bb] = cue.orbitScan, bar = t > ba && t < bb ? lerp(800, 1052, ramp(t, ba, bb, (v) => v)) : -999;
  sea.sea(frame, {
    tau: t, cs: cam.cs, cam: cam.cam, mode: t < 2 ? 0 : t < 13 ? 2 : 1, shift: edgeShift(eased(t)), patchAt: [...PATCH, .5, 1],
    tex: up ? lerp(.24, .52, ramp(t, 10, 13)) : lerp(.52, .30, ramp(t, 30.2, 32)), ripple: up ? .22 : lerp(.22, .42, ramp(t, 30.4, 32)), vig: .5 * Math.sin(cam.tilt) ** 8 * (1 - ramp(t, 17, 18.5)) + (up ? 0 : .42 * ramp(t, 28.6, 29.6)), scan,
    eye: LAMP, blurz: up ? 0 : ramp(t, 27.6, 28.2), hull: [mx, my, size * .55 + 1, .022 + .022 * Math.sin(t * 1.25)], ...opt
  });
  x.drawImage(sea.canvas, 0, 0);
  if (size > .5 && !opt.bare) {
    // she goes by fast in the fall, so that part is the mean of eight moments inside the frame
    const n = !up && size > 60 ? 8 : 1;
    if (n === 1) { wake(x, cam, t, t > 1); ship(x, cam, t); }
    else {
      ly.clearRect(0, 0, W, H);
      const [one, oy] = drawWorld.one ??= canvas(W, H);
      for (let i = 0; i < n; i++) { const s = t + (i / n - .5) * .55 / FPS, m = camera(s); oy.clearRect(0, 0, W, H); wake(oy, m, s, true); ship(oy, m, s); ly.globalCompositeOperation = 'lighter'; ly.globalAlpha = 1 / n; ly.drawImage(one, 0, 0); ly.globalAlpha = 1; ly.globalCompositeOperation = 'source-over'; }
      x.drawImage(layer, 0, 0);
    }
  }
  land(x, cam);
  if (bar > 0) scanLine(bar, Math.min(ramp(t, ba, ba + .25), 1 - ramp(t, bb - .2, bb)));
  return cam;
}

// ---------------------------------------------------------------- 33.2 to 51.5 s: the points
const FIELD = 120000, CROWD = 15000, data = new Float32Array(FIELD * 5), CENTRE = [540, 880], HOLE = [742, 700]; // the dark the stray point drifts into, at z = 30
let pts;
function seedPoints() {
  const R = rng(11), Z = zoomAt(35.8), a = [];
  for (let i = 0; i < FIELD; i++) a.push({ x: (R() * (W + 80) - 40 - LAMP[0]), y: (R() * (H + 80) - 40 - LAMP[1]), s: .55 + R() * .9, d: 1 + (R() - .5) * .10, p: R() * 6.28, q: R(), u: R() });
  // room for the stray: anything that would stand within 200 px of the dark place is moved out of it, at every zoom alike
  const hx = HOLE[0] - LAMP[0], hy = HOLE[1] - LAMP[1];
  for (const p of a) { const k = Z ** p.d, dx = p.x * k - hx, dy = p.y * k - hy, r = Math.hypot(dx, dy); if (r < 330) { const n = Math.sqrt(205 ** 2 + r * r * (1 - (205 / 330) ** 2)) / Math.max(r, 1e-3); p.x = (hx + dx * n) / k; p.y = (hy + dy * n) / k; } }
  // the stray is the point at the rim of the dark place that is nearest to a good starting side; it has company there
  const at = a.map((p, i) => { const k = Z ** p.d; return [i, p.x * k - hx, p.y * k - hy]; }).filter(([, u, v]) => Math.hypot(u, v) < 300);
  const best = at.sort((p, q) => Math.hypot(p[1] + 150, p[2] - 150) - Math.hypot(q[1] + 150, q[2] - 150))[0];
  const stray = a[best[0]]; stray.stray = true; stray.s = 1.75; stray.d = 1; stray.x = (hx + best[1]) / Z; stray.y = (hy + best[2]) / Z;
  // The crowd is the points nearest to the light, wherever they were. Order by distance from the middle; near ones stay near.
  a.sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
  // Their places in the crowd are spread evenly, like seeds in a sunflower. Each block of 60 is matched by angle, so everyone comes in from their own side.
  const TURN = 2 * Math.PI, wrap = (v) => ((v % TURN) + TURN) % TURN;
  for (let j = 0; j < CROWD; j += 60) {
    const from = a.slice(j, j + 60).sort((p, q) => wrap(Math.atan2(p.y, p.x)) - wrap(Math.atan2(q.y, q.x))), to = from.map((_, i) => ({ n: j + i, an: wrap((j + i) * 2.399963) })).sort((p, q) => p.an - q.an);
    from.forEach((p, i) => {
      const { n, an } = to[i], r = ((n + .5) / CROWD) ** .60 * 1.24; p.tx = CENTRE[0] + Math.cos(an) * r * 620 + (R() - .5) * 9; p.ty = CENTRE[1] + Math.sin(an) * r * 1130 + (R() - .5) * 13;
      p.go = .30 * R() ** 1.3 + .08 * (n / CROWD); p.bend = (R() - .5) * .5 + .35;
    });
  }
  // The one that is left: the crowd's point nearest to the lamp is put exactly on it.
  const last = a.slice(0, CROWD).reduce((m, p) => Math.hypot(p.tx - LAMP[0], p.ty - LAMP[1]) < Math.hypot(m.tx - LAMP[0], m.ty - LAMP[1]) ? p : m);
  last.tx = LAMP[0]; last.ty = LAMP[1]; last.last = true; last.s = 1;
  for (const p of a.slice(0, CROWD)) { // when each goes out: from the edges of the frame in, the bottom third first
    const dx = p.tx - LAMP[0], dy = p.ty - LAMP[1], an = Math.atan2(dy, dx), frame = (Math.abs(dx / (dx < 0 ? 580 : 500)) ** 3 + Math.abs(dy / (dy < 0 ? 459 : 1461)) ** 3) ** (1 / 3);
    const round = Math.hypot(dx / 640, dy / 900) * (1 + .20 * Math.sin(2 * an + .6) + .13 * Math.sin(3 * an + 2.2) + .08 * Math.sin(7 * an)), m = lerp(round, frame, ramp(frame, .3, .8));
    const [o0, o1] = cue.out, u = m > .5 ? .13 * (1 - clamp((m - .5) / .6)) : .13 + .87 * (1 - (m / .5) ** .55); p.off = o0 + (o1 - o0) * clamp(u + (p.q ** 2 - .33) * lerp(.24, .05, ramp(m, .38, .56)), 0, .985);
  }
  pts = a;
}
const zoomAt = (t) => Math.exp(drop(t) - drop(cue.surface));
function drawPoints(t, frame) {
  const z = zoomAt(t), lnz = Math.log(z), rad = lerp(2.2, 11, clamp(lnz / 3.4)), [ga, gb] = cue.gather, [fa, fb] = cue.flash, near = 460;
  const dimmed = ramp(t, 37.1, 39.6, (v) => v), crowd = t > ga - .05, count = crowd ? CROWD : FIELD; let n = 0;
  const [s0, s1, s2, s3] = cue.stray, out = ramp(t, s0, s1) * (1 - ramp(t, s2, s3)), hush = 1 - .38 * ramp(t, s0 - .1, s0 + .5), swell = 1 + .035 * Math.max(0, t - fa);
  for (let i = 0; i < count; i++) {
    const p = pts[i], k = Math.exp(lnz * p.d); let X = LAMP[0] + p.x * k, Y = LAMP[1] + p.y * k, r = rad * p.s, glow = .35 + .65 * Math.min(1, p.s), core = glow;
    if (!crowd && (X < -near || X > W + near || Y < -near || Y > H + near)) continue;
    const calm = clamp(lnz / 2 - .4) * 7; X += Math.sin(t * .7 + p.p) * calm; Y += Math.cos(t * .55 + p.p * 1.7) * calm;
    if (!p.stray) { glow *= hush; core *= hush; }
    if (p.stray && out > 0) { X = lerp(X, HOLE[0], out); Y = lerp(Y, HOLE[1], out); const alive = 1 - smooth(clamp((out - .45) / .4)), ping = t > s2 ? Math.exp(-(((t - s3 + .08) / .12) ** 2)) * .8 : 0; glow *= alive; core = lerp(.13, core, alive); glow += ping; r *= 1 + ping * .25; }
    if (dimmed > 0) { const o = 1 - ramp(dimmed, p.q * .72, p.q * .72 + .28); glow *= o; core = lerp(.055, core, o); r = lerp(Math.min(r, 5.2), r, o); }
    if (crowd) {
      const u = ramp(t, lerp(ga, gb, p.go), lerp(ga, gb, Math.min(1, p.go + .62)), (v) => 1 - (1 - v ** 1.25) ** 2.6), dx = p.tx - X, dy = p.ty - Y, b = Math.sin(u * Math.PI) * p.bend * .3;
      X += dx * u - dy * b; Y += dy * u + dx * b; X += Math.sin(t * 2.1 + p.p) * 4 * u; Y += Math.cos(t * 1.7 + p.p * 2.3) * 4 * u;
      if (t > fa && !p.last) { X = CENTRE[0] + (X - CENTRE[0]) * swell; Y = CENTRE[1] + (Y - CENTRE[1]) * swell; }
      r = lerp(r, 3.2 + 1.7 * p.s, u); core = lerp(.055, .10, u);
      const lit = ramp(t, fa + p.q * .16, fa + p.q * .16 + .14), gone = p.last ? 0 : ramp(t, p.off, p.off + .13), l = lit * (1 - gone), shimmer = .82 + .18 * Math.sin(t * (4 + p.q * 5) + p.p);
      r = lerp(r, 9.5 * p.s, lit); glow = l * (.4 + .6 * p.s) * shimmer; core = lerp(core * (1 - ramp(t, p.off, p.off + .4) * (p.last ? 0 : 1)), (.5 + .5 * p.s) * shimmer, l);
      if (p.last) { const w = ramp(t, 44.2, 47.2); X = lerp(X, LAMP[0], u); Y = lerp(Y, LAMP[1], u); r = lerp(r, 15.5, w); glow = lerp(glow, lampGlow(t), w); core = lerp(core, 1.3, w); }
      if (core < .004 && glow <= 0) continue;
      if (X < -60 || X > W + 60 || Y < -60 || Y > H + 60) continue;
    }
    const j = n * 5; data[j] = X; data[j + 1] = Y; data[j + 2] = r; data[j + 3] = glow; data[j + 4] = core; n++;
  }
  // a soft box behind the words is darker, except while everything is alight
  const box = 1 - lerp(.94, .8, ramp(t, 34.1, 34.9)) * ramp(t, 33.66, 33.95) * (1 - ramp(t, fa, fa + .16));
  const lit = ramp(t, fa + .08, fb + .1) * (1 - ramp(t, cue.out[0], cue.out[0] + .9));
  sea.points(frame, data, n, { box: [90, 1290, box, 120], lift: 1 + .6 * lit, sheen: lit, tau: t, grain: .014 });
}

// ---------------------------------------------------------------- 51.5 to 65.1 s: the site
async function drawSite(t) {
  const i = Math.round((t - cue.site) * FPS), last = note.held - note.a; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (t < cue.drop) {
    x.drawImage(await site(note.a + Math.min(i, last)), 0, 0, W, H);
    const top = note.tops[note.a + i - note.b] ?? 0; // the site blanks its map the moment the page starts to grow. The last map frame stays above the page until it is covered
    if (top > 0) x.drawImage(await site(note.b - 1), 0, 0, W, top, 0, 0, W, top);
    if (t < cue.site + .9) { // up out of the black, with our own point on top until the site's light has taken over
      const k = ramp(t, cue.site, cue.site + .8); x.fillStyle = `rgba(4,7,10,${1 - k})`; x.fillRect(0, 0, W, H);
      const p = 1 - ramp(t, cue.site + .3, cue.site + .8); if (p > 0) lampOn(p, t, Math.round(t * FPS));
    }
    if (t > cue.flick[1] - .2) page(x, t);
  } else {
    const j = Math.round((t - cue.drop) * FPS); x.drawImage(await site(Math.min(note.end - 1, note.c + 9 + j)), 0, 0, W, H);
    const y = H * 1.02 * clamp((t - cue.drop) / .3) ** 2; // the page falls away. The site stops drawing its map under a full page, so the two are put together here
    if (y < H) { const c = page.held ??= canvas(W, H); c[1].drawImage(await site(note.held), 0, 0, W, H); page(c[1], t); x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 40; x.drawImage(c[0], 0, y); x.restore(); }
  }
}
const lampGlow = (t) => 1.05 * (1 + .05 * Math.sin(t * 1.9));
/** The last point, drawn by the same code that drew it before the cut, over the site as it comes up. */
function lampOn(a, t, frame) {
  data.set([LAMP[0], LAMP[1], 15.5, lampGlow(t), 1.3]); sea.points(frame, data, 1, { grain: 0 });
  x.save(); x.globalCompositeOperation = 'lighten'; x.globalAlpha = a; x.drawImage(sea.canvas, 0, 0); x.restore(); bloom(.16 * a, 5);
}
function page(c, t) {
  const k = ramp(t, cue.flick[1] - .2, cue.flick[1]), g = c.createLinearGradient(0, 1040, 0, 1060); // everything under the answer goes to the page's own navy
  g.addColorStop(0, 'rgba(12,42,70,0)'); g.addColorStop(1, `rgba(12,42,70,${k})`); c.fillStyle = g; c.fillRect(0, 1040, W, 880);
  c.fillStyle = '#fff'; const v = cue.voice.v11, u = ramp(t, v + .2, v + .95), w = ramp(t, v + 1.97, v + 4.85, (q) => q);
  if (u > 0) c.fillRect(61, 499, 459 * u, 6); if (w > 0) c.fillRect(61, 592, 903 * w, 6);
}

// ---------------------------------------------------------------- 64.2 to 75 s: the white comes back
const drained = (t) => 1 - ramp(t, ...cue.drain, (u) => u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2);
function drawAgain(t, frame) {
  const cam = look(PITCH, D0, FIRST), spill = t < cue.spill[1] + .1 ? 40 + 2100 * ramp(t, cue.spill[0], cue.spill[1] + .08, (u) => u ** 1.8) : 0, e = drained(t), [ba, bb] = cue.scan;
  sea.sea(frame, { tau: Math.min(0, t - cue.still), cs: cam.cs, cam: cam.cam, mode: 0, shift: edgeShift(e), tex: .24, eye: LAMP, spill, sky0: e > 0 ? lerp(712, -260, e) : -999, bar: t > ba && t < bb ? lerp(-60, 1980, ramp(t, ba, bb, (v) => v)) : -999, hull: [FIRST[0], FIRST[1], 330, 0] });
  x.drawImage(sea.canvas, 0, 0);
}

// ---------------------------------------------------------------- words
const WHERE = { sky: [90, 400, 72, 80], low: [90, 1330, 64, 74], orbit: [90, 1380, 64, 74], page: [60, 1230, 64, 76], band: [90, 800, 68, 76] };
const seen = (t, a, b) => (a === 0 ? 1 : ramp(t, a, a + .10, (v) => v)) * (1 - ramp(t, b - .08, b, (v) => v));
/** True while the edge between white and black is passing under the low captions. */
function across(t) {
  return (t > 16.9 && t < 18.7) || (t > 28 && t < 29.4);
}
function captions(t) {
  const c = cue.captions.find(([a, b]) => t >= a - 1e-6 && t < b - 1e-6); if (!c) return;
  const [a, b, where, ...lines] = c, [X, y, size, lead] = WHERE[where], alpha = seen(t, a, b);
  let fill = PAPER; if (where === 'band') fill = INK; if (where === 'low' && ((t > 10 && t < 17) || (t > 29 && t < 33.82) || (t > cue.flash[0] + .11 && t < 43.6))) fill = INK;
  const o = { x: X, y, size, lead }; x.save(); x.globalAlpha = alpha;
  if (!across(t)) type(x, lines, { ...o, fill });
  else for (const [how, col] of [['difference', '#fff'], ['lighten', INK], ['darken', PAPER]]) { x.globalCompositeOperation = how; type(x, lines, { ...o, fill: col }); } // ink on the white, paper on the black, letter by letter
  x.restore();
}
function label(t, lines, a, b, X, y, lead, size, fill) { if (t < a || t > b) return; x.save(); x.globalAlpha = ramp(t, a, a + .2) * (1 - ramp(t, b - .3, b)); type(x, lines, { x: X, y, size, lead, fill }); x.restore(); }

function orbitNotes(t) {
  const a = ramp(t, 22.6, 23.0) * (1 - ramp(t, 27.0, 27.35)); if (a <= 0) return;
  x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(220,232,230,.92)'; const w = 108 * ramp(t, 22.6, 23.3); x.fillRect(605, 1078, w, 4); x.fillRect(605, 1068, 3, 24); x.fillRect(605 + w - 3, 1068, 3, 24); x.restore();
  label(t, ['100 km'], 22.7, 27.35, 735, 1097, 0, 54, 'rgba(220,232,230,.92)'); label(t, ['Area to scale.', 'Shape and place invented.'], 22.6, 27.35, 390, 1196, 62, 54, 'rgba(190,206,205,.95)');
}
function lastWords(t) {
  const u = ramp(t, cue.research, cue.research + .8, (v) => v); if (u <= 0) return;
  const s = 'Research ship:'; x.save(); x.font = '500 60px "Alegreya Sans"'; const w = x.measureText(s).width, edge = 90 + (w + 60) * u;
  const g = x.createLinearGradient(edge - 60, 0, edge, 0); g.addColorStop(0, INK); g.addColorStop(1, 'rgba(16,33,43,0)'); x.fillStyle = g; x.fillText(s, 90, 800);
  const a = 90 + w + 18, l = ramp(t, cue.research + .75, cue.research + 1.9); x.fillStyle = INK; x.fillRect(a, 806, (875 - a) * l, 5); x.restore();
  label(t, ['themapofunknown.vercel.app'], cue.address, 99, 90, 1430, 0, 62, PAPER);
}

// ---------------------------------------------------------------- the frame
window.draw = async (t, frame) => {
  t = frame / FPS; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = NIGHT; x.fillRect(0, 0, W, H); sea.clear();
  if (t < cue.surface) {
    drawWorld(t, frame); bloom(lerp(.17, .30, ramp(t, 17, 20) * (1 - ramp(t, 28, 29))), 5);
    label(t, ['Merchant ship: Lima', '25 January 1995'], 6.7, 10.0, 90, 800, 72, 60, INK); orbitNotes(t);
  } else if (t < cue.site) {
    const over = t - cue.surface;
    drawPoints(t, frame);
    if (over < .9) { const R = [70, 330, 760, 1250, 1750][Math.round(over * FPS)]; drawWorld(t, frame, { bare: true, alpha: .9, thin: over + .001, ring: R ?? -1 }); } // the surface: a ring that is wide open after five frames
    else x.drawImage(sea.canvas, 0, 0);
    bloom(.16 + .24 * ramp(t, cue.flash[0] + .08, cue.flash[1] + .1) * (1 - ramp(t, cue.out[0] - .1, cue.out[0] + .8)), 5); // when everything is alight the light runs together
  } else {
    if (t < cue.spill[1] + .1) await drawSite(t);
    if (t >= cue.spill[0]) { drawAgain(t, frame); bloom(.17, 5); }
    lastWords(t);
  }
  captions(t);
};
window.ready = (async () => {
  const json = async (u) => (await fetch(u)).json();
  [cue, coast, note] = await Promise.all([json('cues.json'), json('/assets/coast.json'), json('/assets/site.json'), fonts(500)]);
  site = frames('/assets/site', note.end); sea = makeSea(outline()); seedPoints();
})();
