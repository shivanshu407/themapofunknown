import './styles/fonts.css';
import './styles/base.css';
import './styles/map.css';
import './styles/entry.css';
import './widgets/experiments.css';
import './widgets/theories.css';
import './widgets/theories-widget.js';
import data from './generated/map.json';
import { articleHTML, era } from './article.js';
import { depthOf, FLOOR } from './world/height.js';
import { createWorld, SIDE } from './world/world.js';
import { runIntro } from './ui/intro.js';
import { makeSheet } from './ui/sheet.js';
import { toggleSound, setDepth, ping } from './ui/sound.js';

const $ = (id) => document.getElementById(id);
const memory = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`motu.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`motu.${k}`, JSON.stringify(v)); } catch { /* private mode: forget */ } }
};
window.MOTU.data = data;
data.questions.forEach((q) => { q.years = new Date().getFullYear() - q.asked.year; });
const byId = new Map(data.questions.map((q) => [q.id, q]));
const HANDS = new Set(Object.keys(window.MOTU.experiments));
const params = new URLSearchParams(location.search);
const still = params.has('still');
const light = params.has('light') || (navigator.deviceMemory && navigator.deviceMemory <= 4) || matchMedia('(pointer: coarse)').matches;
const phone = () => innerWidth < 760;

let trail = memory.get('trail', []).filter((id) => byId.has(id)), panel = null, current = null, world, sheet, view = {};

/* ---------- the map ---------- */
try {
  world = createWorld({ canvas: $('sea'), labels: $('labels'), data, still, light, on: {
    select: (id) => go(id), dismiss: () => leave(), sea: (id) => toSea(data.seas.findIndex((s) => s.id === id)), answered: (id) => sheet.show('answered', id),
    touch: () => { hint(''); welcome(false); }, view: onView, bottom: (q) => deepest(q), hover: (q) => { if (q) ping(-q.pos[1] / 60); }
  } });
} catch (e) {
  // No 3D on this machine: the index and the pages still hold everything.
  console.warn('3D is not available', e); document.body.classList.add('flat');
}
sheet = makeSheet({ data, hands: HANDS, open: (id) => go(id), replay: () => { leave(); intro(); }, calm: () => setCalm(!memory.get('calm', false)), isCalm: () => memory.get('calm', false), hasMap: !!world });

/* ---------- what the camera sees ---------- */
const GTOP = depthOf(0), gy = (y) => Math.min(1, Math.max(0, (y - GTOP) / (FLOOR - GTOP))), depth = $('depth');
const near = (y) => (y < 100 ? Math.round(y) : y < 1000 ? Math.round(y / 5) * 5 : Math.round(y / 50) * 50).toLocaleString('en-GB');
let shownSea = -1, tick = 0;
function onView(v) {
  view = v; const b = document.body.classList; b.toggle('is-chart', v.chart); b.toggle('is-deep', !v.chart && v.sky < 46); b.toggle('is-side', v.side);
  depth.classList.toggle('on', v.tag > 0 && v.sky < v.tag - 24);
  if (v.tag > 0) { depth.style.transform = `translateY(${v.tag.toFixed(1)}px)`; if (v.chosen || tick % 3 === 0) depth.textContent = v.chosen ? `${v.years.toLocaleString('en-GB')} ${v.years === 1 ? 'year' : 'years'}` : `${near(v.years)} years`; }
  tick++;
  const T = Math.PI * 2, a = ((v.th % T) + T) % T, i = data.seas.findIndex((s) => a >= s.from && a < s.to);
  if (i !== shownSea && i >= 0) { shownSea = i; $('sea-name').textContent = data.seas[i].name; $('sea-line').textContent = data.seas[i].line; }
  const label = v.chart ? (phone() ? 'Dive' : 'Go under water') : phone() ? 'Whole map' : 'See the whole map'; if ($('view').textContent !== label) $('view').textContent = label;
  if (tick % 20 === 0) setDepth(gy(v.y));
}
function deepest(q) {
  const box = $('deepest'); box.classList.toggle('on', !!q); if (!q) return;
  box.replaceChildren(Object.assign(document.createElement('span'), { textContent: q.question }), Object.assign(document.createElement('b'), { textContent: `${q.years.toLocaleString('en-GB')} years. Nobody knows.` }));
}
const setCalm = (on) => { memory.set('calm', on); world?.calm(on); };
const toSea = (i) => { const s = data.seas[(i + data.seas.length) % data.seas.length]; world.goto(view.chart || view.side ? SIDE : Math.max(SIDE, view.u ?? SIDE), s.mid); };
$('sea-prev').addEventListener('click', () => toSea(shownSea - 1));
$('sea-next').addEventListener('click', () => toSea(shownSea + 1));
$('view').addEventListener('click', () => { hint(''); welcome(false); world.goto(view.chart ? SIDE : 0); });
$('sound').addEventListener('click', () => { const on = toggleSound(); $('sound').setAttribute('aria-pressed', String(on)); if (on) ping(0.3); });
$('drift').addEventListener('click', () => {
  const fresh = data.questions.filter((q) => !trail.includes(q.id) && q !== world?.chosen), pool = fresh.length ? fresh : data.questions;
  go(pool[Math.floor(Math.random() * pool.length)].id);
});
let hintTimer; const hint = (t, ms = 9000) => { clearTimeout(hintTimer); $('hint').textContent = t; $('hint').classList.toggle('on', !!t); const r = t && $('hint').getBoundingClientRect(); world?.reserve(r ? [r.x - 8, r.y - 4, r.width + 16, r.height + 8] : null); if (t) hintTimer = setTimeout(() => hint(''), ms); };

/* ---------- one mystery ---------- */
function layPanel() {
  if (!world) return; const p = $('panel');
  if (p.hidden) world.panel(0, 0);
  else if (phone()) world.panel(0, innerHeight * 0.31 - 10); // a phone's panel covers the lower 62%
  else world.panel(p.offsetWidth / 2, 0);
}
/** While something covers the controls, the keyboard must not reach them. */
function guard() {
  const intro = document.body.classList.contains('at-intro'), reading = !$('panel').hidden;
  for (const id of ['bar', 'foot', 'labels', 'skip']) $(id).inert = intro || (reading && phone());
  $('nav').inert = $('compass').inert = $('tools').inert = reading;
}
function show(id) {
  const q = byId.get(id); if (!q) return false;
  current = id; panel?.(); const box = $('panel-scroll');
  box.innerHTML = articleHTML(q, { seas: data.seas, byId, experiment: HANDS.has(id), href: (x) => `#${x}` });
  const live = []; const wall = box.querySelector('[data-theories]');
  live.push(window.MOTU.theories.mount(wall, q));
  const hands = box.querySelector('[data-experiment]'); if (hands) live.push(window.MOTU.experiments[id].mount(hands));
  panel = () => { live.forEach((l) => l?.destroy?.()); panel = null; };
  box.querySelectorAll('.doors a').forEach((a) => { const h = (on) => () => world?.hot(on ? a.dataset.to : null); a.addEventListener('pointerenter', h(1)); a.addEventListener('pointerleave', h(0)); a.addEventListener('focus', h(1)); a.addEventListener('blur', h(0)); });
  $('panel-sea').textContent = data.seas.find((s) => s.id === q.field).name; $('panel-title').textContent = q.name; $('panel-head').classList.remove('past');
  const next = q.exits.find((x) => !trail.includes(x.to)) ?? q.exits[0], n = byId.get(next.to), link = $('panel-next');
  link.href = `#${n.id}`; link.dataset.to = n.id; link.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Follow the trail to' }), document.createTextNode(` ${n.name}`));
  $('panel').hidden = false; $('panel').classList.remove('tall'); document.body.classList.add('is-reading'); box.scrollTop = 0; $('panel').setAttribute('aria-label', q.name); document.title = `${q.question} The Map of the Unknown`;
  if (trail[trail.length - 1] !== id) { trail.push(id); trail = trail.slice(-40); memory.set('trail', trail); }
  drawTrail(); world?.setWake(trail.slice(-12)); world?.open(id); world?.hot(n.id, true); layPanel(); guard(); ping(-q.pos[1] / 60); hint(''); welcome(false);
  if (!still) box.querySelector('.entry-question').focus({ preventScroll: true });
  return true;
}
function hide() {
  const id = current, inside = $('panel').contains(document.activeElement) || document.activeElement === document.body;
  current = null; panel?.(); $('panel').hidden = true; document.body.classList.remove('is-reading'); $('panel-scroll').replaceChildren(); document.title = 'The Map of the Unknown'; world?.close(); layPanel(); guard();
  if (!world) setTimeout(() => { if (!current) sheet.show('all'); }); else if (inside) requestAnimationFrame(() => (world.mark(id) ?? $('brand')).focus({ preventScroll: true }));
}
const here = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
function go(id) {
  if (document.body.classList.contains('at-intro')) { introRun?.finish(); arrive(); }
  if (here() !== id) history[history.state?.index ? 'replaceState' : 'pushState'](null, '', `#${id}`); show(id);
}
function leave() { if (here()) history.pushState(null, '', location.pathname + location.search); if (!$('panel').hidden) hide(); }
addEventListener('popstate', () => {
  sheet.dismiss(); const id = here();
  if (byId.has(id)) { if (id !== current) { introRun?.finish(); arrive(); show(id); } } else if (current) hide();
});
$('panel').addEventListener('click', (e) => { const a = e.target.closest('a[data-to]'); if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(a.dataset.to); } });
$('panel-close').addEventListener('click', leave);
$('panel-share').addEventListener('click', async () => {
  const q = byId.get(here()); if (!q) return; const url = `${location.origin}/q/${q.id}`, b = $('panel-share');
  const say = (t) => { b.textContent = t; setTimeout(() => { b.textContent = 'Share'; }, 2200); };
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: q.question, url }); } catch { /* closed the share sheet */ } return; }
  try { await navigator.clipboard.writeText(url); say('Link copied'); } catch { say('Could not copy'); }
});
$('panel-scroll').addEventListener('scroll', () => {
  const y = $('panel-scroll').scrollTop, p = $('panel').classList; $('panel-head').classList.toggle('past', y > 90);
  if (phone()) { if (y > 30) p.add('tall'); else if (y <= 0) p.remove('tall'); }
}, { passive: true });

