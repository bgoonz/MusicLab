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

- **Live** (20 Dec, 17:07 UTC): sandbox and app `62f462fd` (template round 4: seven tools off the list, reworked templates, automatic sound check, every tool fits a phone; checked live), Worker `cfd2e22e`, golden path 21 of 21. Also live: card fix, page-reload fix, Song Studio transcription, Your tools from the Library, metronome with no flashing, mic on AI prompts. Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **Who is on what** (one line each; add yours before you start, remove it when you stop). All paused on 19 Dec,
  about 22:20 local, when Bryan switched Claude accounts. State and order are in
  [Pick up here](#pick-up-here-19-december-2026-2220-local).
  - Claude Opus (side session, 20 Dec): the four tool bugs test trim round 2 found, plus Polyrhythm Tap and Staff Reader phone fit; branch `claude/trim-tool-bugs`, worktree `~/Developer/pl-trim-bugs`.
  - Claude Opus (side session, 20 Dec): My files as the hub (add files, From My files picker, saves land in My files, `lab.files`); branch `claude/my-files-hub`, worktree `~/Developer/pl-my-files`.
  - Orchestrator (Claude Opus, main chat, 20 Dec): everything finished is live (`62f462fd`). Song Studio stems stack (`claude/muscriptor-local` `6925db5d`, `~/Developer/pl-stems-view`) is Bryan's ongoing Song Studio work: full suite passed on `6925db5d`, but merging main now conflicts in `packages/sdk/src/index.ts`, `packages/protocol/src/messages.ts`, `apps/sandbox/src/run.ts`, `apps/web/src/sandbox/ToolFrame.tsx`, `controller.ts` (template round 4). Not merged; left to the Song Studio session.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E31, E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Pick up here (19 December 2026, 22:20 local)

In this order. From 21 Dec, finished work goes on main and live only through `npm run land -- <parts|none>
"<what>"` in its own worktree: one landing at a time, checked on the exact commit, then deployed
([Deploying](docs/rules.md#deploying)). Never merge into main by hand.

1. **Card fix:** live on app `486194e8` (20 Dec 03:30 UTC), Community cards checked. Done.
2. **Page-reload fix:** live on app `85eb20da` (20 Dec 03:59 UTC); full suite passed on `779be262`. Branch tagged `archive/claude/hopeful-albattani-e8e00c`. Done.
3. **Your tools link** (`8b12503e`, T3 Code): a link beside Build on the Library in place of the sidebar entry. Its
   test state isn't known here; ask T3 Code or run the suite.
4. **Song Studio transcription:** live on sandbox and app `a5b347ad` (20 Dec 04:33 UTC), golden path 21 of 21; Bryan OK'd it. Done.
5. **Template refactor:** release A (the metronome) live on `cfd2e22e`; release B ready on `claude/template-refactor-511756`, handed to the orchestrator to merge and deploy (sandbox, app). See Latest.

**Bryan decided on 19 December:** tool pictures on at $4 a month; people who build with credits pay for the picture
inside the one build cost, with no separate line, and the totals shown must include it.

**Waiting on Bryan:** E30 and E31; phone checks C22 and C25 on TestFlight build 41; releasing
iOS 1.0.2 (38) once Apple approves it. Build 42 waits until these releases are out.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls (see Latest);
`listening-latency` and `settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

**Leftovers:** a dev server on port 5293, running since 16 December from a deleted worktree (pid 36331), needs
Bryan's OK to stop. Archived and done: guitar chord shapes (live on `0822a9e0`). Archive the Sunburst chat once
item 1 is live.

## Recent

- 20 Dec — Codex's [Aria sheet-music plan](docs/plans/aria-sheet-music.md): 34 decisions by reach, the last
  seven studies; no product change. Next for Bryan is [E32](docs/human-tasks.md#e32).
- 20 Dec — Test trim round 2 merged as `ba9b26ee`, full release checks passed. Song Studio test trim remains.
  The tool issues it found were addressed in `ea2311f8` and merged in `a0a7d4b2`. Prior detail in `33d9915b`.

- 20 Dec — Template round 4 (releases A and B) live on `62f462fd`: seven tools off the list, reworked templates, automatic sound check, every tool fits a phone. Left: Polyrhythm Trainer in Tap mode and Staff Reader after a wrong interval run ~56/~65 px past a phone screen; Key Signatures' grand-staff answers want a real-phone look. Detail in `80ae5c5f`.
- 20 Dec UTC — Test throughput merged (`c8085aeb`): heavy.sh load gate, suites size themselves (2–6 workers), failures rerun alone; watch `checks/flaky.log`. Detail in `f5cdc45f`.
- 20 Dec — Song Studio: Stems screen, MuScriptor (private, CC BY-NC weights), ringing notes on three branches in `~/Developer/pl-stems-view` (`claude/song-sustain` → `claude/stems-view` → `claude/muscriptor-local`), not merged; Modal service not deployed (E31.3). Detail in `793781b9`.
- 20 Dec UTC — Test trim merged (`claude/trim-tests`): smaller bench runs in the suites, no unit timeouts, five duplicate browser tests gone; larger cuts wait for the template refactor ([report](docs/proposals/test-trim.md)).
- 20 Dec — Mic on every AI prompt and Customize with AI in the tool bar (`claude/voice-input`), released in the 20 Dec Library merge (`8beb70bd`). Not yet tried with a real voice in Safari or on an iPhone. Detail in `5068f61c`.
- 20 Dec UTC — Release checks run only the browser specs a change can reach (`scripts/release-select.mjs`); full suite when the map can't be trusted. Branch `claude/release-affected-tests-ef24d3` (since merged, `8acaa9f5`). Detail in `667e0297`.
- 19 Dec — New look, shorter pages, drawn tool pictures, live on `55b65ec5`; Community card fix `68a93b42` was
  waiting for its app deploy. Detail in `f7aa7357`.
- 20 Dec UTC — Codex's [live-band rhythm research](docs/proposals/live-band-rhythm.md) (report only).
- 20 Dec UTC — Guitar and ukulele chord shapes live on `0822a9e0`, golden path 21/21. Bryan's guitar check
  and the latency test notes are in `5925f75b`.
- 20 Dec UTC — Codex wrote [the Song Studio plan](docs/plans/song-studio-transcription.md). Local fixes first,
  no spending or model distribution. The two timing probes are in `032c4cbe`.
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

### 21 December 2026 — Land queue: one way onto main, one landing and one release suite at a time (Claude Opus)

Bryan asked to stop the collisions and the hours-long releases without new breakage. Measured first
(`heavy.jsonl` and the recorded checks, 18–20 Dec): **48 browser runs over 10 minutes, 9 passed; 21.7 suite
hours, 18.2 of them on runs that failed or were thrown away. Not one affected-only release ran**, because the
plan diffed against the last *full* pass, which went stale after the first SDK merge. Two to four release
suites ran at once (four at 21:00 UTC on 20 Dec), at load 18–30.

- **`npm run land -- <parts|none> "<what>"`** (`scripts/land.mjs`) is now the only way onto main. One landing
  at a time (`land.lock`, it says who it waits for); merges the branch onto main as "Merge branch '<b>':
  <what>" (main first parent); refuses parts that don't cover the change (`scripts/deploy-parts.mjs`) and, without
  `--bryan-ok`, a D1 migration or a `services/` change; runs `checks -- release` once on that commit (reused
  if it already passed there); fast-forwards main; writes the rollback row; deploys through heavy.sh. Main
  never holds work that isn't live; nobody merges main into a branch to keep up or retests after someone else
  merged. `land.jsonl` in the shared folder logs every landing with its times.
- **Release checks count from the last passing release, affected included**, so a landing tests its own
  change. Package code maps through an import graph (`@practice-lab/*` exports, `?raw`, globs into
  packages/); unit tests and deleted specs reach no spec. Replay of the 40 merges since 17 Dec, each against
  its parent: 15 affected (mean 69% of the suite's tests), against 14 (71%) before. Honest: the graph shows the
  SDK and protocol really are loaded by the sandbox for every tool, so they stay full; the gain is that the
  baseline no longer goes stale.
- **One release browser run at a time** (`release-suite.lock` in `checks.mjs`); heavy.sh's three slots stay
  for everything else.
- **The e2e dev server** starts with V8's fast API calls off (`scripts/e2e-v8-guard.mjs`): the 20 Dec Vite
  abort at 6 workers. Not reproduced, so not proven.
- **Still caught:** the i18n catalog gap and the generator duplicate failed `unit` (on `e42ef596`, `d1afd8f0`),
  which every landing runs first; the phone-layout break came with a `ui/` change (full suite), and the map
  alone picks `first-practice.spec.ts` for the tool-layout files.
- **Considered, not done:** a built preview instead of the Vite dev server (the app has dev-only routes and
  hooks the specs use, a migration with real breakage risk); batching several branches per landing (add if
  the line gets long; `land.jsonl` will show it); making the load flakes deterministic one by one (the rerun
  alone covers them, and one suite at a time removes most of the load).

**What each agent does differently:** test the branch with `npm run checks` and `npm run e2e:changed` only; no
`checks -- release` or full suite on a branch; never merge into main by hand; finish with `npm run land`. Work
that can't go live now stays on its branch under **Parked branches**.

**Landed** as `4ae8851f` (tooling and docs, nothing to deploy). Its own landing, measured: standard checks
then the full suite on `2b73f52f`, 1,050 passed in 37.5 min on 2 workers (three other sessions' release suites
were still running, started on the old scripts, so no suite lock for them; load 17–35); 2 flaky under load
(`community.spec.ts:695`, `sight-reading-listen.spec.ts:224`), both passed alone. Main moved during it (two
docs commits): `land` merged them and checked again in **under a minute**, with 0 browser specs, counted from that
fresh full pass. Before this change that second check would have been another full suite.

**Next step:** watch `land.jsonl` (every landing's stage times) and `checks/flaky.log`. A full suite alone on
a quiet Mac at 5–6 workers hasn't been measured yet (expected about 15 min); the first landing that runs one
alone will show it.
