# Handoff

The one running note for whoever works on Practice Lab next (1 to 3 agents at a time). Read it top to bottom
before you start. Switching accounts or agent providers? The snapshot of work in flight is
[docs/agent-handoff.md](docs/agent-handoff.md).

**How to update it** when you finish a stretch of work, in the same commit as the work:

1. Fix anything under **Now** that your work changed.
2. Squeeze the entry under **Latest** into one or two lines at the top of **Recent**. Git has the detail.
3. Write your own **Latest**: what changed and why, what is live, what is left, and the exact next step.
   This is the only part written in full detail.

Two agents finishing at once each add their own **Latest** heading; the next one squeezes both. Keep the file
under about 150 lines: drop the oldest **Recent** lines past 30.

## Now

- **Focus and parked work (Bryan, 28 Dec): [docs/focus-and-parked-work.md](docs/focus-and-parked-work.md).** At most three
  things in focus at once; every unfinished branch, its state and next step. Change your branch's row when it changes.
- **Moving computers (28 Dec): start with [the pickup note](docs/plans/pickup-2026-12-28.md).** Ten tasks, their
  branches and order, and joining the two copies of `main` first.
- **Live** (21 Dec, 00:30 UTC) — App `d58ae3d7` includes the admin directory. Worker and sandbox are on My files (`a6219ac0`). See [rollback](docs/rollback.md).
- **Who is on what** (one line each; add yours before you start, remove it when you stop). All paused on 19 Dec,
  about 22:20 local, when Bryan switched Claude accounts. State and order are in
  [Pick up here](#pick-up-here-19-december-2026-2220-local).
  - Orchestrator (Claude Opus, main chat, 20 Dec): everything finished is live (`62f462fd`). The Song Studio stems stack was merged by the Song Studio session (`0f163762`) and is live on `7145e705`.
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). E30, E31, A32 and most of section E
  were decided on 20 Dec (see Latest). Still open: E14 (admin panel), E29 (translation), C26, C22 and C25 (phone checks).
- **My files sync** (Bryan, 21 Dec): through the musician's own Google Drive or Dropbox, website and apps; not scheduled. [Plan](docs/plans/my-files-sync.md).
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

