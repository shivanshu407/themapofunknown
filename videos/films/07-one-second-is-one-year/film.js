// One Second Is One Year. One unbroken strip of paper under a pen. Times and places come from cues.mjs; this file only draws them.
import { clamp, lerp, smooth, ramp, fonts, frames } from '/videos/kit/kit.js';
import * as Q from './cues.mjs';
import { W, H, TILE, canvas, paper, light, lamp, mask } from './paper.js';
import { arm, rule, tape, SLOPE } from './props.js';

const { PEN, YEAR, KICK, STOP, STRIP, LONDON, C, pos } = Q;
const SANS = '"Alegreya Sans"';
// Colours to multiply onto the paper. On #f3c9c4 they come out as the script's: ink #1d2b6b, London #1f6b4a, red #a8323e, dates #7d1f2b, pencil #3c323c.
const INK = { blue: '#1e378b', green: '#218860', red: '#b13f51', dates: '#832738', pencil: '#3f3f4e', star: '#3f3f4e' };

const film = document.getElementById('film'), main = film.getContext('2d', { willReadFrequently: true, alpha: false });
const joinedPage = canvas(W, H), under = canvas(W, H), layer = canvas(W, H), still = canvas(W, H); // one frame of the strip; one layer of pencil or ink; one moving prop
let tiles, glow, closeIn, graphite, bleed, worn, blueArm, greenArm, steel, tapes, coming, grainy, labelPaper;
const words = new Map();
const page = frames('/assets/work', Q.PAGE.count);

window.ready = (async () => {
  await fonts(500, 700); await document.fonts.load(`700 60px ${SANS}`);
  tiles = paper(); glow = light(); closeIn = lamp();
  const pat = (c) => main.createPattern(c, 'repeat');
  graphite = pat(mask(21, 512, 1, (n) => 0.6 + 1.25 * (n - 0.22))); bleed = pat(mask(22, 512, 3, (n) => 0.24 * (n - 0.45))); worn = pat(mask(23, 512, 2, (n) => 1.5 * (0.2 - n)));
  grainy = pat(mask(24, 512, 1, (n) => 0.075 * (n - 0.35)));
  blueArm = arm(1, SLOPE, '#16205a'); greenArm = arm(0.72, -0.19, '#17573b'); steel = rule(); tapes = [1, 2, 3].map(tape);
  coming = await sheetA(); labelPaper = tiles[0];
})();

