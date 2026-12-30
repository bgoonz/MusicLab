# Handoff

The one running note for whoever works on Practice Lab next (1 to 3 agents at a time). Read it top to bottom
before you start. Asked to "pick up where we left off", or taking over from another account or agent? Follow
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
- **Who is on what**: run `npm run who`. A line here is only for work it can't see, such as on another computer. What
  each unfinished branch waits on is in [focus and parked work](docs/focus-and-parked-work.md).
- **Parked branches** (kept on purpose; pick one up by checking it out in a worktree):
  - `claude/owner-email-419cf4` (one commit, after the security work of 29 December): **must not land before Bryan's address is in the live
    `admin/config.adminEmails`** (E18 in [human-tasks](docs/human-tasks.md)).
  - `origin/claude/copy-polish-2026-12-12` (tag `archive/claude/copy-polish-2026-12-12`): plain wording
    across the app; 854 commits behind, easier to redo on current main.
- **Waiting on Bryan:** his ranked list, [docs/human-tasks.md](docs/human-tasks.md). E30, E31, A32 and most of section E
  were decided on 20 Dec (see Latest). Still open: E33, E35 (Apple's questions by 12 January), and
  the checks by hand C22, C25, C26, C28 and C29.
- **My files sync** (Bryan, 21 Dec): through the musician's own Google Drive or Dropbox, website and apps. Google Drive on the website is built and switched off, on `claude/my-files-sync-215bb3`; trying the real Drive needs a deploy, a D1 migration and Bryan's OK ([A34](docs/human-tasks.md#a34) is done). [Plan](docs/plans/my-files-sync.md). Dropbox and the iPhone app are built on `claude/my-files-dropbox-e27cb3`.
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls; `listening-latency` and
`settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

## Recent

- **29 and 30 Dec, squeezed on 29 December: the 38 lines from here to "Separating a song is free".** All of it is on `main`; the full entries are in
  `git show 3a3f8cd9:HANDOFF.md`.
- 29 Dec — Room for the Worker's settings, live (`682fefc4`): fixed values in `apps/worker/src/settings.ts`, 60 settings at most; a new secret goes by name in `scripts/worker-settings.mjs`.
- 29 Dec — My files with Google Drive, live and switched off (`682fefc4`). Next: [Bryan's own try](docs/human-tasks.md#a34-try); only with Bryan's yes, land `claude/drive-on-for-staff` (part worker, one line). The approved privacy wording goes out with the change that opens Drive to everyone.
- 29 Dec — The AI is told which text to follow ([how](docs/features/ai-material-rule.md)). Tried with no real AI call.
- 29 Dec — A quiet gear for how tools are built: a model for the plan and one for the build. The choices stay on the device; syncing them needs a higher field limit in `firestore.rules`, with Bryan's yes.
- 29 Dec — A chosen file opens in automated Firefox again. Left: see the golden path pass in Firefox.
- 29 Dec — The first key plays the real piano sooner. Next: Bryan's [first-key](docs/test-later.md#first-key).
- 29 Dec — Cheaper AI calls, live (`8736795a`): [report](docs/proposals/ai-call-savings.md). Next: Bryan's [quick-change](docs/test-later.md#quick-change). No more paid builds unless Bryan asks.
- 29 Dec — Every push is checked before it is public: [how](docs/push-check.md).
- 29 Dec — The Worker's `app.ts` and its tests split by area.
- 30 Dec — The staff pages' files grouped into folders: [plan](docs/plans/folder-grouping.md).
- 29 Dec — Pages don't jump when the site's font arrives.
- 29 Dec — GitHub leaves Song Studio, the Looper and clapping to the Mac.
- 29 Dec — Open a song goes straight to the files in Safari. Next: Bryan's [open-song](docs/test-later.md#open-song) on a Mac and an iPhone.
- 29 Dec — A pushed branch gets its browser tests on GitHub: `node scripts/github-browser.mjs answer <commit>`.
- 29 Dec — The site's security policy is enforced. After a deploy that changes it: `scripts/heavy.sh npx tsx scripts/csp-sweep.ts`, then Bryan signs out and in, and writes down a song.
- 29 Dec — One picture a tool: Your tools shows what Community shows. Left: a look at Your tools signed in as Bryan.
- 29 Dec — Keyboard Shapes: every chord can be built on the computer keys.
- 29 Dec — One retry for every service call ([retries](docs/retries.md)). Next: Bryan's [try-again](docs/test-later.md#try-again).
- 29 Dec — Docs-only branches land beside a running release, once the branch and the release both have today's `land.mjs`. Watch `land.jsonl` for `"route":"docs"`.
- 29 Dec — A song is never sent to be separated twice. `song-studio.spec.ts` needs `E2E_FREE_API=https://free.test` for the separating tests.
- 29 Dec — A release waits for room for its browsers, and goes ahead beside a light run. Look for `checks: waited` and `Browser workers: 5` in a release's output.
- 29 Dec — The phone items from the iPhone review (E12). Next: Bryan's [C32](docs/test-later.md#c32), about 8 minutes.
- 29 Dec — Admin › Docs says how old its docs are, live. Next: Bryan's [docs-date](docs/test-later.md#docs-date).
- 29 Dec — The modern web in 2027, researched. Next: Bryan picks ideas when one of the three focus slots is free.
- 29 Dec — `npm run who`: each Claude account sees the other's work. T3's chats show as T3's only if they start in their worktree.
- 29 Dec — Looper speaker bleed: the research and its bench. Next: when Bryan sends the silent overdub of [C30](docs/test-later.md#c30), run `phone.mjs` on it.
- 29 Dec — Presses lost in Safari: every tool but the Looper checked. Next: Bryan's [held-stop](docs/test-later.md#held-stop), then items 1 to 3 of that entry in the builder's prompt.
- 29 Dec — New tools get an engraving, live. Not seen live yet: [tool-engravings](docs/test-later.md#tool-engravings). `PICTURES_MONTHLY_USD = "0"` turns pictures off; redrawing published tools needs Bryan's OK.
- 29 Dec — Security and account fixes. Next: [Bryan's steps](docs/human-tasks.md#e2-live), and E18 for the email. Open: the notes service drops its answer when the download breaks off, so the retry finds nothing (`services/transcription/app.py`).
- 28 Dec — Looper with AirPods, count-in and overdub fixes, live (`7d7f8941`) and passed on Bryan's phone.
- 29 Dec — [Test later](docs/test-later.md): one list of what a person should try. Next: Bryan starts at "Start here".
- 29 Dec — Docs: one archive, true statuses, shorter indexes.
- 28 Dec — "Your audio" retired (E7); its code is in [docs/archive/retired-pages](docs/archive/retired-pages/README.md).
- 28 Dec — Wide bug hunt, about 65 fixes. Next: Bryan tries C28.
- 29 Dec — Everything for this project stays inside its folder. Left: once every branch still to land has this change, `rm ~/Developer/pl-release-main` (a shortcut, no trailing slash); when nothing is running, `pnpm install` in the main checkout.
- 29 Dec — Eleven open topics researched into proposals. Next: the rest of TE1 (share and recap repairs).
- 25 Dec — Sheet music, first wave of the Aria plan. Next: Bryan's [C29](docs/human-tasks.md#c29), then A17 by itself.
- 21 Dec — Separating a song is free with daily limits. Left: separate one signed out on the live site and read the count.
- 29 Dec — The Worker's files grouped into folders, live (`a9d1c4ca`): [plan](docs/plans/folder-grouping.md).
- 28 Dec — My files sync: plan checked against the official docs, and step 1 (the sync engine, `files/sync/`, flag `filesSync` off) built on `claude/my-files-sync-215bb3`, not landed. 104 tests, plus 3,640 random two-device runs with nothing lost.
- 29 Dec — The Worker's `app.ts` split by area, live (`84a4d518`): routes in `routes/`, the AI runs in `run-engine.ts`, tests in `app-<area>.test.ts`. Left: B4 of the [refactor plan](docs/plans/refactor-plan.md), the upload size and start-up time.
- **29 Dec, cloud first** (Bryan): new work that can safely run in the cloud goes there; the rule is in AGENTS.md and
  [cloud-sessions.md](docs/cloud-sessions.md). It needs `main` pushed to GitHub regularly, which only Bryan does.
- 29 Dec — Admin › Docs says how old its docs are, live (`bd405f05`). Next: Bryan looks at [docs-date](docs/test-later.md#docs-date).
- **29 Dec, cloud sessions:** the `Music Lab` environment is saved on claude.ai and its first test passed (checks in
  1 min 23 s). The `git push` rule moved from the repository to the Mac's own settings (`~/.claude` and `~/.claude-t3`), so
  cloud chats can push their own `claude/...` branch; it works there once Bryan pushes `main`. The landing tests are skipped
  on Linux. The four tests that failed in GitHub's own checks (three in `scripts/cloud.test.ts`, one in
  `land-merge.test.ts`) are fixed, so a red Checks run there now means a real fault.
- 29 Dec — Looper live (`3a709363`): AirPods microphone, count-in on one clock, the loop taken out of speaker overdubs, presses lost in Safari ([AirPods](docs/log/2026-12-28-looper-airpods.md), [speaker](docs/log/2026-12-28-looper-speaker-bleed.md)). Not confirmed on a phone. Open fault: if the sound pauses while the app answers Play, the click stays apart from the loop until Stop. Next: a TestFlight build with Bryan's OK, then [C30](docs/test-later.md#c30). Detail in `98973c3a`.
- 29 Dec — Bug hunt of 25 December live (`f7e1e338`): about 65 fixes, Looper v13, Chord Play-Along v15 ([report](docs/plans/bug-hunt-2026-12-25.md)). Nothing tried on a phone, by ear or on a real call. Next: Bryan's [C28](docs/human-tasks.md#c28) and E33. Known: `song-studio.spec.ts:534` can lose a checkbox click, on old code too.
- 29 Dec — Sheet music, first wave of the Aria plan, landed (`9f2e33c0`): Score Player v12, Song Studio v6 ([what was built](docs/plans/aria-sheet-music.md#built-first-wave)). Nobody has listened. Next: Bryan's [C29](docs/human-tasks.md#c29), then A17 by itself. A count-in before a pickup still counts whole bars, then the pickup.
- 29 Dec — Eleven open topics researched, and the common-sense decisions made ([list](docs/proposals/README.md#researched-and-decided-29-december-2026)); packs sold in the US only (`SELL_COUNTRIES`), honest pack estimates, inquiry credit fix (`d11c5bc5`). Known, not fixed: an inquiry holds the credit until it closes (needs `charge.dispute.funds_withdrawn` on the live webhook first); refunds of payments the app didn't start get a 503, fix before the teacher pilot. Next: the rest of TE1 once the security branch lands. Bryan: [E35](docs/human-tasks.md#e35), one date, 12 January.
- 28 Dec — Release scripts work on Windows, and an interrupted landing is finished by the next one (`land-pending.json`), landed 29 Dec (`02684f38`). Next: the PC's own steps ([setup](docs/setup.md#releasing-from-windows), [D13](docs/human-tasks.md)); the first real deploy with these scripts.
- 28 Dec — Image style: Bryan picked B, the method-book engraving, and all 26 template cards are drawn ([plan](docs/plans/image-style-test.md#the-full-template-set-in-style-b)), 416 of 1,030 Recraft credits. Live since 29 Dec 00:50 UTC: on the Templates page, home cards and practice pages (`art/engraved.ts`). New tools' pictures: see Latest.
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

### 29 December 2026 — My files: Dropbox, and the iPhone app, switched off (Claude Opus, side session)

Steps 3 and 4 of the [plan](docs/plans/my-files-sync.md), delivered together at Bryan's request, on `claude/my-files-dropbox-e27cb3`, parts worker and app;
the iPhone part needs an app build. **Not landed:** it waits for Bryan's try of the real Drive.

- **Dropbox:** the class (`files/sync/dropbox.ts`), the Worker's connection flow (`/cloud/*` takes a `service`), and the choice in My files. One service
  at a time; the files move along when somebody changes over. No new migration.
- **iPhone:** `CloudSyncPlugin.swift` opens Google's or Dropbox's Allow screen in the system sign-in window and tells of mobile data. Files from 20 MB
  wait for Wi-Fi, with Send now; from 50 MB My files asks to keep the app open. The app's folder is never emptied at sign-out.
- **Off by themselves:** `CLOUD_SYNC` without `ios`, `CLOUD_SYNC_DROPBOX = ""`, and no Dropbox app key yet. The flag `filesSync` doesn't reach the
  apps, so there the Worker's setting is the only switch. App Review has to be told ([plan](docs/plans/my-files-sync.md#privacy-and-store-rules)).
- **Shared code changed:** a new file's token says what it holds (`reserve`), the engine can hold big uploads, and `drive-files.ts` and My files' texts
  name the service. Drive's own tests pass.
- **Tested** with pretend services: unit tests, every way to lose a file at sign-out for each service, and 800 more random two-device runs. GitHub
  passed `54075569` (912 browser tests) and the Mac the 44 app tests. The Swift code builds, and the sign-in window works in the Simulator with a
  throwaway page. **Not tried:** the real Dropbox ([what to try](docs/plans/my-files-sync.md#dropbox-second)), and a real iPhone or mobile
  data ([iphone-sync](docs/test-later.md#iphone-sync)).
- **Android** stays without it: the app has no sign-in.

**Next step:** after Bryan's try, merge main in again (Bryan chose that signing out offers to remove files that aren't in the cloud yet; the My files chat builds it) and land this switched off. Then ask Bryan for [A35](docs/human-tasks.md#a35) and a TestFlight build.
