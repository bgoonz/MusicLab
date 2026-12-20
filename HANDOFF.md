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

- **Live** (20 Dec, 07:04 UTC): sandbox, Worker and app `cfd2e22e`, golden path 21 of 21. Carries the card fix, the page-reload fix, Song Studio transcription, Your tools linked from the Library (not the sidebar), the Standard Metronome with no flashing (checked live), and the mic on every AI prompt. Rules `55b65ec5`. Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **Who is on what** (one line each; add yours before you start, remove it when you stop). All paused on 19 Dec,
  about 22:20 local, when Bryan switched Claude accounts. State and order are in
  [Pick up here](#pick-up-here-19-december-2026-2220-local).
  - Orchestrator (Claude Opus, main chat, 20 Dec): releasing items 2, 3 and 5 of Pick up here in order from `~/Developer/pl-release-main` (env files in place). Now: page-reload fix's `npm run checks -- release` running on `779be262` in its worktree (log `/tmp/claude-501/s/815034057587/scratchpad/checks-reload.log`). Library link: main merged in (`82e37cdb`), reviewed, suite next. Transcription (item 4) stays with its own T3 Code session.
  - Your tools link in the Library (T3 Code): `claude/your-tools-in-library`, `~/Developer/pl-your-tools-link`.
  - Template refactor, round 4: `claude/template-refactor-511756`, `.claude/worktrees/fervent-sanderson-6df882`.
  - Test throughput (Claude Opus, 20 Dec): load gate in heavy.sh, self-sizing suites, failures rerun alone; `claude/test-throughput-649efc`, `.claude/worktrees/guitar-chord-voicing-logic-ccff45`.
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
`listening-latency` and `settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

**Leftovers:** a dev server on port 5293, running since 16 December from a deleted worktree (pid 36331), needs
Bryan's OK to stop. Archived and done: guitar chord shapes (live on `0822a9e0`). Archive the Sunburst chat once
item 1 is live.

## Recent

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

### 20 December 2026 — Song Studio: Stems screen, MuScriptor (private), ringing notes (Claude Opus; three branches, not merged)

One line of branches in `~/Developer/pl-stems-view`, each on the one before: `claude/song-sustain` →
`claude/stems-view` → `claude/muscriptor-local` (main merged in at `9dc03225`; standard checks pass there).
**Nothing is merged into main or deployed.**

- **`claude/song-sustain` (`ea958467`):** one instrument's notes ring as long as they were heard (tied), Work it
  out writes a lone chord instrument as one, the lead sheet's Play plays its chords. Its browser tests were
  carried into the next branch.
- **`claude/stems-view` (`1bfba367`):** Instruments becomes **Stems**: a track per part (Vocals, Drums, Bass,
  Guitar, Piano, Other) with its own waveform, Solo, Mute and Save; Speed and Loop apply, so a bass player can
  solo the bass at 60%. The service runs Demucs `htdemucs_6s` and sends seven files (the old four unchanged), but
  **the Modal service is not deployed**: that is Bryan's (E31.3 in human-tasks, commands in song-studio.md "Six
  parts"); until then the app shows four tracks. Song Studio's whole browser spec passed (22 of 22).
- **`claude/muscriptor-local` (`53ecf454`):** benchmarks first (`tests/bench/band/README.md`): on the eight band
  songs MuScriptor medium with the instruments named scored note F1 0.73 (Basic Pitch 0.41, best before 0.65),
  bass part 0.94, melody 0.75; small and large were worse; naming too many instruments costs, guidance 2.0 hurts,
  and small can go silent on an instrument it doesn't hear. Built on that: `services/transcription/local_server.py`
  (MuScriptor on 127.0.0.1) and Song Studio's **Instruments in the song** in Settings, which exists only in a
  development build told where the model runs (`localStorage["practice-lab:local-parts"]="1"`). Checked against
  the real model: an 85 s band song written in 16 s, right key and tempo, Melody, Instruments, Bass, Drums.
  **Licence:** weights CC BY-NC 4.0; Bryan asked Kyutai on 20 Dec. Until a written yes it never leaves a
  developer's computer; removal steps are in `services/transcription/README.md`.
- Research (no downloads): better test sets, ranked, in `tests/bench/band/README.md`. The best real band set (RWC)
  is CC BY-NC: Bryan's call; the CC BY guitar sets (Guitar-TECHS 2.3 GB, EGSet12 110 MB) need no call.

**Next step:** Bryan tries MuScriptor locally (the README's "Running it"), then release the three branches
together from `claude/muscriptor-local` (`npm run checks -- release`: the SDK and protocol changed, so expect the
full suite; MuScriptor stays compiled out of the live build). Then: a staff per named instrument, MuScriptor's own
beat grid for the bars, and a real-recording benchmark.
