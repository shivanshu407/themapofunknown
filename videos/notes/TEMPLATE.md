# How to write a finished script

One file per film, in Markdown, saved to videos/scripts/<file name from the slate>. The maker is a different Claude who has never seen this room, the debate or the other films, and who will read ONLY your file.
So: no reference to other pitches, writers, films or /tmp paths. Everything needed to make the film is inside, except the general production notes (how to run and film the site, how to make the voice, how to render, the safe areas, delivery format, how to check), which I add to every file after yours. Do not write those; do write anything special to this film.

Use these headings, in this order:

`# NN · Title` then one sentence that would make a stranger want to see it.

`## At a glance` a small table: length, frame rate, voice (Kokoro id, accent, speed), music and sound in one line, colours (hex), mystery ids, which part of the site it shows, one line on how this film should feel.

`## What the film is` 80 to 150 words. The idea, the turn, and why the site belongs at the end of it.

`## The hook` frame one described so exactly that two people would draw the same picture; first words on screen; first words spoken or first sound; what has changed by 1 s and by 2 s. Then two spare hooks for testing, both honest.

`## Shot by shot` the heart of it. One table: Shot | Time | Picture (what is where in the 1080 by 1920 frame, what moves, how it becomes the next shot) | Words on screen (exact, in bold) | Voice (exact) | Sound. No gaps in the timeline. Something changes on screen at least every four seconds, or the stillness is on purpose and you say so.

`## Voice-over, clean` one line per caption, numbered v1, v2..., exactly as spoken, with its start time and measured length. Give a separate "say it as" spelling wherever a name or number could go wrong. (Films without a voice: `## Words on screen, clean` with start time and seconds on screen for each, at least 0.35 s per word plus half a second.)

`## Sound` the plan in time order: what plays, how it is made (synthesis recipe or MIDI instrument, key, tempo, level), where the silences are.

`## Look and motion` type, colours, line weights, texture, how things move, what to avoid. How to draw the hard things.

`## Site footage` each piece of real site film needed: which page or mystery, layout, camera move or taps, seconds, and what must be readable. Quote the button and heading text exactly as it is on the site.

`## Numbers and recipes` simulation parameters, seeds, geometry, data, formulas, sizes. Anything you ran yourself, with the result. Include short code where a sentence would be vague.

`## Why every line is true` a table: line in the film | what the site's entry says, quoted | entry id. Include the hedges. Mark arithmetic as arithmetic.

`## Do not` the mistakes this film invites.

`## Done when` 6 to 10 checks that can be answered yes or no by looking at the finished file.

`## Post` title (under 70 characters), caption (under 300 characters, no hashtags stuffed in, one line that invites a reply), cover frame (time and why).

## Standards
- Time the voice for real. Put your lines in a text file as `v1 | words` and run
  `~/tts/bin/python videos/kit/say.py lines.txt /tmp/room/say-<film>/ --voice <id> --speed <n>`
  It prints the true length of every line. Build the timeline from those numbers, with air. If it does not fit, cut words, never speed the voice past natural. Aim for 135 to 150 words a minute; the American voices need `--speed` near 0.8 to 0.85 to get there.
- Read your voice-over as a stranger who has not read the entry. Every sentence must be understood on one hearing. Cut every word that only sounds good.
- On-screen text is never a second, different sentence competing with the voice. Either it is the caption, or the voice is silent, or it is a label of three words or fewer.
- The film must make sense with the sound off.
- Safe area for words: x 60 to 950, y 250 to 1500.
- Site address on screen for at least 3 seconds, at least 54 px: themapofunknown.vercel.app
- Use only facts in the entries. Read the full entries you use in content/*.json.
- The site is running at http://localhost:3100 for you to look at with Playwright, and videos/kit/film.cjs films it in portrait (read its header). Take stills to check that what you ask for exists and looks as you say. Keep any test render short. Four processor cores are shared by four writers.
- If a simulation, a sum or a shot is the point of the film, run it and look at it before you promise it.
- Length of the file: as long as the maker needs, usually 1,800 to 3,000 words. Precise beats long.
