// The string: one line, fast at both ends, that lights catch, draw aside and let go.
// It is worked out from the time alone, never from the frame before, so any frame can be drawn on its own.
import { X0, TOP, FOOT } from './scene.mjs';

const LONG = FOOT - TOP, HARMONICS = 20, STEP = 9, ROWS = Math.round(LONG / STEP);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

/**
 * plucks: [{ t, y, x(t), meets, hz, tau, long, again }]   sorted by t
 *   y      where on the string the light is            x(t)   where the light is, across the frame
 *   meets  when it first touches the string            t      when it lets go, and the note sounds
 *   long   how much of the string rings, 0 to 1: a low note takes all of it, a high one the top third
 *   again  [[delay, strength], ...] for the lights that flicker and strike more than once
 */
export function makeString(plucks) {
  for (const p of plucks) {
    p.at = (p.y - TOP) / LONG / p.long;                                                     // 0 to 1 along the part that rings
    p.rows = Math.min(ROWS, Math.ceil(p.long * ROWS));
    p.shape = Array.from({ length: HARMONICS }, (_, i) => { const n = i + 1; return 2 * Math.sin(n * Math.PI * p.at) / (Math.PI ** 2 * p.at * (1 - p.at) * n * n); });
    p.sines = p.shape.map((_, i) => Float64Array.from({ length: p.rows + 1 }, (_, r) => Math.sin((i + 1) * Math.PI * Math.min(1, r / ROWS / p.long))));
    p.hits = [];
  }
  const kink = (p, y) => { const s = (y - TOP) / LONG / p.long; return s <= 0 || s >= 1 ? 0 : s < p.at ? s / p.at : (1 - s) / (1 - p.at); };
  /** How strongly each harmonic of a pluck is swinging at time t. */
  const swing = (p, t) => {
    let out = null;
    for (const [t0, far] of p.hits) {
      const v = t - t0; if (v <= 0 || v > p.tau * 6) continue; out ??= new Float64Array(HARMONICS);
      for (let i = 0; i < HARMONICS; i++) out[i] += far * p.shape[i] * Math.cos(2 * Math.PI * p.hz * (i + 1) * v) * Math.exp(-v * (i + 1) ** 0.7 / p.tau);
    }
    return out;
  };
  const free = (live, y) => { let d = 0; for (const [p, w] of live) { const s = (y - TOP) / LONG / p.long; if (s < 1) for (let i = 0; i < HARMONICS; i++) d += w[i] * Math.sin((i + 1) * Math.PI * s); } return d; };
  /** Lights that hold the string at time t, and how far each one bends it so that the string passes exactly through all of them. */
  const held = (t, live) => {
    const now = plucks.filter((p) => t <= p.t + 1e-6 && t > p.meets - 0.07); if (!now.length) return [];
    const M = now.map((p) => [...now.map((q) => kink(q, p.y)), p.x(t) - X0 - free(live, p.y)]);
    now.forEach((p, i) => { const grip = p.t < 0.1 ? 1 : smooth((t - p.meets + 0.07) / Math.min(0.1, p.t - p.meets + 0.05)); M[i][i] += 1 / Math.max(grip, 1e-4) - 1; });
    for (let i = 0; i < M.length; i++) for (let j = 0; j < M.length; j++) if (i !== j) { const k = M[j][i] / M[i][i]; for (let c = i; c <= M.length; c++) M[j][c] -= k * M[i][c]; }
    return now.map((p, i) => [p, M[i][M.length] / M[i][i]]);
  };
  const ringing = (t) => plucks.map((p) => [p, p.hits.length ? swing(p, t) : null]).filter(([, w]) => w);
  // Each pluck starts from how far its light had really bent the string.
  for (const p of plucks) if (!p.hits.length) for (const [q, far] of held(p.t, ringing(p.t)).filter(([q]) => Math.abs(q.t - p.t) < 1e-6)) {
    const start = Math.sign(far || 1) * clamp(Math.abs(far), 14, q.deep ? 72 : q.long === 1 ? 16 : 34);      // enough to see, never so much that it swings into the words
    q.hits = (q.again ?? [[0, 1]]).map(([d, k]) => [q.t + d, start * k]);
  }
  return {
    /** The string at time t, as [x, y, x, y, ...] from the top to y = foot. `still` (0 to 1) takes the ringing out. */
    line(t, foot = FOOT, still = 0) {
      const live = ringing(t), hold = held(t, live), d = new Float64Array(ROWS + 1);
      for (const [p, w] of live) for (let i = 0; i < HARMONICS; i++) { const k = w[i], s = p.sines[i]; if (Math.abs(k) > 0.01) for (let r = 0; r <= p.rows; r++) d[r] += k * s[r]; }
      const corners = hold.map(([p]) => p.y).sort((a, b) => a - b), out = []; let c = 0;
      const put = (y, v) => out.push(X0 + v * (1 - still), y);
      for (let r = 0; r <= ROWS; r++) {
        const y = TOP + r * LONG / ROWS;
        while (c < corners.length && corners[c] < y) { const q = corners[c++]; if (q < foot) put(q, free(live, q) + hold.reduce((s, [p, a]) => s + a * kink(p, q), 0)); }
        if (y > foot) { put(foot, 0); break; }
        put(y, d[r] + hold.reduce((s, [p, a]) => s + a * kink(p, y), 0));
      }
      return out;
    },
    /** How far to the right of its middle the string is at height y. */
    off(t, y) { const live = ringing(t); return free(live, y) + held(t, live).reduce((s, [p, a]) => s + a * kink(p, y), 0); },
    plucks
  };
}
