/*
 * The star, engraved. White lines on black, and the only tool for light and shade is how thick a line is, as on an old copper plate.
 * Thirty rings, every fifth one heavier, and finer lines between them that come and go with the room there is.
 * The same rings open like a fan (m from 0 to 1) and end as thirty upright lines between you and the line at 0:38.
 */
import { clamp, lerp, smooth, rng } from '/videos/kit/kit.js';

export const X38 = 60 + 890 * 38 / 60;          // where 0:38 is on the bar
export const TOP = 470, FOOT = 1330;            // the upright lines run between these
export const LEFT = 110;                        // where your line starts out
export const RINGS = 30;
const PI = Math.PI;

// ---------- smooth random field in three dimensions (Perlin's) ----------
const P = (() => { const r = rng(38), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return new Uint8Array([...a, ...a]); })();
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
function field(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), X = xi & 255, Y = yi & 255, Z = zi & 255; x -= xi; y -= yi; z -= zi;
  const u = fade(x), v = fade(y), w = fade(z), A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const a = grad(P[AA], x, y, z), b = grad(P[BA], x - 1, y, z), c = grad(P[AB], x, y - 1, z), d = grad(P[BB], x - 1, y - 1, z);
  const e = grad(P[AA + 1], x, y, z - 1), f = grad(P[BA + 1], x - 1, y, z - 1), g = grad(P[AB + 1], x, y - 1, z - 1), h = grad(P[BB + 1], x - 1, y - 1, z - 1);
  const p = a + u * (b - a), q = c + u * (d - c), r = e + u * (f - e), s = g + u * (h - g), m = p + v * (q - p), n = r + v * (s - r);
  return m + w * (n - m);
}

/** The slow wobble of a ring: three sines, 3, 5 and 9 to the turn. a is the angle, i the ring, s the star's own time. */
const wobble = (i, a, s) => 0.5 * Math.sin(3 * a + i * 0.35 + s * 0.31) + 0.3 * Math.sin(5 * a - i * 0.5 + 1.3 - s * 0.43) + 0.2 * Math.sin(9 * a + i * 0.8 + 4 + s * 0.6);

/**
 * Where the point k (0 to 1, along) of the ring f (0 the middle, 1 the outside) is, and which way is outwards.
 * g: { cx, cy, R, m, xs }. m = 0 is a disc of radius R round (cx, cy); m = 1 is upright lines from x = xs (f = 1) to X38 (f = 0).
 */
export function place(f, k, g, s, push = 0) {
  const { cx, cy, R, m, xs } = g, r = R * f, H2 = (FOOT - TOP) / 2;
  const A = PI * (1 - m) + 1e-4, ph = (2 * k - 1) * A;                         // the ring opens on its right-hand side
  const V = lerp(r, H2, m), ry = A >= PI / 2 ? V : V / Math.sin(A);            // half its height, and the curve that has that height
  const xl = lerp(cx - r, X38 - (X38 - xs) * f, m), end = lerp(cx, X38, m);    // its left-most point, and where the last line is now
  const reach = ry * (1 - Math.cos(A)), squash = lerp(1, Math.min(1, (end - xl) / Math.max(reach, 1e-3)), smooth(m / 0.42));
  const rx = ry * squash, c = Math.cos(ph), n = Math.sin(ph);
  const w = wobble(f * RINGS, (2 * k - 1) * PI, s), out = lerp(r * 0.045, 6 * clamp((X38 - xl) / 60) * clamp((X38 - xs) / 150), smooth(m)) * w + push;
  return [xl + rx * (1 - c) - c * out, lerp(cy, (TOP + FOOT) / 2, m) + ry * n + n * out];
}

const LIGHT = (() => { const v = [-0.56, -0.60, 0.57], l = Math.hypot(...v); return v.map((x) => x / l); })();

/**
 * Draws the star. o: { alpha, time (the star's own time), beat (0 to 1, how far inwards the last pulse is, or a list), shade(x, y) (optional, thins lines) }
 */
