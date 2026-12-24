// One mystery as HTML. Used by the map's panel in the browser and by scripts/build-pages.mjs for the pages at /q/<id>.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export { esc };

export const STATUS = {
  open: { short: 'Open', long: 'Open' },
  disputed: { short: 'Disputed', long: 'The evidence itself is disputed' },
  framing: { short: 'Disputed question', long: 'Experts disagree about whether this is the right question' },
  claimed: { short: 'Answer announced', long: 'An answer has been announced and is being checked' }
};
export const era = (a) => `${a.approx ? 'about ' : ''}${a.year < 0 ? `${-a.year} BCE` : a.year}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const out = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`;
export const ISSUE = 'https://github.com/shivanshu407/themapofunknown/issues/new';
export const errorLink = (q) => `${ISSUE}?title=${encodeURIComponent(`Correction: ${q.name}`)}&body=${encodeURIComponent('What is wrong:\n\nWhat it should say:\n\nA published source for the correction:\n')}`;

export function articleHTML(q, { seas, byId, experiment, picture = '', level = 2, href = (id) => `/q/${id}` }) {
  const sea = seas.find((s) => s.id === q.field), H = `h${level}`, H2 = `h${level + 1}`;
  const count = q.years >= 1000 ? q.years.toLocaleString('en-GB') : q.years;
  return `<article class="entry" data-id="${esc(q.id)}">
<div class="shore"><div class="measure">
  <p class="entry-sea">${esc(sea.name)}</p>
  <${H} class="entry-question" tabindex="-1">${esc(q.question)}</${H}>
  <p class="entry-years"><strong>${count}</strong> <span>${q.years === 1 ? 'year' : 'years'} since it was first asked, in ${era(q.asked)}. ${esc(q.asked.who)}.</span></p>
  ${q.status === 'open' ? '' : `<p class="entry-status ${q.status}">${STATUS[q.status].long}</p>`}
  ${picture ? `</div>${picture}<div class="measure">` : ''}
  <p class="scene">${esc(q.scene)}</p>
  <${H2} class="sub-h">What we know</${H2}>
  <p>${esc(q.known)}</p>
  ${experiment ? `<div class="hands"><${H2} class="sub-h">Try it yourself</${H2}><div data-experiment="${esc(q.id)}"></div></div>` : ''}
</div></div>
<div class="edge"><div class="measure"><p>Knowledge stops here</p><p>${q.checked ? `Checked ${day(q.checked)}` : 'Still being fact-checked'}</p></div></div>
<div class="deep"><div class="measure">
  <${H2} class="turn">What nobody knows</${H2}>
  <p class="lead">${esc(q.unknown)}</p>
  <${H2} class="sub-h">What would settle it</${H2}>
  <p>${esc(q.settle)}</p>
  ${q.next ? `<p class="next"><strong>${esc(q.next.when)}</strong> ${esc(q.next.what)} ${out(q.next.url, 'Details')}</p>` : ''}
  <div class="wall" data-theories><${H2} class="turn">The leading ideas</${H2}><dl>${q.ideas.map((i) => `<dt>${esc(i.name)}</dt><dd>${esc(i.text)}</dd>`).join('')}</dl></div>
  <${H2} class="turn">Where this leads</${H2}>
  <ul class="doors">${q.exits.map((x) => { const t = byId.get(x.to); return `<li><a href="${esc(href(x.to))}" data-to="${esc(x.to)}"><span class="door-name">${esc(t.name)}</span><span class="door-why">${esc(x.why)}</span></a></li>`; }).join('')}</ul>
  <${H2} class="sub-h">Who is working on it</${H2}>
  <ul class="who">${q.working.map((w) => `<li>${out(w.url, esc(w.who))}<span>${esc(w.what)}</span></li>`).join('')}</ul>
  ${q.help?.length ? `<${H2} class="sub-h">You can help</${H2}><ul class="who">${q.help.map((h) => `<li><span>${esc(h.what)}</span> ${out(h.url, 'Take part')}</li>`).join('')}</ul>` : ''}
  <${H2} class="sub-h">Read further</${H2}>
  <ul class="sources">${q.sources.map((s) => `<li>${out(s.url, esc(s.title))}<span>${esc(s.by)}, ${s.year}</span></li>`).join('')}</ul>
  <p class="fine">${out(errorLink(q), 'Report an error on this page')}</p>
</div></div>
</article>`;
}
