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
  - Nobody right now.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E31, E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Recent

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

### 20 December 2026 — Song Studio: Stop while the lead sheet loads (Claude, Main chat)

**Why:** reviewing release B turned up a bug. Pressing Stop on the lead sheet while its piano sounds were still
loading did nothing, and the music then started; changing page or opening another song had the same cause.

**What changed** (`eaa4a272`, live in app `17dddc29`): `playChart` in `templates/song-studio.html` counts as
playing from the press, and gives up if it was stopped while loading. The one-instrument spec in
`tests/e2e/song-studio.spec.ts` covers Stop; it fails without the fix.

**Tested:** standard checks pass on `eaa4a272`. The full browser suite ran on the same code in two halves side by
side (`pnpm run test:e2e --shard=1/2` and `2/2`, about 22 minutes): 1,134 passed, 8 skipped, 3 failed (latency
bench wired and bluetooth-200, `settings.spec.ts:20`). Those three passed 3 of 3 alone. The latency benches
measure timing, so run them on a quiet Mac; the settings spec reads `lab` before the tool has made it.

**Left:**

- Phones get release B and this fix in their next build (42, not started).
- From release B: one instrument is only recognised after a separation; the lead sheet's Play has no marker and
  ignores the loop; the full score writes an added ninth as "Cm(9)".
- Guitar shapes: the chat "Guitar chord voicing logic" found unplayable suggestions from `voicings.ts` and waits
  for Bryan's yes to use chords-db first.

**Next step:** Bryan answers [E31](docs/human-tasks.md#e31). If yes to measuring: run the bass and guitar models
through the full-score bench (`scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts`).
