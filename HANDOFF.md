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

- **Live** (20 Dec, 00:22 UTC): app `17dddc29`, sandbox and Worker `ef0219b3`; golden path 21 of 21.
  `npm run status` reads the live markers. Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **On main, not deployed yet:** nothing but notes.
- **Who is on what** (one line each; add yours before you start, remove it when you stop):
  - Claude (Fable, with subagents): Song Studio transcription plan, phases 0-3 (SDK song score, MIDI,
    Song Studio template, offline model trials). Branch `claude/song-transcription`, worktree `~/Developer/pl-transcription`.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E31, E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Recent

- 20 Dec UTC — Codex wrote [the transcription plan](docs/plans/song-studio-transcription.md): local fixes first,
  models only if benches prove them, no spending approved. Detail in `032c4cbe`.
- 20 Dec UTC — Song Studio Stop works during lead-sheet sample loading, live on app `17dddc29`.
  Phone build 42 is pending. Test details and prior open items are in `36fccdbb`.
- 19 Dec: Song Studio release B live on `ef0219b3` (T3 Code): one chord namer for the SDK, one instrument written
  as held chords, Play plays the page. [Feature note](docs/features/song-studio.md),
  [note-model research](docs/proposals/note-models.md).
- 19 Dec — Codex checked the live release `ebb83871` (startup priority for the tool, selected click samples,
  one Library query: 705–857 ms sooner on a first visit). Next there: a smaller app shell for practice links.
- 19 Dec — Cursor shipped the Polyrhythm Trainer microphone default on phones and fixed the Tuner hold test.
  Timing Trainer and Groove Pads still mention Space on phones. Rhythm Reading and Trade Fours open on tap.
- 19 Dec: one handoff and short rules; U8 and the Android guest preview merged. Git has the detail.
- 19 Dec, earlier: orchestrator era. Many parallel sessions, claims, resume files and `docs/status.md`. Its
  last state is in [docs/status.md](docs/status.md) and [docs/resume/](docs/resume/README.md) (both retired).

## Latest

### 20 December 2026 UTC — Song Studio transcription, phases 0 to 2 and benches (Claude, branch `claude/song-transcription`)

**Nothing is merged or deployed.** All work is 13 commits on `claude/song-transcription` in the worktree
`~/Developer/pl-transcription`, clean tree at `f6edc7a4`. Read [the architecture note](docs/plans/song-studio-architecture.md)
first, then [the plan](docs/plans/song-studio-transcription.md).

**Bryan's rules for this work (20 Dec):** no new heavy benches until the chord shapes release is live, then
one at a time (re-scoring cached model output is light and fine). Release order: chord shapes, Sunburst UI,
this branch, Template refactor. Before deploying this branch: merge main into it, run the full suite
(`npm run checks -- release`). Fable does the hard reasoning itself (rhythm, strums, time map) and hands
tests, benches and mechanical edits to Sonnet or Opus subagents.

**Built on the branch**
- SDK (`packages/sdk/src/song`): every written note keeps its played `time`, `duration`, `velocity`;
  `SongScore.tickAt` (inverse of `timeOf`); `songScore(..., { layout: "chords", strums: true })` writes each
  strum (read from the model's notes before `joinNotes`, see `reduce.ts`); `options.grid` keeps beats that
  are known (`rhythm.ts` `knownGrid`); `toMidiSong(score, { performance })` and `toMidi` `tempos`.
- Song Studio template: strums by default with "Chords written: Each strum / Held"; layout, strums and staves
  saved per song, and an explicit single instrument blocks stem-derived parts; "MIDI, as written" and
  "MIDI, as played"; the lead sheet and the Full score player swing.
- Benches: `tests/bench/strums` (rendered, known strike times), `tests/bench/guitarset` (24 real recordings,
  24 more reserved as HOLDOUT and never run), `tests/bench/realism` (`--realism=room|phone` on the older
  benches). Model outputs and envs: `~/.cache/practice-lab-note-models`, `~/.cache/practice-lab-guitarset-bench`.
  The guitar-gaps, Beat This! and YourMT3+ Python envs still live only under `/private/tmp/claude-501/...4267fee3.../scratchpad/research/envs`
  and are lost on a reboot; recreate with uv if needed.

**Measured**
- Strum bench: strums found 31% to 91%, precision 87% to 78% (F1 45 to 84). Known limit: fingerpicking over
  ringing strings reads as strums.
- GuitarSet notes F1: Basic Pitch 58, guitar-gaps 87, Dettato 86, YourMT3+ 91. Page level (right note, right
  bar and tick) all four score 29 to 43% on their own beats: the writer and the beats are the bottleneck, not
  the note model. Beats F (beat / downbeat): ours 57 / 26, Beat This! final 81 / 68, small (8 MB) 76 / 63;
  Beat This! is weak on a lone line and hurts solos when trusted blindly.
- With true beats as `grid`: bar lines 100% right, a line's page 52 to 72% (Basic Pitch), comp 51 to 58%.
- Realism: round trip 53 clean, 47 room, 44 phone (held out 44, 25, 25).

**Left, in order**
1. An agent was classifying where the remaining page errors go with true beats (`tests/bench/guitarset/errors.ts`,
   `errors.md`). If those files are missing or uncommitted, rerun that task: it is light. Fix what it shows in
   `rhythm.ts` (subdivision, swing all-or-nothing, strum grouping), re-score, and only then look at the HOLDOUT.
2. Tests for the raw-note strum detection and for `grid` (unit tests in `song.test.ts`, `rhythm.test.ts`).
3. Local timing fixes in the template ("beat one is here" at any bar, taps) feeding `options.grid`; today's
   Fix timing is global. Then decide with Bryan on Beat This! small as an optional 8 MB download for strummed
   and band material, chosen against our own beats by which reading fits the notes better.
4. Held heavy runs, one at a time after chord shapes is live: commands at the end of `tests/bench/realism/report.md`.
5. Not verified on a device: swung playback by ear, WebKit playback, stems arriving mid-play.
6. Before release: merge main, `npm run checks -- release`, rollback row, deploy sandbox, worker if touched, app.
   Then remove the **Who is on what** line on main.
