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
- **My files sync** (Bryan, 21 Dec): through the musician's own Google Drive or Dropbox, website and apps. Google Drive on the website is built and switched off, on `claude/my-files-sync-215bb3`; trying the real Drive needs a deploy, a D1 migration and Bryan's OK ([A34](docs/human-tasks.md#a34) is done). [Plan](docs/plans/my-files-sync.md).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls; `listening-latency` and
`settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

## Recent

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

### 29 December 2026 — A folder can be picked while Google Drive is connected (Claude Opus, side session)

Branch `claude/folder-while-connected`, part app, on top of `claude/ask-before-second-account` (`407fb0fb`). Bryan asked for it in the try.

- **What changed:** "Use a folder on this computer" is on the Drive bar, connected or not, and names the folder this account used before. The Drive card
  names it too; before, that reminder was hidden there.
- **One file stays one:** a file in the browser and in the picked folder became "name (2)" and went up twice. Now the folder's copy stays, and
  Drive's file moves to where the folder keeps it.
- **Waiting for Drive's list:** after signing in, the place of the files shows "Opening your files…" until the list is in, or the first try has
  ended. The list now shows before the files are downloaded, not after.
- **Not tested yet:** the new browser test in `tests/e2e/my-files-drive.spec.ts` hasn't run anywhere.

**Next step:** run that test, then land it after the two My files branches below. After step 9 of the try, see "Not known yet" in
[the plan](docs/plans/my-files-sync.md).

### 29 December 2026 — A second Google account gets no files without a yes (Claude Opus, side session)

Branch `claude/ask-before-second-account`, part app, on top of `claude/offer-to-remove-leftovers`. Bryan's choice ("Yes, ask first").

- **What changed:** when someone connects another Google account, files of the first stay apart in the browser. My files says how many, with
  "Add them here"; only that copies them to the new Drive ([how](docs/plans/my-files-sync.md#steps)).
- **A folder that can't be read:** an earlier account is forgotten only when its folder is surely empty, and never stops today's Drive from
  opening. Deleting the account waits instead, because files could be lost.
- **The settings count:** `scripts/worker-settings.mjs` now has the 17 secrets that are live, by the names Bryan listed. The two for the live lessons'
  relay aren't set ([D1](docs/human-tasks.md)); they are counted as still to come. The total stays 52.

**Next step:** land it after the leftovers branch. The Dropbox branch merges both; `EarlierFilesNotice` takes the service's name.

### 29 December 2026 — Signing out offers to remove the files that stay (Claude Opus, side session)

Branch `claude/offer-to-remove-leftovers`, part app. Bryan's choice for My files with Google Drive on a shared computer; Drive is still off.

- **What changed:** when signing out leaves files in the browser, a note says how many and why, that removing them can't be undone, and offers
  Keep or Remove from this browser. Nothing goes by itself, and Drive is never touched ([how](docs/plans/my-files-sync.md#steps)).
- **Two gaps closed with it:** the note came only after a reload when somebody signed out offline, and not at all after disconnecting Drive.
- **Nothing changes for anyone who never connected Drive.**

**Next step:** land it (part app). The Dropbox branch changes the same files and merges this one.

### 29 December 2026 — Room for the Worker's settings (Claude Opus, side session)

Branch `claude/worker-settings-room`, part worker. Cloudflare refused the Worker deploy of the Drive round: 67 settings, and our plan
allows 64, secrets included.

- **What changed:** 17 fixed names and numbers moved from `wrangler.toml` to `apps/worker/src/settings.ts`, values the same. The environment
  still wins. 32 are left in `wrangler.toml`; with the deploy's commit, 17 secrets and 2 to come that is 52.
- **Checked:** all 49 settings and what `readConfig` makes of them are equal before and after. Both builds gave the same answers in
  Cloudflare's local runtime.
- **Can't happen halfway again:** `scripts/worker-settings.mjs` stops at more than 60, in `npm run checks` and in the Worker's preflight, before
  the database changes. A new secret goes in its list, by name.

**Live** since `682fefc4`, and My files with Google Drive with it, switched off.

**Next step:** [Bryan's own try of the real Drive](docs/human-tasks.md#a34-try). With Bryan's yes, land `claude/drive-on-for-staff` (part worker,
one line); not before.

### 29 December 2026 — My files: Google Drive on the website, switched off (Claude Opus, side session)

Bryan wants Drive to connect by itself after a Google sign-in, with no folder to pick. Branch
`claude/drive-key-at-google` (it holds `claude/my-files-sync-215bb3` and `claude/drive-never-loses-files`), parts sandbox, worker and app (the sandbox only for a path comment in `packages/protocol`), D1 migration `0026`. Not landed.

- **Built:** the Worker's connection (`apps/worker/src/files/cloud.ts`), the Drive class, and My files on top
  (`files/sync/drive-files.ts`): one press and Google's Allow, then every device finds the connection and keeps the files in the
  browser's own folder. [Plan](docs/plans/my-files-sync.md#automatic-and-no-folder-to-pick).
- **Off twice:** flag `filesSync`, and `CLOUD_SYNC = ""` in `wrangler.toml`.
- **After the Worker split and the shared retry** (main `84a4d518` merged in): Drive's requests go through `apiFetch` ([retries](docs/retries.md)).
- **Migration and code go together:** `deploy.mjs` runs waiting migrations before every Worker deploy, so once this is on `main`, any
  Worker release would run `0026`. `land` asks for `--bryan-ok`. It only adds two empty tables.
- **Nothing for a person to test** while Drive is off.
- **No file is lost at sign-out,** and deleting an account drops Google's key first ([what was fixed](docs/plans/my-files-sync.md#steps)). Browser
  tests haven't run on these fixes.
- **Browser tests before them,** on `216d6fc7`: on GitHub 960 browser tests, the three Drive ones included; on the Mac the 13 WebKit specs
  and 4 tests it left (150 passed; `phone-fit.spec.ts` "note-reader in scales" failed once, 8 px, then passed 5 of 5 alone). The Drive
  tests also pass in WebKit with a normal profile (`scratch/drive-webkit/`; [why](docs/gotchas/testing.md)). **Not yet:** the real Drive.
- **With Drive never on, signing out and deleting an account do what they did before:** `apps/web/src/files/account-files.test.ts` runs
  main's own code beside today's and compares the files left and the calls made (no connection, late or missing flags, Drive code
  that can't load). The steps are in `files/account-files.ts`.
- **Step 1 alone** (the engine, nothing calls it) is commit `9dfd009d`, part app.

**Next step:** land switched off. Bryan said yes on 29 December, migration `0026` as it stands included. Before Drive is switched
on, two choices wait for Bryan ([plan](docs/plans/my-files-sync.md#steps)). Then Bryan tries the real Drive, on his account only. The privacy wording is approved ([A34](docs/human-tasks.md#a34)): put it in the policy with the change that turns Drive on.
### 29 December 2026 — The AI is told which text to follow (`claude/prompt-material-rule`, Claude Opus, side session)

- **What changed:** the prompts for tools, their plan, lesson notes and the planner say that the musician's request is followed and
  lesson notes, an existing tool's code and comments and text in pictures are only material. Advice in error messages is still used. A tool never asks for
  passwords, API keys or payment details. Text holding its own block's closing tag can no longer end the block early.
  [How it works](docs/features/ai-material-rule.md).
- **It lowers the risk; it doesn't remove it.** The sandbox and the Worker's checks are the real protection. About 150 tokens more in a
  tool's cached prompt; ordinary requests are otherwise word for word the same (tested). No real AI call was made, repairs
  included: [what to watch](docs/features/ai-material-rule.md).

**Next step:** the Handoff chat's review, then `npm run land -- worker,app "The AI is told which text to follow"`.
### 29 December 2026 — A chosen file opens in automated Firefox again (Claude Opus, orchestrator)

Branch `firefox-early-cancel`, part app. After the "Open a song" fix the live check failed in Firefox (Loop a Passage, my
recording): automated Firefox says "cancel" about 4 ms after the chooser opens and hands the file over later, and
`choose-now.ts` had stopped listening. It now keeps listening after a cancel nobody could have pressed. A person's own Firefox
should say "cancel" only when they cancel; that is not tested. `media-open.spec.ts` covers it.

**Next step:** none, if the golden path passes in Firefox after this lands.

### 29 December 2026 — The first key plays the real piano sooner; speed after the first load measured (Claude Opus, cloud session)

Branch `claude/vibrant-cannon-1wjxs7`, parts sandbox and app (downloaded tool files carry the same sound code). Landed with
the "Open a song" fix.

- **What changed:** a note played on an instrument nobody loaded beforehand is fetched first, then an octave either side, then
  the rest (`playedFirst` in `packages/sdk/src/samples.ts`; `voice` in `sound.ts`). Keyboard and Scales does this, and AI-built
  tools that play without loading. A far-off key keeps the stand-in sound until its sample is in (`reaches`).
- **Measured** (`scripts/measure-journeys.ts --only notes`, new): first key 8,963 to 779 ms on an imitated slow phone, 210 to 60 ms
  on desktop. The whole piano is in after 9.3 s instead of 9.0 s.
- **With the shared retry** (`docs/retries.md`): a file that keeps failing is asked for twice in all, not twice for each step, and
  keeps none of the others back. The note asks for it again the next time it is played. The piano's warm-up a second after the
  first press used to ask again too; it now leaves a piano that already plays alone.
- **Tested:** unit tests for a file failing once and always (the first note, one near it, a far one), and browser tests in
  `instrument-sounds.spec.ts`. `first-key-webkit.spec.ts` checks the first key in Safari's engine; it
  passes on the Mac.
- **The research behind it:** [speed after the first load](docs/proposals/speed-after-first-load.md). Pages and typing are quick; the
  waits are in the tools. Next there: a tool's code downloads again at every opening (after `faster-first-visit` lands), and
  Song Studio hears a song again from the start each time.

**Next step:** Bryan tries [first-key](docs/test-later.md#first-key).
### 29 December 2026 — Cheaper AI calls: no model pick before a change (Claude Opus, side session)

Live on `worker,app` (`8736795a`). Report: [ai-call-savings](docs/proposals/ai-call-savings.md).

- **Goes live:** a paid change or fix on Auto no longer asks Opus to pick a model first (`pickForChange`): Sonnet 5.5, or Opus 5.5
  with a picture or a long description. An answer with a draft and then a rewrite gives the rewrite, and a tool whose own script
  holds ``` in a string is no longer cut short (`extract.ts`).
- **Built, switched off:** `lean-v2`, a shorter prompt, about 10% cheaper a new tool by estimate. `DEFAULT_PROMPT_VARIANT` turns it on.
- **The free browser trial is done:** 77 saved tools, three really broken. The checks (`tests/acceptance/first-run.spec.ts`) see a tool
  that crashes, never starts or stays silent, not one that is merely poor: they caught one of the three Bryan called broken.
- **The small paid check is done:** 8 builds, $2.05 of the $4 allowed, one build each. All load, seven start and play, and the eighth
  waits for a player. `lean-v2` stays off by default. Four were 18 to 21 px too wide on a phone: the style change for that is on `claude/tempo-row-fits-phone`.

**Next step:** Bryan's [quick-change](docs/test-later.md#quick-change). No more paid builds unless Bryan asks.

### 29 December 2026 — Every push is checked before it is public (Claude Opus, side session)

Branch `claude/push-check`, part none. Built for Bryan ("Build the push check"), reviewed, ready to land.

- **What:** `.githooks/pre-push` runs `scripts/push-check.mjs` for every tool and for Bryan's own terminal. One branch at a time may go: `main`
  once it ends in a landing and everything on it is live, or a `claude/...` branch under its own name. It stops another address, tags,
  deletes, forced pushes, private files, and text that looks like a key, in any commit GitHub doesn't have, even one undone later. A
  check that can't run stops the push.
- **Work that mustn't be public yet,** such as a security fix, goes on a branch called `private/<name>`; `Keep-Private:` in a commit message
  is the backup. How, and what the check can't see: [docs/push-check.md](docs/push-check.md).
- **Who may push:** since later on 29 December, Claude on the Mac too, within *Pushing* in AGENTS.md (Bryan agreed). It works once Bryan
  has run the settings command; until then the Mac's settings refuse. New for cloud sessions: they can't
  replace what they pushed, and their address must be this repository's. Watch the first cloud push after this lands.
- **Work that has landed but isn't live yet** holds back `main` and any `claude/...` branch cut from it, until the release is done.
- **Attacked three times in review.** Tested in throwaway repositories (`scripts/push-check*.test.ts`); nothing was pushed. The branch was built
  again as one commit, because the check refused its own history; the old one is the tag `archive/claude/push-check`.

**Next step:** `npm run land -- none "Every push is checked before it is public"`. The rule words and this Mac's settings
change afterwards, together, by Bryan.

### 29 December 2026 — The Worker's app.ts and its tests split by area (Claude Opus, cloud session)

### 30 December 2026 — Files grouped into folders: the staff pages (Claude Opus, cloud session)

Bryan asked for every crowded folder to be grouped into subfolders. The Worker is live; this is the second, on `claude/group-admin`, parts
`worker,app`. **Not landed.** Moves and path fixes only, and one small fix.

- **Where the staff pages' files are now:** `apps/web/src/admin` has `people/`, `money/`, `system/`, `docs/`, `pictures/`, `models/` and
  `sound-review/`; the shell they share stays at the top.
- **The rest:** [folder-grouping.md](docs/plans/folder-grouping.md) has the order and what each folder waits for. The places are in
  `scripts/group-folder.lists.mjs`, and `scripts/group-folder.mjs` moves a folder and fixes its paths, so each is redone on the newest
  main when its turn comes.
- **Fixed on the way:** Admin → Docs lists `apps/mobile/README.md`, which it always meant to.
- **A branch that changes the staff pages:** git follows the renames; new files and import lines are fixed by hand.

**Next step:** on the Mac, review, then `npm run land -- worker,app "The staff pages' files grouped into folders"`.

### 29 December 2026 — Pages don't jump when the site's font arrives (Claude Opus, side session)

Branch `claude/font-stand-in`, part `app`. Not landed: it waits for its review and for Bryan's OK, as text looks slightly
different for the moment before the font loads.

- **Why:** on GitHub's Linux machine `/about` moved by 0.240 (limit 0.1): the buttons under the intro took two rows in the wider
  system font, then one. Whether Windows does the same hasn't been checked.
- **What:** `global.css` has a stand-in for Inter and one for Space Grotesk: Arial, or Liberation Sans on Linux, sized to match. Tool
  frames are unchanged.
- **Measured** (`layout-shift.spec.ts`, 23 pages): on Linux `/about` went from 0.2395 to 0.0071, `/guides/build-a-tool` from 0.083 to 0.001,
  `/community` from 0.028 to 0.0005. On the Mac `/about` went from 0.009 to 0.0004. No page got worse by more than 0.0005.
- `/about` comes off the known faults list with this.

**Next step:** the review, then Bryan's yes, then `npm run land -- app "Pages don't jump when the site's font arrives"`.
### 29 December 2026 — GitHub leaves Song Studio, the Looper and clapping to the Mac (`claude/github-cant-judge`, part `none`)

- **What:** `scripts/github-browser-limits.json` can name a whole spec, and lists `song-studio`, seven `looper` specs and
  `polyrhythm-clap`: GitHub's machines are too slow for them. The answer names each once, with how many tests are left. The Mac's
  release checks run them all, as before.
- **Fixed:** `answer` for a commit this computer doesn't know crashed with exit 1, which reads as "failed"; now 2, "no answer".
- **Found, not fixed:** the Tuner's drone test (`chromatic-tuner.spec.ts:389`) fails now and then on `main`, on the Mac too (2 of 24): Measure
  my notes is switched off, and the microphone sometimes keeps listening. It isn't on any list, so it can still fail a branch.
- **The trial's three runs** are in [release-tests-on-github.md](docs/proposals/release-tests-on-github.md). Releases haven't changed.

**Next step:** `npm run land -- none "GitHub leaves the tests it can't judge to the Mac"`.
### 29 December 2026 — Open a song goes straight to the files in Safari (Claude Opus, cloud session)

Branch `claude/awesome-johnson-0pdgmq`, part app. Not landed.

- **Cause:** Safari opens a file chooser only in the very task that handles the press. The app asked from a React effect, a
  task later, so Safari ignored it and left the "Open a song you have" box
  ([report](docs/investigations/open-a-song-chooser.md)).
- **Fix:** `sandbox/choose-now.ts`: the chooser is asked for in the task of the tool's message, and the player is drawn only
  once there is a file, so no box in any browser. Loop a Passage and community tools get it too. No SDK or sandbox change.
- **Saved files:** the box held From My files, so Song Studio's and Loop a Passage's own Saved recordings button now lists
  My files' videos too, not only sound ([where everything is](docs/investigations/open-a-song-chooser.md#where-someone-reaches-their-saved-files-now)).
- **Files:** `choose-now.ts` (new), a few lines each in `MediaPanel.tsx`, the `media-offer` part of `ToolFrame.tsx`
  (`faster-first-visit` changes that file too), `SavedRecordingsDialog.tsx`, `saved-recordings.ts`; specs: `open-song-webkit`
  (new; fails on the old code), `media-open`, `my-files`, and three that only find the file input elsewhere.
- **Checked:** `npm run checks` passes. Real mouse presses in an unpatched WebKit: old code 0 of 3, new code 5 of 5. Not tried
  in Safari itself. All 774 reachable specs ran before `main` was merged; 9 of the 15 failures were this change's and are
  fixed, 4 fail on the old code here too (offline, clock-start, hands-free twice), 2 pass alone (looper-overdub, tapping).
  After merging `main` again: the player's specs and Song Studio's 29 with separating on pass, except `held-presses-webkit:64`, which
  fails when the machine is busy, on plain `main` too (7 of 8 there, 6 of 8 here), and passes 4 of 4 on both when it is quiet.
- **On GitHub** (`c08e99ba`, 730 tests) two failed: this branch's WebKit spec, sent where WebKit isn't installed (now marked, so it is left
  for the Mac), and `song-studio:1431`, out of time while still writing the song down there; it passes here.

**Next step:** land (`app`; `main` up to `736c11e7`, with `split-song-once`, is merged in), then Bryan's [open-song](docs/test-later.md#open-song) on a Mac and an iPhone.

### 29 December 2026 — A pushed branch gets its browser tests on GitHub (Claude Opus, side session)

Branch `claude/branch-tests-on-github`, part none. Built and run once on GitHub, not landed.

- **What:** a push of a `claude/...` branch runs the browser specs its changes reach on GitHub's free machines, nine at most
  (`.github/workflows/branch-browser.yml`, `scripts/github-browser.mjs`). `node scripts/github-browser.mjs answer` waits for the one
  answer. WebKit specs and four tests GitHub's machines can't judge are named in it as left for the Mac. `land` never reads
  it ([how it works](docs/proposals/branch-tests-on-github.md)).
- **Also here:** the race in `delete-restore.spec.ts:225` fixed, `layout-shift.spec.ts` says what moved, the four unit tests that fail
  on GitHub's Checks (landed already with `claude/checks-green-on-linux`), and three test titles without a `›`. Both changed specs ran there.
- **Rules:** a short text in `docs/rules.md` and `docs/cloud-sessions.md`, agreed by Bryan on 29 December.
- **First run** (`b8486a36`, [52627466342](https://github.com/bgoonz/MusicLab/actions/runs/52627466342)): 49 of 50 passed, 4 min 10 s from push to answer.
- **`/about` fails on GitHub and it isn't your branch:** `layout-shift.spec.ts:226` measures 0.240 on its Linux machine, under 0.1 on the Mac.
  Until the site's font arrives, the buttons under the intro take two rows; then the page jumps up. Visitors on Linux may see it;
  Windows is unchecked. It's in `scripts/github-browser-known-faults.json`: the test still runs, the answer names it, and any other error in
  it fails the branch. The fix is `claude/font-stand-in`, not measured yet, and needs Bryan's yes.

**Next step:** the Handoff chat lands it: `npm run land -- none "A pushed branch gets its browser tests on GitHub"`.
### 29 December 2026 — The site's security policy is enforced (Claude Opus, side session)

Branch `claude/csp-enforce-419cf4`, part app; lands alone, so it can be rolled back alone. Bryan's yes by voice, 29 December: "Do
you want the security policy to go live on the website, after the song splitting and retries?" "Yes."

- **What:** `firebase.json` sends `Content-Security-Policy` instead of the report-only one, so the browser now blocks what the
  list leaves out. `hosting-csp.test.ts` checks the list against the services in the code.
- **Checked signed in** (Chrome, report-only): a build, a separated song, the Admin page and a real purchase. The one report,
  Google's purchase hit, is allowed now. **Not checked signed in:** a full sign-in, and the notes service.
- **If something breaks:** the console names the blocked address. Roll the app back, add the address, land again.

**Next step:** right after the deploy, `scripts/heavy.sh npx tsx scripts/csp-sweep.ts`, then Bryan signs out and in, and writes down a song.
### 29 December 2026 — One picture a tool: Your tools shows what Community shows (Claude Opus, side session)

Branch `community-picture-swap`, part `app`. **Not landed.** No rules or Worker change.

- **Done, on Bryan's word in chat ("Replace all 16"):** 15 Community tools have their new engravings live, put in with the Admin
  button ([how it works](docs/features/tool-pictures.md#swapping-pictures-for-ones-made-elsewhere)), checked against the file.
  Fretboard Chord Finder keeps a newer drawing made that evening, Bryan's choice. **Keep** the main checkout's
  `scratch/community-redraw/`: `community-pictures.json` has every original, for Put back.
- **Bryan then saw** the stock art on Your tools: most private copies had no drawing of their own, and Replace left those alone.
- **Fixed:** a published tool's card on Your tools shows its Community entry's drawing (read with the published list, no extra reads);
  a tool without a drawing takes its entry's before a second is drawn; Replace fills an empty private copy.
- **Checked:** the full checks; `tool-picture.spec.ts` and `community.spec.ts` in Chromium, with one new step for this case.

**Next step:** land it, part `app`, then look at Your tools signed in as Bryan.
### 29 December 2026 — Keyboard Shapes: every chord can be built on the computer keys (Claude Opus, side session)

Branch `keyboard-shapes-reach`, part app (template version 6). `computer-keys.spec.ts` failed about 1 run in 16, and the fault was real:
the computer keys run from C to the F above the next C, so B major (and most sevenths from G up) can't be held from the root.

- **Tool:** for such a chord, any inversion held on the computer keys is right, and the tool says so. Taps, MIDI and chords the
  keys can hold are checked as before.
- **Test:** it picks its own chords: C major, an inversion of it (still wrong), and B major.

**Next step:** none, once it is live.

### 29 December 2026 — One retry for every service call (Claude Opus, side session)

Bryan, on a call: every API call that may fail should have a sensible retry, through one reusable piece. Branch
`claude/api-retries-8ac4a4`, parts `sandbox,worker,app`. **Not landed.**

- **The table:** [docs/retries.md](docs/retries.md) lists every service we call, its policy and why, and what the person sees.
- **The piece:** `packages/protocol/src/retry.ts` (`apiFetch`, `withRetry`, named policies). It honours `Retry-After`, and stops when
  the person leaves or the device is offline. Eight one-off versions are gone; `scripts/one-retry.test.ts` fails on a new bare `fetch`.
- **What people see:** `<RetryNotice>`, one small notice floating at the bottom with the reason and Try again. Nothing on the page moves;
  it also acts by itself when the connection returns. A page that didn't load at all still says so itself.
- **New behaviour:** reads try up to three times; starting a checkout sends Stripe an idempotency key; page help, the planner,
  lesson notes and the publish check ask again when the AI service turns them away before starting, which costs nothing.
- **Never repeated by itself:** AI builds, checkout, refunds and posts from the website, feedback, song separation.
- **Song separation too busy** (the live 503): no automatic retry; a clear message and "Try again" ([why](docs/retries.md#song-separation-and-notes-modal)).
- **Not changed:** the Python services on Modal, which already report twice, safely.
- **Checked on `8be2ede1`** (`main` `f451acc7` merged in): `npm run checks` passes; 390 browser tests pass in the 53 specs this
  reaches, 3 skipped (feedback, which needs the live form's settings). The notice looks right at 320, 390 and 1280 px, light and dark
  (pictures in the main checkout's `scratch/retry-notice/`).
- **Song Studio's own specs** (`E2E_FREE_API=https://free.test`) ran again after `split-song-once` (`ab8a58ef`) was merged in.
- **After the Handoff chat's review** (no double charge, duplicate job or lost save found): a slow sign-in shows its notice (it had no
  place on that screen); the publish check tries once more at most, then says "unchecked"; saves outlast a moment offline.

- **Bryan's yes** (29 December, by voice to the "Show who is working on what" chat, which passed it on): asked "If those pass, do you
  want the retry message and automatic retries to go live on the website in an upcoming release?", he said "Yes." "Those" are the
  browser tests. He also said the message looks right. A change to what musicians see, or to payments or refunds, needs a new yes.

- **`split-song-once` is in here** (`ab8a58ef`), so the two go live together or that one first.

**Next step:** the Handoff chat signs this up, parts `sandbox,worker,app`. After it, Bryan's
[try-again](docs/test-later.md#try-again).

### 29 December 2026 — Docs-only branches land beside a running release (Claude Opus, side session)

Bryan asked whether docs changes could skip the line: a docs branch waited 30 to 45 minutes behind a code release, or
failed with it. Branch `claude/docs-only-landing`, part none, built on `claude/scratch-folder`. Not landed.

- **What changed:** `npm run land -- none "<what>"` on a branch with only `HANDOFF.md` and Markdown under `docs/` merges,
  runs the quick checks and moves `main` while a release tests (`scripts/land-docs.mjs`;
  [rules](docs/rules.md#deploying)). Docs the Worker bundles count too: Admin › Docs and the admin chat catch up at the
  next release that ships the Worker.
- **The release stays safe:** it takes the docs in only if nothing but docs differs from the commit it tested, repeats the
  quick checks once and deploys an exact commit. `main` moves only under `land-main.lock` (`holdLock` in `scripts/lockf.mjs`).
- **Tested** in temporary repositories (`scripts/land-docs.test.ts`), never against the live line or `main`.
  Nothing for a person to test.

**Next step:** it lands alone, like any script change (`npm run land -- none "Docs-only branches land beside a release"`). A
branch gets the fast route once it has this `land.mjs`, and only beside a release that has it too, so merge `main` into
long-lived branches. Watch `land.jsonl` for lines with `"route":"docs"`.

### 29 December 2026 — A song is never sent to be separated twice (Claude Opus, side session)

Branch `split-song-once`, part app. Bryan asked for it; live with "Yes" by voice, if its browser tests pass. The retries
(`claude/api-retries-8ac4a4`) build on this branch.

- **On this page:** a song opened again while it is being separated joins that separation and gets the same parts
  (`separateAndKeep`, `separationOf` in `sandbox/stems.ts`). A failed one is forgotten, so a new press tries again.
- **Across tabs:** where the browser has Web Locks, a second tab waits its turn, then takes the parts the first one kept.
- **Later visits:** kept on the device, as before. If the device can't store them, the page holds them until it closes.
- **Still sent again:** the same song under another file name, or after the browser's storage is cleared.

**Next step:** none, once it is live. `song-studio.spec.ts` needs `E2E_FREE_API=https://free.test` for the separating tests.
Its MuScriptor test can lose a checkbox click, the known fault; it passed run again.

### 29 December 2026 — A release waits for room for its browsers (Claude Opus, side session)

`claude/release-browser-count` is on `main` since `5f410e9d`. Its follow-up, `claude/release-light-neighbours`, part none, is
ready to land; not landed.

- **Why:** a browser suite keeps the count it starts with. Eight releases since 21 December began beside another heavy run,
  kept 2 browsers and took 33 to 40 minutes instead of 17 to 23. In five of them the neighbours were gone within 6 minutes.
- **What:** the release's browser stage waits up to 8 minutes for room for 5 browsers, or a steady 4 (`waitForRoom`,
  `scripts/e2e-workers.mjs`). From its start `heavy.sh` starts no other browser suite, for up to 40 minutes each. The load
  and memory limits, the 2 to 6 clamp and WebKit's cap are unchanged.
- **Left out:** running WebKit first. It would save about 2 minutes, but put WebKit beside 3 more browsers than now.
- **Worktrees from before this change** don't hold their suites back until they merge `main`.

- **Measured** (`852837e5`, 29 December 15:24, started beside another browser run): room for 2 browsers at first, 5 after 190 s.
  26.1 minutes in all: the wait, 22.8 minutes of tests and 9 s of reruns, against 36 to 41 at 2 browsers. 3 flaky tests, all while
  a transcription bench and other checks had the load at 30 to 38, so a quiet run is not measured.
- **Where it doesn't help:** a release that would get 3 browsers takes about 25 minutes either way. One whose neighbours outlast
  the 8 minutes loses them: 3 of the 8 slow starts, and the Safari release of 29 December (neighbours for 9 and 12 minutes).
  Benches and other work that isn't a browser suite are not held back.

**Next step:** `npm run land -- none "A release waits for room for its browsers"`. After it, look for `checks: waited` and
`Browser workers: 5` in the output of the next release that starts beside other work.
- **The first release with it** (`677d3880`, 29 December 15:58, 1,118 tests): the browser stage took 24.2 minutes, 7.9 waiting and
  16.4 testing with 6 browsers on a quiet Mac, nothing flaky. T3's layout-shift suite held a slot for the whole wait while the load
  fell to 4. Starting at once with 3 browsers would have taken about 25.
- **The follow-up:** when the load alone leaves room for 5 browsers for 90 seconds, the release starts with 5 beside the light run
  (`LIGHT_RUNS`). That release would have waited about 2.5 minutes, not 8. `heavy.sh` now counts `test:layout-shift`, `test:app`,
  `test:acceptance` and `test:e2e` as browser suites, so a release holds them back. Unit tests only; not seen in a real release yet.

**Next step:** `npm run land -- none "A release goes ahead beside a run that barely uses the Mac"`. Then look for `the runs beside this
one are light` and `Browser workers: 5` in the next release that starts beside a small run.

### 29 December 2026 — The phone items from the iPhone review, E12 (Claude Opus, side session)

Branch `claude/phone-interface-nine-items-bf4833`, parts app, sandbox, worker. **Not landed.** What changed:
[log](docs/log/2026-12-29-phone-nine-items.md). New tests: `tests/e2e/e12-phone.spec.ts`.

**Bryan's OK to go live:** 29 December 2026, on a voice call, as passed on by the "Show who is working on what" chat.
Asked "Do you want the phone interface changes to go live on the website in an upcoming release?", he said "Yes."

**Next step:** the "Musiclab handoff resume" chat signs up the landing, parts app, sandbox, worker. Then
Bryan tries [C32](docs/test-later.md#c32), about 8 minutes on his iPhone.

### 29 December 2026 — Admin › Docs says how old its docs are (Claude Opus, side session)

Docs land without a deploy, so Admin › Docs can lag `main` until the next release that ships the Worker. Bryan asked for the
date. Branch `claude/admin-docs-date`, parts worker and app. Live since 29 December, 20:09 UTC.
### 29 December 2026 — The modern web in 2027, researched (Claude Opus, cloud session)

Branch `claude/practical-goodall-i9aj4b`, docs only, parts none. Not landed.

- [The proposal](docs/proposals/modern-web-2027.md): ten ideas ranked by what a musician would notice, three small ones to
  try first, browser support, what to skip and why, and what couldn't be confirmed. Nothing is built or decided.
- **Found on the way, not fixed:** the security policy's reports go nowhere (report-only, with no address); Safari 27.3's
  automatic dark mode may darken our light theme; Safari's sound timing stamp may leave out the output delay (needs an iPhone).

**Next step:** Bryan picks ideas when one of the three focus slots is free. Landing it is `npm run land -- none`.

**Next step:** Bryan looks at
[docs-date](docs/test-later.md#docs-date).

### 29 December 2026 — `npm run who`: each Claude account sees the other's work (Claude Opus, side session)

Bryan runs two Claude accounts here, the desktop app and T3, whose chats can't see each other. Branch
`claude/who-is-on-what-29c3bb`, part none. Not landed.

- **The command** (`scripts/who.mjs`, read only, about 2 s): every unfinished branch and worktree on this Mac, newest
  first, with the account on it, when it was touched, commits ahead, uncommitted changes, what it is about, and its place in
  the land line. It keeps no list, and looks only at names and times in the accounts' folders.
- **The Who is on what line is retired** ([why](docs/rules.md#starting-and-finishing)); the script still shows one if a
  branch adds it.
- **Picking up:** Bryan says "pick up where we left off" in a new chat on either account, and it follows
  [docs/agent-handoff.md](docs/agent-handoff.md): steps now, not a snapshot someone has to write first.
- **It can't tell** which worktree a chat that runs in the main checkout is using, which is how every T3 chat works today.
  Those worktrees say `unknown`, and the last lines count such chats for each account.

**Next step:** land it. For T3's work to show as T3's, its chats would have to start in their worktree.

### 29 December 2026 — Looper speaker bleed: the research and its bench (Claude Opus, side session)

Branch `claude/looper-bleed-research-62fae6`; docs and bench only, parts none.

- [The findings](docs/proposals/looper-bleed.md): on seven of Bryan's phone recordings, the clean-up live since 29 December
  takes out 21 to 26 dB of the old loop whatever is played, 23 to 26 with the seam fix it includes. The one it replaced
  dropped to 14 to 16 under a loud solo and harmed the solo more.
- Not worth building: a round recorded with nobody playing (1 to 2 dB more), choosing the room's length per take, refitting in stretches.
- [The bench](tests/bench/bleed/README.md): `phone.mjs` scores a silent overdub saved on a phone. The recordings aren't in Git.
  It now loads the app's own files; it wasn't rerun after that change or on the final Looper commit.

**Next step:** when Bryan sends the silent overdub of [C30](docs/test-later.md#c30), run `phone.mjs` on it to judge the louder loop.

### 29 December 2026 — Presses lost in Safari: every tool but the Looper checked (Claude Opus, side session)

Branch `safari-lost-presses`, after the Looper's fix (`8452a636`). WebKit sends no click when what was pressed on is
replaced before the button is let go. All 25 other tools were run in WebKit, with presses held 150 ms on the words.

- **Had it, fixed:** the shared `<lab-play-button>`, in the SDK, so saved copies have the fix too. Stop answered
  0 of 20 presses in **Loop a Passage** (My recording) and in **Song Studio** (playing the recording), as each player update
  wrote the button again. In a **count-in** it lost 6 to 8 of 20 (Chord Play-Along, Polyrhythm Trainer, Gap Click, Standard
  Metronome with its count-in on, Trade Fours, Rhythm Reading). **Tuner** (v12): Play A4 lost 9 of 20 while listening. **Chord Play-Along** (v16): a
  bar pressed as the key changes, 4 of 4. `<lab-beats clock editable>`: a dot in a count-in; no template uses the pair.
- **Didn't:** the other 16 tools, and the app's pages: React changes words in place, which loses nothing (20 of 20 in a
  test page, and 20 of 20 on the app's own media Pause). Start then Stop, held, worked 5 of 5 in every tool and mode with one.
- **Not checked:** a finger on an iPhone ([held-stop](docs/test-later.md#held-stop)); a separated song's Mute and Solo in
  WebKit, whose test browser can't store the parts (10 of 10 in Chromium, and nothing writes them again while it plays).
- **Not the same thing:** `templates.spec.ts:261` (chord shapes), about 1 failure in 10. Chromium, a plain button: the
  test's click right after a scroll landed on the app's `<iframe>` (4 of 60; 0 of 60 once scrolled earlier). It presses a key now.
- **Test:** `held-presses-webkit.spec.ts`; each of its four tests failed on the old code.

**Proposal: how the AI builder should carry this rule** (its prompt is another chat's, so nothing there is changed):

1. **One line in the prompt,** where it says how to show state: "Use `<lab-play-button>` for Play and Stop. Never set a
   button's textContent or innerHTML from a beat, timer or onChange unless the words changed: Safari loses the press."
2. **Count it in the first-run check** (`tests/acceptance/first-run.spec.ts`, being changed on `claude/ai-call-savings-326e94`):
   a MutationObserver for 5 s after Start, reporting any button whose contents were replaced more than twice. It sees the
   cause, so Chromium will do. A static check can't: the same line is harmless in a click handler.
3. **Fix the curated examples** that show the habit: `packages/generator/examples/chromatic-tuner.html` and
   `transcribe-helper.html` (`$("play").textContent = running ? …`).
4. **Perhaps later, for tools already built:** the sandbox could notice a press whose text was replaced and send the click
   itself. It would reach every old tool, but it makes up clicks in all of them, so it needs its own testing.

**Next step:** Bryan's held-stop; then whoever has the builder's prompt takes 1 to 3.

### 29 December 2026 — New tools get an engraving like the template cards (Claude Opus, side session)

**Live and working.** The first tool built after the release (20:11 UTC), "Tap Beat Counter", got no picture. The fix
(`claude/picture-empty-answer`, Worker, live about 21:25 UTC) gives the text model 2,000 tokens instead of 200, because it reasons
before it answers. Bryan then pressed "Draw a picture" on that tool and it worked. The cause fits, but no log of the failures was kept.
A failure now names its step (`step` in the answer, and `wrangler tail`). [How it works](docs/features/tool-pictures.md).

- The publish check had the same 200 limit and gets the room too, so it may flag fewer good tools and block some it missed.
- **Not seen live yet:** a picture arriving by itself after a build, "Draw a different picture", "Remove the picture"
  and dark mode ([tool-engravings](docs/test-later.md#tool-engravings)).

**Next step:** none. Tools already published are unchanged; redrawing them needs Bryan's OK. `PICTURES_MONTHLY_USD = "0"` turns
pictures off.

### 29 December 2026 — Security and account fixes, task 6 of the pickup note (Claude Opus 5.6, side session)

Branch `claude/security-accounts-mac-419cf4`, landed with Bryan's OK (29 December, "Yes, land it") for D1 migration 0025;
parts rules, worker and app ([rollback](docs/rollback.md) has the row once it is live). One commit per item:

- **Credits:** refunds, disputes and abandoned holds are settled exactly ([credits.md](docs/features/credits.md)); a
  refund that didn't arrive reaches a person once Stripe sends `refund.failed`.
- **Pictures** finish if the app leaves; **reviews'** times are checked; **recent posts** has its index; the **stems**
  time limit counts the upload (live, Modal v9).
- **Names** on posts and comments come from the public profile.
- **Admin:** refunds, awards, the admin list, warnings, bans and take-downs need a sign-in from the last 10 minutes.
- **Deleting an account** also removes sent recaps and live lessons, takes the name off comments elsewhere, retries each
  step and keeps the account if one fails. Terms, privacy policy and Settings say so. The app has no likes, so the
  rules refuse them.
- **Publishing:** the app and the rules refuse a tool that isn't a valid file or is too big.

**Two commits wait on their own branches** (Parked branches, above): the owner's email out of the code, and the
enforced security policy.

**Next step:** Bryan separates one short song, then his Stripe event and Admin check ([his steps](docs/human-tasks.md#e2-live)).
Then the policy; the email whenever step 1 of E18 is done. Open: the notes service drops its answer when the download
breaks off, so the app's retry finds nothing (`services/transcription/app.py`).

### 28 December 2026 — Looper: AirPods microphone and count-in; the loop out of overdubs on the speaker (Claude Opus, side session)

**Live 29 December** (`7d7f8941`: app, sandbox and worker), **passed on Bryan's phone** the same day with AirPods and
without ([C30](docs/test-later.md#c30)). In the iPhone app from TestFlight 1.0.2 (44) ([log](docs/log/2026-12-29-ios-build-44.md)).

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
- **Known, accepted by Bryan (29 Dec), don't fix:** without headphones, a new layer's first pass can briefly play the
  old loop too, until its clean version is ready; replay is clean ([why](docs/log/2026-12-28-looper-speaker-bleed.md#the-first-chord-doubled)).
- **Next:** none for these faults.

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

### 28 December 2026 — "Your audio" retired (Claude, side sessions; built 25 Dec on Windows, finished on the Mac)

E7: the `/audio` page and the `audio` flag are gone; the code is in
[docs/archive/retired-pages](docs/archive/retired-pages/README.md). `/audio` goes to My files (Hosting 301 and an app
route). What people saved stays in their browser: takes play from the media player's **Your saved recordings**, and
**Settings → Your data** downloads them with two lists, `About the takes.json` (song, place, speed, note) and
`Saved sections.json`.

**No home now:** recording a take over a song after a count-in and switching between the two at the same spot; and
deleting an old take (only clearing the site's data does it). Opening, looping and slowing a song is Song Studio.

The unit files that failed on the Windows PC all pass on the Mac, on the page's commit (`e33a7d91`) and the one
before it (`fd8e2e08`): the failures were the PC's. Branch `claude/retire-audio-mac-f0644d` (replaces
`claude/retire-your-audio-3fdd2d`), main of 29 Dec merged in (with the bug hunt and the sheet music), **not landed**. **Next:**
`npm run land -- sandbox,worker,app "Your audio retired: /audio goes to My files"` (the page help's site guide is in
`packages/protocol`, so all three).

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
  [C28](docs/human-tasks.md#c28). Decisions: [E33](docs/human-tasks.md).
- **Next step:** land with `app sandbox`; then Bryan tries C28.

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

**Not proven:** a real phone, and nobody has listened ([C29](docs/human-tasks.md#c29)).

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

- **Worker** (`apps/worker/src/song-studio/stems.ts`, `app.ts`, `config.ts`): a use is one song separated (a ticket, the step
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
