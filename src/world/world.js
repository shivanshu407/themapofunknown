import * as THREE from 'three';
import { makeTerrain, makeBackdrop, MAJOR_YEARS } from './terrain.js';
import { makeLights, makeSnow, makeTrail, makeCurrents, makeRising, pathBetween, turn } from './lights.js';
import { makeWhale } from './whale.js';
import { yearsAt, depthOf, heightAt } from './height.js';

const FOV = 40, TAN = Math.tan((FOV / 2) * Math.PI / 180);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const KEYS = ['r', 'y', 'lr', 'ly', 'fog', 'cut'];

/** u runs from 0 (the whole chart from above) through SIDE (the mountain in section) to 1 (the sea floor). */
export const SIDE = 0.19;

const TOP = -8, LOW = -62; // the shallowest and deepest places the dive looks at

export function createWorld({ canvas, labels, data, still, light, on }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  let built = false;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 1400);
  const shared = {
    uTime: { value: 0 }, uPx: { value: 1 }, uPxWorld: { value: 0.001 }, uCam: { value: cam.position }, uCut: { value: 0 }, uFog: { value: 0.002 },
    uFocus: { value: new THREE.Vector3(0, -999, 0) }, uFocusOn: { value: 0 }, uPulse: { value: 0 }
  };
  const qs = data.questions, byId = new Map(qs.map((q, i) => [q.id, Object.assign(q, { i })]));
  const backdrop = makeBackdrop(shared);
  const lights = makeLights(shared, qs);
  scene.add(backdrop, makeTerrain(shared, qs.map((q) => q.pos), light, () => { built = true; on.built?.(); }), lights,
    makeCurrents(shared, data.links.map(([a, b]) => [byId.get(a).pos, byId.get(b).pos]), light ? 7 : 14),
    makeRising(shared, qs.filter((q) => q.status === 'claimed')), makeSnow(shared, light ? 500 : 1500));
  const whale = makeWhale(shared); scene.add(whale);
  const doors = new THREE.Group(), wake = new THREE.Group();
  scene.add(doors, wake);

  /* ---------- names, as real links so they can be reached by keyboard and screen reader ---------- */
  const mk = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; e.append(...html); labels.append(e); return e; };
  const span = (cls, t) => { const s = document.createElement('span'); s.className = cls; s.textContent = t; return s; };
  const era = (q) => (q.asked.year < 0 ? `${q.asked.approx ? 'about ' : ''}${-q.asked.year} BCE` : `${q.asked.year}`);
  const marks = qs.map((q) => {
    const el = mk('a', `mark ${q.status}`, [span('mark-name', q.name), span('mark-year', era(q)), span('mark-q', q.question)]);
    el.href = `/q/${q.id}`; el.dataset.id = q.id; el.draggable = false;
    el.setAttribute('aria-label', `${q.name} ${era(q)}. ${q.question}`);
    el.addEventListener('click', (e) => { aim = null; if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (e.detail && moved >= 7) return; on.select(q.id); });
    el.addEventListener('pointerenter', () => hover(q.i)); el.addEventListener('pointerleave', () => hover(-1));
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { hover(q.i); if (!chosen && !flying) lookTo(q); } });
    el.addEventListener('blur', () => hover(-1));
    return { q, el, p: new THREE.Vector3(...q.pos), shown: false, gone: -1e9, x: 0, y: 0, w: 0, h: 0 };
  });
  const seaTags = data.seas.map((s) => {
    const el = mk('button', 'sea', [span('sea-name', s.name), span('sea-count', `${s.count} mysteries`)]);
    el.type = 'button'; el.tabIndex = -1; el.addEventListener('click', () => on.sea(s.id));
    return { s, el, p: new THREE.Vector3(Math.cos(s.mid) * 104, -50, Math.sin(s.mid) * 104), shown: false };
  });
  const shore = data.answered.map((a) => {
    const el = mk('button', 'land', [span('land-name', a.name), span('land-year', `answered ${a.answered}`)]);
    el.type = 'button'; el.tabIndex = -1; el.addEventListener('click', () => on.answered(a.id));
    return { a, el, p: new THREE.Vector3(...a.pos), shown: false };
  });
  /* Years are printed on the bold contours themselves, as depths are on a chart. */
  const rungs = MAJOR_YEARS.map((n) => { const el = mk('span', 'rung', [`${n.toLocaleString('en-GB')} years`]); el.setAttribute('aria-hidden', 'true'); return { n, y: depthOf(n), el, shown: false }; });
  const SLOTS = 512, ring = new Float32Array(SLOTS * rungs.length).fill(NaN);
  function survey(slot) { // walk outwards from the coast and note where each contour is crossed
    const a = (slot / SLOTS) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a); let k = 0, h0 = heightAt(cx * 10, cz * 10);
    for (let d = 10.5; d < 170 && k < rungs.length; d += 0.5) { const h = heightAt(cx * d, cz * d); while (k < rungs.length && h <= rungs[k].y) { ring[k * SLOTS + slot] = d - 0.5 * Math.min(1, (rungs[k].y - h) / Math.max(h0 - h, 1e-4)); k++; } h0 = h; }
    while (k < rungs.length) ring[k++ * SLOTS + slot] = 170;
  }
  function radiusOf(k, a) {
    const f = (((a / (Math.PI * 2)) % 1) + 1) % 1 * SLOTS, i = Math.floor(f) % SLOTS, j = (i + 1) % SLOTS, t = f - Math.floor(f);
    if (Number.isNaN(ring[k * SLOTS + i])) survey(i); if (Number.isNaN(ring[k * SLOTS + j])) survey(j);
    return ring[k * SLOTS + i] * (1 - t) + ring[k * SLOTS + j] * t;
  }

  /* ---------- camera ---------- */
  let W = 1, H = 1, dpr = 1, portrait = false;
  const start = data.seas[0].mid;
  const free = { u: 0, th: start, tu: 0, tth: start, vth: 0, idle: 0 };
  const c = { th: start, lth: start };                 // where the camera is now
  let chosen = null, flying = null, hovered = -1, held = true, shift = { x: 0, y: 0, tx: 0, ty: 0 };
  let carry = null;          // what is left of a flight that was interrupted, fading out
  let calmed = false;        // the visitor asked for the sea to hold still
  let bottom = null;         // the question shown at the bottom of the fall

  function pose(u, th) {
    const a = cam.aspect, wide = Math.min(1, a);
    const chart = { r: 7, y: (portrait ? 84 : 101) / (TAN * wide), lr: 0, ly: -30, fog: 0.0009, cut: 0 };
    const side = { r: Math.max(121, (portrait ? 40 : 86) / (TAN * a)), y: -15, lr: 0, ly: portrait ? -24 : -23.5, fog: 0.0036, cut: 1 };
    side.fog *= 121 / side.r;
    const v = clamp((u - 0.36) / 0.64, 0, 1), yt = lerp(TOP, LOW, v), rf = 17 - yt * 1.1;
    const dive = { r: rf + (portrait ? 56 : 43), y: yt + 8, lr: rf - 9, ly: yt - 1.5, fog: 0.0112, cut: 1 };
    const k1 = smooth(0.015, 0.16, u), k2 = smooth(0.21, 0.4, u), o = { th, lth: th };
    for (const k of KEYS) o[k] = lerp(lerp(chart[k], side[k], k1), dive[k], k2);
    o.cut = smooth(0.09, 0.15, u);
    return o;
  }
  function poseAt(q) {
    const th = Math.atan2(q.pos[2], q.pos[0]);
    return { th: th + 0.16, lth: th, r: q.r + (portrait ? 27 : 30), y: q.pos[1] + (portrait ? 7 : 8.5), lr: q.r - 1, ly: q.pos[1] + 0.6, fog: 0.0125, cut: 1 };
  }
  const uOf = (y) => clamp(0.36 + ((y - TOP) / (LOW - TOP)) * 0.64, 0.36, 1);

  function flyTo(to, ms, done) {
    const from = { ...c }, d = turn(from.th, to.th), ld = turn(from.lth, to.lth), out = Math.min(34, Math.abs(d) * 16);
    flying = { t: 0, ms, done, at(t) {
      const e = ease(t), s = Math.sin(Math.PI * e);
      c.th = from.th + d * e; c.lth = from.lth + ld * e;
      for (const k of KEYS) c[k] = lerp(from[k], to[k], e);
      c.r += out * s;
    } };
    if (still || reduced()) { flying.at(1); flying = null; done?.(); }
  }
  const less = matchMedia('(prefers-reduced-motion: reduce)'), reduced = () => less.matches;

  /** The fall: through the surface, down past every century to one of the oldest questions there is, and back out to see it whole. */
  let landing = null, nextWay = null;
  function plunge(done) {
    const s = pose(SIDE, 0), a = pose(0, 0), th0 = free.th, last = 1.95;
    const old = qs.filter((q) => q.years > 2000).map((q) => ({ q, d: turn(th0, Math.atan2(q.pos[2], q.pos[0])) })).filter((o) => o.d > 0.35 && o.d < 1.6).sort((x, y) => Math.abs(x.d - 0.9) - Math.abs(y.d - 0.9))[0];
    const q = old?.q ?? qs[0], p = poseAt(q), low = { ...p, r: p.r + 9, y: p.y + 4, ly: p.ly + 3.5 }, dl = (old?.d ?? 0.9) + 0.1;
    const keys = [
      { t: 0, ...a, th: 0, rest: 1 },
      { t: 0.21, r: 78, y: 34, lr: 26, ly: -16, fog: 0.0035, cut: 1, th: dl * 0.2 },
      { t: 0.32, r: 76, y: -4, lr: 24, ly: -13, fog: 0.0085, cut: 1, th: dl * 0.45 },
      { t: 0.56, ...low, th: dl, rest: 1 },
      { t: 0.77, ...low, r: low.r - 2.5, th: dl + 0.05, rest: 1 },
      { t: 1, ...s, th: last, rest: 1 }
    ];
    const all = ['th', ...KEYS];
    const tan = keys.map((k, i) => Object.fromEntries(all.map((n) => [n, k.rest ? 0 : (keys[i + 1][n] - keys[i - 1][n]) / (keys[i + 1].t - keys[i - 1].t)])));
    const at = (t) => {
      let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
      const A = keys[i], B = keys[i + 1], h = B.t - A.t, x = clamp((t - A.t) / h, 0, 1), x2 = x * x, x3 = x2 * x;
      for (const n of all) c[n] = (2 * x3 - 3 * x2 + 1) * A[n] + (x3 - 2 * x2 + x) * h * tan[i][n] + (-2 * x3 + 3 * x2) * B[n] + (x3 - x2) * h * tan[i + 1][n];
      c.cut = clamp(c.cut, 0, 1); c.fog = Math.max(c.fog, 0.0008); c.th += th0; c.lth = c.th;
      const now = t > 0.545 && t < 0.775 ? q : null; if (now !== bottom) { bottom = now; hovered = now ? now.i : -1; paintStates(); on.bottom?.(now); }
    };
    landing = () => {
      landing = null; if (bottom) { bottom = null; hovered = -1; paintStates(); on.bottom?.(null); }
      whale.userData.at(th0 + last + 0.55 - 0.012); free.u = free.tu = SIDE; free.th = free.tth = th0 + last; held = false; done?.();
    };
    if (still || reduced()) { at(1); landing(); return; }
    flying = { t: 0, ms: 10600, linear: true, at, done: () => landing?.() };
  }
  /** Cut the fall short: land at once, but let the camera glide there. */
  function hurry() { if (!landing) return; const l = landing; flying = null; free.u = SIDE; l(); glide(); }
  /** From wherever the camera is, ease over to where the visitor's hands have it. */
  function glide() {
    const p = pose(free.u, free.th); carry = { th: turn(p.th, c.th), lth: turn(p.lth, c.lth) };
    for (const k of KEYS) carry[k] = c[k] - p[k];
  }

  /* ---------- choosing ---------- */
  function hover(i) { if (i === hovered || bottom) return; hovered = i; canvas.style.cursor = i >= 0 ? 'pointer' : ''; paintStates(); on.hover?.(i >= 0 ? qs[i] : null); }
  function paintStates() {
    const s = lights.geometry.attributes.state;
    for (let i = 0; i < qs.length; i++) s.array[i] = chosen && chosen.i === i ? 2 : hovered === i ? 1 : 0;
    s.needsUpdate = true;
  }
  const clear = (g) => { for (const m of [...g.children]) { g.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  function choose(q) {
    chosen = q; clear(doors);
    if (q) {
      shared.uFocus.value.set(...q.pos); shared.uFocusOn.value = 1;
      q.exits.forEach((x, i) => {
        const t = makeTrail(shared, pathBetween(q.pos, byId.get(x.to).pos), { color: '#ff8abb', dash: true, width: 2 });
        t.userData = { to: x.to, wait: 0.5 + i * 0.12, path: t.userData.path }; doors.add(t);
      });
    } else shared.uFocusOn.value = 0;
    const out = new Set(q ? q.exits.map((x) => x.to) : []);
    marks.forEach((m) => { if (q && m.q === q) m.el.setAttribute('aria-current', 'true'); else m.el.removeAttribute('aria-current'); m.el.classList.toggle('exit', out.has(m.q.id)); m.w = 0; });
    paintStates();
  }
  function open(id) {
    const q = byId.get(id); if (!q) return;
    const to = poseAt(q), far = Math.abs(turn(c.th, to.th)) * 40 + Math.hypot((c.r ?? 0) - to.r, (c.y ?? 0) - to.y);
    choose(q); held = false; carry = null; landing = null; bottom = null;
    flyTo(to, clamp(900 + far * 17, 1200, 4200));
  }
  function close() {
    if (!chosen) return;
    const q = chosen; choose(null);
    free.th = free.tth = Math.atan2(q.pos[2], q.pos[0]); free.u = free.tu = uOf(q.pos[1]); free.vth = 0;
    flyTo(pose(free.u, free.th), 1100);
  }
  function lookTo(q) { free.tth = c.th + turn(c.th, Math.atan2(q.pos[2], q.pos[0])); free.tu = uOf(q.pos[1]); }
  function goto(u, th) {
    if (chosen) choose(null);
    free.u = free.tu = u; if (th !== undefined) free.th = free.tth = th; else free.th = free.tth = c.th;
    free.vth = 0; held = false; flyTo(pose(free.u, free.th), 2000);
  }
  function setWake(ids) {
    clear(wake);
    for (let i = 1; i < ids.length; i++) {
      const a = byId.get(ids[i - 1]), b = byId.get(ids[i]); if (!a || !b || a === b) continue;
      const t = makeTrail(shared, pathBetween(a.pos, b.pos), { color: '#f2dfa7', dash: false, width: 1.6, opacity: 0.75 });
      t.material.uniforms.uGrow.value = i < ids.length - 1 ? 1 : 0; t.userData = { wait: 0 }; wake.add(t);
    }
  }

  /* ---------- hands ---------- */
  // Names float over the water, so both layers listen: a drag may start on a name, and a tap on one is the link's own click.
  const fingers = new Map(); let pinch = 0, moved = 0, last = 0, aim = null;
  /** The name under a finger, counting one that slipped away a moment ago: names move with the sea, and a tap is slower than a frame. */
  const named = (x, y) => {
    const now = performance.now(), on = (m) => x > m.x - 4 && x < m.x + m.w + 4 && y > m.y - 4 && y < m.y + m.h + 4;
    return marks.find((m) => m.shown && on(m)) ?? marks.find((m) => !m.shown && now - m.gone < 400 && on(m)) ?? null;
  };
  const touchFree = () => { free.idle = 0; if (flying && !flying.linear && !chosen) { flying = null; glide(); } };
  const down = (e) => {
    if (held) { if (flying?.linear && flying.t > 0.12) hurry(); return; }
    if (e.button) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) { moved = 0; aim = e.target.closest?.('button') ? null : named(e.clientX, e.clientY); } free.vth = 0; last = e.timeStamp; touchFree(); on.touch?.();
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  };
  const move = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) { if (e.pointerType === 'mouse' && !held && e.currentTarget === canvas) hover(nearest(e.clientX, e.clientY, 22)); return; }
    const dx = e.clientX - f[0], dy = e.clientY - f[1], before = moved; fingers.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (before < 7 && moved >= 7) canvas.setPointerCapture(e.pointerId);
    if (chosen || flying) return;
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      free.tu = clamp(free.tu + (d - pinch) * 0.0016, 0, 1); pinch = d; return;
    }
    const k = 2.1 / Math.max(520, W); free.tth += dx * k; free.vth = (dx * k) / Math.max(8, e.timeStamp - last) * 1000; last = e.timeStamp;
    free.tu = clamp(free.tu - dy * 0.0011, 0, 1);
  };
  const lift = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && moved < 7 && !held && aim) {
      // A tap on a name is the link's own click. If the name has moved from under the finger no click comes, so open it here.
      const { id } = aim.q; setTimeout(() => { if (aim?.q.id === id) { aim = null; on.select(id); } }, 60);
    } else if (e.type === 'pointerup' && moved < 7 && !held && e.currentTarget === canvas) { const i = nearest(e.clientX, e.clientY, e.pointerType === 'mouse' ? 26 : 34); if (i >= 0) on.select(qs[i].id); else if (chosen) on.dismiss(); }
    if (e.timeStamp - last > 90) free.vth = 0;
  };
  for (const layer of [canvas, labels]) {
    layer.addEventListener('pointerdown', down); layer.addEventListener('pointermove', move);
    layer.addEventListener('pointerup', lift); layer.addEventListener('pointercancel', lift);
  }
  canvas.addEventListener('pointerleave', () => { if (!fingers.size) hover(-1); });
  const wheel = (e) => {
    e.preventDefault(); if (held || chosen || (flying && flying.linear)) return; touchFree(); on.touch?.();
    const unit = e.deltaMode === 1 ? 30 : 1;
    free.tu = clamp(free.tu + clamp(e.deltaY * unit, -140, 140) * 0.00042, 0, 1); free.tth -= clamp(e.deltaX * unit, -140, 140) * 0.0011;
  };
  canvas.addEventListener('wheel', wheel, { passive: false }); labels.addEventListener('wheel', wheel, { passive: false });
  function nudge(dth, du) { if (held || chosen) return; touchFree(); free.tth += dth; free.tu = clamp(free.tu + du, 0, 1); }

  /* ---------- drawing ---------- */
  const v = new THREE.Vector3(), inv = new THREE.Matrix4();
  function nearest(x, y, reach) {
    let best = -1, bd = reach;
    marks.forEach((m, i) => { if (!m.lit) return; const d = Math.hypot(m.sx - x, m.sy - y); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  let stale = true, sharp = 1, slow = 16, frames = 0, trial = null, settled = false; // sharp shrinks the picture's resolution where the machine cannot keep up
  function resize() {
    stale = false; W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; portrait = W / H < 0.8;
    dpr = Math.min(devicePixelRatio || 1, light ? 1.5 : 2) * sharp; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); shared.uPx.value = dpr * (H < 600 ? 0.85 : 1); shared.uPxWorld.value = (2 * TAN) / H;
    marks.forEach((m) => { m.w = 0; }); rungs.forEach((m) => { m.w = 0; }); seaTags.forEach((m) => { m.w = 0; }); shore.forEach((m) => { m.w = 0; });
  }
  const place = (m, x, y, show) => {
    if (show !== m.shown) { m.shown = show; m.el.classList.toggle('on', show); if (!show) m.gone = performance.now(); }
    if (show) { m.x = x; m.y = y; m.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; }
  };
  /** Is there ground between this light and the camera? A few lights are looked at per frame, by walking towards the camera. */
  function hidden(p) {
    const e = cam.position, d = e.distanceTo(p), far = Math.min(d - 4, 60);
    for (let s = 2.5; s < far; s *= 1.32) { const t = s / d; if (heightAt(p.x + (e.x - p.x) * t, p.z + (e.z - p.z) * t) > p.y + (e.y - p.y) * t + 0.25) return true; }
    return false;
  }
  let turnTo = 0, reserved = null;
  const taken = [];
  const fits = (x, y, w, h) => { for (const b of taken) if (x < b[0] + b[2] && b[0] < x + w && y < b[1] + b[3] && b[1] < y + h) return false; return true; };
  function project(p) { v.copy(p).project(cam); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z]; }
  function updateLabels() {
    const mute = bottom || (held && !(flying?.linear && c.cut > 0.95 && c.y < 0));
    taken.length = 0; if (reserved) taken.push(reserved); if (title && c.cut > 0.5 && !chosen) taken.push(title);
    const chart = c.cut < 0.5 && c.y > 60, edge = chart || (chosen && portrait) ? 4 : portrait ? 48 : 66, exits = chosen ? new Map(chosen.exits.map((x) => [x.to, 1])) : null;
    const keep = shift.tx > 0 ? W - shift.tx * 2 : W, low = shift.ty > 0 ? H - shift.ty * 2 - 20 : chosen ? H : H - (portrait ? 128 : 92);
    for (let i = 0; i < (still ? marks.length : 7); i++) { const m = marks[turnTo++ % marks.length]; m.behind = !chart && m.q !== chosen && hidden(m.p); }
    for (const s of seaTags) {
      const [x, y, z] = project(s.p); if (!s.w) { s.w = s.el.offsetWidth; s.h = s.el.offsetHeight; }
      const show = chart && !chosen && z < 1 && !mute, sx = clamp(x - s.w / 2, 8, W - s.w - 8), sy = clamp(y - s.h / 2, 62, H - s.h - (portrait ? 130 : 96));
      place(s, sx, sy, show); if (show) taken.push([sx - 4, sy - 4, s.w + 8, s.h + 8]);
    }
    if (tagY > 0) taken.push([0, tagY - 18, portrait ? 92 : 112, 36]);
    updateRungs(chart, keep, low, !held || (!!flying?.linear && !chart));
    for (const m of marks) {
      const [x, y, z] = project(m.p); m.sx = x; m.sy = y;
      const pr = Math.hypot(m.p.x, m.p.z), facing = (m.p.x * (cam.position.x - m.p.x * 0.6) + m.p.z * (cam.position.z - m.p.z * 0.6)) / (pr * Math.hypot(cam.position.x - m.p.x * 0.6, cam.position.z - m.p.z * 0.6));
      const dist = cam.position.distanceTo(m.p);
      m.lit = z < 1 && x > 0 && x < W && y > 0 && y < H && (chart || facing > 0.02) && !m.behind;
      const far = c.fog > 0.008 && dist > (chosen ? 78 : 96);
      m.rank = m.q === chosen ? 1e6 : hovered === m.q.i ? 1e5 : exits ? (exits.has(m.q.id) ? 1e4 - dist : -1) : far ? -1 : 1000 - dist + (m.q.status === 'claimed' ? 30 : 0) + Math.min(40, m.q.exits.length * 3) + Math.min(60, m.q.years / 40);
      if (m === asking && m.rank > 0) m.rank += 5e4;
      if (exits && !exits.has(m.q.id) && m.q !== chosen && hovered !== m.q.i) m.rank = -1;
    }
    for (const m of marks) if (!m.w) { m.w = m.el.offsetWidth; m.h = m.el.offsetHeight; const e = m.el.lastElementChild; m.qw = e.offsetWidth; m.qh = e.offsetHeight; m.el.style.setProperty('--ask', `${m.qh}px`); }
    const ways = chosen ? new Map(doors.children.map((t) => [t.userData.to, t.userData.path])) : null;
    for (const m of [...marks].sort((a, b) => b.rank - a.rank)) {
      let ok = m.lit && m.rank > 0, x = 0, y = 0, side = true;
      if (!mute && ways?.has(m.q.id) && !(ok && m.sx < keep && m.sy < low - 14)) { signpost(m, ways.get(m.q.id), edge, keep, low); continue; }
      if (ok) {
        // Outwards on the chart, else to the right. The other side is used where that covers fewer lights.
        const first = chart ? m.sx > W / 2 : m.sx + 14 + m.w < keep - 6; let least = 99; ok = false; y = m.sy - m.h / 2;
        for (const right of chart ? [first] : [first, !first]) {
          const X = right ? m.sx + 13 : m.sx - 13 - m.w;
          if (!(X > edge && X + m.w < Math.min(W, keep) - 4 && y > (portrait ? 50 : 54) && y + m.h < low - 4 && m.sx < keep && fits(X - 4, y - 1, m.w + 8, m.h + 2))) { if (least === 99 && right === first) x = X; continue; }
          let n = right === first ? 0 : 0.5; for (const o of marks) if (o !== m && o.lit && o.sx > X - 5 && o.sx < X + m.w + 5 && Math.abs(o.sy - m.sy) < 15) n++;
          if (n < least) { least = n; x = X; ok = true; side = right; }
        }
        const asks = !chosen && (hovered === m.q.i || asking === m);
        if (ok || m.rank >= 1e5) taken.push([x - 4, y - 1, m.w + 8, m.h + 2], [m.sx - 9, m.sy - 9, 18, 18]);
        if (m.rank >= 1e5) ok = true;
        if (asks) {
          // The question hangs under the name, pushed sideways where it would run off the picture.
          const from = side ? x + 2 : x + m.w - 2 - m.qw, to = clamp(from, 10, Math.max(10, Math.min(W, keep) - 10 - m.qw));
          m.el.style.setProperty('--slide', `${(to - from).toFixed(0)}px`); taken.push([to - 6, y + m.h, m.qw + 8, m.qh + 6]);
        }
        m.el.classList.toggle('left', !side);
      }
      place(m, x, y, ok && !mute); m.el.classList.toggle('asking', ok && !mute && !chosen && (hovered === m.q.i || asking === m));
    }
    const land = !quietShore && !chart && c.lr < 8 && c.cut > 0.9 && !chosen && !held && !flying?.linear;
    for (const a of shore) {
      const [x, y, z] = project(a.p); if (!a.w) { a.w = a.el.offsetWidth; a.h = a.el.offsetHeight; }
      const facing = a.p.x * cam.position.x + a.p.z * cam.position.z > 0; a.sx = x;
      a.want = land && z < 1 && facing && x > 0 && x < W;
    }
    const flags = shore.filter((a) => { if (!a.want) place(a, 0, 0, false); return a.want; }).sort((p, q) => q.sx - p.sx);
    if (flags.length) {
      // Flags stand on poles above the island. Taken from right to left, each goes one level above any whose pole its name would cross.
      const peak = project(v.set(0, 12.5, 0).clone())[1], up = [];
      for (const a of flags) {
        const k = up.reduce((n, b) => (b.sx < a.sx + a.w + 10 ? Math.max(n, b.k + 1) : n), 0), foot = project(a.p)[1], y = peak - 8 - a.h - k * (a.h + 7);
        if (y < (portrait ? 56 : 62) || a.sx < (title ? title[0] + title[2] : 4) || a.sx + a.w > W - 4) { place(a, 0, 0, false); continue; }
        a.k = k; up.push(a); a.el.style.setProperty('--pole', `${Math.max(0, foot - y - a.h).toFixed(0)}px`); place(a, a.sx, y, true);
      }
    }
  }

  /** The way to a mystery that is out of sight: its name, where its trail leaves the picture. */
  function signpost(m, path, x0, x1, y1) {
    const y0 = portrait ? 14 : 58; let at = null;
    for (const p of path) { const [x, y, z] = project(p); if (z >= 1 || x < x0 || x > x1 || y < y0 || y > y1) { at ??= [x, y]; break; } at = [x, y]; }
    if (at) {
      const x = clamp(at[0] - m.w / 2, x0, x1 - m.w - 8), y = clamp(at[1] - m.h / 2, y0, y1 - m.h - 6);
      for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        const Y = y + k * (m.h + 3); if (Y < y0 || Y + m.h > y1 - 4 || !fits(x - 4, Y - 1, m.w + 8, m.h + 2)) continue;
        taken.push([x - 4, Y - 1, m.w + 8, m.h + 2]); m.el.classList.remove('asking', 'left'); place(m, x, Y, true); return;
      }
    }
    place(m, 0, 0, false);
  }
  /** Finds where each bold contour meets the left of the picture (on the chart, a line straight up from the island) and prints its year there. */
  function updateRungs(chart, keep, low, show) {
    const cr = Math.hypot(cam.position.x, cam.position.z);
    rungs.forEach((g, k) => {
      if (!g.w) { g.w = g.el.offsetWidth; g.h = g.el.offsetHeight; }
      const want = (portrait ? 8 : 20) + g.w / 2, spot = (a) => { const d = radiusOf(k, a); return project(v.set(Math.cos(a) * d, g.y, Math.sin(a) * d).clone()); };
      let s;
      if (chart) s = spot(c.th + Math.PI);
      else {
        let lo = 0, hi = clamp(Math.acos(Math.min(1, radiusOf(k, c.th + 0.6) / cr)) - 0.16, 0, 1.4); s = spot(c.th + hi);
        if (s[2] >= 1 || s[0] < want) { for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; s = spot(c.th + mid); if (s[2] >= 1 || s[0] < want) hi = mid; else lo = mid; } }
      }
      g.sy = s[2] < 1 ? s[1] : NaN; const x = s[0] - g.w / 2, y = s[1] - g.h / 2;
      const ok = show && s[2] < 1 && x > 2 && x + g.w < keep && y > (portrait ? 48 : 54) && y + g.h < low && fits(x, y, g.w, g.h);
      if (ok) taken.push([x - 3, y - 1, g.w + 6, g.h + 2]); place(g, x, y, ok);
    });
  }
  /** The year of the ground seen at a given height on the left of the picture, read off between the two nearest contours. */
  function yearsSeen(sy) {
    let a = { sy: project(v.set(0, 0, 0).clone())[1], y: 0 };
    for (const g of rungs) { if (Number.isNaN(g.sy)) continue; if (g.sy >= sy && g.sy > a.sy) return yearsAt(lerp(a.y, g.y, clamp((sy - a.sy) / (g.sy - a.sy), 0, 1))); if (g.sy > a.sy) a = g; }
    return a.y ? Math.min(3000, yearsAt(a.y - (sy - a.sy) * 0.04)) : yearsAt(c.ly);
  }
  /** When nobody is touching anything, one light at a time asks its question. */
  let asking = null, askFor = 3, quietShore = false, title = null, tagY = 0;
  function wonder(dt) {
    if (chosen || flying || held || hovered >= 0 || c.cut < 0.5 || (free.idle < 2.5 && asking)) { if (free.idle < 2.5) { asking = null; askFor = 2.5; } return; }
    if ((askFor -= dt) > 0) return; askFor = 5.5;
    const ready = marks.filter((m) => m.shown && m !== asking && m.sx > W * 0.12 && m.sx < W * 0.8 && m.sy < H * 0.72); asking = ready.length ? ready[Math.floor((time * 7.3) % ready.length)] : null;
  }

  let time = 0, before = 0, raf = 0, running = false;
  function step(dt) {
    if (stale) resize();
    const calm = calmed || reduced(); if (!calm) time += dt; whale.userData.swim(calm ? 0 : dt, time); wonder(dt); shared.uTime.value = time; shared.uPulse.value = (time * 0.42) % 1;
    if (flying) {
      flying.t = Math.min(1, flying.t + (dt * 1000) / flying.ms);
      const f = flying; f.at(f.t); if (f.t >= 1) { flying = null; f.done?.(); }
    } else if (chosen) {
      const p = poseAt(chosen), k = 1 - Math.exp(-dt * 3); c.th += turn(c.th, p.th + Math.sin(time * 0.16) * 0.05) * k; c.y += (p.y + Math.sin(time * 0.21) * 0.5 - c.y) * k; c.lth += turn(c.lth, p.lth) * k;
    } else {
      free.idle += dt;
      if (!fingers.size) { free.tth += free.vth * dt; free.vth *= Math.exp(-dt * 3.2); if (free.idle > 5 && free.tu < 0.3 && !held && !calm && hovered < 0 && !labels.contains(document.activeElement)) free.tth += dt * 0.035; }
      const k = still || reduced() ? 1 : 1 - Math.exp(-dt * 6.5);
      free.u += (free.tu - free.u) * k; free.th += (free.tth - free.th) * k; Object.assign(c, pose(free.u, free.th));
      if (carry) { const f = Math.exp(-dt * 3.2); let left = 0; for (const n in carry) { carry[n] *= f; c[n] += carry[n]; left += Math.abs(carry[n]); } if (left < 0.02) carry = null; }
    }
    const ks = still ? 1 : 1 - Math.exp(-dt * 5); shift.x += (shift.tx - shift.x) * ks; shift.y += (shift.ty - shift.y) * ks;
    cam.position.set(Math.cos(c.th) * c.r, c.y, Math.sin(c.th) * c.r);
    cam.lookAt(Math.cos(c.lth) * c.lr, c.ly, Math.sin(c.lth) * c.lr);
    if (Math.abs(shift.x) > 0.2 || Math.abs(shift.y) > 0.2) cam.setViewOffset(W, H, shift.x, shift.y, W, H); else if (cam.view?.enabled) cam.clearViewOffset();
    cam.updateMatrixWorld();
    shared.uCut.value = c.cut; shared.uFog.value = c.fog;
    backdrop.material.uniforms.uInv.value.copy(inv.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse));
    const L = Math.hypot(cam.position.x, cam.position.z) || 1; backdrop.material.uniforms.uFwd.value.set(-cam.position.x / L, 0, -cam.position.z / L);
    for (const g of [doors, wake]) for (const t of g.children) {
      if (t.userData.wait > 0) t.userData.wait -= still ? 9 : dt; else { const u = t.material.uniforms.uGrow; u.value = still ? 1 : Math.min(1, u.value + dt * 0.85); }
    }
    updateLabels();
    // The pink tag reads the depth of the ground beside it, or of the light being read about.
    const m = chosen && marks[chosen.i], side = !chosen && !flying && Math.abs(free.u - SIDE) < 0.12, chart = c.cut < 0.5;
    tagY = side || chart || bottom ? 0 : m ? clamp(m.sy, 80, H - 60) : H * 0.5;
    on.view?.({ tag: tagY, years: m ? chosen.years : yearsSeen(H * 0.5), u: free.u, y: c.ly, sky: project(v.set(0, 0, 0).clone())[1], th: c.th, chart, side, chosen, flying: !!flying });
    renderer.render(scene, cam);
  }
  const loop = (t) => {
    raf = requestAnimationFrame(loop); const ms = t - before || 16; before = t;
    if (ms < 400) slow += (ms - slow) * 0.06;
    if (++frames > 60 && !settled) {
      frames = 0;
      if (trial && slow > trial.slow * 0.9) { sharp = trial.sharp; stale = true; settled = true; } // fewer pixels did not help, so something else sets the pace
      else if (slow > 24 && dpr > 0.8) { trial = { slow, sharp }; sharp *= 0.8; stale = true; } else trial = null;
    }
    step(Math.min(0.05, ms / 1000));
  };
  function run(v) { if (still || v === running) return; running = v; if (v) { before = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf); }
  document.addEventListener('visibilitychange', () => run(!document.hidden));
  // Resizing empties the canvas, so it waits for the next frame, which fills it again.
  const restyle = () => { stale = true; if (still && built) step(0); };
  addEventListener('resize', restyle); new ResizeObserver(() => { if (canvas.clientWidth !== W || canvas.clientHeight !== H) restyle(); }).observe(canvas); resize();
  document.fonts?.ready.then(restyle);

  return {
    open, close, plunge, hurry, goto, nudge, setWake, step, scene, renderer,
    start: () => run(true), get built() { return built; }, hold: (h) => { held = h; }, get chosen() { return chosen; }, get angle() { return c.th; },
    /** Light up one trail out of the open mystery. The one marked `next` is what the others fall back to. */
    hot(id, next) { if (next) nextWay = id; for (const t of doors.children) t.material.uniforms.uHot.value = t.userData.to === (id ?? nextWay) ? 1 : 0; if (!next) hover(id ? byId.get(id).i : -1); },
    /** Hold the sea still, or let it move again. */
    calm(yes) { calmed = yes; },
    /** Leave room for the title: [x, y, width, height] or null. On a phone the island's flags wait until it has gone. */
    title(r) { title = r; quietShore = !!r && portrait; },
    /** The mark of one mystery, to give the keyboard back to. */
    mark(id) { const m = byId.has(id) && marks[byId.get(id).i]; return m?.shown ? m.el : null; },
    /** The picture as it is now. The canvas must be read at once, before the browser clears it. */
    photo() { step(0); return canvas; },
    /** Keep names out of a rectangle: [x, y, width, height], or null. */
    reserve(r) { reserved = r; },
    panel(x, y) { shift.tx = x; shift.ty = y; if (still) { shift.x = x; shift.y = y; } },
    /** A formal portrait of one mystery, for its share picture. */
    portrait(q) { chosen = null; clear(doors); clear(wake); held = false; flying = null; choose(q); const p = poseAt(q); Object.assign(c, p, { r: p.r + 9, y: p.y + 3 }); flying = { t: 0, ms: 1e9, at() {} }; },
    jump(u, th) { choose(null); held = false; flying = null; free.u = free.tu = u; if (th !== undefined) free.th = free.tth = th; Object.assign(c, pose(u, free.th)); }
  };
}
