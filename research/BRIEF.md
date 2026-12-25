# Writing brief: The Map of the Unknown

A public website that maps everything unexplained in nature, for people who already love science and the universe. Readers
should close it feeling awe at how much nobody knows AND an itch to go and solve something. The map is an island (what is known)
in an ocean (what is not). Every open question is a named place in the water. Its depth is the number of years it has been open,
so the date each question was first asked matters. No human history or lost-civilisation topics.

You write the entries assigned to you as one JSON file. The site is generated from it directly, so accuracy and exact schema matter.

## Standards
- Today is 24 December 2026. Check the CURRENT state of each question by web search (WebSearch mode "standard" first; "extended" only
  when results look thin or old). Things changed a lot in 2025 and 2026. Never write from memory alone what a search can check.
- WebFetch has a small shared budget. Prefer search; fetch only where a claim hinges on it. If a fetch is refused, move on.
- Every URL must be one you actually saw in a search result or fetched. Never construct one. Prefer DOI/arXiv/journal, observatory,
  agency, university or museum pages, and good science journalism (Quanta, Nature news, Science news, Symmetry). No content farms.
- Every number must be supported by one of the entry's sources. If you cannot support it, leave it out.
- Say who disagrees where experts disagree. Do not call a disputed thing settled, or a settled thing open.
- `asked.year`: the first recognisable posing of the question that a specialist would accept, with who and where. If it is truly
  ancient or arguable, pick the defensible date and set approx true. Negative numbers are BCE.
- Do not put the owner's name or the repository in any search query.

## Voice
Plain, concrete, exact. Written for someone who reads Quanta for fun; a curious 15-year-old can follow the first half.
Start with a person, a place, an object, a number. Short sentences mixed with longer ones. No hype ("mind-blowing", "mysterious",
"fascinating", "delve", "tapestry"), no rhetorical questions stacked up, no "not X but Y" constructions, no em dashes, no
"remains unknown" endings, no exclamation marks. British spelling. Original wording only: never copy sentences from sources; a quotation must
be under 15 words, exact, attributed in the text, and at most one per entry.

Model of the voice (an entry on magnetic monopoles, abridged):
> On Sunday 14 February 1982, in an empty Stanford laboratory, a detector recorded a single jump. It was the size a north pole with no
> south would make. Blas Cabrera found it on Monday. It has never happened again.
> Electricity does come in single ends: electrons are minus, protons are plus. Our theory of electric charge does not require the two to
> match so exactly. In 1931 Paul Dirac found something that would. If one lone magnetic pole exists anywhere in the universe, electric
> charge everywhere must come in equal steps.

## Schema (one JSON file: {"questions":[...], "answered":[...]})
Each question:
{
  "id": "dark-matter",              // exactly the id from the list below
  "field": "cosmos",
  "name": "Dark Matter",            // place name on the map, at most 22 characters, title case
  "question": "What is most of the matter in the universe made of?",   // at most 14 words, plain
  "status": "open",                 // open | disputed (evidence itself is contested) | framing (experts dispute whether it is a well-posed question) | claimed (an answer has been announced and is under review)
  "asked": {"year": 1933, "approx": false, "who": "Fritz Zwicky, weighing the Coma cluster of galaxies"},   // who: at most 90 characters
  "scene": "...",                   // 35-60 words. A person, a place, a moment, or an observation you can picture
  "known": "...",                   // 60-95 words. What we do know, with at least one hard number. The surprising part
  "unknown": "...",                 // 50-85 words. Exactly where knowledge stops and why the obvious answer fails
  "ideas": [ {"id":"axions","name":"Axions","text":"..."} ],   // 2-4 leading explanations; text at most 45 words with its best argument AND its main trouble
  "settle": "...",                  // 20-45 words. The observation, experiment or proof that would settle it. Say so if nothing could
  "next": {"when":"2027","what":"...","url":"..."},   // a real scheduled result or mission, at most 22 words, or null
  "working": [ {"who":"LUX-ZEPLIN, South Dakota","what":"...","url":"..."} ],   // 2-3 groups active now; what: at most 18 words
  "help": [ {"what":"...","url":"..."} ],     // 0-2 ways an ordinary person can really take part today (citizen science, distributed computing, reporting). Empty if none is real and running
  "sources": [ {"title":"...","by":"...","year":2025,"url":"..."} ],   // 3-5; at least one paper or primary source and at least one readable article
  "doors": [ {"to":"hubble-tension","why":"..."} ],   // 3-5 links to other ids. See below
  "checked": "2026-12-24"
}
Doors are the best thing on the site. `why` is 20-45 words saying how the two questions actually bear on each other: ideally "if this turned out to
be true, then that". It must read correctly whichever of the two the reader is coming from, so name both sides and never write "this question".
At least one door per entry must cross into a different field where an honest link exists. No honest sentence, no door.

Each answered question (things that used to be unknown, shown as land on the coast):
{ "id":"...", "field":"...", "name":"...", "question":"...", "asked":1916, "answered":2015, "how":"35-60 words", "url":"..." }

## All question ids
quantum: measurement, entanglement, quantum-computers, superconductors, glass
gravity: quantum-gravity, nature-of-time, arrow-of-time, black-hole-interiors, information-paradox, holography, three-dimensions
cosmos: inflation, dark-matter, dark-energy, matter-antimatter, fate-of-the-universe, hubble-tension, beginning, early-black-holes, cosmic-size, fast-radio-bursts
particles: weak-gravity, magnetic-monopoles, neutrino-mass, three-generations, constants, cosmic-rays
earth: earthquakes, earths-water, plate-tectonics, inner-core, ball-lightning, moon-origin, planet-nine, great-unconformity
ocean: deep-sea-life, eels, deep-biosphere, whale-song, milky-seas, dark-oxygen
life: origin-of-life, are-we-alone, complex-cells, cambrian-explosion, sex, ageing, animal-navigation, body-shape
mind: hard-problem, sleep, dreams, memory, anaesthesia, machine-consciousness, animal-minds
maths: riemann, navier-stokes, p-vs-np, collatz, goldbach, twin-primes, perfect-numbers, inscribed-square, why-maths-works

## Before you finish
Run `node research/check.mjs <your file>` and fix everything it reports. Do not touch any repository. Do not spawn agents.
Hand back in under 200 words: the file path, anything you could not verify, and any entry whose status you were unsure about.
