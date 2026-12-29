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
- **The batch being landed: [the pickup note](docs/plans/pickup-2026-12-28.md).** Ten tasks and their branches; what is left
  of them is in the focus list above.
- **Live:** the top rows of [rollback](docs/rollback.md); `land` writes one for each deploy.
- **Who is on what** (one line each; add yours before you start, remove it when you stop). Every unfinished branch is
  in [focus and parked work](docs/focus-and-parked-work.md).
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). E30, E31, A32 and most of section E
  were decided on 20 Dec (see Latest). Still open: E33, E35 (Apple's questions by 12 January), and
  the checks by hand C22, C25, C26, C28 and C29.
- **My files sync** (Bryan, 21 Dec): through the musician's own Google Drive or Dropbox, website and apps; not scheduled. [Plan](docs/plans/my-files-sync.md).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls; `listening-latency` and
`settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

## Recent

- 29 Dec — Bug hunt of 25 December live (`f7e1e338`): about 65 fixes, Looper v13, Chord Play-Along v15 ([report](docs/plans/bug-hunt-2026-12-25.md)). Nothing tried on a phone, by ear or on a real call. Next: Bryan's [C28](docs/human-tasks.md#c28) and E33. Known: `song-studio.spec.ts:534` can lose a checkbox click, on old code too.
- 29 Dec — Sheet music, first wave of the Aria plan, landed (`9f2e33c0`): Score Player v12, Song Studio v6 ([what was built](docs/plans/aria-sheet-music.md#built-first-wave)). Nobody has listened. Next: Bryan's [C29](docs/human-tasks.md#c29), then A17 by itself. A count-in before a pickup still counts whole bars, then the pickup.
- 29 Dec — Eleven open topics researched, and the common-sense decisions made ([list](docs/proposals/README.md#researched-and-decided-29-december-2026)); packs sold in the US only (`SELL_COUNTRIES`), honest pack estimates, inquiry credit fix (`d11c5bc5`). Known, not fixed: an inquiry holds the credit until it closes (needs `charge.dispute.funds_withdrawn` on the live webhook first); refunds of payments the app didn't start get a 503, fix before the teacher pilot. Next: the rest of TE1 once the security branch lands. Bryan: [E35](docs/human-tasks.md#e35), one date, 12 January.
- 28 Dec — Release scripts work on Windows, and an interrupted landing is finished by the next one (`land-pending.json`), landed 29 Dec (`02684f38`). Next: the PC's own steps ([setup](docs/setup.md#releasing-from-windows), [D13](docs/human-tasks.md)); the first real deploy with these scripts.
- 28 Dec — Image style: Bryan picked B, the method-book engraving, and all 26 template cards are drawn ([plan](docs/plans/image-style-test.md#the-full-template-set-in-style-b)), 416 of 1,030 Recraft credits. Live since 29 Dec 00:50 UTC: on the Templates page, home cards and practice pages (`art/engraved.ts`). Next: Community tool pictures, with his OK.
- 21 Dec — Full entries for 20 and 21 December are in the [archive](docs/archive/records/handoff-entries-2026-12-21.md).
- 21 Dec — Sixteen new free sounds under Settings › Instrument sounds, and ten orchestral instruments from VSCO 2 CE with soft and loud layers. Next: Bryan listens to them.
- 21 Dec — Song Studio: separating is free with daily limits, no credits; Solo adds up across stems. Next: Bryan tries drums and bass together.
- 21 Dec — Looper: four fixes from Bryan's phone test ([log](docs/log/2026-12-21-looper-four-fixes.md)), in iOS build 43. Next: Bryan's [C27](docs/human-tasks.md#c27).
- 21 Dec — Instrument sounds: choose each instrument's sound under Settings (`claude/sound-choices`, live): every past sound kept in `sets/`, guitar defaults to the recorded soft takes. See [band-sound.md](docs/features/band-sound.md#instrument-sounds-settings).
- 21 Dec — Chord Play-Along: Next chord, extension buttons, Ready-made shows its pick, Random progressions (template 13, app). Next: Bryan on his phone; the AI builder's copy is still the old picker.
- 20 Dec — My files: the account remembers the website's folder (`UserSettings.filesFolder`, `files/remembered.ts`). Next: Bryan's report after a cache clear.
- 21 Dec — Song Studio separation is BS-RoFormer only, Demucs gone (Modal `practice-lab-stems` v8). Next: Bryan separates a real song signed in.
- 21 Dec — Song Studio writes a separated song's band part by part (`takes=`), Modal notes redeployed. Nothing left.
- 21 Dec — `land` rides a merge train and resolves HANDOFF.md/rollback-row conflicts. Next: watch `land.jsonl` for `train` lines.
- 20 Dec — Page shimmer (`PageShimmer.tsx`), none on pages with a frame. Nothing left.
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
- 20 Dec UTC — Test trim merged (`claude/trim-tests`): smaller bench runs in the suites, no unit timeouts, five duplicate browser tests gone; larger cuts wait for the template refactor ([report](docs/archive/plans/test-trim.md)).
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
- **Count-in lights, fixed:** in an overdub's count-in the beat lights went by the click's own times and the numbers
  and clicks by the loop's, lined up once through wall time, so audio that ran slow or paused left the lights late.
  All three go by one time now. Not the fault Bryan heard: the numbers were already on their clicks.
- **Open fault, older than this branch:** if the sound slows or pauses while the app answers Play, the click stays apart
  from the loop until the loop is stopped (0.3 s for a 0.3 s pause, in a model). The click keeps the beats
  `startClock` gave it (`play()` and the `lab.clock.onBeat` callback in `templates/looper.html`), while the app places
  the loop from a wall time worked out before the pause (`play` in `apps/web/src/sandbox/looper.ts`). Not seen on a phone.
- **WebKit tests are muted** from the Playwright configs (`tests/mute-webkit.ts`), so a new spec needs nothing.
- **Next:** land, then a TestFlight build with Bryan's OK, then [C30](docs/test-later.md#c30) with its report
  and, if the old loop is still heard, its "overdub for checking" file.

### 29 December 2026 — Test later: one list of what a person should try (Claude Opus, side session)

[docs/test-later.md](docs/test-later.md) lists what went live since 16 December and needs Bryan's ears, hands or
phone, with a 30-minute "Start here". Section C of the task list moved there, same ids, C28 and C29 included. Add an
entry with any change a person would notice ([rule](docs/rules.md#deploying)). Docs only, parts none.

**Next step:** Bryan starts at "Start here". It landed with the Looper, whose C30 is in it.

### 29 December 2026 — Docs: one archive, true statuses, shorter indexes (Claude Opus, side session)

Bryan asked for the docs to be reorganized and brought up to date. Branch `claude/docs-cleanup`, parts worker and app (the admin
chat's bundle, and a link in `templates/README.md`). Nothing was thrown away: finished docs moved, and stubs whose write-up was already archived went.

- **One archive.** `docs/history/`, `docs/resume/` and `docs/status.md` are in [docs/archive](docs/archive/README.md).
  [docs/plans](docs/plans/README.md) went from 76 files to 39, nearly all with work left; small leftovers are one list,
  [follow-ups](docs/plans/follow-ups.md). A code comment naming a plan that moved means the same name in `docs/archive/plans/`.
- **Statuses checked** against git, the Worker config and the code. The MuScriptor service's limits and cost were
  missing from [spend](docs/spend.md) and [Song Studio](docs/features/song-studio.md); they are there now.
- **Admin chat** was told what is live by the retired `status.md` of 18 December. It reads this file now.

**Next step:** none; the test-later list landed with the Looper, and its `history/` links were fixed there.

### 29 December 2026 — Everything for this project stays inside its folder (Claude Opus, side session)

Bryan found folders agents had made beside the project in `~/Developer` and wants none outside it. Branch
`claude/scratch-folder`, part none.

- **The rule:** worktrees in `.claude/worktrees/`, everything else uncommitted in the main checkout's git-ignored
  `scratch/` ([Where files go](docs/rules.md#where-files-go), AGENTS.md). The `post-checkout` hook warns about a
  worktree made outside the project.
- **`land` deploys from `scratch/release`,** else from `~/Developer/pl-release-main` (still the PC's place).
- **Moved to `scratch/old/`:** `~/Documents/Music-Tool-backups`, `~/Developer/RESUME-2026-12-21.md` and
  `pl-stems-view.leftover`. The empty `pl-stems-notes-bench` is deleted.
- **Left alone:** `~/Developer/MusicLabFiles` (looks like the folder Bryan's browser saves My files to),
  `agensi-skills` (its own GitHub repository), `~/Documents/Practice Lab - Agensi`, and the 9.5 GB of bench data in
  `~/.cache/practice-lab-*`, which scripts name and the looper bleed bench was writing to.
- **The release folder is moved** (29 Dec, 07:40 UTC): it is `scratch/release`, and `deploy.mjs all --check` passed
  there. `~/Developer/pl-release-main` is only a shortcut to it, for branches whose `land.mjs` predates this change.

**Next step:** once every branch still to land has this change, delete the shortcut (`rm ~/Developer/pl-release-main`, no
trailing slash). When nothing is running, `pnpm install` in the main checkout: its `node_modules` still holds hundreds
of packages from npm days, which could hide an undeclared import.
