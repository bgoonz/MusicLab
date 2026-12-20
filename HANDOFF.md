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

- **Live** (20 Dec, 03:30 UTC): app `486194e8` (the card fix: Community and Your tools cards show the whole
  drawing; checked on the live Community page), golden path 21 of 21. Rules, sandbox and Worker `55b65ec5`
  (the new look). `npm run status` reads the live markers. Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **Who is on what** (one line each; add yours before you start, remove it when you stop). All paused on 19 Dec,
  about 22:20 local, when Bryan switched Claude accounts. State and order are in
  [Pick up here](#pick-up-here-19-december-2026-2220-local).
  - Orchestrator (Claude Opus, main chat, 20 Dec): releasing items 2, 3 and 5 of Pick up here in order from `~/Developer/pl-release-main` (env files in place). Now: page-reload fix's `npm run checks -- release` running on `779be262` in its worktree (log `/tmp/claude-501/s/815034057587/scratchpad/checks-reload.log`). Library link: main merged in (`82e37cdb`), reviewed, suite next. Transcription (item 4) stays with its own T3 Code session.
  - Your tools link in the Library (T3 Code): `claude/your-tools-in-library`, `~/Developer/pl-your-tools-link`.
  - Template refactor, round 4: `claude/template-refactor-511756`, `.claude/worktrees/fervent-sanderson-6df882`.
  - Song Studio stems screen + private MuScriptor engine (Claude Opus, 20 Dec): `claude/stems-view` then `claude/muscriptor-local`, `~/Developer/pl-stems-view`. MuScriptor stays local-only and off by default (weights CC BY-NC, permission asked of Kyutai 20 Dec).
  - Test trim (Claude Opus, 20 Dec): `claude/trim-tests`, `~/Developer/pl-trim-tests`. Benches and duplicate tests only in spec files no open branch touches; the rest waits for the template refactor ([report](docs/proposals/test-trim.md) on the branch).
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). Top of mind: E31, E30 and C26
  (Song Studio), C22 and C25 (phone checks), A25 and A32 (build quality).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

## Pick up here (19 December 2026, 22:20 local)

Release one at a time, in this order. Merge main into the branch, run the full suite on that commit, then merge
and deploy. Don't start a release while another is testing: at load 400 the suite times out.

1. **Card fix:** live on app `486194e8` (20 Dec 03:30 UTC), Community cards checked. Done.
2. **Page-reload fix:** live on app `85eb20da` (20 Dec 03:59 UTC); full suite passed on `779be262`. Branch tagged `archive/claude/hopeful-albattani-e8e00c`. Done.
3. **Your tools link** (`8b12503e`, T3 Code): a link beside Build on the Library in place of the sidebar entry. Its
   test state isn't known here; ask T3 Code or run the suite.
4. **Song Studio transcription:** live on sandbox and app `a5b347ad` (20 Dec 04:33 UTC), golden path 21 of 21; Bryan OK'd it. Done.
5. **Template refactor** (`4e76506c`, main `f7aa7357` merged in). **Not ready to release.** Bryan's feedback word for
   word, what is done, left and untested, and the next step are in
   `docs/log/2026-12-20-template-refactor-state.md` on that branch. The phone-fit spec was stopped part-way with 14
   failures (tools too tall for a phone); other browser specs and dark mode are unchecked. It takes seven tools off the list
   (pages and links keep working): expect clashes with item 3 in `LibraryPage.tsx`, and with item 4 in `sheet.ts`,
   `sheet-timing.ts`, `index.ts` and `REFERENCE.md`.

**Bryan decided on 19 December:** tool pictures on at $4 a month; people who build with credits pay for the picture
inside the one build cost, with no separate line, and the totals shown must include it.

**Waiting on Bryan:** E30 and E31; phone checks C22 and C25 on TestFlight build 41; releasing
iOS 1.0.2 (38) once Apple approves it. Build 42 waits until these releases are out.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls (see Latest);
`listening-latency` and `settings.spec.ts:20` under load. Rerun alone before judging.

