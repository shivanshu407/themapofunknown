// After Vite: write one plain page per mystery at /q/<id>, a full list, a sitemap and robots.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { articleHTML, esc, era } from '../src/article.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(root, 'dist');
const SITE = 'https://themapofunknown.vercel.app';
const data = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/map.json'), 'utf8'));
const shell = fs.readFileSync(path.join(dist, 'page.html'), 'utf8');
const byId = new Map(data.questions.map((q) => [q.id, q]));
const HANDS = new Set(['inscribed-square', 'dark-matter', 'arrow-of-time', 'riemann', 'collatz', 'fate-of-the-universe', 'measurement']);
const bar = (to, text) => `<header class="page-bar"><div class="measure"><a href="/">The Map of the Unknown</a><a href="${to}">${text}</a></div></header>`;
const head = ({ title, about, url, image }) => `<title>${esc(title)}</title>
  <meta name="description" content="${esc(about)}">
  <link rel="canonical" href="${SITE}${url}">
  <meta name="theme-color" content="#fbf6e6">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="The Map of the Unknown">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(about)}">
  <meta property="og:url" content="${SITE}${url}">
  <meta property="og:image" content="${SITE}${image}">
  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">`;
const write = (file, h, body) => { const f = path.join(dist, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, shell.replace('<!--head-->', () => h).replace('<!--body-->', () => body)); };

for (const q of data.questions) {
  const small = { id: q.id, name: q.name, question: q.question, ideas: q.ideas };
  write(`q/${q.id}/index.html`, head({ title: q.question, about: `${q.status === 'claimed' ? 'An answer has been announced and is being checked.' : 'Nobody knows.'} First asked in ${era(q.asked)}. ${q.unknown.split(/(?<=\.) /)[0]}`, url: `/q/${q.id}`, image: `/og/${q.id}.jpg` }),
    `${bar(`/#${q.id}`, 'On the map')}
  <main>${articleHTML(q, { seas: data.seas, byId, experiment: HANDS.has(q.id), level: 1, picture: `<a class="where" href="/#${q.id}"><img src="/sea/${q.id}.jpg" alt="" width="1400" height="420"><span>Dive in and see where it lies</span></a>` })}
  <div class="dive"><div class="measure"><a href="/#${q.id}">Dive in and see where it lies</a></div></div></main>
  <script type="application/json" id="entry-data">${JSON.stringify(small).replace(/</g, '\\u003c')}</script>`);
}
write('list/index.html', head({ title: 'Everything on the Map of the Unknown', about: `${data.questions.length} things nobody can explain, and ${data.answered.length} that used to be on the list.`, url: '/list', image: '/og/map.jpg' }),
  `${bar('/', 'Open the map')}<main class="list"><div class="measure"><h1>Everything nobody knows (yet)</h1>${data.seas.map((s) => `<h2>${esc(s.name)}</h2><ul>${data.questions.filter((q) => q.field === s.id).sort((a, b) => a.asked.year - b.asked.year).map((q) => `<li><a href="/q/${q.id}">${esc(q.question)}</a><span>${esc(q.name)}, first asked in ${esc(era(q.asked))}</span></li>`).join('')}</ul>`).join('')}
  <h2>Answered</h2><ul>${data.answered.map((a) => `<li><a href="${esc(a.url)}">${esc(a.question)}</a><span>Answered in ${a.answered}. ${esc(a.how)}</span></li>`).join('')}</ul></div></main>`);
fs.rmSync(path.join(dist, 'page.html'));
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/list', ...data.questions.map((q) => `/q/${q.id}`)].map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);
const missing = data.questions.filter((q) => !fs.existsSync(path.join(root, 'public/og', `${q.id}.jpg`)));
if (missing.length) console.warn(`No share picture for: ${missing.map((q) => q.id).join(', ')}. Run "npm run pictures".`);
console.log(`${data.questions.length} pages written`);
