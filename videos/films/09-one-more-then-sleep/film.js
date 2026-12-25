/* One More, Then Sleep: every shot, drawn for time t from cues.json. */
import { clamp, lerp, smooth, ramp, fonts, frames, said, type } from '/videos/kit/kit.js';
import { W, H, canvas, makeTooth, Wax, stroke, WHITE, YELLOW, PINK, BLUE, GREEN } from './crayon.js';
import { write } from './letters.js';
import { shark, eye, blink, hat, body, mouseOnly, ratOnly, arrows, frame, hand, HAND, round, EYE } from './drawings.js';
import { PAGE, makePaper, turning, rain } from './paper.js';

const [, x] = [0, document.getElementById('film').getContext('2d', { willReadFrequently: true })];
const [scrap, S] = canvas(), [small, s4] = canvas(270, 480), CAPTION = '#fbf6e6';
let C, tooth, paper, wax, over, lights, sea, phone, D;

window.ready = (async () => {
  C = await (await fetch('cues.json')).json(); await fonts(500);
  await document.fonts.add(await new FontFace('Alegreya Sans', 'url(/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-500-italic.woff2)', { weight: '500', style: 'italic' }).load());
  tooth = makeTooth(); paper = makePaper(tooth); wax = new Wax(tooth); over = new Wax(tooth); D = everythingDrawn();
  window.strokes = () => Object.entries(D).flatMap(([name, list]) => list.filter((s) => s.from >= 0).map((s) => ({ name, from: s.from, dur: s.dur, len: s.len, w: s.w, x: s.p[0][0] })));  // for sound.py
  const site = C.site, rows = await fetch('/assets/sea/lights.json'); if (!rows.ok) return console.warn('no site frames yet'); lights = await rows.json();
  sea = frames('/assets/sea', lights.length); const { start } = await (await fetch('/assets/phone/start.json')).json(), get = frames('/assets/phone', start + Math.round((site.phone.to - site.phone.from) * 30)); phone = (i) => get(start + Math.max(0, i));
})();

