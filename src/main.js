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
import { createWorld, SIDE, RULER } from './world/world.js';
import { runIntro } from './ui/intro.js';
import { makeSheet } from './ui/sheet.js';
import { toggleSound, setDepth, ping } from './ui/sound.js';

const $ = (id) => document.getElementById(id);
const memory = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`motu.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`motu.${k}`, JSON.stringify(v)); } catch { /* private mode: forget */ } }
};
window.MOTU.data = data;
const byId = new Map(data.questions.map((q) => [q.id, q]));
const HANDS = new Set(Object.keys(window.MOTU.experiments));
const params = new URLSearchParams(location.search);
const still = params.has('still');
const light = params.has('light') || (navigator.deviceMemory && navigator.deviceMemory <= 4) || matchMedia('(pointer: coarse)').matches;
const phone = () => innerWidth < 760;

let trail = memory.get('trail', []).filter((id) => byId.has(id)), panel = null, world, sheet, view = {};

/* ---------- the map ---------- */
try {
  world = createWorld({ canvas: $('sea'), labels: $('labels'), data, still, light, on: {
    select: (id) => go(id), dismiss: () => leave(), sea: (id) => toSea(data.seas.findIndex((s) => s.id === id)), answered: (id) => sheet.show('answered', id),
    touch: () => { hint(''); }, view: onView, hover: (q) => { if (q) ping(-q.pos[1] / 60); }
  } });
} catch (e) {
  // No 3D on this machine: the index and the pages still hold everything.
  console.warn('3D is not available', e); document.body.classList.add('flat');
}
sheet = makeSheet({ data, open: (id) => go(id), replay: () => { leave(); intro(); } });

/* ---------- depth gauge ---------- */
const GTOP = depthOf(0), gy = (y) => Math.min(1, Math.max(0, (y - GTOP) / (FLOOR - GTOP)));
const marks = RULER.map((y) => { const t = document.createElement('i'); t.textContent = y.toLocaleString('en-GB'); $('gauge-scale').append(t); return t; });
const near = (y) => (y < 100 ? Math.round(y) : y < 1000 ? Math.round(y / 5) * 5 : Math.round(y / 50) * 50).toLocaleString('en-GB');
let shownSea = -1, tick = 0;
function onView(v) {
  view = v; const b = document.body.classList; b.toggle('is-chart', v.chart); b.toggle('is-deep', !v.chart && v.ruler[0] < 34);
  const top = 96, low = innerHeight - 130, at = Math.min(low, Math.max(top, v.mark)); let last = -99;
  v.ruler.forEach((y, i) => { const show = y > top - 20 && y < low && y - last > 17 && (v.side || Math.abs(y - at) > 22); if (show) last = y; marks[i].style.transform = `translateY(${y.toFixed(1)}px)`; marks[i].classList.toggle('on', show); });
  $('gauge-mark').style.transform = `translateY(${at.toFixed(1)}px)`; b.toggle('is-side', v.side);
  if (v.chosen) $('gauge-mark').firstElementChild.textContent = `${v.chosen.years.toLocaleString('en-GB')} years`;
  else if (tick % 3 === 0) $('gauge-mark').firstElementChild.textContent = v.y > GTOP ? 'surface' : `${near(v.years)} years`;
  tick++;
  const T = Math.PI * 2, a = ((v.th % T) + T) % T, i = data.seas.findIndex((s) => a >= s.from && a < s.to);
  if (i !== shownSea && i >= 0) { shownSea = i; $('sea-name').textContent = data.seas[i].name; $('sea-line').textContent = data.seas[i].line; }
  const label = v.chart ? (phone() ? 'Dive' : 'Go under water') : phone() ? 'Whole map' : 'See the whole map'; if ($('view').textContent !== label) $('view').textContent = label;
  if (tick % 20 === 0) setDepth(gy(v.y));
}
const toSea = (i) => { const s = data.seas[(i + data.seas.length) % data.seas.length]; world.goto(view.chart || view.side ? SIDE : Math.max(SIDE, view.u ?? SIDE), s.mid); };
$('sea-prev').addEventListener('click', () => toSea(shownSea - 1));
$('sea-next').addEventListener('click', () => toSea(shownSea + 1));
$('view').addEventListener('click', () => world.goto(view.chart ? SIDE : 0));
$('sound').addEventListener('click', () => { const on = toggleSound(); $('sound').setAttribute('aria-pressed', String(on)); if (on) ping(0.3); });
$('drift').addEventListener('click', () => {
  const fresh = data.questions.filter((q) => !trail.includes(q.id) && q !== world?.chosen), pool = fresh.length ? fresh : data.questions;
  go(pool[Math.floor(Math.random() * pool.length)].id);
});
let hintTimer; const hint = (t, ms = 9000) => { clearTimeout(hintTimer); $('hint').textContent = t; $('hint').classList.toggle('on', !!t); const r = t && $('hint').getBoundingClientRect(); world?.reserve(r ? [r.x - 8, r.y - 4, r.width + 16, r.height + 8] : null); if (t) hintTimer = setTimeout(() => hint(''), ms); };

/* ---------- one mystery ---------- */
function layPanel() {
  if (!world) return; const p = $('panel');
  if (p.hidden) world.panel(0, 0); else if (phone()) world.panel(0, innerHeight * 0.31 - 10); // the panel starts at 62% of the height else world.panel(p.offsetWidth / 2, 0);
}
function show(id) {
  const q = byId.get(id); if (!q) return false;
  panel?.(); const box = $('panel-scroll');
  box.innerHTML = articleHTML(q, { seas: data.seas, byId, experiment: HANDS.has(id), href: (x) => `#${x}` });
  const live = []; const wall = box.querySelector('[data-theories]');
  live.push(window.MOTU.theories.mount(wall, q));
  const hands = box.querySelector('[data-experiment]'); if (hands) live.push(window.MOTU.experiments[id].mount(hands));
  panel = () => { live.forEach((l) => l?.destroy?.()); panel = null; };
  box.querySelectorAll('.doors a').forEach((a) => { const h = (on) => () => world?.hot(on ? a.dataset.to : null); a.addEventListener('pointerenter', h(1)); a.addEventListener('pointerleave', h(0)); a.addEventListener('focus', h(1)); a.addEventListener('blur', h(0)); });
  const next = q.exits.find((x) => !trail.includes(x.to)) ?? q.exits[0], n = byId.get(next.to), link = $('panel-next');
  link.href = `#${n.id}`; link.dataset.to = n.id; link.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Follow the trail to' }), document.createTextNode(` ${n.name}`));
  $('panel').hidden = false; $('panel').classList.remove('tall'); document.body.classList.add('is-reading'); box.scrollTop = 0; $('panel').setAttribute('aria-label', q.name); document.title = `${q.question} The Map of the Unknown`;
  if (trail[trail.length - 1] !== id) { trail.push(id); trail = trail.slice(-40); memory.set('trail', trail); }
  drawTrail(); world?.setWake(trail.slice(-12)); world?.open(id); layPanel(); ping(-q.pos[1] / 60); hint('');
  if (!still) box.querySelector('.entry-question').focus({ preventScroll: true });
  return true;
}
function hide() {
  panel?.(); $('panel').hidden = true; document.body.classList.remove('is-reading'); $('panel-scroll').replaceChildren(); document.title = 'The Map of the Unknown'; world?.close(); layPanel();
}
const here = () => decodeURIComponent(location.hash.slice(1));
function go(id) { if (here() !== id) history.pushState(null, '', `#${id}`); show(id); }
function leave() { if (here()) history.pushState(null, '', location.pathname + location.search); if (!$('panel').hidden) hide(); }
addEventListener('popstate', () => { if (byId.has(here())) { introRun?.finish(); arrive(); show(here()); } else if (!$('panel').hidden) hide(); });
$('panel').addEventListener('click', (e) => { const a = e.target.closest('a[data-to]'); if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(a.dataset.to); } });
$('panel-close').addEventListener('click', leave);
$('panel-share').addEventListener('click', async () => {
  const q = byId.get(here()); if (!q) return; const url = `${location.origin}/q/${q.id}`, b = $('panel-share');
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: q.question, url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; setTimeout(() => { b.textContent = 'Share'; }, 1800); } } catch { /* closed the share sheet */ }
});
$('panel-scroll').addEventListener('scroll', () => { const tall = $('panel-scroll').scrollTop > 30; if (phone() && tall && !$('panel').classList.contains('tall')) $('panel').classList.add('tall'); }, { passive: true });

