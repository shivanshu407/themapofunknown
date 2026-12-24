// The index: every mystery as a list, what is coming up, popular theories, what has been answered, and how the map works.
import { esc, era, STATUS, ISSUE } from '../article.js';
import { FACT_CHECKED } from '../fields.js';

const $ = (id) => document.getElementById(id);
export function makeSheet({ data, hands, open, replay, calm, isCalm, hasMap }) {
  const dlg = $('sheet-index'), pane = $('pane'), tabs = [...dlg.querySelectorAll('[role=tab]')];
  const by = new Map(data.questions.map((q) => [q.id, q]));
  let tab = 'all', order = 'sea', term = '', live = null;
  const row = (q) => `<li><a href="#${q.id}" data-id="${q.id}"><span class="row-year">${esc(era(q.asked))}</span><span class="row-name">${esc(q.name)}</span><span class="row-q">${esc(q.question)}</span><span class="row-tags">${hands.has(q.id) ? '<span class="row-try">Try it</span>' : ''}${q.status === 'open' ? '' : `<span class="row-status">${STATUS[q.status].short}</span>`}</span></a></li>`;

  function list() {
    const t = term.trim().toLowerCase();
    const hit = data.questions.filter((q) => !t || `${q.name} ${q.question} ${q.asked.who} ${era(q.asked)} ${q.known} ${q.unknown} ${q.ideas.map((i) => i.name).join(' ')}`.toLowerCase().includes(t));
    const score = (q) => (q.name.toLowerCase().includes(t) ? 0 : q.question.toLowerCase().includes(t) ? 1 : 2);
    const box = pane.querySelector('#rows'); if (!box) return;
    const told = pane.querySelector('#found'); told.textContent = t ? `${hit.length} ${hit.length === 1 ? 'mystery' : 'mysteries'}` : '';
    if (!hit.length) { box.innerHTML = `<p class="none">Nothing on the map matches that yet. <a href="${ISSUE}?title=${encodeURIComponent(`Suggest a mystery: ${term.trim()}`)}" target="_blank" rel="noopener">Suggest it as a mystery</a>.</p>`; return; }
    if (t) box.innerHTML = `<ul class="rows">${hit.sort((a, b) => score(a) - score(b)).map(row).join('')}</ul>`;
    else if (order === 'age') box.innerHTML = `<ul class="rows">${hit.sort((a, b) => a.asked.year - b.asked.year).map(row).join('')}</ul>`;
    else box.innerHTML = data.seas.map((s) => `<section><h3>${esc(s.name)}</h3><p class="sub">${esc(s.line)}</p><ul class="rows">${hit.filter((q) => q.field === s.id).sort((a, b) => a.asked.year - b.asked.year).map(row).join('')}</ul></section>`).join('');
  }
  const views = {
    all() {
      pane.innerHTML = `<div class="finder"><label for="find">Find a mystery</label><input id="find" type="search" autocomplete="off" placeholder="gravity, sleep, 1859, whales"><div class="seg" role="group" aria-label="Sort"><button type="button" data-order="sea">By sea</button><button type="button" data-order="age">Oldest first</button></div></div>${hasMap ? '' : '<p class="sub no-map">This browser cannot draw the 3D map, so here is everything on it as a list.</p>'}<p class="sub" id="found" role="status"></p><div id="rows"></div>`;
      const inp = $('find'); inp.value = term; inp.addEventListener('input', () => { term = inp.value; list(); });
      const seg = [...pane.querySelectorAll('[data-order]')], mark = () => seg.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.order === order)));
      seg.forEach((b) => b.addEventListener('click', () => { order = b.dataset.order; mark(); list(); })); mark(); list();
      if (matchMedia('(pointer: fine)').matches) inp.focus();
    },
    next() {
      const when = (s) => { const y = /\d{4}/.exec(s); return y ? +y[0] : 9999; };
      const items = data.questions.filter((q) => q.next).sort((a, b) => when(a.next.when) - when(b.next.when) || a.next.when.localeCompare(b.next.when));
      const groups = new Map(); // one date can bear on several mysteries
      for (const q of items) { const k = `${q.next.when}|${q.next.url}`; if (groups.has(k)) groups.get(k).push(q); else groups.set(k, [q]); }
      pane.innerHTML = `<h2>When might we know?</h2><p class="sub">Experiments, missions and results already on the calendar that bear on something nobody knows.</p><ol class="coming">${[...groups.values()].map((g) => `<li><strong>${esc(g[0].next.when)}</strong><div><p>${esc(g[0].next.what)} <a href="${esc(g[0].next.url)}" target="_blank" rel="noopener">Details</a></p>${g.map((q) => `<a class="bears" href="#${q.id}" data-id="${q.id}">${esc(q.question)}</a>`).join('')}</div></li>`).join('')}</ol>`;
    },
    theories() {
      pane.innerHTML = `<h2>What people think</h2><p class="sub">The theories visitors have backed most, across the whole map. Open any mystery to back one or leave your own.</p><div id="popular" data-tone="light"></div>`;
      live = window.MOTU.theories?.popular($('popular'));
    },
    answered() {
      pane.innerHTML = `<h2>These used to be mysteries</h2><p class="sub">They now stand on the island. Every one of them once looked as hopeless as the ones still under water.</p><ol class="solved">${data.answered.map((a) => ({ ...a, span: a.answered - a.asked })).sort((a, b) => b.answered - a.answered).map((a) => `<li id="a-${a.id}"><p class="solved-years">${a.asked < 0 ? `${-a.asked} BCE` : a.asked} to ${a.answered}</p><h3>${esc(a.question)}</h3><p>${esc(a.how)} <a href="${esc(a.url)}" target="_blank" rel="noopener">Read more</a></p><p class="sub">Open for ${a.span.toLocaleString('en-GB')} years.</p></li>`).join('')}</ol>`;
    },
    about() {
      pane.innerHTML = `<h2>How to read the map</h2>
<p>The island is what we know. The sea is what we do not. Every light is a question that nobody can answer today, and there is one rule for where it lies: <strong>the deeper it is, the longer it has been open</strong>. Depth counts from the year the question was first clearly asked, on a scale where each step down is a bigger jump in years. Questions about the same part of nature share a sea. The shape of the coast and the hills means nothing.</p>
<ul class="key"><li><i class="k open"></i><span><b>Open.</b> Nobody knows.</span></li><li><i class="k disputed"></i><span><b>Flickering.</b> The evidence itself is disputed.</span></li><li><i class="k framing"></i><span><b>Hollow.</b> Experts disagree about whether it is the right question.</span></li><li><i class="k claimed"></i><span><b>Rising.</b> An answer has been announced and is being checked.</span></li></ul>
<p>When a question is answered it leaves the water and stands on the island, with the date and how it was done.</p>
<h3>Getting around</h3><p>Drag sideways or use the left and right keys to go round. Scroll, drag up or use the down key to go deeper. Tap a light to read about it, then follow a pink trail to the next one.</p>
${hasMap ? '<p><button type="button" class="line" id="still"></button></p>' : ''}
<h3>Where the facts come from</h3><p>${FACT_CHECKED ? 'Every mystery lists its sources and the day it was last checked.' : 'Every mystery lists its sources. A second fact-check of all of them is under way, and pages say so until it is done.'} Science moves, so some of this will go out of date. If you find something wrong, <a href="${ISSUE}?title=Correction" target="_blank" rel="noopener">send a correction with a published source</a>. You can also <a href="${ISSUE}?title=Suggest%20a%20mystery" target="_blank" rel="noopener">suggest a mystery</a>.</p>
<p>What visitors write under "What people think" is theirs, and nobody has checked it.</p>
<p><button type="button" class="line" id="replay">Draw the loop again</button></p>
<p class="sub">A hobby project, made out of curiosity. The code is <a href="https://github.com/shivanshu407/themapofunknown" target="_blank" rel="noopener">on GitHub</a>.</p>`;
      if (!hasMap) $('replay').parentElement.remove();
      $('replay')?.addEventListener('click', () => { dlg.close(); replay(); });
      const b = $('still'), word = () => { if (b) b.textContent = isCalm() ? 'Let the sea move again' : 'Hold the sea still'; }; word();
      b?.addEventListener('click', () => { calm(); word(); });
    }
  };
  function show(name, focusId) {
    tab = name; live?.destroy?.(); live = null; tabs.forEach((t) => { const on = t.id === `tab-${name}`; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    pane.setAttribute('aria-labelledby', `tab-${name}`); pane.className = `pane-${name}`;
    if (!dlg.open) { dlg.showModal(); history.pushState({ index: 1 }, ''); }
    views[name](); pane.scrollTop = 0; $(`tab-${name}`).scrollIntoView({ block: 'nearest', inline: 'center' });
    if (focusId) { const e = $(`a-${focusId}`); e?.scrollIntoView({ block: 'center' }); e?.classList.add('here'); }
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.id.slice(4)));
    t.addEventListener('keydown', (e) => { const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); const n = tabs[(to + tabs.length) % tabs.length]; show(n.id.slice(4)); n.focus(); } });
  });
  // Opening the index is a step in the browser's history, so Back closes it. Closing it by hand takes that step back.
  const shut = () => { dlg.close(); if (history.state?.index) history.back(); };
  $('sheet-close').addEventListener('click', shut);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) shut(); });
  dlg.addEventListener('close', () => { live?.destroy?.(); live = null; });
  pane.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey) return; const id = a.dataset.id ?? decodeURIComponent(a.hash.slice(1)); if (by.has(id)) { e.preventDefault(); dlg.close(); open(id); } });
  return { show, dismiss() { if (dlg.open) dlg.close(); } };
}