/* ---------- what is drawn on each page, and when ---------- */
const MAP = { k: 0.82, top: -39 }, SCREEN = { k: 0.55, x: 243, y: 345 };
function everythingDrawn() {
  const c = C.writing, at = (k) => ({ from: c[k][0], dur: c[k][1] }), A = [470, 560], B = [470, 960], pens = { white: WHITE, blue: BLUE, green: GREEN, yellow: YELLOW };
  const open = eye(), d = {
    shark: [...shark(), ...open, ...hat()], open,
    number: write('392', { x: 508, y: 366, cap: 97, col: YELLOW, w: 15, seed: 4, rise: 0.05, ...at('392') }),
    ish: write('ish', { x: 742, y: 350, cap: 76, w: 10, seed: 6, rise: -0.04, ...at('ish') }),
    how: [['HOW DO', 610, 632, 77, 0, 0.42], ['THEY', 612, 800, 106, 0.45, 0.24], ['KNOW', 612, 970, 106, 0.72, 0.28]].flatMap(([w, X, Y, cap, a, b], i) => write(w, { x: X, y: Y, cap, w: 14 + (i && 2), gap: 0.13, seed: 9 + i, rise: 0.04 - i * 0.03, press: 1.6, from: c.howDoTheyKnow[0] + c.howDoTheyKnow[1] * a, dur: c.howDoTheyKnow[1] * b })),
    dot: [stroke(round(EYE[0] + 2, EYE[1] + 2, 4.2, 4, { n: 14, past: 6.5, spiral: 1.6 }), { col: YELLOW, w: 5.5, seed: 36, press: 1.6, hand: 0, step: 1, from: C.dot, dur: 0.16 })],
    mouse: body(...A, WHITE, ...c.mouse), fur: mouseOnly(...A, ...c.fur), three: write('3', { x: 850, y: 640, cap: 140, col: YELLOW, w: 17, seed: 21, ...at('3') }),
    rat: body(...B, PINK), wrinkles: ratOnly(...B, ...c.wrinkles), thirty: write('30', { x: 760, y: 1026, cap: 126, col: YELLOW, w: 17, seed: 23, ...at('30') }),
    WHY: write('WHY', { x: 170, y: 892, cap: 222, w: 26, seed: 32, rise: 0.04, press: 1.6, ...at('WHY') }), whoKnows: write('WHO KNOWS', { x: 150, y: 1240, cap: 96, col: PINK, w: 14, gap: 0.12, seed: 35, rise: 0.02, press: 1.3, ...at('WHO KNOWS') }),
    arrows: arrows(...c.arrows),
    old: write('will you get old', { x: 512, y: 1432, cap: 57, w: 7.8, seed: 47, rise: 0.02, press: 1.6, squeeze: 0.84, gap: 0.16, ...at('willYouGetOld') }),
    why: write('why', { x: 610, y: 962, cap: 56, w: 7.8, seed: 52, press: 1.7, gap: 0.17, ...at('why') }), whyRing: [stroke(round(541, 956, 36, 35), { w: 8, seed: 53, hand: 0.4, press: 1.7, ...at('why ring') })],
    oneMore: write('one more', { x: 90, y: 309, cap: 70, w: 10.5, seed: 61, rise: 0.03, press: 1.3, ...at('one more') }), phone: frame(SCREEN.x - 13, SCREEN.y - 13, W * SCREEN.k + 26, H * SCREEN.k + 26, ...c.phone),
    whoknows: write('who knows', { x: 560, y: 313, cap: 55, col: PINK, w: 10.5, seed: 66, rise: 0.02, press: 1.3, ...at('who knows') }), again: write('again', { x: 296, y: 905, cap: 164, w: 22, seed: 71, rise: 0.05, press: 1.7, ...at('again') }),
    rings: []
  };
  for (const r of C.rings) if (r.col !== 'parent') {
    const [lx, ly] = onMap(LIGHT[r.id]), col = pens[r.col];
    d.rings.push(stroke(round(lx, ly, 35, 34, { start: -1.2 }), { col, w: 8, seed: 80 + r.x, hand: 0.35, press: 1.7, from: r.at, dur: C.ringLine }), ...write(r.word, { x: r.x, y: r.y, align: r.align, ...(r.word.length > 11 ? { cap: 43, squeeze: 0.84, gap: 0.12 } : { cap: 48, gap: 0.13 }), w: 7.4, col, seed: r.x, press: 1.6, from: r.at + C.ringLine, dur: C.ringWord }));
  }
  return d;
}
/** The eight lights on the whole map, in the frame as the site draws it, and where they go when the map is drawn smaller. */
const LIGHT = { 'cosmic-size': [360, 546], beginning: [575, 474], 'nature-of-time': [740, 530], eels: [243, 1314], ageing: [540, 1421], sleep: [727, 1446], dreams: [835, 1316], 'are-we-alone': [364, 1407] };
const onMap = ([a, b]) => [540 + (a - 540) * MAP.k, b * MAP.k + MAP.top];

/* ---------- pages ---------- */
const crayon = (c, t, names, view, alpha) => wax.draw(c, names.flatMap((n) => D[n]), t, view, names.join(), alpha);
const page = (c, light = 'lit') => c.drawImage(paper[light], 0, 0);

