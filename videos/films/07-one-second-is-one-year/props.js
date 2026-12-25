// The things that lie on the paper: pen arms, the steel rule, tape. Each is a picture drawn once.
import { rng } from '/videos/kit/kit.js';
import { canvas } from './paper.js';
const SLOPE = 0.0504;

const poly = (x, p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
const tube = (x, y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([a, c]) => g.addColorStop(a, c)); return g; };
const STEEL = [[0, '#15181b'], [0.1, '#3d444b'], [0.24, '#7e8993'], [0.33, '#b9c3cb'], [0.42, '#69737c'], [0.62, '#353b41'], [0.86, '#1b1e22'], [1, '#2c3136']];
const BRASS = [[0, '#3a2a12'], [0.2, '#8f7136'], [0.34, '#f0dca0'], [0.48, '#a98440'], [0.8, '#52401d'], [1, '#2b1f0c']];

/**
 * A pen arm that comes in from the right, with its nib at (tip.x, tip.y) of the picture. `s` is its thickness, `slope` the way it runs.
 * Returned with its shadow, which is sharp and close at the nib and soft and far at the other end, because the arm stands off the paper.
 */
export function arm(s, slope, ink) {
  const w = 1160, h = 330, tip = { x: 30, y: slope > 0 ? 70 : 220 }, a = Math.atan(slope), c = canvas(w, h), x = c.x;
  const body = (x) => {
    x.save(); x.translate(tip.x, tip.y); x.rotate(a); x.scale(s, s);
    // the tube, a little thinner towards the nib
    x.fillStyle = tube(x, -10, 10, STEEL); poly(x, [[70, -7.5], [260, -10], [1500, -10], [1500, 10], [260, 10], [70, 7.5]]); x.fill();
    // a clamp with its screw
    x.fillStyle = tube(x, -16, 16, STEEL); x.beginPath(); x.roundRect(236, -16, 50, 32, 4); x.fill();
    x.fillStyle = '#20242a'; x.beginPath(); x.arc(261, 0, 8.5, 0, 7); x.fill(); x.fillStyle = '#8b949c'; x.beginPath(); x.arc(260, -1, 6.6, 0, 7); x.fill(); x.strokeStyle = '#23272b'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(255, 3); x.lineTo(265, -5); x.stroke();
    // brass collar and black holder
    x.fillStyle = tube(x, -13, 13, BRASS); x.beginPath(); x.roundRect(74, -13, 13, 26, 2); x.fill(); x.beginPath(); x.roundRect(92, -11, 5, 22, 2); x.fill();
    // the nib: a black steel wedge with a slit and a breathing hole
    const g = x.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#08090b'); g.addColorStop(0.3, '#565e68'); g.addColorStop(0.42, '#23272c'); g.addColorStop(1, '#0b0c0e');
    x.fillStyle = g; x.beginPath(); x.moveTo(-1, -1.6); x.quadraticCurveTo(26, -8, 48, -17); x.quadraticCurveTo(66, -19, 75, -12); x.lineTo(75, 12); x.quadraticCurveTo(66, 19, 48, 17); x.quadraticCurveTo(26, 8, -1, 1.6); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.9)'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(1, 0); x.lineTo(44, 0); x.stroke(); x.fillStyle = '#000'; x.beginPath(); x.arc(46, 0, 3.4, 0, 7); x.fill();
    x.strokeStyle = 'rgba(205,218,230,.55)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(8, -3.4); x.quadraticCurveTo(28, -8.4, 48, -14.6); x.stroke();
    x.fillStyle = ink; x.beginPath(); x.moveTo(-3, 0); x.quadraticCurveTo(6, -4.4, 17, -4.6); x.lineTo(17, 4.6); x.quadraticCurveTo(6, 4.4, -3, 0); x.fill();
    x.restore();
  };
  body(x);
  const flat = canvas(w, h); body(flat.x); flat.x.globalCompositeOperation = 'source-in'; flat.x.fillStyle = '#5a2830'; flat.x.fillRect(0, 0, w, h);
  const shade = canvas(w, h), y = shade.x, steps = 12;
  for (let i = 0; i < steps; i++) { // the shadow in slices, each one further from the arm and softer
    const u = i / (steps - 1), a0 = tip.x - 20 + (i ? 26 + (i - 1) * 40 : 0), a1 = i === steps - 1 ? w : tip.x + 6 + i * 40, off = 3 + 21 * u ** 0.8;
    const piece = canvas(w, h); piece.x.beginPath(); piece.x.rect(a0 - 0.5, 0, a1 - a0 + 1, h); piece.x.clip(); piece.x.filter = `blur(${2 + 8 * u}px)`; piece.x.drawImage(flat, off * 0.55, off);
    y.drawImage(piece, 0, 0);
  }
  return { body: c, shade, tip };
}

