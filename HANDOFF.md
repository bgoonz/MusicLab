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

- **Live** (20 Dec, 21:37 UTC): sandbox, Worker and app `7145e705`: Song Studio's Notes by MuScriptor (free up to 2,000 songs a month), a part per instrument, the loading spinner, and the four test-trim tool fixes (see Latest). Before it, template round 4 on `62f462fd`, golden path 21 of 21. Also live: card fix, page-reload fix, Song Studio transcription, Your tools from the Library, metronome with no flashing, mic on AI prompts. Every deploy has a row in [docs/rollback.md](docs/rollback.md).
- **Who is on what** (one line each; add yours before you start, remove it when you stop). All paused on 19 Dec,
  about 22:20 local, when Bryan switched Claude accounts. State and order are in
  [Pick up here](#pick-up-here-19-december-2026-2220-local).
  - Orchestrator (Claude Opus, main chat, 20 Dec): everything finished is live (`62f462fd`). The Song Studio stems stack was merged by the Song Studio session (`0f163762`) and is live on `7145e705`.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). E30, E31, A32 and most of section E
  were decided on 20 Dec (see Latest). Still open: E14 (admin panel), E29 (translation), C26, C22 and C25 (phone checks).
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

- 20 Dec — Subtle page glow (`PageHeader glow=…`, `.page-glow` in `global.css`) on the main pages, live (app, `a737e870`). Next: a real-iPhone look in dark mode. Detail in the commit before `a737e870`.
- 20 Dec — Test-trim tool bugs (Timing Trainer listener leak, Loop a Passage keyboard resize loop, Rhythm Reading 1 px) and Polyrhythm Tap / Staff Reader phone fit, live on `7145e705`. Next: Song Studio's test cut. Detail in `c47090dd`.
- 20 Dec — Song Studio: Notes by MuScriptor live on `7145e705` (merged `0f163762`; Modal `practice-lab-notes`, free with caps, off switch `NOTES_MONTHLY_MAX`). Waiting for Bryan's live test; BS-RoFormer separation left uncommitted on `claude/muscriptor-local`. Detail in `9ea7e802`.
- 20 Dec — Bryan's decisions on section E of the task list, written under each item in
  [docs/human-tasks.md](docs/human-tasks.md); eight items queued for their own branches. Detail in `4e040510`.
- 21 Dec — Land queue, landed as `4ae8851f`: `npm run land -- <parts|none> "<what>"` is the only way onto main (one
  landing at a time, release checks once on the landed commit, counted from the last passing release; one release
  suite at a time). On a branch run only `npm run checks` and `npm run e2e:changed`. Watch `land.jsonl` and
  `checks/flaky.log`; a full suite alone on a quiet Mac hasn't been timed yet (expected about 15 min).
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

## Latest

### 20 December 2026 — Song Studio: BS-RoFormer separation committed, and a local switch in the dev app (Claude Opus, side session)

Picked up the work the MuScriptor session left uncommitted in `~/Developer/pl-stems-view`. Branch
`claude/muscriptor-local`, **not landed, not deployed.**

- **The separation** (`bc4a4a61`, committed as it was): BS-RoFormer-SW (six sources) in place of Demucs in
  `services/stems/` (`separator.py`, MIT model code in `roformer/`, `app.py` switched, `test_ticket.py`), and
  `local_server.py` for a developer's Mac. Weights state no licence; Bryan accepted that on 20 Dec.
  [services/stems/README.md](services/stems/README.md) is new: the Mac setup, the switch, deploying, going back.
- **Checked:** `test_ticket.py` ok. On this Mac (MPS) `jazzy-dm-132` (75 s) separated in 41 s, seven files; bass
  and drums 16.0 dB SDR against the true parts (the earlier 7–17 dB claim holds on this song).
