// Small helpers for pages filmed by canvas.cjs.   import { ... } from '/videos/kit/kit.js'
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
/** 0 before a, 1 after b, eased between. */
export const ramp = (t, a, b, ease = smooth) => ease(clamp((t - a) / (b - a)));
/** Random numbers that are the same on every run and in every piece. */
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

/** Loads Alegreya Sans in the weights asked for, and Alegreya. Wait for it in window.ready. */
export async function fonts(...weights) {
  const add = async (family, url, d) => document.fonts.add(await new FontFace(family, `url(${url})`, d).load());
  await Promise.all([
    ...weights.map((w) => add('Alegreya Sans', `/node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-${w}-normal.woff2`, { weight: String(w) })),
    add('Alegreya', '/node_modules/@fontsource-variable/alegreya/files/alegreya-latin-wght-normal.woff2', { weight: '400 900' })
  ]);
}

/** Frames made by film.cjs into a scratch folder:  const sea = frames('/assets/sea', 180);  x.drawImage(await sea(i), 0, 0, 1080, 1920) */
export function frames(dir, count) {
  const kept = new Map();
  return async (i) => {
    i = clamp(Math.round(i), 0, count - 1);
    if (!kept.has(i)) {
      const r = await fetch(`${dir}/${String(i).padStart(5, '0')}.jpg`); if (!r.ok) throw new Error(`no frame ${i} in ${dir}`);
      kept.set(i, await createImageBitmap(await r.blob()));
      if (kept.size > 4) { const old = kept.keys().next().value; kept.get(old).close(); kept.delete(old); }
    }
    return kept.get(i);
  };
}

/** The caption for time t from [[from, to, 'line one', 'line two'], ...], or undefined. */
export const said = (list, t) => list.find(([a, b]) => t >= a - 1e-6 && t < b - 1e-6)?.slice(2);

/** Lines of type. o: { x, y (first baseline), size, lead, weight, family, fill, line (outline colour), width (of outline), glow: [colour, blur], align } */
export function type(c, lines, o) {
  if (!lines) return;
  c.save();
  c.font = `${o.weight ?? 500} ${o.size ?? 64}px "${o.family ?? 'Alegreya Sans'}"`; c.textAlign = o.align ?? 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  lines.forEach((s, i) => {
    const y = o.y + i * (o.lead ?? (o.size ?? 64) * 1.125);
    if (o.glow) { c.shadowColor = o.glow[0]; c.shadowBlur = o.glow[1]; }
    if (o.line) { c.strokeStyle = o.line; c.lineWidth = o.width ?? 14; c.strokeText(s, o.x, y); }
    c.fillStyle = o.fill ?? '#fff'; c.fillText(s, o.x, y);
  });
  c.restore();
}