function drawTrail() {
  const box = $('trail'), last = trail.slice(-5, -1).reverse(); box.replaceChildren(); if (!last.length) return;
  const p = document.createElement('p'); p.textContent = `Your trail, ${new Set(trail).size} of ${data.questions.length}`; box.append(p);
  for (const id of last) { const a = document.createElement('a'); a.href = `#${id}`; a.textContent = byId.get(id).name; a.addEventListener('click', (e) => { e.preventDefault(); go(id); }); box.append(a); }
}

/* ---------- bar, keys ---------- */
document.querySelectorAll('[data-sheet]').forEach((b) => b.addEventListener('click', () => sheet.show(b.dataset.sheet)));
$('brand').addEventListener('click', () => { leave(); world?.goto(SIDE); });
addEventListener('keydown', (e) => {
  if (e.target.closest('dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
  const reading = !$('panel').hidden;
  if (document.body.classList.contains('at-intro')) { if (e.key === 'Escape') { if (document.body.classList.contains('is-falling')) world.hurry(); else $('intro-skip').click(); } return; }
  if (e.key === 'Escape' && reading) { leave(); return; }
  if (e.target.closest('input,textarea,select')) return;
  if (e.key === '/') { e.preventDefault(); sheet.show('all'); }
  else if (!reading && world) { const m = { ArrowLeft: [-0.22, 0], ArrowRight: [0.22, 0], ArrowDown: [0, 0.07], ArrowUp: [0, -0.07], PageDown: [0, 0.2], PageUp: [0, -0.2], Home: [0, -1], End: [0, 1] }[e.key]; if (m) { e.preventDefault(); hint(''); welcome(false); world.nudge(...m); } }
});
addEventListener('resize', () => { layPanel(); guard(); if ($('welcome').classList.contains('on')) welcome(true); });

/* ---------- arriving ---------- */
let introRun = null;
const arrive = () => { document.body.classList.remove('at-intro', 'is-falling'); deepest(null); memory.set('seen', 1); guard(); };
/** The title in the sky. It says what this place is, and goes as soon as the visitor starts to move. */
function welcome(yes) {
  let on = yes;
  const t = $('welcome'); t.classList.toggle('on', on); t.classList.remove('short'); if (on && view.sky && t.getBoundingClientRect().bottom > view.sky - 8) t.classList.add('short');
  if (on && view.sky && t.getBoundingClientRect().bottom > view.sky) t.classList.remove('on'), on = false;
  const b = on && t.getBoundingClientRect(); world?.title(b ? [b.x - 10, b.y - 6, b.width + 34, b.height + 12] : null);
  if (yes) hint(matchMedia('(pointer: coarse)').matches ? 'Swipe to go round, up to go deeper.' : 'Drag to go round and scroll to go deeper, or use the arrow keys.', 14000);
}
const land = () => { arrive(); welcome(true); $('brand').focus({ preventScroll: true }); };
function intro() {
  if (!world) { arrive(); sheet.show('all'); return; }
  document.body.classList.add('at-intro'); guard(); world.jump(0); world.hold(true); world.start();
  introRun = runIntro({ photo: () => world.photo(), onFall() { document.body.classList.add('is-falling'); world.plunge(land); }, onSkip() { world.jump(SIDE); land(); } });
}
if (memory.get('calm', false)) world?.calm(true);
drawTrail(); world?.setWake(trail.slice(-12));
if (byId.has(here())) { arrive(); world?.jump(SIDE); world?.start(); show(here()); }
else if (!world) intro();
else if (params.has('map') || memory.get('seen', 0)) { arrive(); world.jump(SIDE); world.start(); document.fonts.ready.then(() => { if (view.side) welcome(true); }); }
else intro();
if (still) window.stage = { world, show, sheet, data, go };
