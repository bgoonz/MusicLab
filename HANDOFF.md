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
  - Page-reload fix: `claude/hopeful-albattani-e8e00c`, `.claude/worktrees/recursing-euclid-f666bf`.
  - Your tools link in the Library (T3 Code): `claude/your-tools-in-library`, `~/Developer/pl-your-tools-link`.
  - Song Studio transcription, phases 0-3 (Fable): `claude/song-transcription`, `~/Developer/pl-transcription`.
  - Template refactor, round 4: `claude/template-refactor-511756`, `.claude/worktrees/fervent-sanderson-6df882`.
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
2. **Page-reload fix** (`779be262`, main `f7aa7357` merged in, app only). Leaving a page while its code downloads no
   longer reloads it. The release checks were started at 22:14: read them with
   `node scripts/checks.mjs list 779be262`. A browser part showing "FAILED … 0s" never finished: run it again.
   Standard checks passed. Limit: iOS Safari before 26.2 can still reload falsely.
3. **Your tools link** (`8b12503e`, T3 Code): a link beside Build on the Library in place of the sidebar entry. Its
   test state isn't known here; ask T3 Code or run the suite.
4. **Song Studio transcription** (`23683037` plus uncommitted files in its worktree: commit those by name first).
   Goes in when it is ready. [Plan](docs/plans/song-studio-transcription.md).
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

### 19 December 2026 — New look, shorter pages, drawn tool pictures (Claude)

Bryan approved the Sunburst mockups page by page; this builds them. Branch `claude/sunburst-ui-refactoring-501f96`.

- **Drawings** (`apps/web/src/art/`): one line-art set in ink and marigold, as SVG in code, for Home, Templates,
  Community, Lessons, YouTube, Pricing and Guides. [Design system](docs/design-system.md).
- **Home** is Build and Start practicing, nothing else. Continue, routines, setups, your tools and Recently deleted
  are on **Your tools**, now in the sidebar. The phone app's home keeps its lists (`AppHome`).
- **New tool** page is gone from view: an empty `/new` goes to Home. `/new?code` (Paste code on Your tools) is the
  Workshop with the code editor open. Tests that need a blank Workshop use it.
- **Less text:** explanations are in folds or behind "?"; empty lists hide. Standard Metronome is version 11
  (marigold Play and slider, lighter than the mockup).
- **Guides** show how things fit together with what the person has on. **Test beta features** turns all of them on.
- **Every page and tool** (Bryan, 19 December: "apply this across everything"): the main button is marigold in the app
  and in the tools (shared SDK styles, `--lab-highlight`), and every page header has a drawing. **Phones show no
  drawings or tool pictures**, on the web or in the apps (`art.css`).
- **Tool pictures** ([note](docs/features/tool-pictures.md)): a new AI tool's screenshot goes to GPT Image 2.6
  Sunburst, which draws its card. With credits it is part of the build's one cost (about 7 of them, never shown apart); free AI and
  own-key builds are ours, up to **$4 a month** (`PICTURES_MONTHLY_USD`, Bryan). The Worker reads who paid from
  `run_results`.
- **Live on `55b65ec5`** (rules, sandbox, Worker with migration 0023, app). All 16 Community tools were drawn from
  Admin › Moderation for $0.71, 4.1 to 4.6 cents each. Not seen live yet: a picture on a build paid with credits.
- **Tested:** the full suite on `9a87b937` passed 1,137 and failed one; on `68a93b42`, 1,135 and three. All are one old
  test fault: a click sent 10 to 50 ms after the page scrolls lands on the app's `<iframe>`, not in the tool. Old and
  new code, run together, lost clicks alike: `print-and-rows:24` 2 and 1 of 60, `competitor-templates:111` 1 and 1
  of 40. `templates:356` then passed 15 of 15 alone. `templates:1045` does it too. Pressing a key instead of
  clicking avoids it.

**Next:** `node scripts/deploy.mjs app` from `main`, then look at the Community cards.

### 20 December 2026 UTC — Song Studio live-band rhythm research (Codex)

[Research report](docs/proposals/live-band-rhythm.md) only. Read the transcription worktree through
`3bb1a98f` and compared 24 guitar rows at `71f9a76b`. Beat This! trained on GuitarSet comping. The page
metric forgives whole-beat shifts. No app changes, new model runs, reserved clips, uploads or deployment.

Next on the transcription branch, compare fixed-origin results for the 137 BPM jazz solo and 90 BPM rock solo
with one unfamiliar band recording. Check the accented count and the target attacks separately.
