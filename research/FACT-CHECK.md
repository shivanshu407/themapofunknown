# Fact-check brief

66 mysteries and 9 answered questions for the public site, in six JSON files here. The writers' web budget ran out, so many numbers come from memory.
Goal: every sentence on the live site can be defended. BRIEF.md holds the schema and voice; keep both.

For each entry: open its sources; confirm every number, date, name, quotation and status; confirm each `working` and `help` link is real and current;
confirm `next` is really scheduled; confirm each door's claim is honest. Fix the text in place (same voice, same length limits), or cut what cannot be supported.
Replace a source you cannot open with one you can. Set `checked` to the day you did it. Do not add or remove entries or change ids.
Run `node research/check.mjs content/*.json` until it is clean.

Check these first (writers flagged them as from memory or uncertain):
- cosmos: DESI 2.8 to 4.2 sigma; Dark Energy Survey 4.2 falling to 3.2; Hubble 67.4, 73.5, about 70; tensor-to-scalar limit 3.6 per cent; LHCb 2.45 per cent; CHIME 4,539 bursts; LZ 417 days; LID-568 at 40 times the limit; J0313-1806; Space Warps still open; Euclid June 2027; arXiv 2605.27221.
- physics: glass flowing 1 nm per billion years; 90 mg gold ball; Delft, satellite and quasar Bell tests; 10^104 entropy; IBM Starling 2029; LISA 2035; near 270 K and 151 K superconductors; help links.
- particles-mind: Amaterasu 23 detectors; ATLAS monopole limit 120 GeV; anaesthesia 338 patients, 11%; dream questions 36 people, 18%; rats 11 to 32 days; 13 of 19 parameters; Berkeley-Paris fine-structure gap; JUNO early 2030s; neuron dates 1871 and 1955; LHC@home and CREDO still running.
- earth: Planet Nine arXiv 2604.25990 (could change the entry); earthquakes, Bletery and Nocquet, Seismica 2025; great unconformity 2026 PNAS study; milky seas 1854; the Bloop 1997 and 2005.
- life: LUCA 4.2 billion years and 2,600 proteins; Greenland shark ages; mole-rat; godwit; 101.5-million-year microbes; 2,500 km of trench; ER-100; Rosalind Franklin and Dragonfly 2028; whale-song status after the November 2026 PNAS critique (perhaps "disputed").
- maths: riemann, navier-stokes, p-vs-np (exponential time hypothesis refuted; VP vs VNP), twin-prime gap 186. Be exact about what is machine-checked, what mathematicians accept, and what is only claimed. Report neutrally about the AI companies involved.

When finished, write research/CHANGES.md: one line per changed fact with its source, and a list of anything still unsupported.