**Leftovers:** a dev server on port 5293, running since 16 December from a deleted worktree (pid 36331), needs
Bryan's OK to stop. Archived and done: guitar chord shapes (live on `0822a9e0`). Archive the Sunburst chat once
item 1 is live.

## Recent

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

### 20 December 2026 UTC — Release checks run only the browser specs a change can reach (Claude, branch `claude/release-affected-tests-ef24d3`)

**Not merged or deployed.** Commits `667e0297` and the handoff on `claude/release-affected-tests-ef24d3`
(worktree `.claude/worktrees/guitar-chord-voicing-logic-ccff45`). The orchestrator reviews and merges it.

**What changed:** `npm run checks -- release` still runs typecheck, lint, unit and Worker tests, then asks
`scripts/release-select.mjs` for a plan. Baseline: the nearest ancestor with a passing `browser-full`. The
files changed since then map to specs by e2e:changed's name match, by the files that import them up to the
app's frame, by the addresses of the router's pages among those (from `App.tsx`'s `<Route>`s), by the specs
that walk `templates/` (any template change), and to `languages.spec.ts` for a translation. It runs those as
`browser-affected` (spec list and baseline in the record), never as `browser-full`. Full suite instead, with
every reason printed: last full pass over 24 h old, 150 commits back or 3 affected releases ago, other test
tools, a foundation (packages, sandbox, `main.tsx`/`App.tsx` and everything every page loads at startup,
`ui`, i18n code, configs, helpers, lockfile, build and check scripts), an unmapped file, or `--full`.
`node scripts/checks.mjs plan [--base <rev>]` prints the plan. `deploy.mjs` never read check results, so it
needed no change. Rules: [docs/rules.md](docs/rules.md#deploying).

**Measured** (replays; tables in the side-session notes, `release-affected-tests.md`): of the last eight
releases, two would run affected: the card fix (60 of 159 specs, 37% of the suite's time) and Song Studio
Stop (5 specs, 20%). Six still run full (SDK or protocol, `main.tsx`, Sidebar). Of 39 merges into `main`
since 17 Dec: 15 affected (docs-only ones run nothing), mean 66% of the full time. Known real failures
(flashcards quiz, SDK keys dialog, template refactor's phone-fit) all land in full runs. A trial on throwaway
commits with a temporary results folder ran the whole flow: standard checks, then 1 spec, recorded as
`browser-affected`; the fourth release asked for full.

**Left / next step:** the orchestrator merges, then the first release after it runs full (this change
touches the check scripts), which becomes the first baseline. Only `browser-full` from `checks.mjs` counts:
hand-run shards (`run browser-full-1of3`) don't.

### 20 December 2026 — Mic on every AI prompt; Customize with AI in the tool bar (Claude)

Bryan asked for both. Branch `claude/voice-input`, worktree `~/Developer/pl-voice-input`. **Not merged or
deployed yet.**

- **Mic** (`ui/Dictation.tsx`, `services/speech.ts`): the browser's speech recognizer, the one live lessons use.
  Words show in the box as they're heard, after what was typed. Press again or pause to stop. On the Home builder
  (beside the camera), the Workshop AI bar and its lesson-notes box, the planner, the help panel, the "?" tip's
  Ask, the new-lesson transcript, admin chat and Model Lab. Hidden in Firefox and in the phone apps (the iOS
  build has no speech permission string). Chrome sends the audio to Google; there is no cost to us.
- **Customize with AI** (`tool/ToolPageLayout.tsx`): on the website it's a soft-marigold button in the tool bar
  before Share, not in ⋯. On phones the bar's row has no room beside the name: it's a full-width button under
  the tool and first in ⋯ (`phoneOnly` in `tool/commands.ts`). The apps keep "Customize on the website" in ⋯.
- **Tested:** checks pass; `dictation.spec.ts` (new) and the six specs touched pass, 67 of 67. The full suite
  passed 1,134; its other 8 failures passed 33 of 33 run alone (a busy Mac).

**Next:** review `git diff main...claude/voice-input`, merge, `npm run checks -- release`, add the rollback row,
deploy `app`. Then try the mic in Safari and on an iPhone browser (not yet seen with a real voice).
