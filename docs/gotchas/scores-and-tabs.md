# Gotchas: scores and tabs

Bundled scores and tabs: licences and the text-tab format.

_Read this file only when you touch its area. Add a gotcha as one dated bullet in the closest file. When a test
starts enforcing one with a clear failure message, delete its bullet. All areas: [README](README.md)._

- **Score and tab sources: licence first** (10 December). Bundled files must be public domain, CC0 or CC BY. The Session's data licence forbids any use with LLMs (we have an AI builder), and classtab.org and the Nottingham ABC database state no licence: all three are out. OpenScore (CC0) and Mutopia (per piece; take PD and CC BY) are in. Details: [score library](../features/tools/score-library.md).
- **Writing text tab our reader reads back exactly** (10 December): `text-tab.ts` leaves out up to two leading dashes before a bar's first note, so a bar whose first slot is empty shifts. `scripts/score-library/build.mjs` puts every note two dashes into its slot and adds two dashes per bar.
- **A press while a score glides to its next line** (31 December): it counts for what was under the finger as it went down (`sheet-press.ts`). Left alone: for the few milliseconds between a frame being scrolled and being drawn there, Chrome gives a press to the page around it, and the score never hears of it. Only a scripted press or a processor slowed 20 times met that, so a browser test waits for the glide to end and presses for 80 ms (`score-stave-isolate.spec.ts`).
- **OpenSheetMusicDisplay with a stave hidden** (19 December, Score Player): a beam across two staves aims its stems at the hidden one (long lines over the score), so `RenderCrossStaffBeams` goes off while one stave is shown; and its cursor stays put on notes crossing from a hidden staff, which is why `<lab-sheet>` colours the notes playing (`GNote(note).setColor`) instead of showing it. `--lab-accent` is the ink's colour in both themes: use `--lab-key-lit` for a highlight on notation.
