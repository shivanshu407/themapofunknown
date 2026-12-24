// The opening: draw a loop, see the square inside it, meet the edge of what is known, fall through.
import '../widgets/experiments.js';
import { keepLoop } from './keepsake.js';

const find = window.MOTU.experiments['inscribed-square'].core.find;
const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function runIntro({ onFall, onSkip, photo }) {
  const root = $('intro'), cv = $('sheet'), g = cv.getContext('2d'), words = $('intro-words'), say = $('intro-say'), foot = $('intro-foot'), next = $('intro-next');
  const css = getComputedStyle(document.documentElement), C = (n) => css.getPropertyValue(n).trim();
  const paper = C('--sheet'), ink = C('--ink'), pink = C('--magenta'), rule = C('--rule');
  let W, H, D, pts = [], state = 'wait', square = null, snap = 0, hole = 0, id = null, raf = 0, alive = true, timers = [], ghost = 0, loops = 0;
  root.hidden = false; next.hidden = true; foot.hidden = false; say.textContent = ''; words.className = '';

  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const quiet = () => { timers.forEach(clearTimeout); timers = []; };
  function fit() {
    const w = W, h = H; W = innerWidth; H = innerHeight;
    if (pts.length && (w !== W || h !== H)) { // the phone was turned: bring the drawing along
      const s = Math.min(W, H) / Math.min(w, h), to = ([x, y]) => [W / 2 + (x - w / 2) * s, H * 0.45 + (y - h * 0.45) * s]; pts = pts.map(to); square = square?.map(to) ?? null;
    }
    D = Math.min(devicePixelRatio || 1, 2); cv.width = W * D; cv.height = H * D; paint();
  }
  const centre = () => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);

  function paint() {
    g.setTransform(D, 0, 0, D, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = paper; g.fillRect(0, 0, W, H);
    g.lineJoin = g.lineCap = 'round';
    if (state === 'wait') {
      // A faint invitation that draws itself, over and over.
      const R = Math.min(W, H) * 0.36, n = 160, k = Math.min(1, ghost) * n; g.strokeStyle = rule; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= k; i++) { const a = -1.9 + (i / n) * 6.283, r = R * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)); g.lineTo(W / 2 + Math.cos(a) * r * 1.12, H * 0.47 + Math.sin(a) * r); }
      g.globalAlpha = ghost > 1.5 ? Math.max(0, 1 - (ghost - 1.5) * 1.6) : 1; g.stroke(); g.globalAlpha = 1;
    }
    if (pts.length < 2) return;
    if (hole > 0) {
      const [cx, cy] = centre(), s = 1 + hole ** 3 * 38;
      g.save(); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy); g.beginPath(); pts.forEach((p) => g.lineTo(p[0], p[1])); g.closePath();
      g.globalCompositeOperation = 'destination-out'; g.fill();
      g.globalCompositeOperation = 'source-over'; g.strokeStyle = ink; g.lineWidth = 3 / s + 1.5 / Math.sqrt(s); g.stroke(); g.restore();
      return;
    }
    g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); pts.forEach((p) => g.lineTo(p[0], p[1])); if (state !== 'draw') g.closePath(); g.stroke();
    if (state === 'draw') { const [x, y] = pts[0]; g.beginPath(); g.arc(x, y, 9, 0, 7); g.strokeStyle = pink; g.lineWidth = 1.5; g.stroke(); }
    if (square) {
      const m = square.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]), k = 1 - (1 - snap) ** 3, turn = (1 - k) * 1.4, zoom = 1 + (1 - k) * 0.7;
      const q = square.map(([x, y]) => { const a = x - m[0], b = y - m[1], c = Math.cos(turn), s = Math.sin(turn); return [m[0] + (a * c - b * s) * zoom, m[1] + (a * s + b * c) * zoom]; });
      g.globalAlpha = k; g.strokeStyle = pink; g.lineWidth = 2.5; g.beginPath(); q.forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); g.stroke();
      g.fillStyle = pink; q.forEach((p) => { g.beginPath(); g.arc(p[0], p[1], 6, 0, 7); g.fill(); }); g.globalAlpha = 1;
    }
  }
  let before = performance.now();
  function tick(t) {
    if (!alive) return; raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (t - before) / 1000); before = t;
    if (state === 'wait') { ghost += dt * 0.42; if (ghost > 2.3) ghost = 0; if (reduced()) ghost = 1; }
    if (state === 'found' && snap < 1) snap = reduced() ? 1 : Math.min(1, snap + dt * 1.7);
    if (state === 'fall') { hole = Math.min(1, hole + dt / 2.1); if (hole >= 1) return finish(); }
    if (state !== 'still') paint();
    if (state === 'found' && snap >= 1) state = 'still';
  }

  function begin(e) {
    if (state === 'fall' || !e.isPrimary) return; e.preventDefault(); quiet(); id = e.pointerId; cv.setPointerCapture(id);
    pts = [[e.clientX, e.clientY]]; square = null; snap = 0; state = 'draw'; say.textContent = ''; words.classList.add('gone'); next.hidden = true; foot.hidden = false;
  }
  function move(e) {
    if (state !== 'draw' || e.pointerId !== id) return;
    for (const c of e.getCoalescedEvents?.() ?? [e]) { const l = pts[pts.length - 1]; if (Math.hypot(c.clientX - l[0], c.clientY - l[1]) > 2.5) pts.push([c.clientX, c.clientY]); }
  }
  function end(e) { if (state === 'draw' && e.pointerId === id) close(); }
  function box() { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return [Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)]; }
  function close() {
    const [w, h] = pts.length > 8 ? box() : [0, 0];
    if (Math.min(w, h) < 50) { state = 'wait'; ghost = 0; pts = []; words.classList.remove('gone'); say.textContent = 'A little bigger. Go right round and come back to where you started.'; return; }
    let found = [];
    try { found = find(pts); } catch { /* an odd loop: ask for another */ }
    loops++;
    if (!found.length) { state = 'still'; paint(); say.textContent = 'That one was too sharp for the square-finder. Try a rounder loop.'; next.hidden = false; $('intro-keep').hidden = true; foot.hidden = true; return; }
    square = found[0].corners ?? found[0].q ?? found[0].points; state = 'found'; snap = 0; foot.hidden = true;
    say.textContent = 'There is a square hiding in it. All four corners touch your line.';
    $('intro-keep').hidden = false;
    later(() => { next.hidden = false; $('intro-fall').focus({ preventScroll: true }); }, reduced() ? 0 : 1100);
    later(() => { say.textContent = 'Every loop a hand can draw has one. For loops that crinkle for ever, nobody has known since 1911.'; }, 3400);
    later(() => { say.textContent = 'You have reached the edge of what is known. It is closer than people think.'; }, 8200);
  }
  function auto() {
    quiet(); const R = Math.min(W, H) * 0.32, a = Math.random() * 6, n = 170; words.classList.add('gone'); square = null; snap = 0; next.hidden = true; foot.hidden = false; say.textContent = '';
    const all = Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, r = R * (1 + 0.16 * Math.sin(2 * t + a) + 0.13 * Math.sin(3 * t + a * 2) + 0.07 * Math.sin(5 * t + a * 3)); return [W / 2 + Math.cos(t) * r, H * 0.45 + Math.sin(t) * r]; });
    state = 'draw'; id = -1; pts = [all[0]]; let i = 1;
    const go = () => { if (id !== -1) return; pts.push(...all.slice(i, i + 4)); i += 4; if (i < n) later(go, 16); else close(); }; reduced() ? (pts = all, close()) : go();
  }
  function fall() { if (state === 'fall') return; quiet(); say.textContent = ''; next.hidden = true; foot.hidden = true; state = 'fall'; hole = reduced() ? 1 : 0.001; root.classList.add('falling'); onFall(); if (reduced()) finish(); }
  function finish() { alive = false; cancelAnimationFrame(raf); quiet(); off.forEach((f) => f()); root.hidden = true; root.classList.remove('falling'); }

  const off = [];
  const listen = (t, n, f, o) => { t.addEventListener(n, f, o); off.push(() => t.removeEventListener(n, f, o)); };
  listen(cv, 'pointerdown', begin); listen(cv, 'pointermove', move); listen(cv, 'pointerup', end); listen(cv, 'pointercancel', end); listen(window, 'resize', fit);
  listen($('intro-auto'), 'click', auto); listen($('intro-fall'), 'click', fall);
  listen($('intro-again'), 'click', () => { quiet(); pts = []; square = null; state = 'wait'; ghost = 0; say.textContent = loops < 2 ? 'Make it nastier this time. Spikes, squiggles, anything.' : 'Nastier still.'; next.hidden = true; foot.hidden = false; });
  listen($('intro-keep'), 'click', () => keepLoop({ pts, square, sea: photo, button: $('intro-keep') }));
  listen($('intro-skip'), 'click', () => { finish(); onSkip(); });
  fit(); raf = requestAnimationFrame(tick);
  return { finish };
}
