// The ship as a solid, in units of her own length, from the polygons in the script: x from the stern (0) to the bow (1), y up, z to port. Drawn once, flat.
const HULL = '#030506', DECK = '#0a1216', HATCH = '#05090c', TOP = '#111b20';
// stations of the hull: x, half beam at the water, x at the deck, height of the deck, half beam at the deck
const ST = [[.02, .030, 0, .115, .044], [.035, .052, .03, .1135, .062], [.10, .070, .10, .11, .073], [.14, .073, .14, .095, .074], [.45, .074, .45, .095, .074], [.76, .072, .78, .095, .073], [.86, .052, .84, .095, .067], [.915, .031, .88, .13, .061], [.965, .012, .955, .135, .038], [.99, .003, 1.0, .138, .016], [1.0, 0, 1.03, .14, 0]];
const BOXES = [ // side view, half beam, colour of the top
  [[[.06, .10], [.06, .30], [.09, .33], [.21, .33], [.23, .27], [.25, .10]], .062, TOP], [[[.10, .32], [.105, .42], [.155, .42], [.16, .32]], .019, HULL],
  [[[.40, .09], [.406, .27], [.414, .27], [.42, .09]], .006, HULL], [[[.60, .09], [.606, .27], [.614, .27], [.62, .09]], .006, HULL], [[[.90, .13], [.905, .40], [.915, .40], [.92, .13]], .006, HULL]];
const HATCHES = [[.29, .375], [.445, .575], [.645, .775]];
export const LIGHT = [.91, .41, 0];

/** on(x, y, z) gives the place in the frame for a point in units of the ship's length. steep: 0 from the side, 1 from above. */
export function drawShip(c, on, steep) {
  const fill = (pts, col) => { c.beginPath(); pts.forEach((p, i) => { const [a, b] = on(...p); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = col; c.lineWidth = .7; c.stroke(); };
  for (const side of [1, -1]) for (let i = 1; i < ST.length; i++) { const p = ST[i - 1], q = ST[i]; fill([[p[0], 0, side * p[1]], [q[0], 0, side * q[1]], [q[2], q[3], side * q[4]], [p[2], p[3], side * p[4]]], HULL); }
  fill([...ST.map((s) => [s[0], 0, s[1]]), ...ST.map((s) => [s[0], 0, -s[1]]).reverse()], HULL);
  fill([...ST.map((s) => [s[2], s[3], s[4]]), ...ST.map((s) => [s[2], s[3], -s[4]]).reverse()], steep > .02 ? DECK : HULL);
  if (steep > .02) for (const [a, b] of HATCHES) fill([[a, .097, .045], [b, .097, .045], [b, .097, -.045], [a, .097, -.045]], HATCH);
  for (const [side, z, top] of BOXES) {
    fill(side.map(([x, y]) => [x, y, z]), HULL);
    for (let i = 1; i < side.length; i++) { const [a, b] = [side[i - 1], side[i]], up = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]); fill([[...a, z], [...b, z], [...b, -z], [...a, -z]], up && steep > .02 ? top : HULL); }
    fill(side.map(([x, y]) => [x, y, -z]), HULL);
  }
}
