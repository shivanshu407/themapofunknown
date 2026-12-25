/*
 * Films the site for "Say Stop", as JPEG frames that film.js draws under its words.
 *   node videos/films/04-say-stop/footage.cjs [lights] [bee] [machine] [--still]     all three when none is named; --still takes one frame of each
 * Writes $FILM_TMP/site/lights, bee and machine. The site must be running at http://localhost:3100.
 */
const { cinema } = require('../../kit/film.cjs');
const cues = require('./cues.json');
const OUT = `${process.env.FILM_TMP ?? '/tmp/films/04'}/site`, FPS = cues.fps;
const args = process.argv.slice(2), still = args.includes('--still'), named = args.filter((a) => !a.startsWith('-'));
const wanted = (x) => !named.length || named.includes(x), folder = (x) => `${OUT}/${x}${still ? '-still' : ''}/`;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** Animal Minds low in the frame, Machine Consciousness high above it. The trails grow out of the open mystery, as they do on the site. */
const lights = () => cinema({
  out: folder('lights'),
  hide: '#bar,#foot,#hint,#welcome,#trail,#skip,#depth,#panel,.rung,.mark.exit:not([data-id="machine-consciousness"])'
}, async (c) => {
  await c.page.evaluate(() => {
    const w = stage.world, q = stage.data.questions.find((x) => x.id === 'animal-minds');
    w.panel(50, -165); w.portrait(q); w.hot('machine-consciousness', true);
    // A still sea draws its trails complete, so their growth is handed over to the film's clock.
    window.grown = { hot: 1, rest: 1 };
    w.scene.traverse((o) => { if (o.userData.to && o.material?.uniforms?.uGrow) Object.defineProperty(o.material.uniforms.uGrow, 'value', { get: () => grown[o.userData.to === 'machine-consciousness' ? 'hot' : 'rest'], set() {} }); });
    for (let i = 0; i < 60; i++) w.step(1 / 30);
  });
  const [a, b] = cues.trail, n = still ? 1 : Math.ceil((cues['bee page'] - cues.sea) * FPS) + 2;
  for (let i = 0; i < n; i++) {
    const t = still ? 99 : cues.sea + i / FPS, grown = { hot: smooth((t - a) / (b - a)), rest: smooth((t - a - 0.7) / 1.7) };
    await c.page.evaluate((g) => { Object.assign(window.grown, g); stage.world.step(1 / 30); }, grown);
    await c.frame();
  }
});

const DIM = 0.45;
/** Strength of a sentence that is read aloud from a to b. */
const spoken = (t, [a, b]) => DIM + (1 - DIM) * (smooth((t - a) / 0.2 + 0.5) - smooth((t - b) / 0.2 + 0.5));

/**
 * One mystery's page, from film time `from` to `to`. `mark` runs in the page and wraps the pieces that are read in <span data-film="name">.
 * `strong(t)` gives the strength of each piece. The page glides its last few lines up to y in the first half second.
 */
const page = (name, id, from, to, y, mark, strong) => cinema({ out: folder(name), width: 360, hide: '' }, async (c) => {
  await c.page.evaluate((id) => { stage.show(id); document.getElementById('panel').classList.add('tall'); }, id);
  await c.page.waitForTimeout(2000); // the page grows when its lists load
  await c.page.evaluate(mark);
  await c.page.addStyleTag({ content: `#panel-scroll [data-rest] { opacity: ${DIM} }` });
  const place = (off, s) => c.page.evaluate(([y, off, s]) => {
    const at = document.querySelector('[data-anchor]'); document.getElementById('panel-scroll').scrollTop += at.getBoundingClientRect().top - (y + off) / 3;
    for (const e of document.querySelectorAll('[data-film]')) e.style.opacity = s[e.dataset.film];
    return [...document.querySelectorAll('[data-film]')].map((e) => { const r = e.getBoundingClientRect(); return `${e.dataset.film} ${Math.round(r.top * 3)}-${Math.round(r.bottom * 3)} "${e.textContent}"`; });
  }, [y, off, s]);
  console.log(name, await place(0, strong(from)));
  await c.page.waitForTimeout(1500); // the title in the bar changes over
  const n = still ? 1 : Math.ceil((to - from) * FPS) + 2;
  for (let i = 0; i < n; i++) { const t = still ? from + 1.6 : from + i / FPS; await place(still ? 0 : 84 * (1 - Math.min(1, i / FPS / 0.6)) ** 3, strong(t)); await c.frame(); }
});

/** Wraps each sentence of an element. The words stay as they are. */
const WRAP = `window.wrap = (e, names) => { const parts = e.textContent.match(/[^.?!]+[.?!]\\s*/g); e.replaceChildren(...parts.map((s, i) => { const x = document.createElement('span'); x.dataset.film = names[i] ?? 'rest'; x.textContent = s; return x; })); };`;

const bee = () => page('bee', 'animal-minds', cues['bee page'], cues['machine page'], 450, WRAP + `(() => {
  const a = document.querySelector('.doors a[data-to="machine-consciousness"]'), li = a.closest('li');
  a.setAttribute('data-anchor', ''); a.querySelector('.door-name').dataset.film = 'name'; wrap(a.querySelector('.door-why'), ['rest', 'v17', 'v18', 'rest']);
  for (const e of li.parentElement.children) if (e !== li) e.dataset.rest = '';
  for (const e of li.parentElement.parentElement.children) if (e !== li.parentElement) e.dataset.rest = '';
})()`, (t) => ({ name: 0.8, rest: DIM, v17: spoken(t, cues.read.v17), v18: spoken(t, cues.read.v18) }));

const machine = () => page('machine', 'machine-consciousness', cues['machine page'], cues.lift.home[0], 450, WRAP + `(() => {
  const h = [...document.querySelectorAll('#panel-scroll h3')].find((x) => x.textContent === 'What would settle it'), p = h.nextElementSibling;
  h.setAttribute('data-anchor', ''); h.dataset.film = 'heading'; wrap(p, ['nothing', 'rest']);
  for (const e of h.parentElement.children) if (e !== h && e !== p) e.dataset.rest = '';
})()`, (t) => ({ rest: DIM, heading: spoken(t, cues.read.heading), nothing: spoken(t, cues.read.nothing) }));

(async () => { for (const [name, run] of Object.entries({ lights, bee, machine })) if (wanted(name)) console.log(name, await run()); })().catch((e) => { console.error(e); process.exit(1); });
