# Ten short films about The Map of the Unknown

**Where this stands, 25 December 2026: all ten films are made.** They have been looked at one frame a second and more closely round the hardest cuts, and their sound has been measured. Nobody has listened to them yet, and none has been posted.

Rules for every film: portrait only, 1080 x 1920. Made from start to finish with code. Hook a stranger, give them a real piece of the unknown, then show the site. Every claim must be supported by `content/*.json`.

| Film | Script | Length | Frames a second | Size | Voice | Time to draw |
| --- | --- | --- | --- | --- | --- | --- |
| [01 Stay Awake](films/01-stay-awake) | [script](scripts/01-stay-awake.md) | 51.8 s | 30 | 22 MB | yes | 10 min |
| [02 One of These Comes Back](films/02-one-of-these-comes-back) | [script](scripts/02-one-of-these-comes-back.md) | 76.8 s | 60 | 89 MB | yes | 13 min |
| [03 The Middle of the Night](films/03-the-middle-of-the-night) | [script](scripts/03-the-middle-of-the-night.md) | 75 s | 30 | 63 MB | yes | 15 min |
| [04 Say Stop](films/04-say-stop) | [script](scripts/04-say-stop.md) | 69 s | 30 | 61 MB | yes | 10 min |
| [05 One of These Lines Is False](films/05-one-of-these-lines-is-false) | [script](scripts/05-one-of-these-lines-is-false.md) | 55 s | 60 | 30 MB | none | 11 min |
| [06 Weigh It](films/06-weigh-it) | [script](scripts/06-weigh-it.md) | 60 s | 30 | 56 MB | yes | 14 min |
| [07 One Second Is One Year](films/07-one-second-is-one-year) | [script](scripts/07-one-second-is-one-year.md) | 76 s | 60 | 71 MB | yes | 15 min |
| [08 Stops at 38](films/08-stops-at-38) | [script](scripts/08-stops-at-38.md) | 60 s | 30 | 75 MB | yes | 4 min |
| [09 One More, Then Sleep](films/09-one-more-then-sleep) | [script](scripts/09-one-more-then-sleep.md) | 84 s | 30 | 86 MB | yes | 11 min |
| [10 The Music Box](films/10-the-music-box) | [script](scripts/10-the-music-box.md) | 60 s | 30 | 54 MB | none | 13 min |

The times are from a cloud machine with four processor cores and no graphics card, with several films being drawn at once, so one film alone is faster. The plan was to make five of them on a laptop to see which side is faster. No laptop was connected, so the cloud made all ten and there is no comparison.

The title and caption to post with each film are under "Post" in its script. Switch on the "AI-generated" label when posting.

## To make or change a film
1. Run `npm ci` and `npm run build`. The films take their fonts and the map from them. Then run the site at http://localhost:3100: `node scripts/dev-server.mjs dist 3100`.
2. From the top folder of this repository run `videos/films/<name>/make.sh`. It makes everything from nothing: voice, footage of the site, picture, sound and cover. The finished film and its cover land in `videos/final/`, which git ignores. The top of each `make.sh` says how to redo only a part.
3. It needs Node with Playwright, ffmpeg, FluidSynth with `FluidR3_GM.sf2`, and a Python with numpy, scipy, soundfile, mido, pillow and Kokoro (`~/tts/bin/python` unless told otherwise).
4. Do not post any film. That is the owner's to do.

The tools are in `videos/kit/`:
- `canvas.cjs` turns a page that draws one frame at a time into a film, stills or a contact sheet. `kit.js` has small helpers for such pages.
- `finish.py` puts the sound on, sets the loudness, checks the file and makes the cover and contact sheets.
- `film.cjs` films the site in portrait, frame by frame. `FILM_GPU=1` and `FILM_CHANNEL=msedge` are for a computer with a graphics card and have not been tried.
- `say.py` makes the voice (Kokoro, free, local) and measures every line.
- `music-box/` is the tune for film 10. `weigh-it/` is the galaxy and the string sound for film 06.

## Known and not known
- Every film is 1080 x 1920 with the length its script asks for, at -14 LUFS, with no peak above -1 dBTP.
- Every voice line was found in the finished sound at its planned time, louder than what is under it. Whether it sounds good is for a person's ear.
- In 02 the picture is squeezed a little harder than in the others, to stay under 100 MB.

## The rest of this folder
- `sketches/` has one folder per film with stills and the code that drew them. The stills show the look. Where a sketch and its script disagree, the script is right. The code is rough, and its paths point at a machine that is gone.
- `notes/` is how the ten were chosen: the brief, the final list with its rulings (`SLATE.md`), 28 pitches, the debate and the reviews. Older wording and numbers in there were later corrected. If one of the ten fails, the reserves are, in order: Now You Point, One Pixel a Year, Because, The Ace.