function drawTrail() {
  const box = $('trail'), last = trail.slice(-5, -1).reverse(); box.replaceChildren(); if (!last.length) return;
  const p = document.createElement('p'); p.textContent = `Your trail, ${new Set(trail).size} of ${data.questions.length}`; box.append(p);
  for (const id of last) { const a = document.createElement('a'); a.href = `#${id}`; a.textContent = byId.get(id).name; a.addEventListener('click', (e) => { e.preventDefault(); go(id); }); box.append(a); }
}

/* ---------- bar, keys ---------- */
document.querySelectorAll('[data-sheet]').forEach((b) => b.addEventListener('click', () => sheet.show(b.dataset.sheet)));
$('brand').addEventListener('click', () => { leave(); world?.goto(SIDE); });
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea,select,dialog') || e.metaKey || e.ctrlKey || e.altKey || document.body.classList.contains('at-intro')) return;
  const reading = !$('panel').hidden;
  if (e.key === 'Escape' && reading) leave(); else if (e.key === '/') { e.preventDefault(); sheet.show('all'); }
  else if (!reading && world) { const m = { ArrowLeft: [-0.22, 0], ArrowRight: [0.22, 0], ArrowDown: [0, 0.07], ArrowUp: [0, -0.07], PageDown: [0, 0.2], PageUp: [0, -0.2], Home: [0, -1], End: [0, 1] }[e.key]; if (m) { e.preventDefault(); world.nudge(...m); } }
});
addEventListener('resize', layPanel);

/* ---------- arriving ---------- */
let introRun = null;
const arrive = () => { document.body.classList.remove('at-intro', 'is-falling'); memory.set('seen', 1); };
const welcome = () => hint(matchMedia('(pointer: coarse)').matches ? 'Swipe to go round, up to go deeper.' : 'Drag to go round. Scroll to go deeper. Every light is something nobody knows.', 12000);
function intro() {
  if (!world) { arrive(); sheet.show('all'); return; }
  document.body.classList.add('at-intro'); world.jump(0); world.hold(true); world.start();
  introRun = runIntro({ onFall() { document.body.classList.add('is-falling'); world.plunge(() => { arrive(); welcome(); }); }, onSkip() { world.jump(SIDE); arrive(); welcome(); } });
}
drawTrail(); world?.setWake(trail.slice(-12));
if (byId.has(here())) { arrive(); world?.jump(SIDE); world?.start(); show(here()); }
else if (!world) intro();
else if (params.has('map') || memory.get('seen', 0)) { arrive(); world.jump(SIDE); world.start(); welcome(); }
else intro();
if (still) window.stage = { world, show, sheet, data, go };