export function star(c, g, o) {
  const { m, R, xs } = g, s = o.time ?? 0, beats = o.beats ?? [], alpha = o.alpha ?? 1;
  const pitch = lerp(R / RINGS, (X38 - xs) / RINGS, smooth(m));                // room between two rings, in pixels
  const SUB = 4, fine = smooth((pitch / SUB - 2.3) / 1.1), mid = m > 0.99 ? 1 : smooth((pitch - 2.2) / 1.6);
  const solid = m > 0.99 ? smooth((1.05 - pitch) / 0.7) : 0;                   // at the very end the lines flow together
  const bold = lerp(1.7, 1, smooth((R - 60) / 90));                              // small, it needs a stronger hand
  const steps = SUB, N = Math.round(clamp(R * 1.5, 120, 760));
  c.fillStyle = '#fff'; c.globalAlpha = alpha;
  for (let j = 1; j <= RINGS * steps; j++) {
    const i = j / steps, main = j % steps === 0, major = main && i % 5 === 0, edge = j === RINGS * steps, f = i / RINGS;
    const there = main ? (major ? 1 : mid) : fine * (j % 2 === 0 ? 1 : 1);
    if (there <= 0.01) continue;
    const n = Math.max(24, Math.round(lerp(N * Math.sqrt(f), 300, smooth(m)))), room = pitch / lerp(1, steps, fine);
    const base = major ? lerp(1.5, 1.35, fine) : main ? 1.05 : 0.86;
    const L = new Float32Array((n + 1) * 2), Rr = new Float32Array((n + 1) * 2);
    let px = 0, py = 0;
    const pts = new Float32Array((n + 1) * 3);
    for (let q = 0; q <= n; q++) {
      const k = q / n, a = (2 * k - 1) * PI, ca = -Math.cos(a), sa = Math.sin(a), z = Math.sqrt(Math.max(0, 1 - f * f));
      // the surface: a slow boil, drawn out into threads
      const u = f * ca, v = f * sa, w0 = field(u * 1.7 + 3.13, v * 1.7 - s * 0.035 + 0.41, z * 1.7 + s * 0.05), w1 = field(u * 1.7 - 5.27, v * 1.7 + 7.71, z * 1.7 - s * 0.045);
      const b = field(u * 3.9 + v * 1.5 + 2.4 * w0 + 9.37, v * 3.9 - u * 1.5 + 2.4 * w1 + 4.61, z * 4.2 + s * 0.08 + 2.29), d = field(u * 9.6 - v * 4 + 3.2 * w1 + 0.63, v * 9.6 + u * 4 - 3.2 * w0 + 8.17, z * 10.5 + s * 0.15 + 5.43);
      const thread = 1 - Math.min(1, Math.abs(b) * 3.4), grain = 0.5 + d;
      const lit = clamp(u * LIGHT[0] + v * LIGHT[1] + z * LIGHT[2]);
      let tone = lerp(0.05 + 0.62 * Math.pow(lit, 1.15), 0.26 + 0.2 * (1 - f), smooth(m)) * (0.42 + 0.75 * thread * thread + 0.55 * grain);
      for (const p of beats) { const x = (f - p.at) / 0.07; if (x > -3 && x < 3) tone += p.amp * Math.exp(-x * x) * (0.35 + 0.65 * lit + 0.3 * m); }
      tone = clamp(tone, 0.055, 0.8);
      const [x, y] = place(f, k, g, s, pitch * lerp(0.85, 0.5, smooth(m)) * b * smooth(f * 6) * (0.15 + 0.85 * smooth((1 - f) * 5)) * (1 - solid));
      let width = tone * room * base * bold;
      if (edge) width = Math.max(width, lerp(5.7, 2.2, clamp((420 - R) / 340)) * (0.75 + 0.5 * lit));
      else if (major) width = Math.max(width, lerp(1.1, 1.8, clamp(R / 640)));
      else if (main) width = Math.max(width, 0.75);
      width = lerp(width, Math.min(width, edge ? 5.2 : major ? Math.min(3.6, 1 + 1.2 * pitch) : Math.min(1.9, 0.5 * pitch)), smooth(m) * (1 - fine)); // thirty clean lines when there is no room for more
      width = lerp(width, Math.max(width, pitch * 1.25, major || edge ? 2 : 0), solid);
      if (o.shade) width *= lerp(o.shade(x, y), 1, solid);
      pts[q * 3] = x; pts[q * 3 + 1] = y; pts[q * 3 + 2] = width * there;
    }
    for (let q = 0; q <= n; q++) {
      const a = Math.max(0, q - 1), b = Math.min(n, q + 1);
      const dx = pts[b * 3] - pts[a * 3], dy = pts[b * 3 + 1] - pts[a * 3 + 1], l = Math.hypot(dx, dy) || 1, h = pts[q * 3 + 2] / 2;
      L[q * 2] = pts[q * 3] - dy / l * h; L[q * 2 + 1] = pts[q * 3 + 1] + dx / l * h; Rr[q * 2] = pts[q * 3] + dy / l * h; Rr[q * 2 + 1] = pts[q * 3 + 1] - dx / l * h;
    }
    c.beginPath(); c.moveTo(L[0], L[1]);
    for (let q = 1; q <= n; q++) c.lineTo(L[q * 2], L[q * 2 + 1]);
    for (let q = n; q >= 0; q--) c.lineTo(Rr[q * 2], Rr[q * 2 + 1]);
    c.closePath(); c.fill();
  }
  c.globalAlpha = 1;
}
