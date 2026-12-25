/*
 * Films the site's own page about black hole interiors, for 0:40 to 1:00, as JPEG frames.
 *   node videos/films/08-stops-at-38/footage.cjs /tmp/films/08/page/
 * Writes 00000.jpg and on, and index.json: for each frame of the film from 1200, which pictures to show. A frame that scrolls
 * has up to 24, spread over half a frame of time, and film.js lays them over each other, as an open shutter would.
 */
const fs = require('node:fs'), path = require('node:path');
const { cinema } = require('../../kit/film.cjs');
const cues = require('./cues.json');
const out = path.resolve(process.argv[2]) + '/', FPS = 30, FIRST = cues.black_to * FPS, LAST = cues.length * FPS;
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x < 0.5 ? 8 * x ** 4 : 1 - (2 - 2 * x) ** 4 / 2; };
const KEYS = ['Space and time really do stop.', 'collapse halts at an enormous density and rebounds', 'with no empty interior and no centre']; // the words the voice says

fs.rmSync(out, { recursive: true, force: true });
cinema({ out, width: 360, hide: false }, async ({ page, frame }) => {
  await page.route('**/api/theories*', (r) => r.fulfill({ json: { configured: true, ideas: {}, theories: [], total: 0 } }));
  await page.evaluate(() => { stage.show('black-hole-interiors'); document.getElementById('panel').classList.add('tall'); });
  await page.waitForTimeout(1500); // the page grows when its lists load
  const at = await page.evaluate((keys) => {
    const S = document.getElementById('panel-scroll'), y = (e, top) => S.scrollTop + e.getBoundingClientRect().top - top / 3;
    document.querySelector('.th section[aria-labelledby$="-people"]').style.visibility = 'hidden'; // an empty list
    const ideas = [...document.querySelectorAll('.th-ideas > li')];
    ideas.forEach((li, i) => { // the words the voice says stay bright, the rest of the entry steps back
      const p = li.querySelector('.th-text'), [a, b] = p.textContent.split(keys[i]); if (b === undefined) throw new Error(`the page no longer says: ${keys[i]}`);
      p.replaceChildren(...[[a, 'film-rest'], [keys[i], 'film-key'], [b, 'film-rest']].map(([t, c]) => Object.assign(document.createElement('span'), { textContent: t, className: c })));
      li.querySelector('.th-button').classList.add('film-rest');
    });
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.film-rest { opacity: var(--rest, 1); }' }));
    const help = [...document.querySelectorAll('#panel-scroll h3')].find((e) => e.textContent === 'You can help');
    // on that shot the first way to help is the one that is meant, and what comes after it steps back
    help.nextElementSibling.classList.add('film-help'); let e = help.nextElementSibling; e.querySelectorAll('li:not(:first-child)').forEach((x) => { x.style.opacity = 0.4; });
    while ((e = e.nextElementSibling)) e.style.opacity = 0.4;
    return { band: y(document.querySelector('.edge'), 760), ideas: ideas.map((e) => y(e, 360)), help: y(help, 390) };
  }, KEYS);

  const state = (t) => {
    if (t >= cues.box) return { box: 1 };
    if (t >= cues.help) return { y: at.help, lit: [1, 1, 1], words: 1 };
    const stops = [at.band, ...at.ideas], k = cues.scrolls.map(([a, b]) => ease((t - a) / (b - a)));
    let y = stops[0]; k.forEach((v, i) => { y += (stops[i + 1] - stops[i]) * v; });
    return { y, lit: [1 - k[1], k[1] - k[2], k[2]], words: t >= cues.band_still ? 1 : 0 };
  };
  const seen = new Map(), index = [];
  let boxed = false, link;
  const shoot = async (s) => {
    const key = JSON.stringify(s); if (seen.has(key)) return seen.get(key);
    if (s.box && !boxed) {
      await page.evaluate(() => { document.querySelector('.th-open').click(); document.querySelector('.th-form textarea').focus(); });
      await page.waitForTimeout(700);
      await page.evaluate(() => { const S = document.getElementById('panel-scroll'); S.scrollTop += document.querySelector('.th-form h3').getBoundingClientRect().top - 286 / 3; });
      await page.waitForTimeout(400); boxed = true;
    } else if (!s.box) {
      await page.evaluate((s) => {
        document.getElementById('panel-scroll').scrollTop = s.y;
        document.querySelectorAll('.th-ideas > li').forEach((li, i) => { li.style.opacity = 0.4 + 0.6 * s.lit[i]; li.style.setProperty('--rest', 0.66); });
        document.querySelectorAll('.edge p').forEach((p) => { p.style.visibility = s.words ? '' : 'hidden'; });
      }, s);
      if (!seen.size) await page.waitForTimeout(900); // the title bar changes once, before we start
    }
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    seen.set(key, seen.size); await frame(); return seen.get(key);
  };
  for (let f = FIRST; f < LAST; f++) {
    const a = state(f / FPS), b = state((f + 0.5) / FPS), far = a.y && b.y && a.y !== at.help && b.y !== at.help ? Math.abs(b.y - a.y) * 3 : 0;
    const pics = [], subs = Math.min(24, 1 + Math.ceil(far / 5)); for (let j = 0; j < subs; j++) pics.push(await shoot(subs > 1 ? { ...a, y: a.y + (b.y - a.y) * j / subs } : a));
    index.push([...new Set(pics)]);
    if (f / FPS >= cues.help && !link) link = await page.evaluate(() => {
      const r = document.querySelector('.film-help a').getBoundingClientRect();
      return [r.left, r.right, r.bottom].map((v) => v * 3);
    });
  }
  const field = await page.evaluate(() => { const r = document.querySelector('.th-form textarea').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => v * 3); });
  fs.writeFileSync(out + 'index.json', JSON.stringify({ first: FIRST, count: seen.size, link, field, frames: index }));
}).then((r) => console.log(JSON.stringify(r)));
