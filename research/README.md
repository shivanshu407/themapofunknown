# How the writing was checked
- `CHANGES.md` lists every correction with its source, and what is still unsupported.
- `BRIEF.md` is the schema and the voice for an entry, `FACT-CHECK.md` the instructions for the check. `node research/check.mjs content/*.json` tests all six files.
- `evidence/` has one line per claim checked, and in `evidence/originals/` the six files as they stood before the check.

The corrected writing is `content/*.json` at the top of the repository. Never build the site from this folder.
