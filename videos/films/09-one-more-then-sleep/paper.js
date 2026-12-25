/* The sugar paper, the light on it, the turning page and the rain. */
import { clamp, lerp, rng, smooth } from '/videos/kit/kit.js';
import { W, H, canvas } from './crayon.js';

export const PAGE = '#27307a';
const radial = (x, cx, cy, r0, r1, stops) => { const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(([a, c]) => g.addColorStop(a, c)); return g; };
const across = (x, a, b, stops) => { const g = x.createLinearGradient(a, 0, b, 0); stops.forEach(([p, c]) => g.addColorStop(p, c)); return g; };

export function makePaper(tooth) {
  const grain = (x, light, dark) => { // peaks catch the light, hollows hold the dark
    const [g, G] = canvas(), im = G.createImageData(W, H); for (let i = 0; i < W * H; i++) { const h = tooth.heights[i] - 128, k = h > 0; im.data[i * 4] = k ? 190 : 6; im.data[i * 4 + 1] = k ? 200 : 8; im.data[i * 4 + 2] = k ? 255 : 40; im.data[i * 4 + 3] = Math.abs(h) * (k ? light : dark); }
    G.putImageData(im, 0, 0); x.drawImage(g, 0, 0);
  };
  const [flat, F] = canvas(); F.fillStyle = PAGE; F.fillRect(0, 0, W, H); grain(F, 0.26, 0.42);
  const [back, B] = canvas(); B.fillStyle = '#4b559f'; B.fillRect(0, 0, W, H); grain(B, 0.24, 0.3);
  const fall = (x, k) => { x.fillStyle = radial(x, 500, 820, 260, 1220, [[0, 'rgba(12,16,58,0)'], [0.45, `rgba(10,13,50,${0.26 * k})`], [1, `rgba(6,8,34,${0.86 * k})`]]); x.fillRect(0, 0, W, H); };
  const lamp = (x) => { x.fillStyle = radial(x, 420, 700, 0, 780, [[0, 'rgba(255,206,140,.15)'], [0.5, 'rgba(255,200,132,.07)'], [1, 'rgba(255,196,124,0)']]); x.fillRect(0, 0, W, H); };
  const [lit, A] = canvas(); A.drawImage(flat, 0, 0); fall(A, 1); lamp(A);
  const [dark, D] = canvas(); D.drawImage(flat, 0, 0); fall(D, 1); D.fillStyle = 'rgba(3,4,16,.75)'; D.fillRect(0, 0, W, H);
  const [dusk, K] = canvas(); K.drawImage(flat, 0, 0); fall(K, 0.9); K.fillStyle = 'rgba(5,6,26,.42)'; K.fillRect(0, 0, W, H);
  return { flat, back, lit, dark, dusk };
}

/**
 * The page in the middle of being turned, right to left. p runs 0 to 1.
 * under(x) draws the page that is coming, over(x) the one that is leaving. dim is how dark the room is, 0 to 1; glow lights the sheet from below, 0 to 1.
 */