// ---------------------------------------------------------------- printing and stamping
/** A word as printed on the chart or stamped on it: turned a little, thin in places. Kept, because it only slides from then on. */
function word(text, { size = 60, ink = INK.red, turn = 0, wear = 0.6, alpha = 1 }) {
  const key = text + size + ink; if (words.has(key)) return words.get(key);
  const c = canvas(800, 150), x = c.x; x.translate(20, 100); x.rotate(turn); x.font = `700 ${size}px ${SANS}`; x.fillStyle = ink; x.globalAlpha = alpha; x.fillText(text, 0, 0);
  x.globalAlpha = wear; x.globalCompositeOperation = 'destination-out'; x.fillStyle = worn; x.setTransform(1, 0, 0, 1, text.length * 31, text.length * 17); x.fillRect(-900, -900, 2600, 2600);
  words.set(key, c); return c;
}
const print = (x, text, X, Y, o) => { if (Y < -60 || Y > H + 90) return; x.globalCompositeOperation = 'multiply'; x.drawImage(word(text, o), X - 20, Y - 100); x.globalCompositeOperation = 'source-over'; };
/** A stamp comes down at time a: a shadow first, then wet ink that dries in a second. */
function stamp(x, t, a, text, X, Y, ink, turn) {
  if (Y < -80 || Y > H + 80) return;
  const w = word(text, { size: 56, ink, turn, wear: 1, alpha: 0.88 }), before = ramp(t, a - 0.1, a) * (1 - ramp(t, a, a + 0.07));
  if (before > 0) { // the shadow of the block, which is as wide as the word
    x.save(); x.font = `700 56px ${SANS}`; const long = x.measureText(text).width; x.globalAlpha = 0.2 * before; x.shadowColor = '#4a2028'; x.shadowBlur = 26; x.shadowOffsetX = 3000 + 5; x.shadowOffsetY = 9; x.fillRect(X - 3000 - 6, Y - 44, long + 12, 56); x.restore();
  }
  if (t < a - 1e-6) return;
  x.globalCompositeOperation = 'multiply'; x.drawImage(w, X - 20, Y - 100); const wet = 1 - ramp(t, a, a + 1.1); if (wet > 0) { x.globalAlpha = 0.45 * wet; x.drawImage(w, X - 20, Y - 100); x.globalAlpha = 1; } x.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- ink
/** The pen is never perfectly still: about one pixel each side, slow and without a rhythm. */
const hum = (year) => 0.9 * Q.noise(year * 2.3, 1) + 0.35 * Q.noise(year * 7.1, 2);
const ring = (s, size, decay, period) => s <= 0 ? 0 : size * (1 - Math.exp(-s / decay) * Math.cos(2 * Math.PI * s / period));
const blueX = (year) => Q.LINE + ring(year - KICK + 0.05, Q.JUMP, 0.035, 0.11) + hum(year);
const greenX = (year) => LONDON.x + ring(year - KICK - LONDON.kick, LONDON.jump, 0.03, 0.1) + hum(year + 9);

/** An ink line on layer, then onto x. pts: [x, y] in the frame. `age(y)` gives the seconds since the ink went down at height y; `off` ties the texture to the paper. */
function inkLine(x, pts, w, ink, wetInk, age, off) {
  if (pts.length < 2) return;
  let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const [a, c] of pts) { l = Math.min(l, a); r = Math.max(r, a); t = Math.min(t, c); b = Math.max(b, c); }
  l = Math.floor(l - w); t = Math.max(0, Math.floor(t - w)); const bw = Math.ceil(r + w) - l, bh = Math.min(H, Math.ceil(b + w)) - t; if (bh <= 0) return;
  const y = layer.x, path = (dx = 0, dy = 0) => { y.beginPath(); pts.forEach(([a, c], i) => i ? y.lineTo(a + dx, c + dy) : y.moveTo(a + dx, c + dy)); };
  y.save(); y.clearRect(l, t, bw, bh); y.lineJoin = y.lineCap = 'round';
  y.strokeStyle = ink; y.lineWidth = w - 0.8; path(); y.stroke();
  for (let i = 1; i < pts.length; i++) { // the edge creeps along the fibres
    const n = Q.noise((pts[i][1] - off) * 0.11, 31) + 0.6 * Q.noise((pts[i][1] - off) * 0.43, 32); y.lineWidth = w + 0.9 * n; const k = 0.5 * Q.noise((pts[i][1] - off) * 0.17, 33); y.beginPath(); y.moveTo(pts[i - 1][0] + k, pts[i - 1][1]); y.lineTo(pts[i][0] + k, pts[i][1]); y.stroke();
  }
  y.globalCompositeOperation = 'source-atop'; y.strokeStyle = 'rgba(255,255,255,.085)'; y.lineWidth = w * 0.52; path(); y.stroke(); // ink dries darker at its edges
  const wet = (y0, y1, col, k) => { const g = y.createLinearGradient(0, y0, 0, y1); for (let i = 0; i <= 8; i++) { const q = i / 8; g.addColorStop(q, `rgba(${col},${(k * (1 - smooth(clamp(age(lerp(y0, y1, q)))))).toFixed(3)})`); } return g; };
  const top = Math.max(t, b - 260), last = Math.min(H, b + w);
  if (age(b) < 1) {
    y.fillStyle = wet(top, last, wetInk, 0.75); y.fillRect(l, top, bw, last - top);
    y.strokeStyle = wet(top, last, '214,226,255', 0.26); y.lineWidth = w * 0.2; path(-w * 0.2, -w * 0.17); y.stroke();
    y.strokeStyle = wet(top, last, '255,255,255', 0.62); y.lineWidth = w * 0.1; y.beginPath(); // the glint breaks where the paper does not take it
    pts.forEach(([a, c], i) => { if (!i || c < top) return; const [A, B] = pts[i - 1]; if (Q.noise((c - off) * 0.055 + a * 0.05, 34) + 0.5 * Q.noise((c - off) * 0.19 + a * 0.13, 35) < 0.12) return; y.moveTo(A - w * 0.22, B - w * 0.19); y.lineTo(a - w * 0.22, c - w * 0.19); }); y.stroke();
  }
  y.globalCompositeOperation = 'destination-out'; y.fillStyle = bleed; y.translate(0, off % 512); y.fillRect(l, t - (off % 512), bw, bh); y.restore();
  x.globalCompositeOperation = 'multiply'; x.drawImage(layer, l, t, bw, bh, l, t, bw, bh); x.globalCompositeOperation = 'source-over';
}
/** Points of a trace from one year to another, close together where the pen moves fast. */
function trail(at, from, to, y0, quick) {
  const p = []; for (let y = from; y < to;) { p.push([at(y), y0 + (y - from) * YEAR]); const s = y - quick; y += s > -0.06 && s < 0.02 ? 0.0004 : s >= 0.02 && s < 0.35 ? 0.004 : 0.02; }
  p.push([at(to), y0 + (to - from) * YEAR]); return p;
}
function blueInk(x, t, first, P) {
  const now = first ? KICK + Math.min(t, STOP) : Q.year2(pos(t)), y = PEN + (first ? C(now) : pos(t)) - P; if (y < -20) return;
  const from = Math.max(first ? 1970 : STRIP.roll2, now - (y + 30) / YEAR); if (from >= now) return;
  const landed = first || t >= Q.RETURN[1]; if (!landed) return;
  const v = first ? YEAR : Math.max(YEAR, Q.speed(t)), rest = first ? Math.max(0, t - STOP) : 0;
  inkLine(x, trail(first ? blueX : (q) => Q.LINE + hum(q), from, now, y - (now - from) * YEAR, first ? KICK - 0.05 : 0), 13, INK.blue, '10,14,60', (Y) => rest + (y - Y) / v, y - C(now) + 4096);
  if (first && t > STOP) { // the pen stands still and the ink goes on creeping into the paper
    const r = 6.5 + 2.6 * ramp(Math.min(t, Q.LIFT), STOP, STOP + 1.8, (k) => 1 - (1 - k) ** 2); blot(x, blueX(KICK + STOP), y, r, 1 - ramp(t, Q.LIFT, Q.LIFT + 1.2), 3);
  }
}
/** A round of ink with a ragged edge. wet: 1 to 0. */
function blot(x, X, Y, r, wet, seed) {
  const y = layer.x, R = Math.ceil(r + 6), l = Math.floor(X - R), t = Math.floor(Y - R), ragged = (k) => { y.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 2 * Math.PI, u = i % 90, q = r * (k + 0.03 * Math.sin(3 * a + seed) + 0.022 * Math.sin(7 * a + 2 * seed) + 0.045 * Q.noise(u * 0.8, seed)); y.lineTo(X + q * Math.cos(a), Y + q * Math.sin(a)); } y.closePath(); };
  y.save(); y.clearRect(l, t, 2 * R, 2 * R); y.fillStyle = INK.blue; ragged(1); y.fill(); y.globalCompositeOperation = 'source-atop'; y.fillStyle = 'rgba(255,255,255,.09)'; ragged(0.78); y.fill();
  if (wet > 0) { y.globalAlpha = wet; y.fillStyle = 'rgba(10,14,60,.75)'; y.fillRect(l, t, 2 * R, 2 * R); y.strokeStyle = 'rgba(226,235,255,.85)'; y.lineWidth = r * 0.13; y.lineCap = 'round'; y.beginPath(); y.arc(X, Y, r * 0.62, 3.5, 4.7); y.stroke(); }
  y.restore(); x.globalCompositeOperation = 'multiply'; x.drawImage(layer, l, t, 2 * R, 2 * R, l, t, 2 * R, 2 * R); x.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- pencil