function sharkPage(c, t) {
  const z = ramp(t, ...C.zoom), k = Math.exp(Math.log(3.25) * z), view = z ? { k, x: lerp(EYE[0] + 2, 540, z) - (EYE[0] + 2) * k, y: lerp(EYE[1], 742, z) - EYE[1] * k } : undefined; // the eye goes straight to the middle
  if (z) { c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(paper.lit, view.x * 0.25, view.y * 0.25, W * lerp(1, 1.8, z) + 2, H * lerp(1, 1.8, z) + 2); c.restore(); } else page(c);
  const shut = t >= C.blink[0] && t < C.blink[1] ? Math.floor((t - C.blink[0]) * 8 + 1e-6) : -1;
  if (shut < 0) crayon(c, t, ['shark', 'number', 'ish', 'how', 'dot'], view); else wax.draw(c, [...D.shark.filter((s) => !shut || !D.open.includes(s)), ...blink(shut)], t, undefined, `blink${shut}`);
  if (z) { const g = c.createRadialGradient(540, 742, 400, 540, 742, 1050); g.addColorStop(0, 'rgba(8,10,40,0)'); g.addColorStop(0.35, `rgba(8,10,40,${0.55 * z})`); g.addColorStop(1, `rgba(6,8,32,${0.9 * z})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const s = c.createLinearGradient(0, 1130, 0, 1290), q = ramp(t, C.zoom[0] - 0.05, C.zoom[0] + 0.5); s.addColorStop(0, 'rgba(12,15,58,0)'); s.addColorStop(1, `rgba(12,15,58,${0.74 * q})`); c.fillStyle = s; c.fillRect(0, 1130, W, H - 1130); } // the lines that pass behind her words are dimmed
}
function animalsPage(c, t) {
  page(c); const [a, b] = C.slide;
  if (t >= a) { const e = ramp(t, a, b, (u) => 1 - (1 - u) ** 3); over.draw(c, t < b ? D.rat.map((s) => ({ ...s, p: s.p.map(([X, Y]) => [X, Y - 400 * (1 - e)]) })) : D.rat, t, undefined, `rat${e.toFixed(3)}`); }
  crayon(c, t, ['mouse', 'fur', 'three', 'wrinkles', 'thirty', 'WHY', 'whoKnows']);
}
const arrowsPage = (c, t) => { page(c); crayon(c, t, ['arrows']); };
const askingPage = (c, t) => { page(c); crayon(c, t, ['old']); };

/** The word that stays where it is, whatever page is under it. */
const why = (c, t, dy = 0, names = ['why', 'whyRing']) => { c.save(); if (t > C.turns.sea[0]) { c.shadowColor = 'rgba(2,14,34,.7)'; c.shadowBlur = 12; } if (dy) c.translate(0, dy); crayon(c, t, names); c.restore(); };

/** After "Yes": paper, the word, and rain. Then somebody gets into the bed, and the lamp goes off. */
function blankPage(c, t) {
  const off = t >= C.lampOff, u = t - C.dip; let tip = 0; if (u > 0) tip = u < 0.26 ? smooth(u / 0.26) : Math.exp(-(u - 0.26) * 5.2) * Math.cos((u - 0.26) * 8.2);
  const tilt = (more) => { if (Math.abs(tip) < 0.002) return; c.translate(650, 940); c.rotate(-tip * 2.3 * Math.PI / 180); c.scale(1 + more, 1 + more); c.translate(-650, -940); };
  c.save(); tilt(0.08 * Math.min(1, Math.abs(tip) * 3));
  page(c, off ? 'dark' : 'lit'); if (!off) rain(c, t, 0.55 * ramp(t, C.turns.blank[0] + 0.1, C.turns.blank[0] + 1.3)); c.restore();
  if (tip > 0 && !off) { const g = c.createLinearGradient(0, 0, 760, 0); g.addColorStop(0, `rgba(6,8,34,${0.62 * tip})`); g.addColorStop(1, 'rgba(6,8,34,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); } // the side that sinks turns from the lamp
  c.save(); tilt(0); why(c, t); c.restore();
}

/* ---------- the site ---------- */
const seaAt = (t) => (t - C.site.sea.from) * 30;
async function seaPage(c, t) {
  const im = await sea(seaAt(t)), g = ramp(t, ...C.goIn), edge = lerp(40, -14, g), k = lerp(0.965, 1, g), low = 1 - ramp(t, C.turns.sea[0] + 0.1, C.turns.sea[0] + 1.25);
  if (edge > 0) { page(c, 'dark'); c.save(); c.shadowColor = 'rgba(70,160,200,.55)'; c.shadowBlur = 46; c.fillStyle = '#0d4a6b'; c.fillRect(edge, edge, W - 2 * edge, H - 2 * edge); c.restore(); }
  c.save(); if (edge > 0) { c.beginPath(); c.rect(edge, edge, W - 2 * edge, H - 2 * edge); c.clip(); }
  c.drawImage(im, 540 - 540 * k, 960 - 960 * k, W * k, H * k); if (low > 0) { c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${lerp(255, 44, low)},${lerp(255, 74, low)},${lerp(255, 128, low)})`; c.fillRect(0, 0, W, H); } c.restore();
}
/** A picture of the map drawn smaller, with its own dark water carried on to the edges of the frame. soft: how much its edge is feathered. */
function smaller(c, im, k, left, top, soft) {
  const w = W * k, h = H * k;
  if (soft > 0) {
    s4.globalAlpha = 1; s4.filter = 'none'; s4.fillStyle = '#04101f'; s4.fillRect(0, 0, 270, 480); s4.filter = 'blur(7px)'; const q = 0.25, l = left * q, T = top * q, ww = w * q, hh = h * q;
    s4.drawImage(im, 0, H - 6, W, 6, l, T + hh - 24, ww, 480 - T - hh + 60); s4.drawImage(im, 0, 0, W, 6, l, -40, ww, T + 64);
    s4.drawImage(im, 0, 0, 6, H, -20, T, l + 40, hh); s4.drawImage(im, W - 6, 0, 6, H, l + ww - 20, T, 270 - l - ww + 60, hh); s4.filter = 'none';
    c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(small, 0, 0, W, H); c.restore();
  }
  S.globalCompositeOperation = 'source-over'; S.clearRect(0, 0, W, H); S.imageSmoothingQuality = 'high'; S.drawImage(im, left, top, w, h);
  if (soft > 0) { S.globalCompositeOperation = 'destination-in'; const f = 60 * soft; for (const [a, b, cx, cy] of [[left, left + w, 1, 0], [top, top + h, 0, 1]]) { const g = S.createLinearGradient(cx * a, cy * a, cx * b, cy * b), n = f / (b - a); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(n, '#000'); g.addColorStop(1 - n, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); S.fillStyle = g; S.fillRect(0, 0, W, H); } }
  c.drawImage(scrap, 0, 0);
}
/** Dims everything but the eight. */
const shade = (c, w) => {
  S.globalCompositeOperation = 'source-over'; S.clearRect(0, 0, W, H); S.fillStyle = 'rgb(5,12,30)'; S.fillRect(0, 0, W, H); S.globalCompositeOperation = 'destination-out';
  for (const id in LIGHT) { const [a, b] = onMap(LIGHT[id]), g = S.createRadialGradient(a, b, 14, a, b, 40); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); S.fillStyle = g; S.fillRect(a - 40, b - 40, 80, 80); }
  S.globalCompositeOperation = 'source-over'; c.save(); c.globalAlpha = 0.36 * w; c.drawImage(scrap, 0, 0); c.restore();
};
/** The parent's own ring and word: one steady line, and type. */
function eels(c, t, alpha = 1) {
  const r = C.rings.at(-1), [a, b] = onMap(LIGHT.eels), p = ramp(t, r.at, r.at + 0.55), q = ramp(t, r.at + 0.4, r.at + 0.75); if (!p) return;
  c.save(); c.globalAlpha = alpha; c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; c.shadowColor = 'rgba(2,14,34,.7)'; c.shadowBlur = 12; c.beginPath(); c.arc(a, b, 36, -1.2, -1.2 + 6.2832 * p); c.stroke();
  c.globalAlpha = alpha * q; c.font = 'italic 500 58px "Alegreya Sans"'; c.textAlign = r.align; c.fillStyle = '#fff'; c.fillText(r.word, r.x, r.y); c.restore();
}
async function seaShot(c, t) {
  const i = clamp(Math.round(seaAt(t)), 0, lights.length - 1), rise = C.site.rise, im = await sea(i), back = ramp(t, rise.to - 1, rise.to);
  if (!back) c.drawImage(im, 0, 0, W, H); else smaller(c, im, lerp(1, MAP.k, back), 540 - 540 * lerp(1, MAP.k, back), MAP.top * back, smooth(clamp(back * 4)));
  if (t < C.site.rise.from) why(c, t); else { const dy = lights[i].ageing[1] - lights[Math.round(seaAt(rise.from)) - 1].ageing[1]; if (dy < 1050 && t < rise.from + 2) why(c, t, dy); }
  const w = ramp(t, ...C.wash);
  if (w) shade(c, w);
  if (t >= C.rings[0].at) { c.save(); c.shadowColor = 'rgba(2,14,34,.75)'; c.shadowBlur = 12; crayon(c, t, ['rings']); c.restore(); eels(c, t); }
}

