# Writers' room brief: ten portrait videos for The Map of the Unknown

## The job
Ten finished scripts for ten short portrait videos. Each one hooks a stranger, gives them a real piece of the unknown, and then reveals the website
**themapofunknown.vercel.app** as the place where that feeling continues. They come in different styles, storytelling among them, and together they show how deep the site goes. All ten are PORTRAIT.
Every video is made from start to finish by an AI working alone with code. Nobody is filmed.

## Who watches
Someone who already loves science and the universe: reads Quanta, watches long physics videos, is bored by "scientists are baffled". Skip the basics.
They should end up with two feelings at once: awe at how much nobody knows, and an itch to go and solve something.
Scope is mysteries of nature. No human history topics, no lost civilisations, no conspiracy tone.

## What the site is (all checked against the code, use these numbers and no others)
- An ocean in 3D. The island is what is known. Every light under water is an open question. **One rule: the deeper it lies, the longer nobody has known.**
- 66 open mysteries in 9 seas (Cosmos, Gravity and Time, Quantum, Mathematics, Mind, Life, Deep Ocean, Earth and Planets, Particles). 9 answered ones stand on the island with the date and how it was done.
- Opening: a blank sheet says "Draw a loop." You draw any shape; the site finds a real square whose four corners touch your line; tells you every loop a hand can draw has one, and for the wildest loops nobody has known since 1911; your loop becomes a hole and you fall through it into the sea.
- 186 trails join the mysteries, each with a sentence on how the two bear on each other. 106 of them cross from one field to another. Every mystery can be reached from every other, in five steps at most.
- Seven hands-on experiments: find the square in your loop; weigh a real galaxy (NGC 3198, 43 measured speeds); burst 300 particles from a corner and reverse every one; build the primes out of 100 waves; run any number through Collatz; choose how the universe ends; fire particles at two slits and watch.
- 216 leading ideas you can back ("Where would you put your money?"), and a box to leave your own theory. No account needed.
- Every mystery: a scene, what we know, a black band reading "Knowledge stops here", what nobody knows, what would settle it, the leading ideas, where it leads, who is working on it, sources and the day it was checked. 329 sources in all. 171 entries for groups working on them now. 16 mysteries list a way an ordinary person can take part today; 23 have a dated result coming ("Coming up" tab).
- Lights differ: steady = open (56), flickering = evidence disputed (3), hollow ring = experts doubt the question (5), pink and rising = an answer has been announced and is being checked (2: Riemann, Navier-Stokes).
- Oldest: 8 questions from about 375 to 300 BCE (eels, sleep, dreams, ageing, the beginning, size of the universe, time, life elsewhere). Youngest: Dark Oxygen, 2024. Add up the years all 66 have been open: a little over 26,000.
- A whale drawn in contour lines circles the mountain. Optional sound: the sea, made live in the browser, sinking in pitch as you go deeper, with a sonar ping on each light.
- Free, no sign-up, no adverts, works on a phone. "A hobby project, made out of curiosity." Code is public.
- "Take me somewhere" button drops you on a random mystery.
See it: `videos/sketches/` has stills of it in a tall frame.

## The facts
Full entries with ideas, trails and sources: `content/*.json`.
**Every scientific claim in a script must be supported by those entries.** No outside facts, even true ones, unless they are arithmetic or common knowledge that needs no source.
Keep the entries' hedges: if the site says "about" or "is thought to", so do you. Never call a disputed thing settled, or a settled thing open.
The two "claimed" maths answers involve AI companies. Do not build a video on them. Showing the pink lights with "an answer has been announced and is being checked" is fine.

## What can be made (tested here)
- **The real site, filmed frame by frame in portrait**: 1080x1920 at 30 or 60 fps, any camera path through the 3D sea, any mystery opened, trails lit, experiments running, the loop being drawn. This is our best footage. Use the phone layout for reading, the bare sea (interface hidden) for cinema.
- Anything drawn in code: 3D scenes (three.js), 2D animation, kinetic type, contour-line drawing in the site's own style, simulations, particle systems, charts, paper cut-out, ink, chalk, pixel art, old-instrument looks, diagrams.
- Voice: Kokoro text-to-speech, natural, calm, with British and American voices of both sexes. It handles plain sentences best. No shouting, singing, sobbing or character acting. Numbers and odd names must be written so they are said right.
- Sound: synthesised drones, pings, noise, water, ticks, impacts, and MIDI music through a General MIDI soundfont (piano, strings, vibraphone, music box, choir pads and so on).
- NOT available: footage of real people, faces, celebrity likeness or voices, stock footage that must be licensed, trending songs, photo-real AI video. Do not write shots that need them. If a public-domain picture (NASA, NOAA) would help, name a drawn fallback too.
- Site fonts Alegreya and Alegreya Sans are free. Palette: sheet #fbf6e6, ink #10212b, land #f2dfa7, shallow #bfe3e6, mid #3b86a4, deep #0c2c49, abyss #071b31, foam #eaf6f5, magenta #c2186b, lit magenta #ff8abb. A video may leave this look on purpose for its story, but the site must look like itself.

## Rules of the frame
1080x1920. Keep words and faces of things out of the top 250 px, the bottom 400 px and the right-hand 130 px, where apps put their buttons. Body text at least 54 px, captions around 64 px. It must work with the sound off: burned-in captions for all speech. It must also reward sound on.

## Taste
- First frame is the most striking frame. No logo, no greeting, no "did you know", no "what if I told you", no "in this video".
- The hook makes a true promise and the video pays it. No fake jeopardy.
- Concrete beats big. A person, a place, an object, a number. "Nobody has ever seen an eel egg in the wild" beats "the mysteries of the deep".
- Banned: mind-blowing, baffled, mysterious, fascinating, unlock, delve, tapestry, journey, "remains a mystery", exclamation marks, stacked rhetorical questions, "not X but Y" tics, em dashes in voice-over.
- British spelling. Voice-over at 135 to 150 words a minute, with room to breathe. Leave silence where the picture is doing the work.
- The site is the payoff of the story and never an advert bolted on the end. By the time it appears the viewer should already want it to exist. Show it doing something, and show a different part of its depth in each video.
- Never invent visitors, theories, vote counts, testimonials or view counts. An example theory typed on screen must read plainly as the viewer's own turn.
- The ten together must feel like ten different films. Different style, pace, voice, length, opening device, sound, and site feature. Lengths may run from about 20 seconds to about 100.
