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
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Recent

- 19 Dec — Cursor shipped the Polyrhythm Trainer microphone default on phones and fixed the Tuner hold test.
  Timing Trainer and Groove Pads still mention Space on phones. Rhythm Reading and Trade Fours open on tap.
- 19 Dec: one handoff and short rules; U8 and the Android guest preview merged. Git has the detail.
- 19 Dec, earlier: orchestrator era. Many parallel sessions, claims, resume files and `docs/status.md`. Its
  last state is in [docs/status.md](docs/status.md) and [docs/resume/](docs/resume/README.md) (both retired).

## Latest

### 19 December 2026 — Practice startup verified on the live release (Codex)

I verified that the live app, sandbox and Worker point to `ebb83871`. That release already included
the [microphone work](docs/features/listening-bench.md#tap-results-19-december-2026) (`0c2a9b95`) and
[startup changes](docs/plans/performance-next.md#practice-startup-on-19-december-2026) (`82665112`).
The release included the rules for named setups and passed all 21 live checks. No second deploy was needed.

Direct guest practice visits give the tool priority over background requests. The metronome fetches only
the selected click samples. The Library uses one owner query for active tools, deleted count and expiry
cleanup. The startup comparison saved 705–857 ms on first visits. Local tests of the shipped revision
took 4.95–5.21 s cold and 0.76–0.88 s on repeat visits. The homepage loaded 351.6 KiB of JavaScript.
The [practice plan](docs/plans/practice-improvements.md) records the remaining goals.

**Verification** — The release suite originally passed 1,136 tests. A later rerun on the same commit
passed 1,134, skipped eight and timed out on staff-paper PDF download and wired latency. Both passed
three times each in isolation. The latest full-run record reflects those two timeouts.

**Next** — Song Studio release B is separate and still awaits its own release checks on current main.
For startup, measure a smaller app shell for direct practice links and compare it with deferring optional
SDK code. Keep first-press sound in both experiments. The next new practice priority is unpaid AI tool
quality tests. Installed phone apps receive the web changes with their next build.