/* ---------- the phone ---------- */
const screen = (c, x0, y0, w, h, r) => { c.beginPath(); c.roundRect(x0, y0, w, h, r); };
async function phoneShot(c, t) {
  const e = ramp(t, ...C.shrink), k = lerp(MAP.k, SCREEN.k, e), left = lerp(540 - 540 * MAP.k, SCREEN.x, e), top = lerp(MAP.top, SCREEN.y, e), on = t < C.phoneOff, i = Math.round((t - C.site.phone.from) * 30), ui = ramp(t, C.shrink[0] + 0.35, C.shrink[1] + 0.1);
  const box = [lerp(0, SCREEN.x, e), lerp(0, SCREEN.y, e), lerp(W, W * SCREEN.k, e), lerp(H, H * SCREEN.k, e)], bright = t > C.site.phone.press ? ramp(t, C.site.phone.press, C.site.phone.press + 0.5) : 0;
  page(c, 'dusk'); if (!on) { c.fillStyle = 'rgba(4,5,24,.32)'; c.fillRect(0, 0, W, H); }
  if (on) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(540, 873, 300, 540, 873, 980); g.addColorStop(0, `rgba(${lerp(38, 92, bright)},${lerp(84, 92, bright)},${lerp(120, 104, bright)},${lerp(0.42, 0.5, bright)})`); g.addColorStop(1, 'rgba(20,50,90,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); }
  c.save(); screen(c, ...box, 34 * e); c.clip();
  if (ui < 1) { smaller(c, await sea(seaAt(t)), k, left, top, 1 - e); const w = 1 - ramp(t, C.shrink[0], C.shrink[1]); if (w) { c.fillStyle = `rgba(5,12,30,${0.34 * w})`; c.fillRect(0, 0, W, H); } }
  if (ui > 0) { c.globalAlpha = ui; c.drawImage(await phone(i), left, top, W * k, H * k); c.globalAlpha = 1; }
  if (!on) { c.fillStyle = 'rgba(5,6,26,.96)'; c.fillRect(0, 0, W, H); }
  const gone = 1 - ramp(t, C.shrink[0], C.shrink[0] + 0.4); // the words go down with the map
  if (gone > 0) { const q = k / MAP.k; c.save(); c.translate(left - (540 - 540 * MAP.k) * q, top - MAP.top * q); c.scale(q, q); crayon(c, t, ['rings'], undefined, gone); eels(c, t, gone); c.restore(); }
  c.restore();
  if (gone <= 0) crayon(c, t, ['oneMore', 'phone', 'whoknows', 'again']); else over.draw(c, D.oneMore, t, undefined, 'one');
  thumb(c, t);
  const u = C.underPhone; type(c, said([[...u.line], [...u.address]], t), { x: 150, y: 1494, size: u.address[0] <= t ? 62 : 64, fill: CAPTION });
}
/** The hand is cut from the same paper, drawn round in crayon. It comes, presses, goes. */
function thumb(c, t) {
  const h = C.hand; if (t < h.in[0] || t > h.out[1]) return;
  const a = ramp(t, ...h.in, (u) => 1 - (1 - u) ** 3), b = ramp(t, ...h.out, (u) => u * u), press = Math.max(0, 1 - Math.abs(t - h.press) / 0.12), far = 1 - a + b, X = 752 + far * 560 + (1 - press) * 16 * a, Y = 1345 + far * 620 + (1 - press) * 20 * a, turn = far * 0.22, sc = 1.06 - 0.03 * press;
  c.save(); c.translate(X, Y); c.rotate(turn); c.scale(sc, sc); c.beginPath(); HAND.forEach(([p, q], i) => (i ? c.lineTo(p, q) : c.moveTo(p, q))); c.lineTo(900, 900); c.lineTo(520, 900); c.closePath(); c.shadowColor = 'rgba(2,4,20,.6)'; c.shadowBlur = 30; c.shadowOffsetY = 14; c.fillStyle = PAGE; c.fill(); c.shadowColor = 'transparent'; c.clip(); c.drawImage(paper.flat, -200, -200, W * 1.2, H * 1.2); c.fillStyle = 'rgba(10,12,48,.18)'; c.fillRect(-300, -300, 1600, 1600); c.restore();
  const cs = Math.cos(turn) * sc, sn = Math.sin(turn) * sc; over.draw(c, hand().map((s) => ({ ...s, p: s.p.map(([p, q]) => [X + p * cs - q * sn, Y + p * sn + q * cs]) })), t, undefined, `hand${X.toFixed(1)}`);
}

/* ---------- one frame ---------- */
const inTurn = (t, name) => { const [a, d] = C.turns[name], p = (t - a) / d; return p >= 0 && p < 1 ? p : null; };
/** Two pages are on screen during a turn, so each is drawn on its own sheet with its own wax. */
const [sheetA, A] = canvas(), [sheetB, B] = canvas(); let spare;
async function turned(t, p, under, over_, light) {
  await under(A); spare ??= new Wax(tooth); [wax, spare] = [spare, wax]; await over_(B); [wax, spare] = [spare, wax];
  turning(x, paper, p, (c) => c.drawImage(sheetA, 0, 0), (c) => c.drawImage(sheetB, 0, 0), light);
}

window.draw = async (t) => {
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; let p;
  const T = C.turns, [up, upFor] = C.push;
  if ((p = inTurn(t, 'animals')) !== null) await turned(t, p, (c) => animalsPage(c, t), (c) => sharkPage(c, t));
  else if (t < T.animals[0]) sharkPage(x, t);
  else if (t < up) animalsPage(x, t);
  else if (t < up + upFor) { // pushed up and off
    const e = ramp(t, up, up + upFor, (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2)), y = -e * (H + 60); arrowsPage(x, t); animalsPage(A, t);
    const g = x.createLinearGradient(0, H + y, 0, H + y + 150); g.addColorStop(0, 'rgba(3,4,24,.6)'); g.addColorStop(1, 'rgba(3,4,24,0)'); x.fillStyle = g; x.fillRect(0, H + y, W, 150);
    x.save(); x.translate(540, H + y); x.rotate(-0.02 * Math.sin(Math.PI * e)); x.drawImage(sheetA, -540, -H, W, H); x.restore();
  }
  else if ((p = inTurn(t, 'empty')) !== null) await turned(t, p, (c) => page(c), (c) => arrowsPage(c, t));
  else if (t < T.empty[0]) arrowsPage(x, t);
  else if (t < T.blank[0]) { askingPage(x, t); why(x, t, 0, ['why']); }
  else if ((p = inTurn(t, 'blank')) !== null) await turned(t, p, (c) => blankPage(c, t), (c) => { askingPage(c, t); why(c, t, 0, ['why']); });
  else if (t < T.sea[0]) blankPage(x, t);
  else if ((p = inTurn(t, 'sea')) !== null) await turned(t, p, async (c) => { await seaPage(c, t); why(c, t); }, (c) => { page(c, 'dark'); why(c, t); }, { dim: 1, glow: 1 });
  else if (t < C.goIn[1]) { await seaPage(x, t); why(x, t); }
  else if (t < C.shrink[0]) await seaShot(x, t);
  else await phoneShot(x, t);
  words(t);
};
/** The parent. On the sea and over the shark the words carry a little dark with them. */
function words(t) {
  const now = C.captions.find(([a, b]) => t >= a - 1e-6 && t < b - 1e-6); if (!now) return;
  const glow = t >= C.zoom[0] && t < C.turns.animals[0] ? ['rgba(8,10,40,.95)', 34] : t >= C.turns.sea[0] ? ['rgba(2,16,38,.8)', 22] : null, o = { x: 90, y: now[2], size: 64, lead: 74, fill: CAPTION };
  if (glow) for (let i = 0; i < 2; i++) type(x, now.slice(3), { ...o, glow }); type(x, now.slice(3), o);
}
