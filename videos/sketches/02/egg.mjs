// egg.mjs: grains that push each other apart, on whole numbers, so that running backwards is exact.
export const ONE = 65536;                       // whole-number steps in one unit. A box is 1,024 units wide: one step is 1/67,108,864 of it.
const S = 10, KP = 0.22, KW = 0.35, SPEED = 1.5; // grain size, push between grains, push from the walls, first speed (units a step)

// Rings of grains, one inside the other, 8.2 units apart, so that the shell is one clean line.
export function egg({ cx, cy, rx, top, bot, gap = 8.2 }) {
  const pts = [], M = 7200;
  for (let d = 0; rx - d >= gap; d += gap) {
    const q = Array.from({ length: M + 1 }, (_, i) => { const a = i / M * 2 * Math.PI, s = Math.sin(a); return [cx + (rx - d) * Math.cos(a), cy + ((s < 0 ? top : bot) - d) * s]; }), c = [0];
    for (let i = 0; i < M; i++) c.push(c[i] + Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]));
    const n = Math.round(c[M] / gap); for (let i = 0, j = 0; i < n; i++) { while (c[j + 1] < c[M] * i / n) j++; pts.push(q[j]); }
  }
  for (let y = cy - (top - rx); y <= cy + (bot - rx); y += gap) pts.push([cx, y]);
  return pts;
}

export function gas(pts, H, W = 1024) {
  const n = pts.length, I = () => new Int32Array(n), x = I(), y = I(), px = I(), py = I(), fx = I(), fy = I(), next = I();
  let r = 7; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  pts.forEach(([a, b], i) => { x[i] = Math.round(a * ONE); y[i] = Math.round(b * ONE); px[i] = x[i] - Math.round((rnd() - 0.5) * 2 * SPEED * ONE); py[i] = y[i] - Math.round((rnd() - 0.5) * 2 * SPEED * ONE); });
  const x0 = x.slice(), y0 = y.slice(), s1 = S * ONE, s2 = s1 * s1, k = KP * ONE, GX = Math.ceil(W / S) + 2, GY = Math.ceil(H / S) + 2, head = new Int32Array(GX * GY);
  const cell = (v, m) => Math.max(0, Math.min(m - 1, Math.floor(v / s1) + 1)), wall = (v, L) => v < s1 ? Math.round(KW * (s1 - v)) : v > L * ONE - s1 ? -Math.round(KW * (v - L * ONE + s1)) : 0;
  const g = { n, x, y, px, py, t: 0, dir: 1,                          // t counts steps away from the whole egg
    step() {
      head.fill(-1); fx.fill(0); fy.fill(0);
      for (let i = 0; i < n; i++) {
        fx[i] += wall(x[i], W); fy[i] += wall(y[i], H); const cx = cell(x[i], GX), cy = cell(y[i], GY);
        for (let gy = Math.max(0, cy - 1); gy <= cy + 1 && gy < GY; gy++) for (let gx = Math.max(0, cx - 1); gx <= cx + 1 && gx < GX; gx++)
          for (let j = head[gy * GX + gx]; j >= 0; j = next[j]) {     // always lower number minus higher, so rounding cannot depend on the order
            const a = Math.min(i, j), b = Math.max(i, j), dx = x[a] - x[b], dy = y[a] - y[b], d2 = dx * dx + dy * dy; if (d2 >= s2 || !d2) continue;
            const d = Math.sqrt(d2), f = k * (1 - d / s1) / d, ix = Math.round(f * dx), iy = Math.round(f * dy); fx[a] += ix; fy[a] += iy; fx[b] -= ix; fy[b] -= iy;
          }
        next[i] = head[cy * GX + cx]; head[cy * GX + cx] = i;
      }
      for (let i = 0; i < n; i++) { const a = 2 * x[i] - px[i] + fx[i], b = 2 * y[i] - py[i] + fy[i]; px[i] = x[i]; py[i] = y[i]; x[i] = a; y[i] = b; }
      g.t += g.dir;
    },
    run(m) { while (m-- > 0) g.step(); return g; },
    reverse() { for (let i = 0; i < n; i++) { [x[i], px[i]] = [px[i], x[i]]; [y[i], py[i]] = [py[i], y[i]]; } g.t -= g.dir; g.dir = -g.dir; return g; },  // turn every grain around
    middle() { let b = 0, bd = 1 / 0; for (let i = 0; i < n; i++) { const d = Math.hypot(x[i] / ONE - W / 2, y[i] / ONE - H / 2); if (d < bd) { bd = d; b = i; } } return b; },
    nudge(i) { x[i] += 1; return g; },                                // the smallest move there is
    forget(seed) { r = seed; for (let i = 0; i < n; i++) { const v = Math.hypot(x[i] - px[i], y[i] - py[i]), a = rnd() * 2 * Math.PI; px[i] = x[i] - Math.round(v * Math.cos(a)); py[i] = y[i] - Math.round(v * Math.sin(a)); } return g; }, // same places, same speeds, directions at random
    home() { let c = 0; for (let i = 0; i < n; i++) if (x[i] === x0[i] && y[i] === y0[i]) c++; return c; },                                    // exactly where it started, to the last digit
    xy() { return Array.from(x, (v, i) => [v / ONE, y[i] / ONE]); }
  };
  return g;
}
export const BIG = { H: 1820, pts: egg({ cx: 512, cy: 819, rx: 287, top: 410, bot: 330 }) };   // fills the frame
export const SMALL = { H: 620, pts: egg({ cx: 512, cy: 335, rx: 164, top: 235, bot: 185 }) };  // every boxed egg