export function turning(x, paper, p, under, over, { dim = 0, glow = 0 } = {}) {
  const e = p < 0.5 ? 2 * p * p * (0.55 + 0.9 * p) : 1 - 2 * (1 - p) ** 2 * (0.55 + 0.9 * (1 - p)), lift = Math.sin(Math.PI * clamp(p * 1.04)), slant = 40 + 150 * lift, wide = 60 + 215 * lift, F = lerp(W + 110, -120, e);
  // The far corner is held back a little, so the edges bow.
  const edge = (c, off, bow, first) => { if (first) c.moveTo(F + off + slant / 2, -4); else c.lineTo(F + off + slant / 2, -4); c.bezierCurveTo(F + off + slant * 0.2 + bow, H * 0.36, F + off - slant * 0.2 + bow, H * 0.7, F + off - slant / 2, H + 4); };
  under(x);
  const skew = () => x.transform(1, 0, -slant / H, 1, F + slant / 2, 0);
  x.save(); skew(); x.fillStyle = across(x, 40, 40 + 230 * lift + 20, [[0, `rgba(3,4,24,${0.62 * lift + 0.1})`], [0.35, `rgba(3,4,24,${0.3 * lift})`], [1, 'rgba(3,4,24,0)']]); x.fillRect(30, -20, 280, H + 40); x.restore(); // its shadow on what comes
  x.save(); x.beginPath(); edge(x, 0, -30 * lift, true); x.lineTo(-900, H + 4); x.lineTo(-900, -4); x.closePath(); x.clip(); over(x);
  skew(); x.fillStyle = across(x, -wide - 130, -wide + 40, [[0, 'rgba(3,4,24,0)'], [1, `rgba(3,4,24,${0.5 * lift})`]]); x.fillRect(-wide - 130, -20, wide + 160, H + 40); x.restore(); // and on what goes
  x.save(); x.beginPath(); edge(x, -wide * 0.74, 62 * lift, true); const r = wide * 0.26; x.lineTo(F + r - slant / 2, H + 4); x.bezierCurveTo(F + r - slant * 0.2 - 34 * lift, H * 0.7, F + r + slant * 0.2 - 34 * lift, H * 0.36, F + r + slant / 2, -4); x.closePath(); x.clip();
  x.save(); x.translate((F % 200) - 200, 0); x.drawImage(paper.back, 0, 0, W + 400, H); x.restore(); skew();
  x.fillStyle = across(x, -wide * 0.8, r, [[0, 'rgba(255,240,214,.10)'], [0.3, 'rgba(255,240,214,.2)'], [0.62, 'rgba(20,24,80,.05)'], [0.86, 'rgba(12,14,60,.5)'], [1, 'rgba(8,10,46,.82)']]); x.fillRect(-wide - 60, -20, wide * 2 + 120, H + 40);
  if (dim) { x.fillStyle = `rgba(3,4,16,${0.8 * dim})`; x.fillRect(-wide - 60, -20, wide * 2 + 120, H + 40); }
  if (glow) { x.globalCompositeOperation = 'lighter'; x.fillStyle = across(x, -wide * 0.5, r, [[0, 'rgba(40,120,170,0)'], [1, `rgba(60,150,190,${0.5 * glow})`]]); x.fillRect(-wide - 60, -20, wide * 2 + 120, H + 40); }
  x.restore();
}

/* ---------- rain on the window, as its shadow on the page ---------- */
const [glass, g] = canvas(270, 480), R = rng(77), runs = Array.from({ length: 7 }, (_, i) => ({ x: 18 + (i + R() * 0.8) * 36, a: R() * 9, b: R() * 9, v: 9 + R() * 12, w: 2.2 + R() * 2.6 })), beads = Array.from({ length: 150 }, () => ({ x: R() * 270, y: R() * 480, r: 1 + R() * R() * 5, a: 0.35 + R() * 0.65, v: R() < 0.3 ? 5 + R() * 16 : 0 }));
/** Water going down the glass in crooked runs, thick here and thin there, among drops that stay and drops that creep. All of it out of focus. */
export function rain(x, t, alpha) {
  if (alpha <= 0) return; g.clearRect(0, 0, 270, 480); g.lineCap = 'round';
  for (const [dx, col, k] of [[1.6, 'rgba(188,202,255,', 0.34], [0, 'rgba(3,5,30,', 0.8]]) {
    for (const d of runs) for (let y = -8; y < 486; y += 6) { // the pattern itself runs down, so the water does
      const at = (Y) => { const s = Y - d.v * t; return d.x + dx + Math.sin(s * 0.021 + d.a) * 7 + Math.sin(s * 0.053 + d.b) * 3.2; }, s = y - d.v * 1.9 * t, body = Math.max(0, Math.sin(s * 0.034 + d.b) * Math.sin(s * 0.013 + d.a)) ** 0.8;
      g.strokeStyle = `${col}${(k * (0.06 + 0.94 * body)).toFixed(3)})`; g.lineWidth = d.w * (0.4 + 1.3 * body); g.beginPath(); g.moveTo(at(y), y); g.lineTo(at(y + 6), y + 6); g.stroke();
    }
    for (const b of beads) { g.fillStyle = `${col}${(k * b.a).toFixed(3)})`; const Y = (b.y + b.v * t) % 500 - 10; g.beginPath(); g.ellipse(b.x + dx * 0.7, Y + dx * 0.9, b.r, b.r * 1.25, 0, 0, 7); g.fill(); }
  }
  x.save(); x.globalAlpha = alpha; x.filter = 'blur(7px)'; x.imageSmoothingQuality = 'high'; x.translate(540, 960); x.rotate(-0.07); x.drawImage(glass, -640, -1050, 1280, 2100); x.restore();
}