- 28 Dec — Release scripts work on Windows, and an interrupted landing is finished by the next one (`land-pending.json`), landed 29 Dec (`02684f38`). Next: the PC's own steps ([setup](docs/setup.md#releasing-from-windows), [D13](docs/human-tasks.md)); the first real deploy with these scripts.
- 28 Dec — Image style: Bryan picked B, the method-book engraving, and all 26 template cards are drawn ([plan](docs/plans/image-style-test.md#the-full-template-set-in-style-b)), 416 of 1,030 Recraft credits. Live since 29 Dec 00:50 UTC: on the Templates page, home cards and practice pages (`art/engraved.ts`). Next: Community tool pictures, with his OK.
- 21 Dec — Instrument sounds: choose each instrument's sound under Settings (`claude/sound-choices`, live): every past sound kept in `sets/`, guitar defaults to the recorded soft takes. See [band-sound.md](docs/features/band-sound.md#instrument-sounds-settings).
- 21 Dec — Chord Play-Along: Next chord, extension buttons, Ready-made shows its pick, Random progressions (template 13, app). Next: Bryan on his phone; the AI builder's copy is still the old picker.
- 20 Dec — My files: the account remembers the website's folder (`UserSettings.filesFolder`, `files/remembered.ts`). Next: Bryan's report after a cache clear.
- 21 Dec — Song Studio separation is BS-RoFormer only, Demucs gone (Modal `practice-lab-stems` v8). Next: Bryan separates a real song signed in.
- 21 Dec — Song Studio writes a separated song's band part by part (`takes=`), Modal notes redeployed. Nothing left.
- 21 Dec — `land` rides a merge train and resolves HANDOFF.md/rollback-row conflicts. Next: watch `land.jsonl` for `train` lines.
- 20 Dec — Page shimmer (`PageShimmer.tsx`), none on pages with a frame. Nothing left.
- 21 Dec — Chord Play-Along: Next chord, extension buttons, Ready-made shows its pick, Random progressions (template v13, app). Next: Bryan tries it on his phone; the AI builder's example copy is still the old picker.
- 20 Dec — My files: the account remembers the website's folder (`UserSettings.filesFolder`, `files/remembered.ts`); "Choose Documents again" after a cache clear. Not built in the apps: New folder, Add to calendar. Next: Bryan's report after a cache clear; sync plan in docs/plans/my-files-sync.md.
- 21 Dec — Song Studio separation is BS-RoFormer (Modal `practice-lab-stems` v8, seven parts), Demucs gone (`c27dcded`). Next: Bryan separates a real song on the live site, signed in.
- 21 Dec — Song Studio: a separated song's band written part by part (`takes=`, one ticket), landed (app); Modal notes service redeployed. Next: check a separated song writes its band part by part.
- 21 Dec — `land` rides a merge train and merges HANDOFF.md and rollback-row conflicts itself (`scripts/land*.mjs`). Next: watch `land.jsonl` for the first `train` lines.
- 20 Dec — Page shimmer (`app/PageShimmer.tsx`): a faint band every 5 minutes, none on a page with an iframe (Chromium misrouted clicks). Nothing left.
- 21 Dec — Chord Play-Along picker (Next chord, extension buttons, Ready-made shows its pick, Random progressions), template v13, live (app). AI builder's one-tool copy still has the old picker. Detail in `8fdf6554`.
- 20 Dec — My files: the account remembers the website's folder (`UserSettings.filesFolder`) and offers it again after a cache clear; app gaps (New folder, Add to calendar) listed in `4b626649`. Sync plan: [my-files-sync](docs/plans/my-files-sync.md).
- 21 Dec — Song Studio separation is BS-RoFormer (Modal `practice-lab-stems` v8), Demucs gone; next is Bryan separating a real song signed in. Detail in `6bc8f406`.
- 21 Dec — Song Studio: a separated song's band written part by part (`takes=`), landed (app), Modal notes redeployed. Detail in `f171c4d6`.
- 21 Dec — `land` rides a merge train and resolves HANDOFF.md/rollback-row conflicts; watch `land.jsonl` for the first `train` lines. Detail in `64a859a3`.
- 20 Dec — Page shimmer (`PageShimmer.tsx`), none on pages with a frame; live (app). Detail in `d783e721`.
- 21 Dec — Page shimmer (`PageShimmer.tsx`): a faint band across bare page background on open and every 5 min, none on pages with an iframe; wide-screen fix landed. Nothing left.
- 21 Dec — `land` merge train (`land.mjs`, `land-queue.mjs`, `land-merge.mjs`): waiting branches land as one release run; HANDOFF.md/rollback.md conflicts keep both sides. Next: watch `land.jsonl` for `train` lines.
- 21 Dec — Song Studio: a separated song's band written part by part (`takes=`, keys F1 0.63 → 0.80), landed; Modal notes redeployed. Next: check a separated song writes its band part by part.
- 21 Dec — Song Studio separation is BS-RoFormer on Modal (`practice-lab-stems` v8, seven parts), Demucs removed. Next: Bryan separates a real song on the live site.
- 20 Dec — My files: the account remembers the website's folder (`UserSettings.filesFolder`, "Choose Documents again"); app gaps: New folder, Add to calendar. Next: Bryan's report after a cache clear.

- 21 Dec — U8 one press does it: live since the 19 Dec 21:19 UTC release (`ebb83871`); its missing log written ([2026-12-18-u8-one-press](docs/log/2026-12-18-u8-one-press.md)), resume file moved to done. Nothing left.
- 20 Dec — About page wider on desktop: from 861px up /about is 1120px wide (hero beside a bigger drawing, cards in rows of three), CSS only in global.css (`.about-wide`), landed with the app part. Nothing left.
- 21 Dec — Agensi developer skills (Codex, `codex/agensi-docs`): three free developer skills submitted for review; next, check Creator Studio after moderation.
- 20 Dec — Song Studio: separate first, then notes? Measured on the eight band songs (bass and drums out is best; keys F1 0.63 → 0.80); Bryan decides whether to build it, after BS-RoFormer goes live. See tests/bench/band/README.md.
- 21 Dec — Admin directory and navigation live on app `d58ae3d7` (merged `49352163`). Next signed-in check is the workspace in Modal → Usage and billing. Details in `d865cd55`.
- 21 Dec — My files as the hub, the matching-file chooser and `lab.files` (`357a8d6e`). Desktop folder and Safari checks in `a6219ac0`.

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

## Latest

### 28 December 2026 — Looper: AirPods microphone and count-in; the loop out of overdubs on the speaker (Claude Opus, side session)

Branch `claude/looper-airpods-mic-countin-10cf04`. Parts app, sandbox and worker (the SDK's name list). Not
live, and **not confirmed on a phone**: the speaker numbers are from simulated phones.

- **AirPods** ([log](docs/log/2026-12-28-looper-airpods.md)): the overdub opened "the default" microphone,
  which lets iOS pick the AirPods; the count-in trusted a delay from WebKit that can be old or tiny. Now the
  microphone is asked for by id with any headset, one delay rule serves the numbers and the layers, and the
  microphone opens before the count-in. A Looper sound report is in Settings.
- **Phone alone** ([log](docs/log/2026-12-28-looper-speaker-bleed.md)): the first recording was heard again,
  late, in overdubs. The old removal gave up when the playing was louder than the loop. `looper-bleed.ts`
  follows the loop through the take, fits and subtracts it (about 4 dB before, 21 now, with the playing 10 dB
  over it), and moves the layer into time. The loop also plays louder while overdubbing. A headphones line is on
  the main screen, in the app's language. The "Looper bleed research"
  session (branch `claude/looper-bleed-research-62fae6`) measured it on seven real recordings of Bryan's, which led
  to two fixes: the loop is taken out above 16 kHz too, and a 12 ms tick of it at the layer's start is gone.
- **Weak spots:** a part that doubles the loop, and 2 s loops.
- **Lost presses in Safari, fixed:** `clock-start-webkit.spec.ts:184` failed in the 21 and 29 December releases
  and passed alone. On the 29th the Overdub press did nothing (the 21st's reason wasn't kept). The Looper wrote its
  buttons' words again 20 times a second while the loop played, and WebKit sends no click when the text pressed on
  has been replaced: a press held 150 ms on the word Overdub or Mute did nothing. Written only when they change now;
  the test holds its presses. Whether a finger on an iPhone lost any isn't known.
- **WebKit tests are muted** from the Playwright configs (`tests/mute-webkit.ts`), so a new spec needs nothing.
- **Next:** land, then a TestFlight build with Bryan's OK, then [C30](docs/test-later.md#c30) with its report
  and, if the old loop is still heard, its "overdub for checking" file.

### 29 December 2026 — Test later: one list of what a person should try (Claude Opus, side session)

[docs/test-later.md](docs/test-later.md) lists what went live since 16 December and needs Bryan's ears, hands or
phone, with a 30-minute "Start here". Section C of the task list moved there, same ids, C28 and C29 included. Add an
entry with any change a person would notice ([rule](docs/rules.md#deploying)). Docs only, parts none.

**Next step:** Bryan starts at "Start here". It landed with the Looper, whose C30 is in it.

### 28 December 2026 — Wide bug hunt: about 65 fixes, browser-tested on the Mac (Claude Opus, side session)

- **What:** the hunt of 25 December over the whole repository, written on the Windows PC and finished here on
  `claude/bug-hunt-mac-176a78`. [Report](docs/plans/bug-hunt-2026-12-25.md): each fix with its commit, what is open,
  what was not covered.
- **Worst of what was fixed:** live lessons could leave you heard while the page said muted; moving to an account
  with full storage deleted a guest's scores; routines overwrote saved settings in four tools; a chord played in any
  order but the written one was marked wrong; the My files chooser gave up after ten seconds; a failed Continue lost
  a paused AI build.
- **Joined with the Looper's four fixes:** layers are numbered by place (theirs), an undone loop's length comes back
  when a new first recording fails (ours), and an interruption gives up before that length is dropped. Looper is
  template v13, Chord Play-Along v15.
- **Changed after the browser run:** `d9b7b84a` made Wait for me miss right notes (its spec failed 5 of 8 times
  alone, never with the old tracker). A pitch taken with the attack can be a fraction of a ms before it on the audio
  clock, and was dropped; `reading/tracker.ts` now allows 10 ms.
- **Tested:** typecheck, lint, unit and Worker tests; the three files that failed on the PC pass here;
  `e2e:changed` (148 of 153 specs): 1068 passed, 12 skipped, and the one failure above, fixed since.
  After that fix only the specs it reaches were rerun (182 passed), not the whole `e2e:changed`. The seven skipped
  Song Studio tests also ran, with `E2E_FREE_API` set: `song-studio.spec.ts:534` failed once (a checkbox click lost),
  then passed 3 of 3; an untouched `main` fails the same way (1 of 3), so it isn't from this branch. It looks like the
  known lost click after a scroll.
- **Unproven:** nothing was tried on a phone, by ear or on a real live-lesson call. By hand:
  [C28](docs/test-later.md#c28). Decisions: [E33](docs/human-tasks.md).
- **Next step:** land with `app sandbox`; then Bryan tries C28.
### 29 December 2026 — Everything for this project stays inside its folder (Claude Opus, side session)

Bryan found folders agents had made beside the project in `~/Developer` and wants none outside it. Branch
`claude/scratch-folder`, part none.

- **The rule:** worktrees in `.claude/worktrees/`, everything else uncommitted in the main checkout's git-ignored
  `scratch/` ([Where files go](docs/rules.md#where-files-go), AGENTS.md). The `post-checkout` hook warns about a
  worktree made outside the project.
- **`land` deploys from `scratch/release`,** else from `~/Developer/pl-release-main` while that still exists.
- **Moved to `scratch/old/`:** `~/Documents/Music-Tool-backups`, `~/Developer/RESUME-2026-12-21.md` and
  `pl-stems-view.leftover`. The empty `pl-stems-notes-bench` is deleted.
- **Left alone:** `~/Developer/MusicLabFiles` (looks like the folder Bryan's browser saves My files to),
  `agensi-skills` (its own GitHub repository), `~/Documents/Practice Lab - Agensi`, and the 9.5 GB of bench data in
  `~/.cache/practice-lab-*`, which scripts name and the looper bleed bench was writing to.

**Next step:** move the release folder, once no landing is running or waiting and every branch still to land has this
change (an older `land.mjs` only knows the old place, and without it deploys from a folder with no env files):
`git worktree move ~/Developer/pl-release-main scratch/release` in the main checkout, `pnpm install
--frozen-lockfile` in it, then `node scripts/deploy.mjs all --check`. Also run `pnpm install` in the main checkout: its
`node_modules` still holds hundreds of packages from npm days, which could hide an undeclared import.
### 29 December 2026 — Eleven open topics researched into proposals (Claude Opus, side session)

Bryan asked for every open question to become a researched proposal. Branch `claude/open-questions-research` (part:
none), docs only; nothing built, no money spent. The list, recommendations and decision IDs:
[proposals](docs/proposals/README.md#researched-and-decided-29-december-2026). Bryan's first answers: E35 in
[human-tasks](docs/human-tasks.md#e35), with one date, Apple's age-rating questions by 12 January.

- **Then Bryan asked for the common-sense decisions to be made for him.** Recorded in the proposals index. Branch
  `claude/common-sense-fixes` (worker, app): packs sold in the US only (`SELL_COUNTRIES` in wrangler.toml, "" undoes it);
  builds per pack use $0.66 an Opus build (a $5 pack says about 5, not 16); Share's switch is "Choose settings
  for the link" and says they start from the tool's usual ones; `warning_closed` gives a customer's credit back.
- **Known, not fixed:** an inquiry still holds the credit until it closes. Taking it only when money moves needs
  `charge.dispute.funds_withdrawn` added to the live webhook first. Refunds of payments the app didn't start get a 503; fix
  before the teacher pilot.
- **Left out,** as other branches have them: Looper bleed, cheaper builds, My files sync, security, Song Studio experiments.

**Next step:** the rest of TE1 (share and recap repairs) once the bug hunt and security branches land.
### 25 December 2026 — Sheet music, first wave of the Aria plan (Claude Opus, side session)

Branch `claude/sheet-music-mac-a11f71` (cut from `claude/sheet-music-cca09f`), **ready to land, nothing live**: every approved row of sections 1 and 2 of
[the plan](docs/plans/aria-sheet-music.md#built-first-wave), one commit each.

- **Score Player** (template 12): an arrow and fade while more instruments are past the edge of Hear (A01);
  Settings › Count-in Off, 1 bar or 2 bars (A02) and Stop getting faster at (A03); the tempo playing now, tempo
  changes included (A06); **Pick start bar** (A07) and, with Loop bars on, **Play once** (A08), in a new 44 px row
  that never changes height; scroll ahead while it plays, then **Back to playing** (A09).
- **The score reader:** a swung sixteenths direction plays swung (A12); `<lab-sheet look-ahead>`, `.following`,
  `bpmAt` and `bpm` on `move`. The template still works with the reader that is live now.
- **Song Studio** (template 6): the chord chart waits where you scrolled it until Back to playing (A05).

- **Older bugs fixed too** (found by the bug hunt, one commit and one test each): Loop weakest bars waited for both
  hands when only one was being played; the click after a pickup bar ran on into bar 1; a file that can't be drawn
  left the score before it half alive.

**Finished on the Mac, 28 December** (`main` at `8ee63198` merged in). Two more faults fixed:

- An older file that failed late wiped the newer score off the page (`ui/elements/sheet.ts`; one new test).
- Wait for me, played within about a second of opening a score, could stop at "Too many requests": tools get about
  ten requests a second and opening a score uses most of them. `<lab-sheet>` now waits a moment and asks again,
  as `lab.memory` does. The fault was there before this branch; the loop test failed 6 of 16 times on it, then
  passed 24 of 24.

**Checks:** 334 Worker tests and all unit tests pass, the six that failed on the PC included (Windows paths).
Browser: the score, Song Studio, Stop and shelf specs, with `score-player-cursor` in WebKit, 68 passed and 7
skipped (they need a local Worker). `e2e:changed` widens to 1,094 tests because the SDK changed; it was stopped at
544 passed, none failed, to leave the Mac to a landing. The three separated-song tests pass here, so on the PC it was
time. "MuScriptor on this computer: asked" passes too (6 s, and with the browser slowed 6 times); slowed 25 times it
fails because the app stops a tool that hasn't answered for 4 seconds. That is the likely cause on the PC, not proven.

**Not proven:** a real phone, and nobody has listened ([C29](docs/test-later.md#c29)).

**Seen, not changed:** on a touch screen Song Studio is 604 px tall against its test's 600 (the old code too); a
count-in before a pickup counts whole bars, then the pickup.

**Next step:** land it: `npm run land -- sandbox,worker,app "Score Player and Song Studio: nine sheet music
improvements"` (the Worker only for the AI builder's copy of REFERENCE.md and the template list). Then Bryan does
C29. Then the next wave: A17 first, by itself.

### 21 December 2026 — Instrument sounds: 16 new free sounds (Claude Opus, side session)
### 21 December 2026 — Instrument sounds: every sound each instrument has had, chosen under Settings (Claude Opus, side session)

Branch `claude/alt-sounds-in-settings` (with `claude/alt-sound-sets` merged in for
`scripts/render-alt-samples.ts`). Parts sandbox and app (the manifest, sets and LICENSE.md are the
sandbox's; /about is the app's).

- **New choices** under Settings › Instrument sounds, files in `sounds/ms-basic/sets/<instrument>/<set>/`
  (358 MP3s, 14 MB; `sets/` is now 27 MB): electric piano Rhodes (jRhodes3d, CC BY 4.0) and Wurlitzer EP200
  (Greg Sullivan, CC BY 3.0); alto Weresax, baritone Bear Sax, tenor VCSL, soprano VCSL saxello; clean guitar
  FSBS jazz, Emilyguitar, Shinyguitar; organ FreePats drawbar, percussive, rock and VCSL pipe organ; VCSL
  vibraphone and marimba; ganjo banjo (all CC0). The Kay 5-string banjo is GPL and left out.
- **Defaults unchanged:** the guitar stays "Recorded, soft takes"; the nine instruments that had only MS
  Basic keep it, now named (`set: "ms-basic"`, "MuseScore Basic") so Settings lists them. Only the choir is
  still unlisted. Manifest 58 → 99 KB (6 → 9 KB gzipped); no set downloads unless chosen, `sets/` stays out
  of the offline copy.
- **Pitch:** `retune-samples --dry --only` on every new file: one note to change, the percussive organ's
  E3 (a lower line left after the render's one comb), retuned; then nothing.
- **Credits:** LICENSE.md ("More sounds to choose") and /about, with the exact CC BY lines for jRhodes3d and
  the Wurlitzer. Tests: `recorded.test.ts` (sets, files, labels), `instrument-sound-choices.test.ts`, a new
  Settings spec in `instrument-sounds.spec.ts` (the Rhodes and Wurlitzer in the list).

Not heard by a person yet. **Next step:** Bryan listens to the new choices under Settings (▶ beside each).

### 21 December 2026 — Clean electric guitar: the recorded guitar is back (Claude Opus, orchestrator)
### 21 December 2026 — Song Studio: separating is free with daily limits, no credits (Claude Opus, side session)

Bryan (voice call, 21 Dec): no Song Studio feature is paywalled any more. Same branch as the Stems solo change
below, its own commit; parts worker and app.

- **Worker** (`apps/worker/src/stems.ts`, `app.ts`, `config.ts`): a use is one song separated (a ticket, the step
  that costs Modal time); notes written on the device don't count. Per UTC day: signed out 2 per browser id and 2
  per network (IPv4 or IPv6 /56), so clearing localStorage on the same network doesn't start over; signed in 10 per
  account; everyone together 50 (failed songs too), refused with "Free separations are used up for today. Try
  again tomorrow." Each check is one `INSERT … SELECT … WHERE` so two requests can't both pass. A failure reported
  by the service gives the person's try back; an unreported ticket after 10 minutes. Nothing is charged: an old
  app's `expect: "credits"` is ignored, and a song paid for before the change gets its held credit back on its
  report. Settings `STEMS_VISITOR_PER_DAY`, `STEMS_ACCOUNT_PER_DAY`, `STEMS_ALL_DAILY` (new names, so an old
  `STEMS_*` value can't change meaning). No D1 migration, no Firestore change. `/free/offer` stems is now
  `{ perDay: 10, visitorPerDay: 2 }`.
- **App:** the player says "N of M free separations left today (without an account)"; the credit price, "Separate
  for 5 cents" and Buy credits are gone (`MediaPanel.tsx`, `stems.ts`, translations in five languages).
- **Docs:** feature doc's limits table, the plan's old rule marked replaced, spend.md, human-tasks A33.
- Tests: worker "Song Studio stems: free a day at a time, no credits" (14: the 2 and 10 a day, clearing the id,
  midnight UTC, the 50 for everyone, failures, old paid holds given back, the public offer), `stems.test.ts`, the
  Song Studio e2e mocks.

**Next step:** after it is live, separate a song signed out on the live site and read the count.

### 21 December 2026 — Song Studio: solo any combination of stems (Claude Opus, side session)

Bryan (voice call, 21 Dec) wanted drums and bass together with everything else silent. Solo was exclusive
(one `alone` string). Branch `claude/distracted-brattain-3702d0`, app only.

- **Solo adds up, as on a mixer** (`templates/song-studio.html`): `soloed` is a set; Solo adds a track,
  pressed again takes it out; with none soloed everything not muted plays. Solo on a muted track unmutes it;
  Mute on a soloed track ends its solo. The status line says "Playing only the drums and the bass."; one
  soloed is still "Playing the bass alone." (its own file, no mixing). `chosenLevels` keeps "other" at full
  when guitar/piano/rest are shown and turns each piece on or off. No new buttons (no Drums + Bass preset),
  so the height is unchanged.
- **Mid-song changes** (`MediaPanel.tsx`, `fadeVolume` in `stems.ts`): a new mix still swaps the player's
  file at the same place, but the element's volume now dips out over 30 ms first and back in over 40 ms
  after, so no click and no restart. A newer fade cancels an older one; the volume before the dip is kept
  in `mixVolume`. An iPhone ignores element volume, so there it is the plain swap as before (a short gap).
  Truly gapless changes would need the stems played in Web Audio with a gain each, not built.
- Tests: `song-studio.spec.ts` solos bass then drums while playing (both pressed, vocals and other silent,
  a mix file, playback carries on from where it was at full volume), un-solos one at a time. Unit tests
  for `fadeVolume`.

**Next step:** Bryan tries drums + bass on the live site.

### 21 December 2026 — iOS 1.0.2 (42) in TestFlight: Score Player phone fixes (Claude Opus, side session)

Uploaded 19:40 UTC from `12d698d4` (bundle and archive), live markers past the Score Player fix `f4726369`:
no stray lines with one stave, the playing notes coloured, the highlight on every note; plus everything live
up to 21 Dec. Not submitted for App Review (1.0.2 (38) is in review). [Log](docs/log/2026-12-21-ios-build-42.md).

Bryan checked Score Player on 42 on his phone: "All three pass". Nothing left.

### 21 December 2026 — Chord Play-Along: Next chord, extension buttons, Random progressions (Claude Opus)

Bryan heard the recorded Black And Green guitar and MS Basic side by side (a scratch page, not in the repo)
and chose the recording: "the originals actually sound way better". Branch `claude/guitar-recorded-back`
reverts `3aef53d2` (manifest, credits in LICENSE.md and About, band-sound.md, the render script, sustain
shaping, the layered-instruments test); the archive copy in `docs/archive/sounds/` goes, since the files are
live again. Tuning dry run: 0 of 16 to change. The thin guitar he disliked was most likely Song Studio's
score playback, which plays a guitar part on the Clean electric guitar sound (`packages/sdk/src/sheet-sounds.ts`
`instrumentFor`), then MS Basic; nothing there sends a guitar to another instrument.

Merged with the band sound (VSCO orchestra, `f69e2fcb`): both kept in the manifest, credits and tests.

**Next step:** `claude/sound-choices` (Settings › Instrument sounds, default guitar = these recordings' soft
takes) lands next. Bryan listens to a guitar part in Song Studio again.

### 21 December 2026 — Band sound: ten orchestral instruments from VSCO 2 CE with soft and loud layers (Claude Opus, side session)

Bryan chose to re-render the band from a fuller MuseScore sound set (option B, 20 Dec), then left the route to
this session. **Why not MuseScore:** MuseScore_General-HQ differs from MS Basic only in its string ensembles,
and every MS Basic preset has one loudness layer and 6–18 samples, so a re-render adds bytes, not recordings.
Muse Sounds can't ship. Nine of the 30 instruments were already recorded sets (piano, basses, cello, bowed
bass, clarinet, nylon and steel guitar, trumpet) and are unchanged.

- **New:** `scripts/render-vsco-samples.ts` renders violin, viola, string ensemble (cello, viola and violin
  sections by range), French horn, trombone, tuba, bassoon, flute, oboe and piccolo from VSCO 2 CE (CC0), each
  with a soft (0.5) and loud (0.9) layer for `LayeredSampler` (piccolo: one). Sources in
  `~/.cache/practice-lab-band-sound/src/vsco/` (510 MB, not committed). Notes past the library's range stay MS
  Basic (violin 100; strings 90–96; trombone 70–77; tuba 26, 65; piccolo 74, 107, 108).
- **Checked:** each source's pitch (four files named an octave off left out), then the listening bench's
  reference through `retune-samples.ts` (seven notes retuned; `--dry` now flags none of the new files). Loudness
  against the MS Basic instruments they replace: within 1.4 dB at velocity 0.8 and 0.4 (tuba's loud layer uses
  the middle takes; the loudest capped at the peak limit). Sounds folder 20 → 24 MB. /about and
  [band-sound.md](docs/features/band-sound.md) credit and describe it. `recorded.test.ts` lists the layered
  instruments. `npm run checks` passed (`land.test.ts` timed out under load, passes alone); `e2e:changed` see the
  commit.
- **Still MS Basic:** saxes, electric piano, organ, choir, banjo, vibraphone, marimba and the Clean electric
  guitar. No VSCO recording for them; a free, shippable set for each needs its own search and licence check.
### 21 December 2026 — Bug hunt: My files chooser and folder store (Claude Opus)

Read the My files code (`lab.files` in the SDK, the controller's `file.pick`, `files/pick.tsx`, the folder
store, folder memory) for bugs. Two fixed on `claude/bug-hunt-c8663f`, app only:

- **The chooser named nothing for a tool that lists media types** (`accept="image/jpeg,image/png,…"`, `.json,
  application/json`): `acceptWords` dropped exact types, so there was no "Opens …" line, and with no match the
  chooser said "My files is empty" even with a full folder. Now a type is named by its extensions
  (`image/png` → `.png`, `packages/protocol/src/file-pick.ts`), and an accept with nothing nameable says
  "Nothing in My files is a kind this opens". "audio files", "video files" etc. are translated now (they
  showed in English in all five languages).
- **A case-only rename lost the file where the browser has no `move()`** (`directory-store.ts`, the copy
  fallback): it wrote the new name from the original's bytes after deleting the original, which Chrome won't
  read, so only a hidden `.rename-…` copy was left. It copies back from the spare now. The fake folder in the
  unit tests now refuses a deleted file's bytes as Chrome does, and the existing rename test failed without
  the fix.

Checked: `npm run checks` passed; `my-files.spec.ts` 8 of 8 (one test timed out once at load 17 waiting for the
file chooser, then passed twice alone). Seen and left (small): `typeFor`/`kindOf` don't know `.opus`, `.weba`,
`.m4v` (they list as "other" and don't play on My files); `useAllFiles` keeps the old list for a moment when the
folder changes.

**Next step:** Bryan tries it on his phone. Not done: the AI builder's one-tool copy
(`packages/generator/examples/chord-play-along.html`) is still the old picker, as before.
### 20 December 2026 — My files: the account remembers the website's folder (Claude)

- **Why:** Bryan cleared his browser cache and /files forgot his folder. A browser keeps the picked folder
  (a `FileSystemDirectoryHandle`) only in its own IndexedDB: it can't go to a server or another browser,
  and clearing browsing data deletes it. So the account now keeps what it can, `UserSettings.filesFolder`
  (name, the folder it is in, sort order, when picked; `users/{uid}/settings/prefs`, the 19th of the 20
  keys the rules allow, no rules change). On a browser without the folder, My files says "You saved to
  Documents › Practice Lab before" with one press, "Choose Documents again" (the picker opens in
  Documents and reuses the Practice Lab folder inside), plus "Use a different folder". Where the handle is
  still there but needs permission, the existing "Allow access" card already does it in one press.
  Stop using clears the account's note. Code: `apps/web/src/files/remembered.ts`, `MyFilesPage.tsx`.
- **Mobile (read and tested with the app build):** My files there is the app's own folder (iOS
  Documents, also in the Files app; Android private storage), never the folder picker. Recordings, Sheet
  music & MIDI, Notes & data, Tools, Backups and Calendar files all land in their folders (new test in
  `tests/app/app-build.spec.ts`). Gaps, not built: **New folder** is hidden in the app (the native
  plugins have no `makeFolder`; needs Swift + Java and an app release); **Add to calendar** in the app
  saves the .ics into My files › Calendar instead of opening the phone's Calendar; drag and drop is
  computer-only.
- Next: watch for Bryan's report after a cache clear on the live site. Files on every device (website and apps) without paying to host them: plan in
  [docs/plans/my-files-sync.md](docs/plans/my-files-sync.md); Bryan picks the steps.
### 21 December 2026 — Song Studio separation is BS-RoFormer, Demucs gone (Claude Opus, side session)

Bryan heard Demucs and BS-RoFormer side by side on his neo-soul backing track, found BS-RoFormer "way, way better"
and asked for Demucs to go entirely. Branch `claude/muscriptor-local` (worktree `~/Developer/pl-stems-view`).

- **Live on Modal** since 21 Dec 00:45 UTC: `practice-lab-stems` v8 (`c27dcded`), BS-RoFormer-SW, seven files
  (vocals, drums, bass, other, then guitar, piano, rest). Same address, secret and tickets; no Worker change.
  Checked live: no ticket and a fake ticket get 401; the deployed GPU separated a 2-minute song from cold in 43–45 s
  with all seven parts. Not checked: a song through the Worker's ticket from a real browser (App Check).
  Rollback row in [docs/rollback.md](docs/rollback.md) (`modal app rollback practice-lab-stems v6`).
- **Timed on the T4** first (Bryan: "Time it first"): a 6.5-minute song 105 s from cold, 88 s warm (57 s separating,
  22 s encoding), under the front door's 140 s. `Stems.run` logs both times.
- **Demucs removed:** `separator.py`'s four-source fallback and every doc that described Demucs as current
  ([feature doc](docs/features/song-studio.md), [services/stems/README.md](services/stems/README.md), E31.3). The app
  still reads four-file sets: browsers keep sets separated before 21 Dec.
- **The dev app:** `localStorage["practice-lab:local-stems"] = "1"` in a development build separates on the Mac
  (`apps/web/src/sandbox/local-stems.ts`, `services/stems/local_server.py`, Mac setup in the README). Unit tests and
  a browser test; `npm run checks` passed, `npm run e2e:changed` 726 passed.
- **Bryan's comparison page:** `~/Downloads/Neo Soul Backing Track Cm 91BPM/Compare stems/index.html` (serve it
  with `python3 -m http.server 8792 --bind 127.0.0.1` in that folder).

**Next step:** Bryan separates a real song on the live site (signed in) to see the guitar and piano parts arrive.
Not done: quality on real recordings beyond his one listen; the full-score benchmark with the new parts.
### 21 December 2026 UTC — Song Studio: a separated song's band written part by part (Claude, Opus)

- Branch `claude/separate-first-notes` (worktree `~/Developer/pl-separate-notes`), landed with `npm run land` (app). Bryan heard
  MuScriptor's notes written after separating sound better than those from the whole song (his neo-soul track;
  the eight test songs agree: keys F1 0.63 → 0.80) and said "Build it".
- When a song is separated and the band named has a bass and something else, the app sends one WAV with a channel
  per part: the bass part with the basses, vocals + other with the other instruments, the drums part with the drums
  (or `-`, for the beat only), as `takes=` ([services/transcription/README.md](services/transcription/README.md#a-separated-song-each-part-on-its-own)).
  Still one ticket; about a quarter more GPU time. Song Studio writes a band again from its parts once separated,
  and keeps the whole-song notes if that fails. A service from before takes mixes the channels back into the song.
- Checked: unit checks (4,135), 121 browser tests the change reaches, two new Song Studio e2e tests, and the new
  `notes.transcribe` with the real model on the neo-soul stems (276 bass, 261 keys, 569 drum hits, 91 BPM).

**Modal notes service redeployed** from this branch on Bryan's OK ("Yes, redeploy it", 21 Dec); it still takes
whole songs. **Next step:** none for this change; check a separated song in Song Studio writes its band part by part.

### 20 December 2026 — About page wider on desktop (Claude Opus, side session)
Bryan found /about a squeezed 540px column on a wide screen. From 861px up it is now 1120px wide (still
`page narrow` on a phone): hero text beside a bigger drawing (up to 400px), the three buttons in one row at
1440 (two plus one at 1024), the six tool cards in two rows of three, running text capped at 72ch. CSS only,
in global.css (`.about-wide`, so it is there at first paint), with the drawing setting the header's height so the
late font swap moves nothing (layout-shift test); checked headless at 1440, 1024 and 375 (375 unchanged). Landed with
the app part. Nothing left.

### 21 December 2026 — `land` rides a merge train and resolves HANDOFF.md and rollback-row conflicts (Claude Opus)

Five app releases one after another took about 2.5 hours on 20–21 Dec (each `checks -- release` 1,100–2,200 s),
and 12 landings stopped on a conflict, almost all in HANDOFF.md and docs/rollback.md.

- **Merge train** (`scripts/land.mjs`, `scripts/land-queue.mjs`): a landing signs up in `land-queue/` in the
  shared folder; whoever takes the land lock merges every signed-up branch onto main in turn, runs the release
  checks once, moves main, writes one rollback row and deploys the union of the parts once. Each waiting process
  then exits with its own result. Parts and `--bryan-ok` are still checked per branch. If the train's checks
  fail, the holder lands alone and the others land alone in turn. Older land processes never sign up and land
  alone, so tonight's line keeps working. `PL_LAND_TRAIN=0` opts out.
- **Automatic merging** (`scripts/land-merge.mjs`): conflicts only in HANDOFF.md or docs/rollback.md keep both
  sides (rollback rows newest first, the table checked); `.gitattributes` unions rollback.md for hand merges too.
  Any other conflict stops that branch as before.
- **Expected:** five branches waiting together take one release run plus one deploy, about 25–45 minutes instead
  of about 2.5 hours. Branches that arrive while a train is running ride the next one.

**Next step:** watch `land.jsonl` for the first real train (lines with `train`). If trains often fail, bisecting
the train instead of falling back to one at a time is the next speed-up.

### 20 December 2026 — Page shimmer (Claude Fable, human-tasks chat)
Bryan asked for a faint silver band that crosses the page background, top left to bottom right: once when a
page opens and every 5 minutes while it stays open (`apps/web/src/app/PageShimmer.tsx`, mounted in App.tsx).
It sits at z-index -1, and `.app` no longer paints its own background (global.css) so the body's shows
through: the band shows only on bare background, never over a tool, a card or text. Grey on the light theme,
silver with `screen` on dark; none for reduced motion; a hidden tab skips its turn. **None on a page with an
iframe** (tool, video, score): while it animated, Chromium routed clicks meant for the tool's frame to the
host page (3 specs failed in the first landing, 21 Dec). The sweep takes 1.8 s. Brightness is
`--shimmer-peak` in PageShimmer.module.css (Bryan tuned it down twice). Spec: tests/e2e/page-shimmer.spec.ts.
Landed with the app part; the iPhone app gets it with its next build. 21 Dec follow-up: on wide screens
(over 960 px) `.app`'s rail gradient (App.module.css) still painted `--bg` beside the rail and hid the band;
that stop is now transparent. Nothing left.
**Next step:** Bryan listens to the strings, horns and winds in any tool or band that plays them. For the Clean electric guitar, decide whether to search for another recorded set.
**Next step:** none; landing as "My files: the chooser names media types, and a case-only rename keeps the
file" (app).
### 21 December 2026 — Phone and iOS app check of the last days' work; Chord Play-Along chart on phones (Claude Opus)

Bryan asked for a check that the recent work is still viewable, usable and intuitive on phone-sized screens and in
the iOS app. Branch `claude/mobile-ios-responsiveness-8eeeb2`.

- **Checked on the live site** in muted headless WebKit at 375×667 and 390×844: Library, Your tools, My files,
  About, Community, Templates, Pricing, Settings, /new, Chord Play-Along, Song Studio, Polyrhythm Trainer, Key
  Signatures. No page or tool scrolls sideways; everything fits.
- **Fixed, Chord Play-Along (template v14):** on a phone, a fifth chord (or any ready-made longer than four bars)
  added a second row to the chart, so the tool grew 48px mid-use and the picker's bottom row went below a
  393×659 iPhone screen. The phone chart is now one strip of four bars that slides sideways
  (`grid-auto-flow: column`, snap): a chord being shaped comes in at the right with the three before it
  (`markPicked` calls `keepInView` when stopped); while the band plays, the bar played moves to the left edge
  so the next bars can be read ahead (`keepInView(cell, true)`). New e2e test for both; unit checks and the
  156 browser tests this change reaches passed.
- **iOS app:** a local Simulator build (placeholder Firebase values, never shipped; the guard blocks copying
  `.env.local`) showed Chord Play-Along fitting with the strip sliding to G Am F D. Pressing a note there made a
  short sound once; don't press sound-making controls in the Simulator.
- **Found, not fixed (pre-existing):** at 375px the website's tool bar leaves the name about 80px beside five
  buttons: "Key S…", "Chord Play-…", and "Polyrhyth/m Trainer" broken mid-word. The app's bar has room.
- **Not covered:** signed-in screens (My files' remembered folder, Admin), Song Studio's stems and parts views
  (need a real song and the paid services), the shimmer on a real phone.

**Next step:** Bryan tries Chord Play-Along on his phone: add chords past four and watch the strip slide.
### 21 December 2026 — Looper: four fixes from Bryan's phone test of 1.0.2 (42) (Claude Opus, side session)

Free mode, headphones in. The phone microphone with headphones (18 Dec) passed and stays. On
`claude/looper-four-fixes`, template v12; details in
[looper-flow.md](docs/features/looper-flow.md#testflight-102-42-fixes-21-december-branch-claudelooper-four-fixes)
and the [log](docs/log/2026-12-21-looper-four-fixes.md).

- **False "phone needed the sound", then it recorded anyway:** `AudioSessionPlugin.swift` sends
  `sinceChangeMs` (its own or the route's last session change) with each interruption; `stopsTheTool`
  ignores a "began" within 2 s of one, or a route gone. ToolFrame calls `LooperHost.interrupt()`, which drops
  a recording still opening its microphone or waiting for the first note (its state said "empty", so it was
  never stopped before).
- **Count-in:** an overdub's clicks and numbers both go by `lab.clock`, polled (numbers on `heardNow()`), so
  the phone pausing its sound as the mic opens holds both; it starts 0.5 s later. New stall test in
  `looper-overdub.spec.ts` (the old template showed "4" 1.19 s before its click).
- **Ring:** `lab.looper.position()` follows the app's `state.position` on the frame's own clock (not
  `state.start` against another document's wall clock); the app sends the heard position; one turn per loop
  in multi-pass overdubs too.
- **Layer names:** numbered by place, renumbered on delete, undo and redo.

**Next step:** after it is live, iOS build 43 (build 42 is on `claude/great-lichterman-0751fb`), then Bryan's
[C27](docs/human-tasks.md#c27). The interruption half needs the build (Swift).
