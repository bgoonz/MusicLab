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
  - Orchestrator (Claude Opus, main chat, 20 Dec): everything finished is live (`62f462fd`). Song Studio stems stack (`claude/muscriptor-local` `6925db5d`, `~/Developer/pl-stems-view`) is Bryan's ongoing Song Studio work: full suite passed on `6925db5d`, but merging main now conflicts in `packages/sdk/src/index.ts`, `packages/protocol/src/messages.ts`, `apps/sandbox/src/run.ts`, `apps/web/src/sandbox/ToolFrame.tsx`, `controller.ts` (template round 4). Not merged; left to the Song Studio session.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E31, E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Pick up here (19 December 2026, 22:20 local)

In this order. Merge main into the branch, run `npm run checks -- release` on that commit, then merge and deploy.
Up to three suites can test at once: heavy.sh queues a run by slots, memory and load, and deploys go one at a
time ([The Mac](docs/rules.md#the-mac)).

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

- 20 Dec UTC — Test trim round 2 merged (`ba9b26ee`): one phone sweep (`phone-fit.spec.ts`), one template sweep (`usability.spec.ts`), the 25 work-round specs folded into each tool's spec (1,179 browser tests → 1,052). Left: Song Studio's cut; the drone's measuring test flakes one run in six. Detail in `33d9915b`.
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

### 20 December 2026 — The test-trim tool bugs and the two phone-height gaps (Claude Opus, side session)

Branch `claude/trim-tool-bugs`, on `main` as `a0a7d4b2` (the fixes plus a merge of the Song Studio release
`80db9eb3`). Each bug was reproduced in a headless spec first, and the spec kept.

- **Timing Trainer** (`gap-click-ramp`): a drill's `lab.clock.on("start"/"stop")` listeners outlived the drill
  and threw "Cannot set properties of null (setting 'hidden')" once another drill played. The mode harness's
  `tracked()` now drops `on` listeners as well as `on…` and `every`, in all six merged tools and
  `scripts/merges/merge_template.py`. Interval Ear and Play It as Written had the same leak. `gap-click-ramp.spec.ts`
  checks the console at the end of the drills test.
- **Loop a Passage:** `<lab-keyboard>` fitted itself inside its ResizeObserver callback, changing its own height
  (the octave buttons): a ResizeObserver loop error when a hidden keyboard first showed (My recording, file
  opened). It now fits on the next frame (`packages/sdk/src/ui/elements/keyboard.ts`).
- **Rhythm Reading:** 1 px too wide at 360 px in WebKit; the Play/tempo/New rhythm row tightens under 340 px of
  frame. `STILL_TOO_WIDE_AT_360` is empty.
- **Chord Play-Along: not a product bug.** On the spec's phone-sized page the Settings summary sits in the
  panel, so its Enter went to the still-focused Play button and started the band; a 3/4 groove picked while
  playing waits for the bar's end by design. The spec now picks the ready-mades after Play and Stop.
- **Phone fit, now in `phone-fit.spec.ts`:** Polyrhythm Trainer in Tap (+52 → −6 px): its choices name themselves
  on a phone ("Play low voice", "Tap the pads", "Moderate timing"), labels visually hidden. Staff Reader's
  Intervals after a wrong answer (+65 → −10 px): clef and direction wait in the Settings panel on a phone, the
  ✓/✗ sits on the short name's line, and the bracketed counts give way to the hint.
- **Tested:** `npm run checks`; `npm run checks -- release` on `a0a7d4b2` with the full suite (1,051 passed;
  `song-studio.spec.ts:711` flaky under load, passed alone). Versions raised for the seven templates changed
  in behaviour.

**Not deployed by me:** the orchestrator deploys `main` (worker, sandbox, app) with the Song Studio release and
checks these live. **Next step:** after that deploy, check the four fixes on the live site; then Song Studio's
test cut (`docs/proposals/test-trim.md` Next 1).
