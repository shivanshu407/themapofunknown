# Ten short films about The Map of the Unknown

**Where this stands, 25 December 2026: paused. All ten scripts are written and checked. No film has been made yet.** Start here to carry on.

Rules for every film: portrait only, 1080 x 1920. Made from start to finish with code. Hook a stranger, give them a real piece of the unknown, then show the site. Every claim must be supported by `content/*.json`.

| Script | Length | Voice | Planned to be made on |
| --- | --- | --- | --- |
| [01 Stay Awake](scripts/01-stay-awake.md) | 51.8 s | yes | laptop |
| [02 One of These Comes Back](scripts/02-one-of-these-comes-back.md) | 76.8 s | yes | cloud |
| [03 The Middle of the Night](scripts/03-the-middle-of-the-night.md) | 75 s | yes | laptop |
| [04 Say Stop](scripts/04-say-stop.md) | 69 s | yes | cloud |
| [05 One of These Lines Is False](scripts/05-one-of-these-lines-is-false.md) | 55 s | none | laptop |
| [06 Weigh It](scripts/06-weigh-it.md) | 60 s | yes | cloud |
| [07 One Second Is One Year](scripts/07-one-second-is-one-year.md) | 76 s | yes | laptop |
| [08 Stops at 38](scripts/08-stops-at-38.md) | 60 s | yes | laptop |
| [09 One More, Then Sleep](scripts/09-one-more-then-sleep.md) | 84 s | yes | cloud |
| [10 The Music Box](scripts/10-the-music-box.md) | 60 s | none | cloud |

The split is there to find out which side is faster. The laptop's five need no FluidSynth, which is awkward to set up on Windows. The films differ a lot in how heavy they are, so for a fair answer also time `node videos/kit/film.cjs <folder>` on both, with nothing else running.

## To carry on
1. Take one film each. A script is complete alone: shots, words, voice lines with measured times, sound, numbers, sources, a list of checks, and production notes at the end.
2. Run everything from the top folder of this repository. The tools are in `videos/kit/`:
   - `canvas.cjs` turns a page that draws one frame at a time into a film, stills or a contact sheet. `kit.js` has small helpers for such pages.
   - `finish.py` puts the sound on, sets the loudness, checks the file and makes contact sheets.
   - `film.cjs` films the site in portrait, frame by frame. `FILM_GPU=1` and `FILM_CHANNEL=msedge` are for a computer with a graphics card and have not been tried.
   - `say.py` makes the voice (Kokoro, free, local) and measures every line.
   - `music-box/` is the finished tune for film 10, with a rough mix. `weigh-it/` is the galaxy and the string sound for film 06.
3. Put finished films in `videos/final/`, which git ignores. Report how long each took to render, and its length.
4. Do not post any film. That is the owner's to do.

## Known and not known
- Every voice line was spoken with the real voice twice, and the lengths match the scripts.
- Pictures were judged on stills. Nothing has been seen in motion.
- Nobody has listened to any of the sound. It has only been measured, so the first cuts need a person's ear.
- The hardest parts: the joins between the 3D sea, the flat map and the points in 03; the loop in 01; the turn at 41 to 51 seconds in 02.

## The rest of this folder
- `sketches/` has one folder per film with stills and the code that drew them. The stills show the look. Where a sketch and its script disagree, the script is right. The code is rough, and its paths point at a machine that is gone.
- `notes/` is how the ten were chosen: the brief, the final list with its rulings (`SLATE.md`), 28 pitches, the debate and the reviews. Older wording and numbers in there were later corrected. If one of the ten fails, the reserves are, in order: Now You Point, One Pixel a Year, Because, The Ace.
