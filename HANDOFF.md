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

- **Live** (19 Dec): app `c52e224e`, sandbox and Worker `015a15e5`. `npm run status` reads the live markers.
  Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **On main, not deployed yet** (main `d58d2dbe`, 54 commits past the live app): adaptive practice, Score Player
  notes, Polyrhythm Trainer mic default, Song Studio chord names, the home builder heading, U8 "one press does
  it", the Android guest preview (phone app only). A rollback row for the chord names (sandbox, app) is written.
- **Who is on what** (one line each; add yours before you start, remove it when you stop):
  - Codex (startup): release of rules, sandbox and app, from `pl-startup-release`.
  - Cursor (polyrhythm mic): full suite on main, then app deploy.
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

- 19 Dec, earlier: orchestrator era. Many parallel sessions, claims, resume files and `docs/status.md`. Its
  last state is in [docs/status.md](docs/status.md) and [docs/resume/](docs/resume/README.md) (both retired).

## Latest

### 19 December 2026: one handoff, short rules, everything merged (Claude)

**Why:** Bryan found the coordination layer (file claims, an orchestrator session, a resume file per task,
status.md, a log file per session, roles) more than the work needed. From now on 1 to 3 agents work at once,
read this file, and follow the short rules in [AGENTS.md](AGENTS.md) and [docs/rules.md](docs/rules.md).

**What changed:**

- Merged into main: U8 "one press does it" and the Android guest preview (`codex/android-start`). U8's last
  step had never landed (blocked on a claim): any tool, community and AI-built ones too, saved files on any
  press with no question. Fixed in `ToolFrame.tsx` so only the app's own templates skip the question, with a
  browser test (`sandbox.spec.ts`).
- Archived as `archive/<branch>` tags: the superseded phone M1 branches, three Looper experiments, the phone
  layout experiment, music-gen, the template-reduction handoff, and the November and July branches on GitHub.
  Worktrees removed (tagged first): Song Studio 3, dazzling-lumiere, tool navigation, My files, Score Player
  fixes.
- Retired: path claims (all released; the commit hook no longer checks them), the orchestrator role, resume
  files, `docs/status.md`, per-session log files and the resume-work skill. The scripts stay in `scripts/`
  for now; `npm run status` still shows what is live and every worktree.

**Left:**

- Push: main and the new `archive/*` tags are only on this Mac. Bryan runs `git push origin main --tags`
  himself. Deleting the old branches on GitHub is his call too.
- Deploy: everything listed under "On main, not deployed yet", after the full Playwright suite.
- When the Codex and Cursor releases are done: move `docs/status.md` and `docs/resume/` into `docs/archive/`,
  and strip claims and resume files from `scripts/status.mjs` (and their tests).

**Tested:** the full suite on the branch just before the merge: 1,132 passed, 3 failed; the run's files
changed midway (the branch moved to merged main), and all 3 pass on main `70cdda4d`. No clean full run on
merged main yet.

**Next step:** once Codex's release is out, run `npm run checks -- release` on main, then
`node scripts/deploy.mjs row sandbox,worker,app "U8 one press, Android guest preview code"` and
`node scripts/deploy.mjs release sandbox,worker,app` (U8 changes the SDK, so the Worker goes too).
