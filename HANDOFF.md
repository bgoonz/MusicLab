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
  - Codex (startup): release of rules, sandbox and app, from `pl-startup-release`.
  - Claude, "Desktop homepage copy cleanup": home builder merged 19 Dec; worktree `recursing-euclid-f666bf`.
  - T3 Code, Song Studio release B: worktree `song-studio-b`, still editing on 19 Dec.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `claude/song-studio-b`: Song Studio release B, on top of the chord names now on main (Play plays the page, one instrument written whole,
    Settings in groups), parked as a WIP commit `75e9ccf9` and still being edited. Decision recorded with it:
    one chord namer for the SDK (Bryan, 19 December). Not reviewed or tested.
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Recent

- 19 Dec: one handoff and short rules; U8 and the Android guest preview merged. Git has the detail.
- 19 Dec, earlier: orchestrator era. Many parallel sessions, claims, resume files and `docs/status.md`. Its
  last state is in [docs/status.md](docs/status.md) and [docs/resume/](docs/resume/README.md) (both retired).

## Latest

### 19 December 2026: Polyrhythm Trainer starts on the microphone on a phone (Cursor)

**Why:** a phone has no keyboard, so the trainer should not open on tap-the-pad-or-keys.

**What changed:** on a coarse pointer or a view 520 px wide, Polyrhythm Trainer opens on the microphone
unless a saved How you play choice or a routine names tap. Desktop still opens on the pad. Pads name no
keys on a phone. Also fixed the Tuner hold test, which checked Hold a note before `lab.load()` finished.

**Live:** rules, sandbox, Worker and app `ebb83871`. Golden path 21/21. Live check: desktop opens on tap
with the pad; a 390 px phone opens on the microphone with the pads hidden.

**Left:** Song Studio release B is on main and was not in this deploy. The installed phone apps keep
their packed copy until the next build. Push is still Bryan's.

**Next step:** suite Song Studio release B on current main, then deploy sandbox, Worker and app if it
passes. After that, the phone-default misses listed for Bryan: Timing Trainer still says Space on the
pad, Groove Pads' drop-out pad still says Space, and Rhythm Reading / Trade Fours still open on tap.
