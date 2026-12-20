# Handoff

The one running note for whoever works on Practice Lab next (1 to 3 agents at a time). Read it top to bottom
before you start.

**How to update it** when you finish a stretch of work, in the same commit as the work:

1. Fix anything under **Now** that your work changed.
2. Squeeze the entry under **Latest** into one or two lines at the top of **Recent**. Git has the detail.
3. Write your own **Latest**: what changed and why, what is live, what is left, and the exact next step.
   This is the only part written in full detail.

Two agents finishing at once each add their own **Latest** heading; the next one squeezes both. Keep the file
under about 150 lines: drop the oldest **Recent** lines past 30.

## Now

- **Live** (19 Dec, 23:59 UTC): app, sandbox and Worker `ef0219b3` (Song Studio release B; golden path 21 of
  21). `npm run status` reads the live markers. Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **On main, not deployed yet:** nothing but notes.
- **Who is on what** (one line each; add yours before you start, remove it when you stop):
  - Claude, "Desktop homepage copy cleanup": home builder merged 19 Dec; worktree `recursing-euclid-f666bf`.
  - Claude, guitar chord shapes: merged; **running the release checks, then deploying sandbox, Worker and app**
    (20 Dec, from 00:30 UTC). This ships `eaa4a272` (Song Studio's Stop fix) too.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E31, E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Recent

- 19 Dec — Codex checked the live release `ebb83871` (startup priority for the tool, selected click samples,
  one Library query: 705–857 ms sooner on a first visit). Next there: a smaller app shell for practice links.
- 19 Dec — Cursor shipped the Polyrhythm Trainer microphone default on phones and fixed the Tuner hold test.
  Timing Trainer and Groove Pads still mention Space on phones. Rhythm Reading and Trade Fours open on tap.
- 19 Dec: one handoff and short rules; U8 and the Android guest preview merged. Git has the detail.
- 19 Dec, earlier: orchestrator era. Many parallel sessions, claims, resume files and `docs/status.md`. Its
  last state is in [docs/status.md](docs/status.md) and [docs/resume/](docs/resume/README.md) (both retired).

## Latest

### 19 December 2026 — Guitar chord shapes people can play (Claude, branch `claude/guitar-chord-voicing-logic-ccff45`)

Bryan found some guitar voicings unplayable, and they were. He said to merge and deploy.

`lab.voicings.guitar` now takes standard guitar and ukulele shapes from a checked list
(`packages/sdk/src/chord-shapes.ts`, built from chords-db, MIT, by `scripts/build-chord-shapes.ts`). chords-db has
its own mistakes, so the script screens every shape for wrong or missing notes, unisons and grips no hand holds.
Other tunings and rarer chords are still worked out, now with a model of the hand (`fretting.ts`): fingers in
order, real barres, stretches in millimetres. Shapes carry `fingers`, and `<lab-fretboard>`'s `mark` takes a
`label`, so Chord Play-Along (v11) and Chord-Change Minute (v11) show finger numbers. Smooth voice leading counts
how far the hand travels. Fretboard Shapes and AI-built tools get the same shapes with no change of their own.

**Cost** — about 15 KB more compressed JavaScript in every tool.

### 19 December 2026 — Song Studio: chord names, one instrument's score, one chord namer (Claude, T3 Code)

**Why:** Bryan opened one of his own takes (one clean electric guitar, 36 s, 120 BPM, G minor). Its Gm6 came out
as Gm, the score was "random notes from the chords", Instruments had no guitar, Play on the lead sheet played
the recording, and Settings was a jumble. He also asked how others solve transcription, and (through the old
orchestrator) for the SDK's three chord namers to become one.

**What changed** (all live; the detail is in [the feature note](docs/features/song-studio.md) and the commits):

- **Chord names** (`b19b5cfd`, live since `ebb83871`). The app also answers each beat's pitch classes in the
  middle of the range (`analysis.middle`); `chord-beats.ts` finishes a chord's name from what rang through its
  span there: 6, m6, add9, m(add9), 9, m9, maj9, dim7, 7sus4, aug. A tone is named only when nothing else
  outside the chord sounds beside it, which is what tells a guitar holding Gm6 from a tune over Gm. Roots are
  spelled by key (F#dim7 in G minor, C#m in E major). The tempo is settled over two bars (his take read 123).
- **One chord namer** (`cadefcd3`). `packages/sdk/src/chord-names.ts` holds the chord types, the spelling and
  the symbol for `chordChart`, `chordTimeline(notes)` and `chordsIn`. Each engine keeps its own weights.
  `chordsIn` answers `symbol` ("C") beside tonal's `names` ("CM"). New: `lab.theory.chordSymbol`, `chordTypes`.
- **Release B** (`a636dbfb`). A separated part says how loud it is (`level`); no voice and no drums is one
  instrument, written whole. `layout: "chords"` (`song/reduce.ts`) writes each half bar's chord once, held, with
  the runs between. Over the lead sheet and the score a switch says what Play plays; the lead sheet plays its
  tune over its chords. Instruments marks empty parts. Settings is in three groups; Written as is on the page.
- **Research** ([docs/proposals/note-models.md](docs/proposals/note-models.md)): six note models measured on
  this Mac. Basic Pitch is the weakest; a bass model on the separated bass part (notes right 32 % → 74 %) and
  a guitar model are the swaps worth making, on the existing Modal service. Their licences are unclear:
  [E31](docs/human-tasks.md#e31) is Bryan's.

**Tested:** `npm run checks -- release` on `bb0b075e` (the code that is live): 1,141 passed, 0 failed; rules
tests pass. Both chord engines (`npx tsx scripts/chord-accuracy.ts --engine both`: Basic Pitch 83.1 / 77.7 /
75.3, features 94.9 / 91.3 / 90.7) and the band bench (98.7 root, 98.2 major/minor) score the same before and
after the namer merge. Live, read-only: Bryan's take shows Gm6, Cm(add9), F♯dim7 at ef0219b3, the lead sheet's
Play plays the chart, no page errors.

**Left:**

- **One instrument is only found after a separation.** Opened plain, a chord instrument is still written as a
  band (a melody and a bass picked out) until the musician chooses One instrument playing chords under
  Written as. Telling the two apart before a separation needs something the app doesn't hear yet (drums or a
  voice in the mix).
- The lead sheet's Play has no marker on the page and ignores the loop. The full score writes an added ninth
  as "Cm(9)" (OSMD's own text).
- The app deploy ran from the main checkout again (clean before and after): Claude can't copy
  `apps/web/.env.local` into a release folder. Sandbox and Worker went from a clean folder.
- Worktrees `song-lab-audit` and `song-studio-b` are merged and clean: tag and remove them when tidying.

**Next step:** Bryan answers E31. If yes to measuring: run the bass and guitar models through the full-score
bench (`scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts`), which the research did not do.
