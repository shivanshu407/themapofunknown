// Cuts the coast round the Horn of Africa out of Natural Earth's land (world-atlas, public domain) and lays it flat, in metres from the ship.
//   node coast.mjs <land-10m.json> <out.json>
import fs from 'node:fs';
const [, , from, to] = process.argv, map = JSON.parse(fs.readFileSync(from, 'utf8'));
const { scale: [kx, ky], translate: [tx, ty] } = map.transform;
const arcs = map.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * kx + tx, (y += dy) * ky + ty]); });
const ring = (ids) => ids.flatMap((i, n) => { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; return n ? a.slice(1) : a; });
// The frame from orbit is 1,000 km wide with 53 E, 8.6 N at x 540, y 900. The ship is at x 595, y 927.
const KM = 1.08, flat = ([lo, la]) => [((540 + (lo - 53) * 111.3 * Math.cos(8.6 * Math.PI / 180) * KM - 595) / KM) * 1000, (-(900 - (la - 8.6) * 110.6 * KM - 927) / KM) * 1000];
const rings = map.objects.land.geometries.flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs)).flat().map(ring)
  .filter((r) => r.some(([lo, la]) => lo > 44 && lo < 62 && la > -3 && la < 20)).map((r) => {
    // far from the frame the outline only has to close, so most of its points can go
    const near = ([lo, la]) => lo > 40 && lo < 66 && la > -6 && la < 24;
    return r.filter((p, i) => near(p) || i % 12 === 0).map(flat).map(([x, z]) => [Math.round(x), Math.round(z)]);
  });
fs.writeFileSync(to, JSON.stringify(rings));
console.log(`${rings.length} pieces of land, ${rings.flat().length} points`);