/** The part of a stroke that is on the paper by time t, as a path of [x, y]. */
function soFar(s, t, dx, dy) {
  const p = []; for (let i = 0; i < s.pts.length; i++) { const [a, b, u] = s.pts[i]; if (u <= t) { p.push([a + dx, b + dy]); continue; } if (i) { const [A, B, U] = s.pts[i - 1], k = clamp((t - U) / (u - U)); p.push([A + (a - A) * k + dx, B + (b - B) * k + dy]); } break; }
  return p;
}
const boxes = Q.STROKES.map((s) => { const x = s.pts.map((p) => p[0]), y = s.pts.map((p) => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; });
/** A line of graphite: pressure comes and goes, and there is a second, thinner pass beside the first. */
function graphiteLine(y, p, w, seed) {
  if (p.length < 2) { return; }
  for (let i = 0; i < p.length - 1; i += 2) { const q = p.slice(i, i + 3); y.lineWidth = w * (0.92 + 0.24 * Q.noise(i * 0.13, seed)); y.beginPath(); q.forEach(([a, b], j) => j ? y.lineTo(a, b) : y.moveTo(a, b)); y.stroke(); }
}
function pencil(x, t, P, pick, alpha) {
  const off = PEN - P, on = Q.STROKES.map((s, i) => [s, i]).filter(([s, i]) => pick(s) && t > s.a && (s.tag === 'pole' ? LOOPY(P) : boxes[i][3] + off > -20 && boxes[i][1] + off < H + 20)); if (!on.length) return;
  const y = layer.x; let l = W, tp = H, r = 0, b = 0;
  for (const [s, i] of on) { const [A, B, D, E] = s.tag === 'pole' ? [Q.LOOP.x - 40, Q.poleAt(t) - 40, Q.LOOP.x + 40, Q.poleAt(t) + 40] : boxes[i]; l = Math.min(l, A); tp = Math.min(tp, B + off); r = Math.max(r, D); b = Math.max(b, E + off); }
  l = Math.max(0, Math.floor(l - 12)); tp = Math.max(0, Math.floor(tp - 12)); r = Math.min(W, Math.ceil(r + 12)); b = Math.min(H, Math.ceil(b + 12)); if (r <= l || b <= tp) return;
  y.save(); y.clearRect(l, tp, r - l, b - tp); y.lineCap = y.lineJoin = 'round';
  let pole = false;
  for (const [s, i] of on) {
    if (s.tag === 'pole') { pole = true; continue; }
    y.strokeStyle = INK[s.ink]; const p = soFar(s, t, 0, off);
    if (s.tag === 'sawback') { // the blade hides the magnet behind it, as far up as its back is drawn
      const teeth = Q.STROKES[i - 1], up = p.at(-1)[1]; y.globalCompositeOperation = 'destination-out'; y.beginPath(); [...p, ...teeth.pts.map(([a, c]) => [a, c + off]).filter(([, c]) => c > up)].forEach(([a, c], j) => j ? y.lineTo(a, c) : y.moveTo(a, c)); y.fill();
      y.globalCompositeOperation = 'source-over'; graphiteLine(y, soFar(teeth, t, 0, off), teeth.w, i - 1);
    }
    if (s.tag === 'star') { y.lineWidth = s.w; y.beginPath(); p.forEach(([a, c], j) => j ? y.lineTo(a, c) : y.moveTo(a, c)); y.stroke(); } else graphiteLine(y, p, s.w, i);
  }
  if (pole) { // the pole is in front of the far side of the loop and behind the near side
    const Y = Q.poleAt(t) + off; y.globalCompositeOperation = 'destination-out'; y.beginPath(); y.arc(Q.LOOP.x, Y, Q.POLE.r * smooth(clamp((t - Q.POLE.seen) / 0.3)), 0, 7); y.fill(); y.globalCompositeOperation = 'source-over'; y.strokeStyle = INK.pencil;
    for (const [s, i] of on) if (s.tag === 'pole') graphiteLine(y, soFar(s, t, Q.LOOP.x, Y), s.w, i);
    const near = (k) => Q.STROKES[k].pts.filter(([, c]) => c > Q.LOOP.c + 2).sort((a, c) => a[0] - c[0]).map(([a, c]) => [a, c + off]), outer = near(LOOP0), inner = near(LOOP0 + 1);
    y.globalCompositeOperation = 'destination-out'; y.beginPath(); [...outer, ...inner.slice().reverse()].forEach(([a, c], j) => j ? y.lineTo(a, c) : y.moveTo(a, c)); y.fill(); y.globalCompositeOperation = 'source-over'; graphiteLine(y, outer, 5, LOOP0); graphiteLine(y, inner, 3.5, LOOP0 + 1);
  }
  y.globalCompositeOperation = 'destination-in'; y.fillStyle = graphite; const g = ((off % 512) + 512) % 512; y.translate(0, g); y.fillRect(l, tp - g, r - l, b - tp); y.restore();
  x.globalAlpha = alpha; x.globalCompositeOperation = 'multiply'; x.drawImage(layer, l, tp, r - l, b - tp, l, tp, r - l, b - tp); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
}
const LOOP0 = Q.POLE_STROKES - 2, LOOPY = (P) => { const y = PEN + Q.LOOP.c - P; return y > -220 && y < H; };

// ---------------------------------------------------------------- the strip
/** The site's Coming up page, printed on cream paper a little narrower than the chart. */
async function sheetA() {
  const r = await fetch('/assets/coming/00000.jpg'), im = await createImageBitmap(await r.blob()), h = STRIP.endA - STRIP.sheetA, c = canvas(W, h + 60), x = c.x;
  x.translate(W / 2, 20); x.rotate(-0.0035); x.shadowColor = 'rgba(70,24,30,.55)'; x.shadowBlur = 16; x.shadowOffsetY = 6; x.fillStyle = '#fdf6e3'; x.fillRect(-522, 0, 1044, h); x.shadowColor = 'transparent';
  x.imageSmoothingQuality = 'high'; x.beginPath(); x.rect(-522, 0, 1044, h); x.clip(); x.drawImage(im, -522, 0, 1044, 1856); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 3; x.strokeRect(-521, 1, 1042, h - 2);
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = grainy; x.fillRect(0, 0, W, h + 60); return c;
}
function chart(x, U) { // U: the year under the pen, in pixels
  let k = PEN - U, n = Math.floor(k), p = Math.round((k - n) * 3); if (p === 3) { p = 0; n++; }
  for (let y = ((n % TILE) + TILE) % TILE - TILE; y < H; y += TILE) x.drawImage(tiles[p], 0, y);
}
/** Everything that lies on the strip, when place P is under the pen. */
function strip(x, t, P, im, extra) {
  const at = (c) => PEN + c - P, second = at(STRIP.jointC) < H + 40;
  if (at(STRIP.jointB) > -40) {
    chart(x, P + KICK * YEAR);
    for (let y = Math.ceil(KICK + (P - PEN - 80) / YEAR); y <= Math.min(2036, KICK + (P + H - PEN) / YEAR); y++) {
      print(x, String(y), 62, at(C(y)) + 66, {}); if (Q.DATES[y]) print(x, Q.DATES[y], 230, at(C(y)) + 63, { size: 54, ink: INK.dates });
    }
    if (t < 64) {
      const now = KICK + Math.min(t, STOP);
      if (t < 11 && t > LONDON.down) { const to = Math.min(now, KICK + LONDON.up), a = KICK + LONDON.down; inkLine(x, trail(greenX, a, to, at(C(a)), KICK + LONDON.kick), 8, INK.green, '6,44,28', (Y) => t - (Y - PEN + P) / YEAR, at(0) + 4096); }
      blueInk(x, t, true, P);
      stamp(x, t, -9, 'Stanford', 455, at(0) - 94, INK.blue, -0.018); stamp(x, t, -9, '14 February 1982', 455, at(0) - 35, INK.blue, -0.018);
      stamp(x, t, LONDON.stamp, 'London, 1985', 455, at(LONDON.kick * YEAR) - 6, INK.green, -0.02);
      if (t > 45) Q.END_STAMP.forEach(([a, s], i) => stamp(x, t, a, s, 455, at(STOP * YEAR) - 188 + 59 * i, INK.blue, -0.014));
      pencil(x, t, P, (s) => s.ink !== 'star', 0.94); pencil(x, t, P, (s) => s.ink === 'star', 0.62);
      if (t >= Q.TAP) blot(x, Q.DOT.x, at(STOP * YEAR), 9 + (Q.DOT.r - 9) * ramp(t, Q.TAP - 1 / 60, Q.TAP + 0.13, (k) => 1 - (1 - k) ** 3), 1 - ramp(t, Q.TAP + 0.25, Q.TAP + 1.5), 7);
    }
  }
  if (second) {
    x.save(); x.beginPath(); x.rect(0, Math.max(0, at(STRIP.jointC)), W, H); x.clip(); chart(x, Q.year2(P) * YEAR);
    for (let y = Math.max(1974, Math.ceil(Q.year2(P) - (PEN + 80) / YEAR)); y <= Q.year2(P) + (H - PEN) / YEAR; y++) print(x, String(y), 62, PEN + (y - Q.year2(P)) * YEAR + 66, {});
    blueInk(x, t, false, P); x.restore();
  }
  if (at(STRIP.sheetA) < H + 40 && at(STRIP.endA) > -60) x.drawImage(coming, 0, at(STRIP.sheetA) - 20);
  if (at(STRIP.sheetB) < H + 40 && at(STRIP.endB) > -60) {
    const y = at(STRIP.sheetB), h = STRIP.endB - STRIP.sheetB; x.save(); x.shadowColor = 'rgba(40,16,20,.5)'; x.shadowBlur = 16; x.fillStyle = '#fbf3df'; x.fillRect(0, y, W, h); x.restore();
    if (im) sitePage(x, t, im, y + STRIP.MARGIN, extra);
    const g = Math.max(0, y), b = Math.min(H, y + h); x.fillStyle = grainy; x.save(); x.translate(0, y); x.fillRect(0, g - y, W, b - g); x.restore();
  }
  [STRIP.sheetA, STRIP.jointB, STRIP.jointC].forEach((c, i) => { const y = at(c) + (i ? 0 : 4); if (y > -90 && y < H + 90) x.drawImage(tapes[i], -20, y - 80); });
}

/** The filmed page. During its one flick the part that scrolls is blurred along its way; the head and the foot of the page stand still. */
function sitePage(x, t, im, y, extra) {
  x.drawImage(im, 0, y, W, H); const { flick: [a, b], long, top, head, foot } = Q.PAGE, k = (t - a) / (b - a) + 1 / 48; if (k <= 0.02 || k > 1) return;
  // the site stops drawing its sea as soon as it is scrolled, so the last picture of it stays until the page has covered it
  const edge = top - 3 * long * smooth(k); if (edge > 0) x.drawImage(extra.sea, 0, 0, W, edge, 0, y, W, edge);
  // the filmed page jumps in the middle of the flick. The part above the jump goes on moving up and out, so there is no cut
  const gone = 3 * long * (smooth(k) - 0.5); if (gone > 0 && gone < foot - head) { const j = joinedPage.x; j.drawImage(im, 0, 0, W, H); j.drawImage(extra.old, 0, head + gone, W, foot - head - gone, 0, head, W, foot - head - gone); im = joinedPage; }
  const step = long * 3 * 6 * k * (1 - k) / ((b - a) * Q.FPS) * 0.8, from = Math.max(head, edge), n = Math.min(40, Math.ceil(step / 3.5));
  x.save(); x.beginPath(); x.rect(0, y + from, W, foot - from); x.clip();
  for (let i = 0; i < n; i++) { x.globalAlpha = 1 / (i + 1); const d = step * ((i + 0.5) / n - 0.5); x.drawImage(im, 0, from, W, foot - from, 0, y + from + d, W, foot - from); x.drawImage(im, 0, d < 0 ? foot - 3 : from, W, 2, 0, d < 0 ? y + foot + d : y + from, W, Math.abs(d)); }
  x.restore();
}

// ---------------------------------------------------------------- pens and rule
/** Draws a prop once, or as a blur of several places when it moves fast. put(x, k): draw it at k, from 0 to 1, of the way to the next frame. */
function moving(n, put, how = 'source-over') {
  if (n <= 1) { main.save(); main.globalCompositeOperation = how; put(main, 0); main.restore(); return; }
  const y = still.x; y.clearRect(0, 0, W, H); for (let i = 0; i < n; i++) { y.save(); y.globalCompositeOperation = 'lighter'; y.globalAlpha = 1 / n; put(y, (i + 0.5) / n * 0.8); y.restore(); }
  main.save(); main.globalCompositeOperation = how; main.drawImage(still, 0, 0); main.restore();
}
/** state(t) gives { x, y, up } for the nib, or nothing. up is 0 on the paper and 1 lifted. */
function pen(t, a, state, sweep) {
  const s = state(t), e = state(t + 1 / Q.FPS); if (!s) return; const n = e && sweep ? Math.min(20, Math.ceil(Math.abs(e.x - s.x) / 5)) : 1, at = (k) => k && e ? { x: lerp(s.x, e.x, k), y: lerp(s.y, e.y, k), up: lerp(s.up, e.up, k) } : s;
  main.globalAlpha = 1; moving(n, (y, k) => { const p = at(k); y.globalAlpha *= 0.62 - 0.22 * p.up; y.drawImage(a.shade, p.x - a.tip.x + 13 * p.up, p.y - a.tip.y + 26 * p.up); }, 'multiply');
  moving(n, (y, k) => { const p = at(k); y.drawImage(a.body, p.x - a.tip.x - 1 * p.up, p.y - a.tip.y - 9 * p.up); });
}
const runs = (t) => t < STOP ? 1 : t < Q.KNOCK ? 0 : 1;
const shake = (t, k) => runs(t) * (0.42 * Math.sin(2 * Math.PI * 12 * t + k) + 0.22 * Math.sin(2 * Math.PI * 23.3 * t + 2 * k));
const OFF = 1190;
function blueState(t) {
  const y = PEN + shake(t, 0);
  if (t < Q.LIFT) return { x: blueX(KICK + Math.min(t, STOP)), y, up: 0 };
  if (t < Q.GONE + 0.05) {
    const x0 = blueX(KICK + STOP), go = ramp(t, Q.LIFT + 0.06, Q.TAP - 0.09), away = clamp((t - Q.TAP - 0.12) / (Q.GONE - Q.TAP - 0.12));
    const up = t < Q.TAP - 0.03 ? ramp(t, Q.LIFT, Q.LIFT + 0.12) * (1 - ramp(t, Q.TAP - 0.1, Q.TAP - 0.03)) : ramp(t, Q.TAP + 0.05, Q.TAP + 0.17);
    return { x: x0 + (Q.DOT.x - x0) * go + (OFF - Q.DOT.x) * away ** 2.2, y, up };
  }
  if (t < Q.RETURN[0]) return null;
  const k = clamp((t - Q.RETURN[0]) / (Q.RETURN[1] - Q.RETURN[0] - 0.06)); return { x: OFF + (Q.LINE + hum(Q.year2(pos(t))) - OFF) * (1 - (1 - k) ** 2.4), y, up: 1 - ramp(t, Q.RETURN[1] - 0.08, Q.RETURN[1]) };
}
function greenState(t) {
  if (t < 2.4 || t > 4.35) return null;
  const come = 1 - (1 - clamp((t - 2.4) / 0.38)) ** 2.4, go = clamp((t - LONDON.up - 0.08) / 0.36) ** 2;
  return { x: OFF + (LONDON.x - OFF) * come + (greenX(KICK + t) - LONDON.x) + 300 * go, y: PEN + shake(t, 2), up: Math.max(1 - ramp(t, LONDON.down - 0.09, LONDON.down), ramp(t, LONDON.up, LONDON.up + 0.1)) };
}

/** Where the rule lies: { a: its angle, x, y: how far it is from its place at the dot }. */
function ruleState(t) {
  const { in: a, out, lines } = Q.RULE; if (t < a || t > out + 0.34) return null;
  let i = 0; while (i + 1 < lines && t >= Q.STAR[i + 1].t) i++;
  const s = Q.STAR[i], n = Q.STAR[i + 1]; let g = s.angle;
  if (t > s.t + s.len && i + 1 < lines) g = lerp(s.angle, n.angle, smooth(clamp((t - s.t - s.len) / (n.t - s.t - s.len))));
  if (i === lines - 1) g = s.angle + Math.max(0, t - s.t) * 5;
  const slide = 1 - ramp(t, a, a + 0.2, (k) => 1 - (1 - k) ** 2.2), thrown = clamp((t - out) / 0.34) ** 1.4;
  return { a: g, x: -1350 * slide * Math.cos(s.angle) - 1750 * thrown, y: -1350 * slide * Math.sin(s.angle) + 300 * thrown };
}
function ruler(t) {
  const s = ruleState(t), e = ruleState(t + 1 / Q.FPS) ?? s; if (!s) return;
  const n = clamp(Math.ceil((Math.abs(e.a - s.a) * 420 + Math.hypot(e.x - s.x, e.y - s.y)) / 14), 1, 16);
  const put = (im, dx, dy, dim) => (y, k) => { y.globalAlpha *= dim; y.translate(Q.DOT.x + lerp(s.x, e.x, k) + dx, PEN + lerp(s.y, e.y, k) + dy); y.rotate(lerp(s.a, e.a, k)); y.drawImage(im, -640, -37); };
  moving(n, put(steel.shade, 7, 12, 0.5), 'multiply'); moving(n, put(steel.body, 0, 0, 1));
}

// ---------------------------------------------------------------- captions
/** A plain strip of the chart's own paper, laid over it, that stays still while the chart slides under. */
function label(x, y, w, h, alpha) {
  main.save(); main.globalAlpha = alpha; main.shadowColor = 'rgba(80,28,36,.32)'; main.shadowBlur = 9; main.shadowOffsetY = 3; main.fillStyle = '#f3c9c4'; main.fillRect(x, y, w, h); main.shadowColor = 'transparent'; main.fillStyle = grainy; main.fillRect(x, y, w, h);
  main.strokeStyle = 'rgba(255,238,234,.55)'; main.lineWidth = 1.5; main.beginPath(); main.moveTo(x, y + 0.75); main.lineTo(x + w, y + 0.75); main.stroke(); main.restore();
}
const say = (s, x, y, size, alpha) => { main.save(); main.globalAlpha = alpha; main.font = `500 ${size}px ${SANS}`; main.fillStyle = '#2a1518'; main.fillText(s, x, y); main.restore(); };
function captions(t) {
  const L = Q.CAPTIONS, i = L.findIndex(([a, b]) => t >= a - 1e-6 && t < b - 1e-6);
  if (i >= 0) {
    const [a, b, ...s] = L[i], before = L[i - 1] && a - L[i - 1][1] < 0.2 ? L[i - 1] : null, after = L[i + 1] && L[i + 1][0] - b < 0.2, high = (c) => c.length > 1 ? 178 : 100;
    const on = before ? 1 : ramp(t, a - 1 / 60, a + 0.07), off = after ? 1 : 1 - ramp(t, b - 0.09, b);
    label(225, Q.CAPTION_Y, 735, before ? lerp(high(before.slice(2)), high(s), ramp(t, a, a + 0.09)) : high(s), Math.min(on, off));
    s.forEach((q, k) => say(q, 245, Q.CAPTION_Y + 68 + 72 * k, 60, Math.min(ramp(t, a - 1 / 60, a + 0.06), off)));
  } else { const j = L.findIndex(([a], k) => k && t < a && t >= L[k - 1][1] && a - L[k - 1][1] < 0.2); if (j > 0) label(225, Q.CAPTION_Y, 735, L[j - 1].length > 3 ? 178 : 100, 1); }
  for (const o of Q.LABELS) if (t >= o.at[0] && t < o.at[1]) { const k = Math.min(ramp(t, o.at[0] - 1 / 60, o.at[0] + 0.07), 1 - ramp(t, o.at[1] - 0.09, o.at[1])); label(o.x, o.y, o.w, 100, k); say(o.text, o.x + 20, o.y + 68, o.size, k); }
}

// ---------------------------------------------------------------- one frame
window.draw = async (t, f) => {
  t = f / Q.FPS;
  const im = t > 65.3 && t < 73 ? await page(Q.PAGE.first + (t - Q.PAGE.from) * 60) : null, start = Q.PAGE.first + (Q.PAGE.flick[0] - Q.PAGE.from) * 60 - 1;
  const extra = t >= Q.PAGE.flick[0] && t < Q.PAGE.flick[1] ? { sea: await page(start), old: await page(start + 24) } : null;
  const move = (pos(t + 1 / Q.FPS) - pos(t)), n = move > 8 ? Math.min(20, Math.ceil(move * 0.8 / 3.4)) : 1;
  if (n === 1) strip(main, t, pos(t), im, extra); else for (let i = 0; i < n; i++) { strip(under.x, t, pos(t) + move * 0.8 * (i + 0.5) / n, im, extra); main.globalAlpha = 1 / (i + 1); main.drawImage(under, 0, 0); main.globalAlpha = 1; }
  // light: less on the site's pages, which have a light of their own
  main.globalCompositeOperation = 'multiply'; main.drawImage(glow, 0, 0);
  const wait = 0.9 * ramp(t, 38.8, 43.5) * (1 - ramp(t, 45.6, 47)); if (wait > 0) { main.globalAlpha = wait; main.drawImage(closeIn, 0, 0); main.globalAlpha = 1; }
  main.globalCompositeOperation = 'source-over';
  pen(t, blueArm, blueState, t > Q.LIFT); pen(t, greenArm, greenState, t < LONDON.down || t > LONDON.up); ruler(t);
  captions(t);
  // the knock moves the whole frame by 3 px, twice
  const j = Math.round((t - Q.KNOCK) * 60), dy = [3, -2, 1, 0, 0, 0, 0, 2, -1, 1][j] ?? 0; if (dy) { under.x.drawImage(film, 0, 0); main.drawImage(under, -2, dy - 3, W + 4, H + 6); }
};
