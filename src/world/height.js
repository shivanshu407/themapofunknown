// The shape of the sea mountain. Shared by the browser and by scripts/prepare-map.mjs, so a mystery always sits on the ground.
// One rule matters: height below sea level is how long a question has been open. Everything else about the shape is decoration.

export const NOW = 2026;

/** Years open to depth (a negative y). Logarithmic: the same step down for every tenfold of years. */
export const depthOf = (years) => -26 * Math.log10(1 + Math.max(0, years) / 9);
export const yearsAt = (y) => (y >= 0 ? 0 : 9 * (10 ** (-y / 26) - 1));
export const FLOOR = depthOf(3000);

const hash = (x, y) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const fade = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, oct = 5) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { s += a * noise(x, y); [x, y] = [x * 1.62 - y * 1.21 + 7.3, x * 1.21 + y * 1.62 - 3.1]; a *= 0.5; }
  return s;
}

/** Height of the ground at a point on the map. y = 0 is sea level. */
export function heightAt(x, z) {
  const r = Math.hypot(x, z), k = 0.035;
  // Bend the plan a little so coast and contours wander.
  const w = 5.5 * Math.min(1, r / 14);
  const X = x + w * fbm(x * k + 11, z * k), Z = z + w * fbm(x * k, z * k + 31);
  const R = Math.hypot(X, Z) + 1e-6;
  // Buttresses: ridges that run down the flank, sampled around a circle so there is no seam.
  const cx = X / R, cz = Z / R;
  const spread = Math.min(1, Math.max(0, (R - 9) / 40));
  const ridge = 1 - Math.abs(fbm(cx * 3.1 + 5 + R * 0.012, cz * 3.1 - 9, 3)) * 3.2;
  const rough = fbm(X * 0.11, Z * 0.11, 5);
  const land = R < 17 ? 11.5 * (1 - (R / 17) ** 1.25) : 0;
  const flank = R < 17 ? 0 : -(R - 17) * 0.93;
  let h = land + flank + ridge * 6.2 * spread + rough * (1.5 + 6.5 * spread) - 1.2 * spread;
  if (R < 17) h += fbm(X * 0.28, Z * 0.28, 4) * 3.2 * (1 - R / 17);
  // Settle onto the sea floor.
  const floor = FLOOR - 1.5 + fbm(x * 0.05, z * 0.05, 4) * 3;
  const t = Math.max(0, Math.min(1, (h - floor + 7) / 14));
  return floor + (h - floor) * t * t * (3 - 2 * t) * (h > floor ? 1 : 0) + Math.max(0, h - floor - 7) * (1 - t * t * (3 - 2 * t));
}
