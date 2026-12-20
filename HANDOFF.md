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

- **Live** (19 Dec): app, sandbox and Worker `ebb83871`. `npm run status` reads the live markers.
  Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **On main, not deployed yet:** Song Studio release B (`cadefcd3`, `a636dbfb`) and the note-model
  research note (`bb0b075e`). Those landed after the full suite on `ebb83871`.
- **Who is on what** (one line each; add yours before you start, remove it when you stop):
  - Claude, "Desktop homepage copy cleanup": home builder merged 19 Dec; worktree `recursing-euclid-f666bf`.
  - T3 Code, Song Studio release B: **deploying sandbox, Worker and app now** (19 Dec, about 00:00 UTC on the
    20th; Bryan said yes). Release checks on `bb0b075e`, the same code as main: 1,141 passed, none failed,
    rules tests pass. Nobody else needs to release it.
- **Waiting for Bryan's review:** `claude/guitar-chord-voicing-logic-ccff45`, guitar chord shapes (see Latest).
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Recent

- 19 Dec — Codex verified faster practice startup live on `ebb83871` (705–857 ms saved on first visits); next there
  is a smaller app shell for direct practice links. Goals: [practice plan](docs/plans/practice-improvements.md).
- 19 Dec — Cursor shipped the Polyrhythm Trainer microphone default on phones and fixed the Tuner hold test.
  Timing Trainer and Groove Pads still mention Space on phones. Rhythm Reading and Trade Fours open on tap.
- 19 Dec: one handoff and short rules; U8 and the Android guest preview merged. Git has the detail.
- 19 Dec, earlier: orchestrator era. Many parallel sessions, claims, resume files and `docs/status.md`. Its
  last state is in [docs/status.md](docs/status.md) and [docs/resume/](docs/resume/README.md) (both retired).

## Latest

### 19 December 2026 — Guitar chord shapes people can play (Claude, branch `claude/guitar-chord-voicing-logic-ccff45`)

**Not merged, not deployed: waiting for Bryan's look.** He found some guitar voicings unplayable, and they were.

`lab.voicings.guitar` now takes standard guitar and ukulele shapes from a checked list
(`packages/sdk/src/chord-shapes.ts`, built from chords-db, MIT, by `scripts/build-chord-shapes.ts`). chords-db has
its own mistakes, so the script screens every shape for wrong or missing notes, unisons and grips no hand holds.
Other tunings and rarer chords are still worked out, now with a model of the hand (`fretting.ts`): fingers in
order, real barres, stretches in millimetres. Shapes carry `fingers`, and `<lab-fretboard>`'s `mark` takes a
`label`, so Chord Play-Along (v11) and Chord-Change Minute (v11) show finger numbers. Smooth voice leading counts
how far the hand travels. Fretboard Shapes and AI-built tools get the same shapes with no change of their own.

**Cost** — about 15 KB more compressed JavaScript in every tool.

**Next** — Bryan tries it; then merge, `npm run checks -- release` and deploy sandbox and app. The change is in the
SDK, so the full browser suite has to pass first.