- **The dev app:** `apps/web/src/sandbox/local-stems.ts`: with `localStorage["practice-lab:local-stems"] = "1"`
  in a development build, Song Studio's Separate decodes the song in the browser, sends a WAV to
  `127.0.0.1:8791/separate` and takes the zip; no ticket, Worker or price (`ToolFrame.tsx`). Unit tests in
  `local-stems.test.ts`; a browser test in `song-studio.spec.ts` ("with the local switch on…"). The test zip
  builder moved to `stored-zip.test-helper.ts`. `npm run checks` passed; `npm run e2e:changed` 726 passed, 0 failed.
  Not tried by hand in a browser with the real local server (the server and the app were each checked on their own).
- **Found:** live separation at Modal is still the **four-part Demucs from 17 Dec** (`practice-lab-stems` v6).
  The six-part Demucs of 20 Dec was never deployed, so the live site gets four files, not seven.

- **Timed on Modal's T4** (Bryan: "Time it first"; a temporary `modal run` app, live untouched, about 4 cents): a
  6.5-minute song took 105 s from cold, 88 s warm (57 s separating, 22 s encoding seven files), under the front
  door's 140 s. `Stems.run` now logs both times.
- **A side-by-side page** for Bryan: `~/Downloads/Neo Soul Backing Track Cm 91BPM/Compare stems/index.html`
  (served with `python3 -m http.server 8792 --bind 127.0.0.1` in that folder): live's Demucs (`htdemucs`, run on
  the Mac in `~/.cache/practice-lab-stems/demucs-env`) against BS-RoFormer, A/B at the same moment, per part.

**Next step (Bryan's OK first):** after his listen, `~/.local/bin/modal deploy services/stems/app.py` replaces
live separation (four files to seven, the larger model), then land the branch with `npm run land -- app "..."`.

### 20 December 2026 — My files as the hub (Claude Opus, side session)

Branch `claude/my-files-hub` (worktree `~/Developer/pl-my-files`): feature `28f86dc6`, full release checks
passed on `af89c7a5`; landed with `npm run land -- sandbox,worker,app` (the Worker ships too: it uses the
protocol and the SDK names, so the AI builder knows `lab.files`). No data or migration.

- **My files page:** Add files and drag-and-drop onto the page (each file goes to the folder for its kind,
  `placeAdded` in `files/layout.ts`) or onto a folder card (into that folder); New folder (inline name form,
  `FileStore.makeFolder`, folder-picker store only). Empty folders show as "Empty".
- **One chooser for tools:** `files/pick.tsx` (`PickFileDialog`, `usePickFile`, `FromMyFiles`). It lists only
  the files the tool's own `accept` takes (`acceptsFile` in `packages/protocol/src/file-pick.ts`), with "From
  this device…" beside them. Used by every sandbox tool's file input, the media panel, Audio practice, Your
  tools import, the excerpt picker, lesson scores and Settings backup import.
- **SDK `lab.files`** (`available`, `pick`, `save`) and a new `file.pick` request: the host shows the chooser
  after a press in the tool and sends back only the picked file's bytes (≤128 MB). The SDK also answers plain
  `<input type="file">` clicks with the chooser, so existing and AI-built tools get it untouched. Saves
  already landed in My files; covered by a test now.
- **Phones:** the native apps and phone browsers without the folder API keep today's behaviour (no chooser).
- **Checks:** `npm run checks -- release` on `af89c7a5` passed (full suite, 1053 + 3 flaky under load that
  passed alone). Screenshots and notes in the orchestrator's notes folder (`my-files-hub.md`, `my-files-shots/`).
- **Also fixed:** `usability.spec.ts`'s one-press Save failed 6 of 16 runs alone on main (a click right after a scroll
  missed the tool frame); it now uses a viewport where Save needs no scroll. Gotcha in `docs/gotchas/testing.md`.
- **Rollback:** revert the merge of `claude/my-files-hub` and redeploy sandbox, Worker and app (code only).
- **Next:** after `land` deploys, check live on desktop Chrome with a folder picked: Add files and drop on
  /files, a new folder, Score Player's file button listing only score files, a Groove Pads MIDI save landing in
  My files. Not yet tried by hand in Safari.