/** A steel rule. Its ruling edge is the line y = 40 of the picture, its middle x = 640. */
export function rule() {
  const w = 1280, h = 170, c = canvas(w, h), x = c.x, r = rng(5);
  x.beginPath(); x.roundRect(20, 40, 1240, 96, 7); x.save(); x.clip();
  const g = x.createLinearGradient(0, 40, 0, 136); [[0, '#eef1f3'], [0.05, '#b4babf'], [0.5, '#a5acb2'], [0.9, '#8d959c'], [1, '#5e656c']].forEach(([a, k]) => g.addColorStop(a, k)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(30,36,42,.06)'; x.fillRect(r() * w - 200, 40 + r() * 96, 120 + 420 * r(), 1); }
  const s = x.createLinearGradient(0, 0, w, 60); s.addColorStop(0.2, 'rgba(255,255,255,0)'); s.addColorStop(0.36, 'rgba(255,255,255,.34)'); s.addColorStop(0.5, 'rgba(255,255,255,.02)'); s.addColorStop(0.72, 'rgba(255,255,255,.2)'); s.addColorStop(0.9, 'rgba(255,255,255,0)'); x.fillStyle = s; x.fillRect(0, 40, w, 96);
  x.fillStyle = '#23282d'; for (let i = 0; i <= 120; i++) { const X = 40 + i * 10; x.fillRect(X, 41, 1.6, i % 10 ? (i % 5 ? 13 : 20) : 30); }
  x.font = '500 25px "Alegreya Sans"'; x.textAlign = 'center'; for (let i = 1; i < 12; i++) x.fillText(String(i * 10), 40 + i * 100, 94);
  x.restore(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(26, 40.6); x.lineTo(1254, 40.6); x.stroke();
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(56, 108, 11, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#5c646b'; x.lineWidth = 2; x.beginPath(); x.arc(56, 108, 11.5, 0, 7); x.stroke();
  const shade = canvas(w, h); shade.x.filter = 'blur(7px)'; shade.x.drawImage(c, 0, 0); shade.x.filter = 'none'; shade.x.globalCompositeOperation = 'source-in'; shade.x.fillStyle = '#4a2028'; shade.x.fillRect(0, 0, w, h);
  return { body: c, shade };
}

/** Yellowed sticky tape, wider than the frame, 108 px tall, turned a little. Its middle is y = 80 of the picture. */
export function tape(seed) {
  const w = 1120, h = 160, c = canvas(w, h), x = c.x, r = rng(seed), t = 26, b = 134;
  x.translate(w / 2, h / 2); x.rotate(-0.008 + 0.004 * r()); x.translate(-w / 2, -h / 2);
  const edge = (y, q) => { const p = []; for (let X = -20; X <= w + 20; X += 14) p.push([X, y + (r() - 0.5) * q]); return p; }, shape = [...edge(t, 1.6), ...edge(b, 1.6).reverse()];
  x.shadowColor = 'rgba(70,30,20,.35)'; x.shadowBlur = 9; x.shadowOffsetY = 4; x.fillStyle = 'rgba(233,212,146,.74)'; poly(x, shape); x.fill(); x.shadowColor = 'transparent';
  x.save(); poly(x, shape); x.clip();
  const g = x.createLinearGradient(0, t, 0, b); [[0, 'rgba(140,96,30,.34)'], [0.07, 'rgba(255,244,205,.35)'], [0.3, 'rgba(255,246,214,.06)'], [0.55, 'rgba(255,250,228,.24)'], [0.9, 'rgba(180,136,60,.08)'], [1, 'rgba(120,80,26,.4)']].forEach(([a, k]) => g.addColorStop(a, k)); x.fillStyle = g; x.fillRect(-20, 0, w + 40, h);
  for (let i = 0; i < 70; i++) { const X = r() * w, l = 20 + r() * 88, y = t + r() * (b - t - l * 0.5); x.strokeStyle = r() < 0.6 ? `rgba(255,252,235,${0.1 + 0.2 * r()})` : `rgba(130,90,30,${0.06 + 0.12 * r()})`; x.lineWidth = 0.8 + 2.4 * r(); x.beginPath(); x.moveTo(X, y); x.quadraticCurveTo(X + 8 * (r() - 0.5), y + l / 2, X + 12 * (r() - 0.5), y + l); x.stroke(); }
  for (let i = 0; i < 34; i++) { x.fillStyle = `rgba(255,250,226,${0.1 + 0.22 * r()})`; x.beginPath(); x.ellipse(r() * w, t + 8 + r() * (b - t - 16), 4 + 22 * r(), 2 + 5 * r(), (r() - 0.5) * 0.8, 0, 7); x.fill(); }
  x.restore(); return c;
}
export { SLOPE };
