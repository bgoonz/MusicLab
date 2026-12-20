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

**Later on 20 December (Fable, second session; commits `fbde5303` to `8dd131c6`)**

Read `tests/bench/guitarset/errors.md` (top table, Taps block) and `tests/bench/strums/report.md` first.
- **Where the losses were, with true beats:** not wrong places but notes never written. In a chord's half bar
  only whole strums were written; arpeggios, two-string chugs and lone bass notes were dropped.
- **Writer (`reduce.ts`):** struck notes short of a strum are written, but only from `lines.struck`, the notes
  whose attacks are sure. The host now sends them (`STRUCK`, onset 0.6, frame 0.4 in `note-lines.ts`); an
  older host sends none and the page stays as it was. Strum bench F1 86 to 89; GuitarSet comp page F1 57 to 69
  with true beats. With the app's recall-first decode the same writer put 763 false attacks on the strum bench.
- **Swing (`rhythm.ts`):** only a swung pair is written as straight eighths; a triplet stays a triplet.
- **Local timing:** `beatsFromTaps` (`taps.ts`), `grid.loose`, known beats carried over the rest of the song
  (`carry`), one downbeat alone sets the bar. Song Studio's Fix timing: tap along while the song plays; "A bar
  starts here" holds as a downbeat when there are taps. Simulated on GuitarSet, 16 taps and one marked bar:
  comp page F1 84 (ceiling 86) with true notes, 64 (69) with Basic Pitch; solos 54 to 56 (ceiling 72 to 75).
- **Bench:** the truth's feel is measured per clip; swung eighths may be written at tick 6 or 8; a fixed-origin
  page score; attacks scored once; own beats; `--struck=`. `report.md` of the GuitarSet bench predates part of this.
- **MuScriptor** (weights CC BY-NC, gated; Bryan accepted and logged in on 20 Dec): a private measurement only,
  see `tests/bench/guitarset/muscriptor.md`. Its beats are Beat This! plus a fit, not its own network.

**Known and open**
- `tests/e2e/usability.spec.ts:262` (Print Blank Staff Paper's Save download) failed twice in the agent's
  run and was not checked on a clean base. Settle it when main is merged in, before any release.
- Five other specs failed under load and passed alone (merge-transcribe-helper x2, standard-metronome,
  template-quality-tuner, templates.spec.ts:1159).
- With taps and no known bar length, a slow shuffle is written in 6/8 (two beats a bar); 12/8 is not supported.
  A marked bar that disagrees with the notes by a beat makes the meter 2/4 with a pickup.
- Tap times are within about 7 ms of the player's own clock (measured in Chromium); the output delay comes
  from the tool frame's audio context, not the player's, so Bluetooth may be off. Not tried on a phone, with a
  real mouse, or on a slowed song.
- The carry follows a loose soloist off the click on about 2% of GuitarSet beats; GuitarSet is played to a
  click, so it was not tuned further to it (a gentler setting loses every song that slows 15%).
- Basic Pitch, Beat This! and YourMT3+ were trained on GuitarSet: its numbers flatter them. The strum bench is
  the only check that is not GuitarSet, and it is rendered. Real, unfamiliar band recordings are still the
  missing test (see `docs/proposals/live-band-rhythm.md` on main).

**Left, in order**
0. Done since the list below was written: items 1 and 2 (the error breakdown and the unit tests), and the
   first half of 3 (local timing fixes). Next: read the MuScriptor result if it is in; merge main; run
   `npm run checks -- release`; settle usability.spec.ts:262; then the release in Bryan's order.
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
