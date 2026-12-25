// Lengths along a drawn line, shared by the page and the cue list.
/** A line cut into even steps, with how far along each point is. Kept, because the same loops are drawn on hundreds of frames. */
const kept = new WeakMap();
export function measure(pts, closed = false) {
  let m = kept.get(pts); if (m) return m;
  const q = closed ? [...pts, pts[0]] : pts, at = [0]; for (let i = 1; i < q.length; i++) at.push(at[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  m = { q, at, len: at[at.length - 1] }; kept.set(pts, m); return m;
}
/** The point at length s along a measured line. */
export function along(m, s) {
  if (s <= 0) return m.q[0]; if (s >= m.len) return m.q[m.q.length - 1];
  let a = 0, b = m.at.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (m.at[c] <= s) a = c; else b = c; }
  const f = (s - m.at[a]) / (m.at[b] - m.at[a] || 1); return [m.q[a][0] + (m.q[b][0] - m.q[a][0]) * f, m.q[a][1] + (m.q[b][1] - m.q[a][1]) * f];
}
