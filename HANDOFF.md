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
- **Who is on what:** run `npm run who`. A line here is only for work it can't see, such as on another computer. What
  each unfinished branch waits on is in [focus and parked work](docs/focus-and-parked-work.md).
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
- 29 Dec — Docs reorganized: one archive ([docs/archive](docs/archive/README.md)), plans cut to those with work left, small leftovers in [follow-ups](docs/plans/follow-ups.md), and the admin chat reads this file. Live (`c9193c07`). Next: once `claude/test-later-list-19c8b9` lands (keep its `docs/human-tasks.md`), change `history/` to `archive/` in the links there and in `docs/test-later.md`.
- 29 Dec — Everything for the project stays in its folder ([where](docs/rules.md#where-files-go)); `land` deploys from `scratch/release`. Next: once every branch still to land has this, `rm ~/Developer/pl-release-main` (a shortcut, no trailing slash); when nothing is running, `pnpm install` in the main checkout. Left alone: `~/Developer/MusicLabFiles`, `agensi-skills`, `~/.cache/practice-lab-*`.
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

### 29 December 2026 — `npm run who`: each Claude account sees the other's work (Claude Opus, side session)

Bryan runs two Claude accounts here, the desktop app and T3, whose chats can't see each other. Branch
`claude/who-is-on-what-29c3bb`, part none. Not landed.

- **The command** (`scripts/who.mjs`, read only, about 2 s): every unfinished branch and worktree on this Mac, newest
  first, with the account on it, when it was touched, commits ahead, uncommitted changes, what it is about, and its place in
  the land line. It keeps no list, and looks only at names and times in the accounts' folders.
- **The Who is on what line is retired** ([why](docs/rules.md#starting-and-finishing)); the script still shows one if a
  branch adds it.
- **It can't tell** which worktree a chat that runs in the main checkout is using, which is how every T3 chat works today.
  Those worktrees say `unknown`, and the last lines count such chats for each account.

**Next step:** land it. For T3's work to show as T3's, its chats would have to start in their worktree.
