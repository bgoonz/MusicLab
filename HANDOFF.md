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
