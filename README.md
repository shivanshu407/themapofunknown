# The Map of the Unknown

Sixty-six things nobody can explain, laid out as an ocean you can dive into. Every light is an open question about nature. The deeper it lies, the longer it has been open. The island in the middle is what people have worked out.

Live at https://themapofunknown.vercel.app

![The map from the side: an island above the waterline and lights on the slopes below, each named and placed by how long it has been open](docs/map.jpg)

## Run it

You need Node 22 or later.

```
npm install
npm run dev        the site, reloading as you edit
npm run build      the finished site in dist/
npm run preview    dist/ plus the theories API on a Postgres kept in memory (run the build first)
npm test           tests for the theories API
npm run pictures   redraw the pictures in public/og and public/sea (needs Playwright with Chromium)
```

`npm run dev` has no API, so theories are kept in your own browser. Use `npm run preview` to try the shared wall.

## Change what the map says

All the writing is in `content/*.json`, one entry per mystery. Edit an entry and rebuild. The build stops if two mysteries share an id or a link points nowhere.

| Field | What it does |
| --- | --- |
| `asked.year` | When the question was first clearly asked. This alone sets how deep it lies. Negative years are BCE. |
| `field` | Which sea it is in. The nine seas are in `src/fields.js`. |
| `status` | `open`, `disputed` (the evidence is contested), `framing` (experts doubt the question itself) or `claimed` (an answer is being checked). |
| `ideas` | The leading explanations. Visitors can back these, so keep an idea's `id` once it is live. |
| `doors` | Links to other mysteries, with a sentence on how the two bear on each other. They show from both ends. |
| `next` | A dated result to look forward to. It appears under "Coming up". |
| `checked` | The day somebody last checked the facts. |

When a mystery is solved, move it from `questions` to `answered` and say when and how. It then stands on the island.

`FACT_CHECKED` in `src/fields.js` decides whether pages show the `checked` date or say "Still being fact-checked".

After changing a question, its year or its status, run `npm run build && npm run pictures -- its-id`, then build again.

The number of years is worked out when the site is built and again in the visitor's browser. Rebuild each January so the plain pages keep up.

## Turn on shared theories

Until a database is connected, theories are saved only in each visitor's own browser, and the page says so. To share them:

1. In the Supabase project, open the SQL editor, paste all of [`supabase/setup.sql`](supabase/setup.sql) and run it. Running it again later is safe and keeps what visitors wrote.
2. In Vercel, connect the Supabase project to this one from the Storage tab. That adds `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. If Supabase was not created through Vercel, add those two by hand in Project Settings, Environment Variables. The key is the one that starts with `sb_secret_`.
3. In the same place, add `ADMIN_KEY` with 16 or more characters. The page at `/admin.html` can make one for you.
4. Redeploy.

Nobody needs an account. Each address counts once per idea or theory, and a scrambled form of it is kept for about 30 days. Three reports from different addresses hide a theory. You can bring it back or delete it at `/admin.html`.

Only the site's own server can reach the tables. The browser never talks to Supabase, and the publishable key opens nothing. Vercel calls `/api/tidy` once a day to clear out expired hashes.

Supabase pauses free projects that are hardly used for a week and emails you first. If that happens, the theories cannot be reached until you press Resume in its dashboard. Nothing is lost.

## Where things are

| Folder | Contents |
| --- | --- |
| `src/world/` | The sea: terrain, water, lights, whale, camera |
| `src/ui/` | The opening, the index, the loop picture, the sound |
| `src/widgets/` | The hands-on experiments and the theory wall |
| `src/world/height.js` | The shape of the mountain, shared by the browser and the build so that every light sits on the ground |
| `scripts/` | Places the mysteries, writes a plain page for each, serves the site locally |
| `api/` | The theories (`theories.js`) and the daily clear-out (`tidy.js`) |
| `supabase/setup.sql` | The database: tables, and the only functions that may touch them |
| `videos/` | Ten portrait films about the site: scripts, tools and sketches. Start with `videos/README.md` |
| `research/` | How the writing was fact-checked, change by change. The site is never built from it |

Add `?map` to the address to skip the opening. Browsers that cannot draw 3D get the same mysteries as a list, and every mystery has its own page at `/q/its-id`.

## Credits

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev). Type is Alegreya and Alegreya Sans by Juan Pablo del Peral, under the SIL Open Font Licence. The galaxy in the dark matter experiment is NGC 3198, from the [SPARC database](https://astroweb.case.edu/SPARC/) (Lelli, McGaugh and Schombert, 2016). Sources for each mystery are listed on its page.
