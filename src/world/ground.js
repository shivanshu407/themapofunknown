// Turns the height function into a mesh: a disc of rings, packed on the flank and loose on the plain.
import { heightAt } from './height.js';

const OUTER = 190;
export function buildGround({ rings, segs, sites }) {
  const n = rings * segs + 1, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), lit = new Float32Array(n);
  pos[1] = heightAt(0.01, 0);
  for (let i = 0, k = 1; i < rings; i++) {
    const t = (i + 1) / rings, r = 92 * t + (OUTER - 92) * t ** 6;
    for (let j = 0; j < segs; j++, k++) {
      const a = ((j + (i % 2) * 0.5) / segs) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos[k * 3] = x; pos[k * 3 + 1] = heightAt(x, z); pos[k * 3 + 2] = z;
      // Light that the mysteries throw on the ground around them.
      let g = 0;
      for (const s of sites) { const dx = x - s[0], dz = z - s[2], d2 = dx * dx + dz * dz; if (d2 < 220) g += Math.exp(-d2 / 14) * 0.9 + Math.exp(-d2 / 70) * 0.28; }
      lit[k] = Math.min(1.4, g);
    }
  }
  const idx = new Uint32Array(segs * 3 + (rings - 1) * segs * 6);
  let m = 0;
  const tri = (a, b, c) => { idx[m++] = a; idx[m++] = b; idx[m++] = c; };
  for (let j = 0; j < segs; j++) tri(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < segs; j++) {
    const a = 1 + i * segs + j, b = 1 + i * segs + ((j + 1) % segs), c = a + segs, d = b + segs;
    if (i % 2 === 0) { tri(a, b, c); tri(b, d, c); } else { tri(a, d, c); tri(a, b, d); }
  }
  // Smooth normals, weighted by area.
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) { nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz; }
  }
  for (let k = 0; k < nor.length; k += 3) { const l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]) || 1; nor[k] /= l; nor[k + 1] /= l; nor[k + 2] /= l; }
  return { pos, nor, lit, idx };
}
