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
- **Changing accounts, 30 December, evening: start with [the pickup note](docs/plans/pickup-2026-12-30.md).** Every open piece of work, its branch, its folder and the order.
- **The earlier batch: [the note of 28 December](docs/plans/pickup-2026-12-28.md).** Ten tasks and their branches; what is left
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
- **My files sync** (Bryan, 21 Dec): through the musician's own Google Drive or Dropbox, website and apps. Google Drive on the website is live for every account, Dropbox for staff; Dropbox for everyone is on `claude/dropbox-for-everyone`, see Latest. The iPhone app is still off. [Plan](docs/plans/my-files-sync.md).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls; `listening-latency` and
`settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

## Latest — Our free budget finishes a build whose credits run out (`claude/finish-build-from-free-budget`, 31 December), not landed

Bryan by voice, 31 December. A build paid with credits that runs short goes on by itself, on the account's own free build or else the month's pool; the person pays only for the part their credits did, and
it counts as a free build. With no room in either, today's rule stays. [The rules, cost and words](docs/plans/finish-from-free-budget.md). At most $125 a month, as before: no new pot. Parts **worker,app**, no migration.
It starts from `claude/brave-hypatia-pncnoy` (background builds), which lands first. No paid call was made. **Next:** Bryan's yes to the new Terms sentences (in the plan), then land it.

## Latest — Builds finish after their page is closed (`claude/brave-hypatia-pncnoy`, 31 December), not landed

A hosted build now runs to its end when the person closes the page, tab or phone browser, and the tool lands in Your tools on whichever device opens next, on
any page. Built in a cloud session; **the last commit switches it on for everyone who is signed in** (`BACKGROUND_BUILDS = "everyone"`), with the privacy sentence. [Plan, choice and cost ($0)](docs/plans/builds-outlive-the-page.md).

- **What changed:** each build runs in a Durable Object of its own (`apps/worker/src/ai/build-host.ts`) through the same run engine. Its result waits under the account, up
  to 30 days, until an app saves it (`apps/web/src/workshop/collect-builds.ts`), always as the same version, so never twice. A run that dies half-way releases its hold and is never
  started again. The build bar says when the page may be closed, and, on the person's own key, that it must stay open.
- **Also changed with the setting off:** a page that reads nothing for 10 seconds (a phone asleep) no longer holds up its build's result; a build replaced in its last moment says so; a deleted account's build results go with it, and old ones are swept daily; the line about keeping the page open on your own key shows.
- **Parts: `worker,app`.** The Worker's deploy applies D1 migration `0028_background_builds.sql` (two empty columns) and adds a Durable Object class. No Firestore rule, no secret, no sandbox change.
- **Rollback:** set `BACKGROUND_BUILDS = "off"` and land the Worker. Off for good? Revert the last commit instead (`worker,app`), which also takes the privacy sentence out. **The Worker can't go back to a version from before this deploy**, by dashboard or old commit: [why and what to do](docs/rollback.md#background-builds).
- **Merged with `main` `c310c7d5c`** (31 December), free builds for anyone and Song Studio's new wording among it. A signed-in person's build that the monthly pool pays for goes on after closing too; if the pool can't finish it, the
  account's own rules do, and only one of them is paid. **Without an account nothing changes:** not handed over, never listed, never told the page may close. The daily sweep and the account clean-up of build results are one each, main's.
- **Checks, in the cloud:** `npm run checks` passed (7,794 unit and 661 Worker tests), and so did the 65 browser tests of the AI specs and the admin page, the hosted builds among them (GitHub skips those: they need `E2E_FREE_API`).
  GitHub passed the merge before this one (`679541da5`): 982 browser tests, one of them (`golden-path.spec.ts:47`) only when rerun alone. The home page is 220.2 KiB of its 225 limit. **Look at on the Mac:** Chord Play-Along's start-up as in Safari (limit 620); this machine can't measure it.
- **Not tested:** the Worker's real deploy (a dry run is not allowed here), the live service (whether a build of several minutes survives there, and what a deploy does to one: the local runtime doesn't apply Cloudflare's 30-second limit), a real AI call, two real devices, an iPhone.

**Next step:** two landings from the Mac, `worker,app` each time. First this work **switched off**: the commit before the branch's tip, by its hash (the tip's parent). Then the tip, which sets `BACKGROUND_BUILDS = "everyone"` and adds the
[privacy sentence](docs/human-tasks.md#a37) Bryan approved (by voice, 31 December, passed on by the Main Chat session). It covers signed-in people only; anything else needs new wording and Bryan again. Then [the try](docs/human-tasks.md#a37-try), and the bug hunt fixes that
[wait for this branch](docs/plans/bug-hunt-2026-12-30.md#round-5) (rounds 5 to 8).

## Latest — What the site says about a song sent to our service is true again (`claude/song-studio-privacy-wording`, 31 December)

The privacy page, the guide on your data, the FAQ, the search text and Song Studio's own offers said that a song sent to be separated or written down is deleted straight after. Our copy is; Modal, whose
computers the service runs on, can hold what went in and came back for up to 7 days ([its security page](https://modal.com/docs/guide/security)). Bryan approved the privacy page's sentence word for word (31 December); the short
texts say no more than it does. Its "written notes about 10 minutes after they are finished" becomes exact with the service of `song-studio-notes-kept`. Parts **sandbox,app**.
**Next:** land it with `song-studio-notes-kept` (both are on `claude/song-studio-wording-and-notes`), minutes from that service's deploy. App Store: audio is "not collected" only while the iPhone app sends no song; it offers to, and should be refused ([listing](docs/plans/app-store-listing.md)).

## Latest — A guide for every tool (`claude/dreamy-keller-wr4rmc`, cloud, 31 December)

Bryan, by voice: a guide for every template, the tool at the top and again below the guide, how it works after that, findable on Google. **Nothing is live.** Part **app** only.

- **19 guides** at `/guides/{practice page}-guide`, for every tool the site lists. Left out, because the site leaves them off its lists and out of search (`UNLISTED_TEMPLATES`): chord-change-minute, gap-click-ramp,
  keyboard-shapes, practice-randomizer, sing-back, staff-writer, video-loop-practice.
- **One running tool that changes places** (`guides/tools/two-places.ts`, `use-two-places.ts`): only its row in the page's grid changes, so the frame never reloads and it plays on. It moves only while out of view.
- **Search:** how a tool's page and its guide stay out of each other's way is in [search and indexing](docs/features/search-and-indexing.md#a-tools-page-and-its-guide).
- **Changed a tool's controls? Change its guide too:** `tool-guides.test.ts` fails for a listed tool with no guide, a setting nobody explains, and a name in bold the tool doesn't show.
- **The privacy branch** (`claude/brave-hypatia-pncnoy`): Song Studio's guide says a song is sent only on a press and links to the privacy policy for what is kept, so new wording there needs no change here.
- **Tool texts found not quite true, not changed:** Interval Ear's description says every mode brings misses back (Progressions doesn't); Key Signature Reader says missed keys return (when writing, only in a routine). Staff
  Paper: K presses Save PDF. Groove Pads: after a click on a pad, Space changes that pad and doesn't stop the beat. Rhythm Reading by microphone, on speakers: the click may count as notes. All read in the code, not tried.
- **Next step:** review and land it (`app`). WebKit couldn't run in the cloud: the release checks cover it. Bryan: [E37](docs/human-tasks.md#e37), translating the guides.

## Latest — Room on the practice pages, and a refund during a bank's inquiry (`claude/practice-page-lighter`, 31 December)
## Latest — Community rules (`private/community-rules`, 31 December)

`firestore.rules` for posts and comments, with their tests (`npm run test:rules`, 62 pass). Part **rules** only: the app already says why a write was refused (`services/community/public-write.ts`).
Going back is the rules alone, to the version before it. **Next:** land it.

## Latest — A routine made offline keeps its steps (`claude/offline-routine-steps`, 31 December)

Signed in with no connection, someone makes a routine and adds steps: when the connection came back the routine could arrive without them, unsaid. The steps were sent before the routine itself had reached the account, which answered
"no longer available", and that was taken as final. Now they stay on the device and go again once the routine is there (`services/practice/routine-edits.ts`); a routine really deleted elsewhere still drops its waiting edit.
Shown against the Firestore emulator (`npm run test:rules`), where it failed before. Part **app** only; no stored data, rule or limit changes. Found by the bug hunt's tenth pass; the rest of round 10 is on `claude/bug-hunt-round-10`.
**Next:** land it, then round 10.

## Recent

- 30 Dec — Dropbox in My files for staff on the website, live (`5869e739`), then for everyone (below). [How to undo](docs/rollback.md#dropbox-off): keep its secret, and no Worker from before `22971268`.
- 29 Dec — Google Drive in My files, built and first landed switched off, migration `0026` (`claude/drive-key-at-google`); live for everyone since. [Plan](docs/plans/my-files-sync.md#automatic-and-no-folder-to-pick).
- 31 Dec — Practice pages start lighter, and a payment refunded during a bank's inquiry no longer comes back as credit too (`claude/practice-page-lighter`), live. The My files chooser is in `files/opening/pick-dialog.tsx`, loaded once the page is quiet; no limit was raised.

## Latest — Dropbox in My files for everyone on the website (`claude/dropbox-for-everyone`, 31 December)

- **Bryan's yes:** "Have it go live for everyone", by voice, passed on by the main chat, after trying the real Dropbox ("It works").
- **What changes:** `CLOUD_SYNC_DROPBOX_EVERYONE = "true"`, and a visitor's card offers "Google Drive or Dropbox" (`FOR_EVERY_ACCOUNT`). The "Your data" guide says it for both, in every
  language. The privacy text was live already and is untouched. The iPhone app stays off.
- **Admin › Home** shows how many Dropbox accounts are connected, only the number, and warns from 35 people on and at 50.
- **Enable additional users** is on at Dropbox since 31 December ([A35](docs/human-tasks.md#a35-everyone)): 1 of 500 users then. Before that only the app's owner could connect.

Parts **worker, app**, no migration. Back to staff only: [rollback](docs/rollback.md#dropbox-off). An empty folder from before the empty-folder fix, such as Bryan's "Gigs", still can't be removed in My files.

- 31 Dec — Practice pages start lighter (the My files chooser and export code load later), and a payment refunded during a bank's inquiry no longer comes back as credit too. Parts sandbox, worker, app, live (`97d99260`). `claude/practice-page-lighter`.
- 31 Dec — Bug hunt, round 9, seven small faults, live (`ebdd64c6`); go back all together, the app first, to `17071b4e`. A routine's recap keeps every mode's score; practice from before signing in is found after it. [Plan](docs/plans/bug-hunt-2026-12-30.md#round-9-the-light-pass).

## Latest — Song Studio: a model for each part (`claude/dettato-notes`, 31 December)

On a separated song, Tsumugi writes the keys, the tune and the bass, Dettato the guitar, MuScriptor the voice and the drums; what fails, MuScriptor writes. Bryan's go-ahead to put it live, the paid
service included: 31 December, about noon; his "Go on" to about 7 cents a full song, 200 songs a month and 20 a day, the same morning. The drums are MuScriptor's by our tests (one line of `AUTO` goes back).
[Plan, licences, cost](docs/plans/song-studio-transcription.md#release-a-model-for-each-part). **These notes stay free** (Dettato's author's condition).

- **Order:** the Modal service; then sandbox, worker and app with the switch off; last, a commit of its own, `NOTES_PARTS = "1"` in `apps/worker/wrangler.toml` (worker). Off again, or the old service
  back: [rollback](docs/rollback.md#notes-models).
- **Where it stands:** the service is out since 31 December, 12:12 EST (Modal version 3, `e6db4d70`); the one before is version 2. Today's notes were tried on the live site after it, as a visitor, from the
  whole song and from its separated parts: both came, by MuScriptor alone, as they should while the switch is off. Main is merged in up to `d21a0785` and `npm run checks` passes.
- **Next step:** the full release check; land `claude/dettato-notes` (sandbox, worker, app), then `claude/dettato-notes-on` (worker), one line more; then Bryan tries a song. The released mix was billed 8.1
  cents for 5 minutes, so each song counts as 11 (`NOTES_PARTS_COST`): 181 a month and 18 a day, not 200 and 20.
- **Next service, on `song-studio-notes-kept`, not deployed** (needs Bryan's yes, and a true privacy sentence live first or with it: Modal itself keeps what goes in and out of its Functions up to 7 days, the recording too, here and in the separation service; Bryan chooses the words, or both services are rebuilt): finished notes stay 10 minutes and can be fetched again by whoever
  asked (`POST /free/notes/again`, then `GET /transcribe/again`; Song Studio's side is Song-lab's); a song that gave no notes no longer counts against the person; and MuScriptor no longer loops.
- **The loop:** on the live service MuScriptor can repeat one note until the 10-minute limit: no notes, about 12 cents. Seen on 31 December, 11:58 EST. The cause is float16 on Modal's T4 together with the notes
  carried over from one five seconds to the next. Fixed by its own precision, with a stop for any other loop ([how it was found](services/transcription/README.md#cost-and-speed-measured-20-december-2026-the-2-minute-neo-soul-backing-track)).

- 31 Dec — Bug hunt, round 9, seven small faults, live (`ebdd64c6`): a routine keeps every mode's score. Next: a full broad pass; the hunt ends when one finds nothing new. [Plan](docs/plans/bug-hunt-2026-12-30.md#round-9-the-light-pass).
- 31 Dec — Bug hunt, round 8, 29 findings, live (`17071b4e`), with a lighter home page. If a recording is missing after leaving Song Studio, look at `sandbox/media/keep-recording.ts`. For Bryan: [hunt-round-8](docs/test-later.md#hunt-round-8). [Plan](docs/plans/bug-hunt-2026-12-30.md#round-8).
- 31 Dec — Bug hunt, round 7, about 25 fixes, live (`68553726`). If the layout is wrong on a sideways phone or tablet, look at the `(max-width: 1020px) and (max-height: 500px)` queries. [Plan](docs/plans/bug-hunt-2026-12-30.md#round-7).
- 31 Dec — Bug hunt, round 6, 56 fixes, live (`95c8159a`). If a tool's saved settings seem not to stick, look at `load` in `packages/sdk/src/saving/save.ts`. [Plan](docs/plans/bug-hunt-2026-12-30.md#round-6).
- 31 Dec — Live lessons (`claude/live-lesson-camera-stays-off`): a reload keeps the microphone and camera off when they were (not known: both off), and after Leave the lesson opens at the sound check. `apps/web/src/live/this-tab.ts`. App only; live when its rollback row says so.
- 31 Dec — Bug hunt, round 5, about 180 fixes, live (`2a3448c4`); go back all together, the app first. If the page tips' "?" stays away, look at `app/frame/PageTip.tsx`. [Plan](docs/plans/bug-hunt-2026-12-30.md#round-5).
- 30 Dec — iOS 1.0.2 (45) is in TestFlight (`claude/ios-build-45-c600b2`, from `8182f004`), not submitted for App Review; the first with the My files tab. iPhone sync stays off. [Log](docs/log/2026-12-30-ios-build-45.md). Next: Bryan tries it on his phone ([C22](docs/test-later.md#c22)).
- 30 Dec — The home page is lighter: Firebase's core loads only when something needs it (`claude/firebase-core-later`), live (`64c9531d`). 217.3 KiB of JavaScript, against 224.6. Known, on old code too: `tests/live` `template-admin` and `tool-memory` fail in Chromium. Next: Bryan signs in for real on a computer and an iPhone and reloads; undo this if signing in fails.
- 30 Dec — My files: Dropbox, and the iPhone app's syncing, live switched off (`22971268`), tried with pretend services only. App Review has to be told ([plan](docs/plans/my-files-sync.md#privacy-and-store-rules)). Next: Dropbox for staff (Latest); for the iPhone a TestFlight build and [iphone-sync](docs/test-later.md#iphone-sync).
- 30 Dec — A signed-out visitor downloads none of Firebase until the first tap, or until Analytics starts (`claude/firebase-core-later`, with `claude/feedback-link-apart`): the home page is 217.3 KiB with the My files branches, limit 225. Tried in Chromium and WebKit against the emulators. Next: land with `app`, then one real Google sign-in on the live site.
- **29 Dec, first visits:** a practice tool plays in about 2 s on a slowed phone, not 5.6 (3.7–4.2 as in Safari). The page starts the tool, then the app
  takes the running frame over; [numbers and what is left](docs/plans/performance-next.md). Next: Bryan's [first-visit](docs/test-later.md#first-visit).
- 30 Dec — **Play after Stop is heard in Chrome again** (`claude/score-player-first-sound`, parts **sandbox,app**). A Stop pressed while a click sounded, then a wait of more than 2.5 s, left the whole next Play silent: Chrome 159 drops a planned volume change when the sound ends before it is due. Fixed in the one place every sound but drones passes (`createStopGate`, `sound/sound.ts`). `play-after-stop.spec.ts` listens in real sound; its @release test runs in three browsers at every release. Also: Score Player's Stop test listens from the press, and three microphone specs say why they are Chromium only. Left, as before: Play within 0.3 s of Stop lets old notes ring on ([follow-ups](docs/plans/follow-ups.md#sound)). Undo by reverting this branch's merge.
- 30 Dec — "Skip to the tool" works in Firefox (`claude/skip-link-firefox`, part **app**). Firefox won't move the focus into a tool's frame while a key is being handled, so the link did nothing there, on every tool's page tried; the focus now moves just after the press. Test in `hands-free.spec.ts`. Next: land it.
- 30 Dec — The clock no longer doubles or drops a beat after a quick stop and start (`claude/no-missing-first-beats`, parts **sandbox,app**). Stop now drops the ticks Tone hasn't handed out yet (`dropWaitingTicks` in `packages/sdk/src/timing/clock.ts`). The doubled beat was seen in a real browser only with Stop 9 to 54 ms after Repeat (24 of 300 runs on the old clock), never with presses a person makes; it failed the tempo switch test in two releases. The missing beat was seen only in simulation. **The change to undo if** beats go missing at the start of a take, or Stop reacts late. Tests on the real Tone: `clock-real-tone.test.ts`.
- 30 Dec — Four browser tests no longer fail on a busy Mac (`claude/steadier-under-load`, tests and docs only). It was the tests' own timing each time, not the tools (three saved traces, and slowed runs for the video markers): two clicks landed beside the button and are now pressed by key, the rhythm test measures both marks in one go, and the tuner's hold runs on the test's clock. Next: land with `none`.
- 30 Dec — Song Studio: a transcriber for each separated part beats today's way, measured only ([README](tests/bench/specialists/README.md)), `claude/split-transcribers-experiment-a77818`. Next: Bryan's pick on [E31.4](docs/human-tasks.md#e31).
- 30 Dec — The SDK's files are in folders (`packages/sdk/src`: `sound/`, `timing/`, `music/`, `chords/`, `theory/`, `score/`, `recordings/`, `saving/`; `input/` as it was), on `claude/group-sdk`, parts **sandbox,app**; moves only ([plan](docs/plans/folder-grouping.md)). Next: land it; then services, library and `tests/e2e`.
- 30 Dec — The generator's files are in folders (`packages/generator/src`: `prompt/`, `checks/`, `models/`, `assistants/`), on `claude/group-generator`, parts **worker,app**; moves only ([plan](docs/plans/folder-grouping.md)). Next: land it; then the SDK, services, library and `tests/e2e`.
- 30 Dec — Song Studio: marking one bar after tapping moves only the bar lines (`claude/marked-bar-keeps-tempo`, parts **sandbox,app**). Before, it could turn 96 beats a minute into 144, or 4/4 into 2/4, depending on the beat marked. Unit tests in 4/4, 3/4 and 6/8; the browser test checks the tempo right after the mark. Next: land.
- 30 Dec — My files: "Open in <its tool>" on a file: Song Studio, Tab Riff Trainer, Score Player, Play It as Written (`files/opening/open-in.ts`), and Drive's list comes sooner, on `claude/open-in-its-tool`. Next: land it.
- 30 Dec — The template admin live test brought up to date (`claude/template-admin-live-test`, tests only, on `claude/live-tests-up-to-date`): a signed-out visitor's open page reads the hidden templates again every five minutes, so the test moves that page's clock on. Passed three times in Chromium. Next: land with `none`.
- 30 Dec — Three live tests brought up to date (`claude/live-tests-up-to-date`, tests only): recording a lesson checks again a piece every 4 seconds and a video that plays with sound, unchecked since 18 December; the kept score ends on Score Player's opening page; signing in waits for the restart after signing out. Passed three times each on the Mac. Next: land with `none`.
- 30 Dec — Releases also run the feedback form's 7 tests (with the hosted Song Studio tests, `scripts/checks/e2e-hosted.mjs`) and three more first-visit tests, `claude/release-runs-feedback-tests`. Next: land it (`none`).
- 30 Dec — Every release that runs `song-studio.spec.ts` also runs the hosted Song Studio tests it used to skip (`scripts/checks/e2e-hosted.mjs`), `claude/release-runs-hosted-tests`. Next: land it (`none`).
- 30 Dec — My files: "Open in <its tool>" on a file (`files/opening/open-in.ts`), Drive's list sooner, how far an upload is, and the offer to connect Drive after a download (`claude/offer-drive-on-save`). The last two stay off until [Bryan's try](docs/human-tasks.md#a34-new-try).
- 29 Dec — The Worker keeps only plain values between requests, never a promise (Cloudflare error 1101, about 1 request in 15), `claude/worker-stuck-promise`. Next: once live, probe `/free/offer` again and count the 1101s.
- **29 Dec, cloud first** (Bryan): new work that can safely run in the cloud goes there; the rule is in AGENTS.md and
  [cloud-sessions.md](docs/cloud-sessions.md). It needs `main` pushed to GitHub regularly, which only Bryan does.
- **29 Dec, cloud sessions:** the `Music Lab` environment is saved on claude.ai and its first test passed (checks in
  1 min 23 s). The `git push` rule moved from the repository to the Mac's own settings (`~/.claude` and `~/.claude-t3`), so
  cloud chats can push their own `claude/...` branch; it works there once Bryan pushes `main`. The landing tests are skipped
  on Linux. The four tests that failed in GitHub's own checks (three in `scripts/cloud.test.ts`, one in
  `land-merge.test.ts`) are fixed, so a red Checks run there now means a real fault.
- 29 Dec — The AI is told which text to follow, live (`5a769190`). Next: [what to watch](docs/features/ai-material-rule.md); no real AI call was made.
- 29 Dec — A quiet gear for how tools are built, live (`b141df5a`). Syncing its choices needs a higher limit in `firestore.rules`, with Bryan's yes.
- 29 Dec — Open a song goes straight to the files in Safari, and in automated Firefox, live (`5e79daec`, `c8987a37`). Next: Bryan's [open-song](docs/test-later.md#open-song).
- 29 Dec — Cheaper AI calls: no model pick before a change, live (`8736795a`); `lean-v2` built, off. Next: Bryan's [quick-change](docs/test-later.md#quick-change). No more paid builds unless he asks.
- 29 Dec — Every push is [checked](docs/push-check.md) before it is public, on main (`a21a3a65`). Next: watch the first cloud push.
- 29 Dec — The Worker's `app.ts` split by area, live (`84a4d518`): routes in `routes/`, the AI runs in `run-engine.ts`, tests in `app-<area>.test.ts`. Left: B4 of the [refactor plan](docs/plans/refactor-plan.md), the upload size and start-up time.
- 29 Dec — A pushed `claude/` branch gets its [browser tests on GitHub](docs/proposals/branch-tests-on-github.md); Song Studio, the Looper and clapping stay on the Mac. On main (`68acee1a`, `efb6c2ba`). Nothing left.
- 29 Dec — The site's security policy is enforced, live (`79789e13`). Next, if not done: `scripts/heavy.sh npx tsx scripts/checks/csp-sweep.ts`, then Bryan signs out and in, and writes down a song.
- 29 Dec — Your tools shows the picture Community shows, live (`31988279`). Keep `scratch/community-redraw/` for Put back. Next: a look at Your tools signed in as Bryan.
- 29 Dec — Keyboard Shapes: every chord can be built on the computer keys, live (`ae968cbd`). Nothing left.
- 29 Dec — [One retry](docs/retries.md) for every service call, and a song is never sent to be separated twice, live (`ac4be74a`). Next: Bryan's [try-again](docs/test-later.md#try-again).
- 29 Dec — Landing: docs-only branches go beside a release (`88528cf7`), and a release waits for room for its browsers (`5f410e9d`, `df188e0a`). On main. Next: watch `land.jsonl` for `"route":"docs"`.
- 29 Dec — The phone items from the iPhone review, E12, live (`7a5034a1`, [log](docs/log/2026-12-29-phone-nine-items.md)). Next: Bryan's [C32](docs/test-later.md#c32).
- 29 Dec — Docs: one [archive](docs/archive/README.md), one [test-later list](docs/test-later.md), and Admin › Docs says how old its docs are, live (`851fd425`, `bd405f05`). Next: Bryan's "Start here" and [docs-date](docs/test-later.md#docs-date).
- 29 Dec — [The modern web in 2027](docs/proposals/modern-web-2027.md), researched; nothing built. Next: Bryan picks ideas when a focus slot is free.
- 29 Dec — `npm run who` shows each Claude account the other's work, on main (`bd405f05`). T3's chats show as T3's only when they start in their worktree.
- 29 Dec — Looper: AirPods, count-in and speaker overdubs, live (`3a709363`), passed on Bryan's phone; [bleed research](docs/proposals/looper-bleed.md) on main. Open fault: if the sound pauses while the app answers Play, the click stays apart from the loop until Stop. Next: run the bench's `phone.mjs` on Bryan's silent overdub ([C30](docs/test-later.md#c30)).
- 29 Dec — Presses lost in Safari, fixed in every tool, live (`2be6b57d`). Next: Bryan's [held-stop](docs/test-later.md#held-stop), then the rule in the AI builder's prompt (steps 1 to 3 of the archived entry).
- 29 Dec — New tools get an engraving like the template cards, live (`677d3880`). Not seen live: [tool-engravings](docs/test-later.md#tool-engravings). Redrawing published tools needs Bryan's OK.
- 29 Dec — Security and account fixes, live (`643d245a`). Next: [Bryan's steps](docs/human-tasks.md#e2-live). Open: the notes service drops its answer when a download breaks off.
- 29 Dec — "Your audio" retired, live (`b223a25c`): `/audio` goes to My files. Nothing left.
- 29 Dec — Everything for this project stays inside its folder, on main (`5ea481aa`, `526d1590`). Next: when every branch has it, `rm ~/Developer/pl-release-main` (a shortcut), then `pnpm install` in the main checkout.
- 29 Dec — Bug hunt of 25 December live (`f7e1e338`): about 65 fixes, Looper v13, Chord Play-Along v15 ([report](docs/plans/bug-hunt-2026-12-25.md)). Nothing tried on a phone, by ear or on a real call. Next: Bryan's [C28](docs/human-tasks.md#c28) and E33. Known: `song-studio.spec.ts:534` can lose a checkbox click, on old code too.
- 29 Dec — Sheet music, first wave of the Aria plan, landed (`9f2e33c0`): Score Player v12, Song Studio v6 ([what was built](docs/plans/aria-sheet-music.md#built-first-wave)). Nobody has listened. Next: Bryan's [C29](docs/human-tasks.md#c29), then A17 by itself. A count-in before a pickup still counts whole bars, then the pickup.
- 29 Dec — Eleven open topics researched, and the common-sense decisions made ([list](docs/proposals/README.md#researched-and-decided-29-december-2026)); packs sold in the US only (`SELL_COUNTRIES`), honest pack estimates, inquiry credit fix (`d11c5bc5`). Known, not fixed: an inquiry holds the credit until it closes (needs `charge.dispute.funds_withdrawn` on the live webhook first); refunds of payments the app didn't start get a 503, fix before the teacher pilot. Next: the rest of TE1 once the security branch lands. Bryan: [E35](docs/human-tasks.md#e35), one date, 12 January.
- 21 Dec — Song Studio: separating is free with daily limits, no credits; Solo adds up across stems. Next: Bryan tries drums and bass together.

- 29 Dec — Google Drive for everyone on the website.
- 29 Dec — A folder can be picked while Google Drive is connected.
- 29 Dec — A second Google account gets no files without a yes.
- 29 Dec — Signing out offers to remove the files that stay.
- 30 Dec — Offline, a page says it needs a connection instead of going blank.
- 30 Dec — Every stop always works.
- 30 Dec — The microphone goes off when you turn it off.
- 30 Dec — Staff Reader's Scales always fits a phone.
- 29 Dec — The tempo fits beside Start on a phone.
- 30 Dec — Teachers' links and unsent recaps.
- 30 Dec — The tuner follows a wide vibrato.
- 29 Dec — Room for the Worker's settings.
- 29 Dec — My files: Google Drive on the website, switched off.
- 29 Dec — The first key plays the real piano sooner; speed after the first load measured.
- 29 Dec — The Worker's app.ts and its tests split by area.
- 30 Dec — Files grouped into folders: the staff pages.
- 29 Dec — Pages don't jump when the site's font arrives.

The full entries behind these lines, and older lines, are in the archive: [to 30 December](docs/archive/records/handoff-entries-2026-12-30.md),
[20 and 21 December](docs/archive/records/handoff-entries-2026-12-21.md).

## Latest

### 30 December 2026 — A monthly pool of free builds for anyone, on when it lands (Claude Opus, cloud session)

On `claude/free-builds-grouped` (it replaces `claude/free-builds-for-anyone` and `claude/modest-brahmagupta-duldlf`), parts **sandbox,worker,app**. **Not landed, nothing live.** [The plan](docs/plans/monthly-build-pool.md) has Anthropic's
terms with links, the limits and why, and the switch-on steps. Bryan's Claude plan comes with $100 of API credits a month; the tool
builder spends those first, for anyone, and is as today once they are gone.

- **Worker:** `src/build-pool/` calls Anthropic itself (new dependency `@anthropic-ai/sdk`), sets $2 aside for each run and settles to the real cost;
  `/free/generate` asks it first. Off, or in any trouble, the same request goes on by today's rules (tested for each kind of trouble).
- **App:** a visitor can build while there is room, keeps the tool in the browser and takes it into an account; Pricing and "How free AI
  works" name the pool only while it is on. Admin › Money has "Free builds for anyone".
- **Changed even while it is off:** the About FAQ, the build guide and the page-help facts no longer say every free build needs an account.
- **Not tried:** the real Anthropic (no key, no paid call). The builds-per-$100 figure is an estimate.
- **Reviewed with main's bug hunt merged in:** the pool is a row in `ai-payer.ts` `availability()`; credits follow the pool and the account's own free builds;
  one network may cost at most $10 a month (`POOL_NETWORK_USD`; Bryan, 31 December), about 12 builds, and a free fix it can't pay for gets a plain word in the Workshop, not an error; a visitor can collect a tool after a reload.
- **Rolling the Worker back** is safe with migration 0027 in place (two tables the old one never reads), but the old one doesn't do the 35-day forgetting:
  if it stays back for more than a few weeks, empty `person` and `network` in `pool_runs` by hand.
- **Privacy page and About FAQ** now name Anthropic and the 35 days; the Worker's daily job does the forgetting, pool on or off.

- **Later on 30 December:** the cloud branch's newer merge and today's main are in. A fix that names no purse is free when the pool made the tool, and otherwise goes to
  the person's credits on the model they chose. Prices checked again on Anthropic's page.

- **31 December:** brought into the grouped folders on top of bug hunt rounds 2 to 4. Someone with a key of their own goes on to it, never to credits, when neither the
  pool nor their free builds can pay; a signed-out visitor's key works the same way (`free-then-key.ts`).
- **Migration number:** `claude/brave-hypatia-pncnoy` (background builds) has a 0027 too. Whichever lands second takes the next free number:
  [how](docs/plans/monthly-build-pool.md#if-0027-is-taken).
- **Later on 31 December:** bug hunt rounds 5 to 9 merged in; only round 5's translation files overlapped.
  The pool's own requests load when first needed (`services/ai/build-pool.ts`). Then the lighter practice pages and Song Studio's models for each part.

**Next step:** the main chat merges what lands before it, then lands `sandbox,worker,app` with Bryan's words of 31 December in `--bryan-ok` (by voice, passed on
by the main chat): "Yes, it should, but it shouldn't be 30 from any one network. It should be like 10 from any one network." The migration hasn't run.
**Landing it switches the pool on:** the notes say Bryan stored the key and has the credits in an organization that can't be charged, so `POOL_LIVE` is
"true". Then one signed-out build on the live site, compared with the Console ([A36](docs/human-tasks.md#a36)): the first call to the real Anthropic.
If it goes wrong, `POOL_LIVE = "false"` and land `worker`.

### 30 December 2026 — Song Studio: a model for each part, on Bryan's Mac (`claude/dettato-notes`, Claude Opus)

Bryan picked E31.4 (b), then asked for Auto to use the best model measured for each part, with others to choose in Song Studio's settings.
`services/transcription/trial.sh` starts it with a page to hear them in step ([README](services/transcription/README.md#a-model-for-each-part-30-december-2026-never-deployed)).
The release is under Latest at the top; what follows was measured on the way. The live site shows no choice of models: only a server on this computer, with a development build, offers models (init's `mediaModels`).

- **Auto, Bryan's choice by ear** (30 December, version 6 of the Hozier song): Tsumugi for keys, tune, bass and drums (the drums went to MuScriptor on 31 December, by our tests); Dettato for guitar. The voice, which Bryan left to
  our tests: MuScriptor on the whole song (0.69 on real songs, Dettato 0.54), and Dettato when it hears no singer, as for Hozier. On the bench's real songs: 0.666, the Auto before it 0.662. One table: `AUTO` in `part_models.py`. The beat is MuScriptor's.
- **Tried with the real models:** every one offered ran on the neo-soul track (2 min). Electric piano: 254 notes today, 402 Dettato, 258 Tsumugi,
  167 Transkun. Which is best is for Bryan's ear; no written score of it exists. That track has no guitar, voice or tune, so those models were only shown to run.
- **Known:** an electric piano or organ the splitter leaves out of the piano part may be written worse than today.

- **Bryan's ear before that (neo-soul track):** Dettato for keys with Tsumugi for bass and drums.
- **Bar lines on the written page, corrected** (30 December, late). The earlier note here ("neo-soul starts every bar two beats off, Tsumugi's drums move none") was wrong: the
  test scripts left out the notes' `velocity`, which the app always sets (0.8, `local-parts.ts`). Measured again as the app writes it:
  - Neo-soul: right with any drum model (0.98 to 0.99 against the tracker's bars).
  - Hozier: Tsumugi's drums give 62 beats a minute, as the tracker hears it, MuScriptor's 124. From about 2:25 the page follows the band. From 1:00 to 2:25 it doesn't (drum hits on the
    written grid 0.30, with the tracker's beats 0.81; 1 is always, 0 is anywhere).
  - 11 real songs (`tests/bench/specialists/bar-lines.ts`, no model): the page's own beats follow the band in most: 0.87 with today's drums, 0.81 with Tsumugi's. The difference is mostly RWC_P034, which
    Tsumugi's sparser drums (177 hits, MuScriptor 447) turn from 186 beats a minute into 124. RWC_P055 starts its bars two beats off, tipped by where the test clip was cut.
  - So Tsumugi's drums can move the bar lines (also 99 % to 73 % on the four band scores). MuScriptor's drums setting the beat while Tsumugi's are written would put
    RWC_P034 right, but give Hozier 124 again, not the tracker's 62: no clear gain, so not built. Measure the tracker's beats first.
  - The tracker's beats on the page: not measured beyond the two songs; the 11 need a model run. Shipping them is Bryan's call (E30.2).

- **The page has every version ready** (Bryan asked, 30 December): each song's combinations are written once (`Song.every`, `POST /every`) and the
  page offers the ten likeliest (`best`; 864 were too many to hear; tested on 47 songs, [Picking ten](tests/bench/specialists/README.md#picking-ten)); any other mix is under Change one part yourself. Only the neo-soul and Hozier songs are on it (Bryan's choice); the two RWC songs are in `off-the-page` beside them.
  Fixed on the way: Transkun failed whenever Tsumugi had loaded first.
- **Hozier's voice:** both MuScriptor ways wrote no voice notes on the whole five-minute song; Dettato wrote 196 and Tsumugi 81. Not explained.

- **Reviewed 30 December, one bug fixed:** Dettato chosen for the keys or the tune, where Auto has Tsumugi, and failing left that part empty; now Auto's model writes it (`test_part_models.py`).
- **Checked:** `npm run checks` passes on `2bc0330b`, which has `claude/stem-loudness` up to `8dec9d0f` merged in.
- **Unfinished:** the bar lines (above); the browser tests since the voice commit; a listen with the notes' loudness; the private DeFormer
  trial has no result. How to go on, with the commands: `scratch/split-specialists/HANDOVER.md` in the main checkout (git-ignored).

### 31 December 2026 — Bug hunt, round 5: the faults that lose people's work (`claude/bug-hunt-saved-work`, Claude Opus)

Six faults of the fifth reading, each with a test that failed first. What was wrong and why it was missed: [Round 5](docs/plans/bug-hunt-2026-12-30.md#round-5).

- **To know:** a waiting save (`services/tools/offline-progress.ts`) now carries `base`, the account's copy it was made from, and `bestOfBoth` merges against it.
  A backup reads through `fromServer` (`services/firestore.ts`): a new kind of stored thing goes in `parts` there. `lowerTags` (protocol) is for finding tags in HTML,
  never `toLowerCase`. No migration, rule or limit changes, and nothing stored is deleted.
- **Next:** land parts **sandbox,worker,app**. Then the Stripe refund on its own branch, the other shares of round 5, and round 6.

### 31 December 2026 — Bug hunt, rounds 3 and 4 (`claude/bug-hunt-rounds-3-4`, Claude Opus)

Rounds 3 (138 findings by eight fresh readers) and 4 (about 150 by eleven), nearly all fixed, brought into the grouped folders as one branch and landing. It replaces
`claude/bug-hunt-round-3` and `claude/bug-hunt-round-4`. What was wrong, why it was missed and what is left on purpose: the hunt's
[Round 3](docs/plans/bug-hunt-2026-12-30.md#round-3) and [Round 4](docs/plans/bug-hunt-2026-12-30.md#round-4).

- **To know:** stored AI results are deleted after a day, and with their account (Bryan's yes). Every kept browser database opens again after Safari
  closed it (`services/kept-database.ts`: use it for new ones). Microphone and MIDI times now take off the output delay the browser reports, and takes made along with
  something the headphones' delay: undo `72aa44e8c` if good playing is judged early. The band counts the meter's own beats. In a live lesson a guest takes the seat on Join.
- **Checked:** `npm run checks` and `npm run test:rules`. Not run on the branch: the browser tests (`land` runs them all), anything by ear or on a phone.
- **Next:** land parts **sandbox,worker,app**. Then round 5, a full broad pass.

### 31 December 2026 — Song Studio: a visitor on a slow connection is asked what's playing too (`claude/song-studio-late-offer`, Claude Opus)

Found on the live site: the tool learned that MuScriptor is on offer only as it started, and the Worker's answer beat that by 0.1 s. When it came
later the visitor was never asked, and got the plainer notes. The app now tells a tool that is running (`media-parts`), and it asks while the song is
still being written down ([how](docs/features/song-studio.md)). Asking sends nothing; the free limits are as they were. Parts **sandbox,app**, in that
order: an older sandbox drops the message. Tests: "late" in `song-studio.spec.ts`, which need `E2E_FREE_API=https://free.test`.

**Next step:** land it, then `node scratch/live-check-loudness/asked.mjs <mp3> late` on the Mac should say "asked: true".

### 30 December 2026 — Song Studio: the notes play as loud as they were (`claude/stem-loudness`), live (`d9315fd8`)

In a separated song each note's loudness is measured in its own part and the score plays by it ([how](docs/features/song-studio.md)); checked on the
live site on 31 December. **Next step:** Bryan listens; a song written before it plays evenly until its notes are written again. Not built: a song that
isn't separated, and the lead sheet's chords, still play evenly.

### 30 December 2026 — Every crowded folder is grouped by subject (`claude/group-services`, Claude Opus, two sessions)

Bryan asked for all the folders, not only `services`. Moves, the paths that follow them, comments and docs; no code changed. Parts
**sandbox,worker,app** (the protocol's paths reach all three).

- **What:** `services`, `library`, `files`, `app` and `sandbox` in `apps/web/src`, `packages/protocol/src`, `scripts` and `tests/e2e`.
  Commands people type stay where they were (`scripts/land.mjs`, `checks.mjs`, `heavy.sh`). Where a file went, and the proof: [the plan](docs/plans/folder-grouping.md).
- **Unfinished branches:** don't merge `main` into them. A new branch from `main`, then
  `sh scripts/group-folder-redo.sh branch <old branch>` ([how](docs/plans/folder-grouping.md#a-branch-from-before)). Tried with bug hunt rounds 3 and 4.
- **Checked before landing:** compared file by file, only paths differ; the same tests are found. `land` runs the full browser suite.

**Next step:** bug hunt round 3, free builds and the other unfinished branches come over as above. Once none has files in the old places, delete the
three `scripts/group-folder*` files.

### 30 December 2026 — Page polish, second batch (`claude/page-polish-batch-2`, Claude Opus, side session)

Cut from the first batch (below), after bug hunt round 1. Parts **sandbox,app** (six tools' files and the shared tuner's look changed).

- **Two shared causes.** A link that looks like a button ignored its size and look (`a.button` outranked `.button-sm` and `.ghost`), so rows were
  uneven all over; and every page centered itself at its own width, so titles jumped sideways between pages. Both fixed in `global.css`.
- **Live lessons** had lost the gaps in every row (a class name made private by its stylesheet: `docs/gotchas/app-sdk-tools.md`).
- **Pages:** no big dash where a tool has no ratings; Settings' No AI box; Share beside Start and Delete on a routine; one bright button on the
  calendar; the YouTube library's search and filter in one row; "?" in the app's bar in line with the page.
- **Tools:** the tuner's note over its needle and its buttons centered; the metronome's tempo word on BPM's line; the Looper's Click in the middle; the Ear
  Trainer's two or three answers fill the row; Chord Play-Along's chord kinds as high as their neighbors; Groove Pads' Tap tempo no longer cut off
  in the editor.
- **Checked** with bug hunt round 2 merged in: `npm run checks` passes; `npm run e2e:changed` 1,193 passed, 1 failed (one lost click in `ear-review.spec.ts`,
  which then passed 18 of 18 alone). The phone home page and the tuner were looked at again.
- **Left:** "drill" and "step" name the same thing on different pages; Discover and profiles (hidden); most iPhone app pages not looked at.

**Next step:** land both batches from this branch with `sandbox,app`; then the pages under Left.

### 30 December 2026 — Page polish, first batch (`claude/page-polish-a7dd68`, Claude Opus, side session)

Bryan asked for pictures of every kind of page (desktop, phone, iPhone app) and for whatever looks uneven or odd to be fixed. Pictures and the
numbered findings are in the main checkout's `scratch/page-polish/` (`findings.md`, `before/`, `after/`). Part **app**; one line needs an iPhone build.

- **Fixed:** a tool's bar has buttons of one height; the editor's gear stands beside the main button and the buttons under it share a width; Your tools'
  file buttons are equal on phones; the phone footer lines up with the page; a tool in no list has no dead Previous and Next; Templates lost
  its TIME / RHY pills and its "Library /" line, and can clear a search; space between paragraphs on Terms and Privacy (no word changed); Guides'
  cards; "What it trains" folds like "How to practice"; a routine's steps and timer on phones.
- **iPhone app:** iOS drew a grey smudge behind the clock (its scroll-edge effect). Off in `CapacitorView.swift`; seen gone in the Simulator, not
  on a real iPhone. It reaches people with the next app build.
- **Tests:** `page-polish.spec.ts`. To photograph every page again: `scripts/shots/polish.config.ts`.
- **Left:** most iPhone app pages, and dark mode on many pages. It lands with the second batch (above), which was tested with it.

### 30 December 2026 — Bug hunt, round 2 (`claude/bug-hunt-round-2`, Claude Opus)

Round 1 is live (`68edb964`), and so are the private and Dropbox fixes; all of main is merged in here. About 180 findings, nearly all fixed; what was
wrong, why round 1 missed it and what is left on purpose: [the hunt's Round 2](docs/plans/bug-hunt-2026-12-30.md#round-2).

- **To know:** "free" with an own key uses free AI, then the key, never credits (the app sends `ownKey`; either part can go first). Offline, a tool's saves go on
  after 4 seconds and public ones are refused. Guitar and bass from Guitar Pro and text tab are written an octave up, as they are read. A migration on its own now needs part worker.
  Progress saved on two devices is told apart by what each device last read or sent (`seen` in `offline-progress.ts`), not by the time.
- **Reviewed** by three fresh readers of the whole diff: 15 faults in the fixes, all fixed.
- **Checked:** unit tests only. Not run: `npm run checks`, the browser tests, anything by ear or on a phone. By reading, no browser test expects wording that went. The iPhone
  and Android file changes aren't compiled; they go out with the next app build.
- **Landing log:** docs that land beside a train, and a release finished by landing again, are logged with the commit main ends in, so the push check takes them.
- **Next:** land parts **sandbox,worker,app**. Then round 3, a full broad pass.

### 30 December 2026 — My files: an empty folder goes with its last kept file (`claude/dropbox-empty-folder`, Claude Opus)

**Live** since 31 December, 01:08 (merge `9c37d1a5`, app `7528e178`). Part **app** only; Dropbox is still staff only.

- A folder deleted in Dropbox stayed in My files as an empty one after its kept files were deleted here. It now goes with the last of them, unless anything
  else is in it, and Undo brings both back (`remove` in `cloud-store.ts`). No file was ever at risk.
- [Bryan's try](docs/human-tasks.md#a35-try): step 13 now looks at a second browser, and step 15 says to look in the folder before deleting it.
- **Checked:** `npm run checks` (6,546 unit tests) and the My files browser tests (34 of 34). Not yet: the real Dropbox.

**Next step:** Bryan's second try of the real Dropbox. What it turns up gets a branch of its own.

### 31 December 2026 — The push check no longer takes main's own lines for private ones, corrected (Claude Opus, cloud session)

Branch `claude/focused-goldberg-ju54dn`, built on `5526863d`, part `none`. A push of `main` was stopped because a `private/` branch repeated
a few lines `main` already had. The first fix let private lines copied into `main` go once any `private/` branch met that `main`; Bryan sent it back.
Now each private commit is judged by what `main` had when that commit was made, and a line stays held while any private commit still holds it. A
file without lines that a merge on a `private/` branch wrote itself is now held too. [What it still can't see](docs/push-check.md#what-it-cant-see).
Reviewed twice on the Mac; Bryan approved it knowing the two cases it can't tell apart. **Left:** nothing.

### 30 December 2026 — Lesson notes from a picture, researched and planned (Claude Opus, cloud session, then a side session)

Branch `claude/lesson-notes-from-a-picture-c1d507`, docs only, lands with `none`. Bryan asked for a report on turning a photo or screenshot of lesson
notes into a clean lesson. **Nothing is built or live**, and no AI was called.

- **The report:** [lesson-notes-from-a-picture.md](docs/investigations/lesson-notes-from-a-picture.md). In short: one vision model returns data, our code
  draws and checks the diagrams, and the musician checks the doubtful spots beside a cut-out of the original. Website first; the iPhone app only shows the result.
- **Bryan's four answers are in it:** three free per account, once, then credits or an own key; the original stays on the device; handwritten from the start with a
  plain switch always in view; a trial of at most $5, only after Bryan gives their notes and says go.
- **Corrected against the code:** paid lesson requests set aside $1, too much for a picture that costs 4 cents; today's clean-up and Edit would destroy the
  diagrams; the copy of an answer in `run_results` can stay longer than a day.
- **Also here:** two model licence decisions in [E31.4](docs/human-tasks.md#e31), from `claude/awesome-goldberg-lc10sw`.
- **Not checked:** Google's Gemini API terms, Mistral's training terms and Apple's rule, seen only as search extracts.

**Next step:** wait for Bryan's word to build, then step 1 of [the build plan](docs/investigations/lesson-notes-from-a-picture.md#build-plan). It uses no AI.

### 30 December 2026 — Moving My files between Google Drive and Dropbox, planned (`claude/moving-plan-answers`, Claude Opus)

Part `none`: docs only. Bryan asked by voice for moving everything from Drive to Dropbox, and for splitting files between the two. A cloud chat wrote
[the plan](docs/plans/move-between-clouds.md) (`claude/zealous-euler-0hulgc`); this branch adds [Bryan's answers](docs/plans/move-between-clouds.md#bryans-answers).

- **Decided:** the move first, both directions, and the split only once people run out of room; Dropbox's limit of 50 people is fine; no extra permission for free space. The privacy
  paragraph is all right so far, and Bryan sees it once more in full before it's published.
- **How:** through the musician's browser, never our server. Each copy is checked by checksum; changing over and removing the originals (to the trash) are two separate presses.
- **Found in the code, a fault today:** the Worker can hold both connections and doesn't say which is in use, so a new device may open the other one. Step 1 fixes it.
- **Not checked:** nothing was tried with a real account. The API facts were read on Google's and Dropbox's own pages; the plan lists what only a try can show.

**Next step:** nothing to build until Bryan says so, after Dropbox is open to everyone. Then step 1 of the plan.

### 30 December 2026 — Accounts, Live lessons, page help and daily limits are stricter (Claude Opus)

Parts **rules, worker, app**, in that order; no migration, no new secret or setting, nothing in the sandbox.

- **What someone may notice:** opening a sign-in link for another account clears the first account from the browser, as signing out does; Song Studio says so when there
  were too many tries at separating a song in a day; page help reads less of what is private on a page. Admins sign in again with Google as before.
- **Feedback's daily limits** start over once, at the deploy.
- **Older open pages and app builds** keep working: what they write was compared with the new rules.
- **Going back:** each part can go back alone, the app first, then the Worker, then the rules. No data to undo.

**Next step:** none once it is live. Next is round 2 of the bug hunt, on `claude/bug-hunt-round-2`.

### 30 December 2026 — Bug hunt, round 1 (`claude/bug-hunt-2026-12-30-2ad61c`, Claude Opus, two sessions)

Every area of the website, its tools, the Worker and the iPhone app's web code read afresh, the beta features most deeply. 409 findings listed, 20 of
them High; 382 fixed with tests ([the list, and what waits for Bryan](docs/plans/bug-hunt-2026-12-30.md)). Parts **sandbox,worker,app**; no
Firestore rules, no migration.

- **What hurt most:** a lesson, a post or a practice lost on the way to signing in; credits refused though bought; no camera in Live lessons from the
  app's own menu; routines replacing a tool's saved settings; right answers marked wrong; a blank site when storage is blocked.
- **Checked:** the browser tests the changes reach, and a second reading of the whole change by three reviewers.
- **Late fixes:** the last quick change in a tool is kept when the page is reloaded at once; signing in from your own tool, routine or lesson says it is
  still on this device, not that it may have been deleted; the Song Studio tapping test, which failed at random, taps on the beat.
- **Not tried:** a phone, by ear, a real call, real payments.
- **Decided (Bryan, 30 December):** when free AI is used up, paused or over budget, anyone with credits goes on with them, also someone who picked "free"
  ("it should automatically switch to paid credits"). The line at the AI box says so; an own key still comes first (`ai-payer.ts`, `run-engine.ts`).
- **Left:** the "Waiting for Bryan" list in the doc.

**Next step:** land it, then round 2 of the hunt (it repeats until a full pass finds nothing new).

### 30 December 2026 — My files: what vanishes from Dropbox stays (`claude/dropbox-vanished-files`, Claude Opus)

**Live** (`d15d2c6c`); Dropbox is still staff only. The first part of round 2 of the bug hunt. Part **app** only; no Worker, rules or migration.

- **Files that went from Dropbox are kept.** Dropbox calls a file moved out of our folder deleted, so nothing deleted or moved there deletes here any
  more. A delete in My files still reaches every device: it renames the file to `Name (deleted in My files k3f09a)` just before deleting it, and the others look
  for that name. The letters stand for the version, so a delete that lost to an edit, or was undone in Dropbox, deletes nothing later. A kept file is deleted in one press, with Undo. Google Drive's trash works as before.
- **Connect again** shows as soon as Dropbox or Google refuses the connection, also after a reload (deleting our folder in Dropbox ends it).
- **A folder emptied or renamed in the cloud** goes here too, unless anything else is in it.
- **Each picked folder has its own sync records.** With one set for all, an older copy in another folder went over the newer file in the cloud.
- **Also fixed:** "Stop using this folder" and picking it again made a second copy of files changed in between. The browser's newer copy now takes the
  older one's place in the folder first. (`2885b6ca` let it go and counted on Drive to bring it, also when disconnected; found in review, never live.)
- **Checked:** `npm run checks` and the My files browser tests. Not yet: the real Dropbox ([Bryan's try](docs/human-tasks.md#a35-try),
  steps 10, 11, 15 and 16 are new).
- A page still open from before this deletes without the mark, so the other devices keep that file. Reloading ends it.

**Next step:** Bryan's try, and the rest of round 2 (`claude/bug-hunt-round-2`).

### 30 December 2026 — My files in the navigation on phones (Claude Opus, cloud session)

Branch `claude/my-files-on-phones` (from the cloud chat's `claude/funny-mccarthy-1ctrcm`), part `app`. Bryan, 30 December: he didn't see My files in the navigation, and it should be there in both
mobile versions too, above all because of Google Drive and Dropbox. **Not landed.**

- **The app:** My files is a tab between Templates and Settings, lit on `/files`, on iPhone and Android, in builds that have the file library. The five
  names always stay whole on one line: the bar measures them and shrinks them alike when a language or the phone's text size needs it.
- **The website:** always in the menu, in every browser and on computers too, signed in or not. One rule, `myFilesHere()`, known at once, so nothing
  moves when it comes.
- **The page says what is possible:** a visitor gets "Sign in to connect Google Drive"; an old browser is told which version it takes; a private
  window that cloud storage doesn't work there. On a computer with Chrome or Edge a visitor now sees signing in first and the folder second.
- **When Dropbox goes to everyone,** add it to `FOR_EVERY_ACCOUNT` (`files/connect/cloud-name.ts`); a test fails until it matches `wrangler.toml`.
- **Not switched on:** cloud storage in the iPhone app. [What is missing, step by step](docs/plans/my-files-sync.md#switch-on-iphone).
- **Known, and the same on `main`:** the app test "turning the iPad" often fails in Chromium: it measures the page before it has drawn.
- **On a phone** the page no longer says "or drop files here": nothing can be dropped there. iPads and computers still say it.
- **Checked on the Mac:** `npm run test:app` in WebKit (47 of 47). The Drive tests in WebKit, from a temporary copy with a normal profile
  ([why](docs/gotchas/testing.md)): all pass but the one about picking a folder, which WebKit can't do. The five tabs in the iPhone 18 Pro Simulator at
  normal, largest and largest accessibility text: every name whole, on one line, the lit tab right.
- **Not tested:** a real iPhone or Android phone, a real Google sign-in from the new button. Nobody has read the five translations.

**Next step:** land with part `app`, then a new TestFlight build for the tab.

### 30 December 2026 — The best note model for each instrument, researched (Claude Opus, cloud session)

[The report](docs/investigations/instrument-transcription-models.md) extends the [bench](tests/bench/specialists/README.md): one table (best to use, best to try
privately, today's, for each instrument), then scores, sizes and licences with links. Branch `claude/awesome-goldberg-lc10sw`, docs only, nothing to deploy.
No model was downloaded or run.

- **Keyboards:** Dettato stays the choice. The split looks like the limit, not the note model: five models tie on real keys. DeFormer (December, non-commercial) splits electric
  piano, organ and synth into a part of their own. No specialist for electric piano or organ exists that could be found.
- **Also new:** Harmonica has downloadable weights, rebuilt by a third party with no licence; SheetSage2 leads for the voice (non-commercial).
- **Corrects two beliefs:** Dettato's non-commercial training music is in the stage that names instruments and one drum model, not in the one that finds notes; and the
  Transkun the bench ran is already the hardened version.
- **Bryan listened to the localhost version** (`claude/dettato-notes`, on his Mac only) on 30 December: Dettato sounds better than today's notes. What is left before a release is in
  that branch's own entry. **Its author said yes on 30 December: free features only, with a credit and a link** ([E31.4](docs/human-tasks.md#e31)). Left: try it without the
  stage that names instruments, whose training music is still an open point, then a timed Modal run with Bryan's OK to the amount.
- **Not confirmed:** listed at the end of the report (URMP's terms, GAME's weights, MIREX).

**Next step:** on the Mac, item 1 of [what to measure](docs/investigations/instrument-transcription-models.md#what-the-mac-should-measure-next): DeFormer-M's piano and keys parts, then Dettato.

### 30 December 2026 — Song Studio: the notes play as loud as they were (`claude/stem-loudness`, Claude Opus, Bryan's ask)

Bryan: "if the guitar was loud in the recording at a certain point, it should be loud in the playback of the notes". MuScriptor gives no
loudness, so the full score played every note alike. In a separated song each note's is now measured in its own part and the score plays by it
([how](docs/features/song-studio.md)). The page is unchanged, note for note (tested). Measured on Bryan's neo-soul and Hozier songs: the parts now
differ, and it takes under 0.1 s. Imported scores play as before: `dynamics` counts only in a file Song Studio wrote (it now names itself in `software`). Parts **sandbox,worker,app** (REFERENCE.md is the worker's).

**Next step:** Bryan listens to a separated song's score with it. Not built: a song that isn't separated, and the lead sheet's chords, still play evenly.

### 30 December 2026 — Song Studio: the bar playing stays on the screen (`claude/song-studio-follow-bar`, Claude Opus, Bryan's ask)

The app makes the tool as tall as its content, so in a short window the chords' lower lines sat under the window's edge and the playing bar
went out of sight (100 to 124 px in the test). The page now follows it to the part of itself that shows, in the tool alone, as Safari lets
no tool scroll the app's page. The full score, played as written, now follows too and can be read ahead. Parts **sandbox,app** (`lab-sheet` has a
new `lineBox(bar)`). Tests in `song-studio.spec.ts`, "stays on the screen in a short window"; the score one passes in WebKit too.

**Next step:** Bryan tries it with a song of his. Not built: a marker on the lead sheet and the score while the recording plays.

### 30 December 2026 — Live lessons notice speakers that leak (Claude Opus, cloud session)

Branch `claude/lesson-echo`, part `app`. Not landed; accepted in review, and its tests passed on the Mac at `1bd64ecc`.

- **Built:** in music mode the app tells you when the other person hears themselves back through your speakers, and the test sound
  says whether your microphone heard it ([how](docs/features/live-lessons.md#when-speakers-leak), [numbers](docs/investigations/lesson-echo.md)).
- **Decided no:** removing the echo live, and [cleaning recordings afterwards](docs/proposals/lesson-recording-cleanup.md).
- **Chosen without asking:** a new test sound (four soft bells with a brush); dismissing lasts for that lesson.
- **Not tested:** real speakers and rooms, Bluetooth, a real call on a phone; nobody has read the five translations.

**Next step:** land it, then Bryan tries [lesson-echo](docs/test-later.md#lesson-echo), also judging the test sound by ear.

### 30 December 2026 — Pictures and a microphone in the feedback form (Claude, cloud session)

Branch `claude/feedback-images`, parts worker and app. Bryan asked for both on 29 December. Not landed.

- **Built:** up to three pictures (choose, paste, drop) and speaking, with the home builder's own parts. Pictures go to the owner as
  attachments of a private email (`ALERT_EMAIL`); the public issue only counts them. No migration, setting or storage
  ([how, and why email](docs/features/feedback-pictures.md)).
- **Left out on purpose:** the phone apps, the About page form and the feedback-for-credits form.
- **The builder:** its picture errors are now translated, and a HEIC file with no type gets the "Couldn't read" message.
- **Not tried:** a real email from the live Worker, a real phone, a real microphone.
- **Two requests:** the message goes first, as before; the pictures follow in `POST /feedback/pictures`, because three full ones come near the
  free plan's 10 ms of processor time ([measured](docs/features/feedback-pictures.md#processor-time)).

**Next step:** land `worker,app`, the Worker first (with an older one the message goes and the form says the pictures didn't). The
privacy words are approved and in the policy. Run `feedback.spec.ts` on the Mac: GitHub skips it, having no form address. Then Bryan's
test message ([E36](docs/human-tasks.md#e36)), and a look at the live processor time in Cloudflare's dashboard.

### 30 December 2026 — Reaching musicians, and Google Drive in the "Your data" guide (Claude Opus, cloud session)

- **Live:** Part A of the [adoption plan](docs/plans/adoption-plan.md), A1 to A10. Part B is Bryan's, starting with B1. A11 waits for the first
  export (B3).
- **Not live, part `app`, on `claude/peaceful-shannon-gxibxe`:** the guide says what happens to files with Google Drive connected, in the privacy
  policy's words and all six languages. **Next step:** the review compares it with the policy, then land.

### 29 December 2026 — Google Drive for everyone on the website (Claude Opus, side session)

Branch `claude/drive-for-everyone`, parts **worker,app**, on top of `claude/folder-while-connected` (`aaeabd6f`). Bryan's word, on the call after the
try worked.

- **What changed:** `CLOUD_SYNC_EVERYONE` is `"true"`, and the browser switch `filesSync` is gone, from the admin page too. Every signed-in account on the
  website can connect Drive, and is offered it once after signing in with Google. The phone apps load none of it, nor does a signed-out visitor.
- **The privacy page** has the words Bryan accepted on 29 December, dated 30 December. Change the date if it lands on another day.
- **Switching off:** empty `CLOUD_SYNC`, part worker alone. No file goes; [what people then see](docs/rollback.md#how-to-roll-back). A page that is
  open notices too, instead of showing an error.
- **Not tested yet:** `tests/e2e/library/my-files-drive.spec.ts` in a browser. Not tried with the real Drive: a rename there, and a second browser.

**Next step:** run that spec on the Mac, then land. Then "Open in" a file's own tool, and the offer of Drive when a tool saves a file.

### 29 December 2026 — A folder can be picked while Google Drive is connected (Claude Opus, side session)

Branch `claude/folder-while-connected`, part app, on top of `claude/ask-before-second-account` (`407fb0fb`). Bryan asked for it in the try.

- **What changed:** "Use a folder on this computer" is on the Drive bar, connected or not, and names the folder this account used before. The Drive card
  names it too; before, that reminder was hidden there.
- **One file stays one:** a file in the browser and in the picked folder became "name (2)" and went up twice. Now the folder's copy stays, and
  Drive's file moves to where the folder keeps it.
- **Waiting for Drive's list:** after signing in, the place of the files shows "Opening your files…" until the list is in, or the first try has
  ended. The list now shows before the files are downloaded, not after.
- **Not tested yet:** the new browser test in `tests/e2e/library/my-files-drive.spec.ts` hasn't run anywhere.

**Next step:** it lands with `claude/drive-for-everyone`, above.

### 29 December 2026 — A second Google account gets no files without a yes (Claude Opus, side session)

Branch `claude/ask-before-second-account`, part app, on top of `claude/offer-to-remove-leftovers`. Bryan's choice ("Yes, ask first").

- **What changed:** when someone connects another Google account, files of the first stay apart in the browser. My files says how many, with
  "Add them here"; only that copies them to the new Drive ([how](docs/plans/my-files-sync.md#steps)).
- **A folder that can't be read:** an earlier account is forgotten only when its folder is surely empty, and never stops today's Drive from
  opening. Deleting the account waits instead, because files could be lost.
- **The settings count:** `scripts/release/worker-settings.mjs` now has the 17 secrets that are live, by the names Bryan listed. The two for the live lessons'
  relay aren't set ([D1](docs/human-tasks.md)); they are counted as still to come. The total stays 52.

**Next step:** land it after the leftovers branch. The Dropbox branch merges both; `EarlierFilesNotice` takes the service's name.

### 29 December 2026 — Signing out offers to remove the files that stay (Claude Opus, side session)

Branch `claude/offer-to-remove-leftovers`, part app. Bryan's choice for My files with Google Drive on a shared computer; Drive is still off.

- **What changed:** when signing out leaves files in the browser, a note says how many and why, that removing them can't be undone, and offers
  Keep or Remove from this browser. Nothing goes by itself, and Drive is never touched ([how](docs/plans/my-files-sync.md#steps)).
- **Two gaps closed with it:** the note came only after a reload when somebody signed out offline, and not at all after disconnecting Drive.
- **Nothing changes for anyone who never connected Drive.**

**Next step:** land it (part app). The Dropbox branch changes the same files and merges this one.

### 30 December 2026 — Offline, a page says it needs a connection instead of going blank (`claude/offline-no-reload`, Claude Opus, side session)

**What was wrong:** with no network, opening a page whose code wasn't loaded yet made the app reload itself, as it does
after a deploy. The browser then showed its own blank offline page, and a running tool was gone.
**Now** (`app/chunk-recovery.ts`): nothing reloads while the browser says it is offline. The page shows "This page needs a
connection. It opens by itself when you're back online." and reloads its address once the site answers, never during a live lesson. Page
help and the dialogs say so in the banner, with Reload once online. After a deploy everything works as before.
**Tested:** `offline-page.spec.ts` and `offline-page-webkit.spec.ts` (both failed on the old code), unit tests, and the offline, stale-chunk
and help specs. **Not covered:** a network that is on but gets nothing through (`navigator.onLine` says yes): that still reloads, as before.
**Next:** review, then land with part `app`. No Worker, sandbox or data change.

### 30 December 2026 — Every stop always works (Claude Opus, side session)

Branch `claude/stops-always-work`, part app, cut from `claude/tuner-mic-stays-on` (the entry below). Not landed.

- **What was left:** "Stop recording" in Song Studio and Video Loop Practice, and pausing or hiding a song or video, could still be refused in
  a second with more than ten requests. All are now always answered (`STOPS` in `sandbox/controller.ts`). Play, open and seek are still refused.
- **A stop that fails anyway** (no answer, an older app) is no longer silent: both tools go on showing the recording and say "Still recording.
  Press Stop again." Their version numbers stay: saved copies get the app's fix without an update.
- **Tested:** unit tests that fail on the old code; a browser test in `media-open.spec.ts` for the message.

**Next step:** land it (part app), with or after the branch below.

### 30 December 2026 — The microphone goes off when you turn it off (Claude Opus, side session)

Branch `claude/tuner-mic-stays-on`, part app. Not landed. In the tuner's Drone, turning "Measure my notes" off sometimes left the
microphone on (`chromatic-tuner.spec.ts:389`, failing now and then since 20 December).

- **Cause:** the app answers a tool ten requests a second. Saves, starts and stops within one second used them up, the request to turn the
  microphone off was refused ("Too many requests"), and nothing asked again. The traces of two failed runs show it.
- **Fix:** requests that end listening or recording (microphone, MIDI, a take, the Looper) are always answered and never counted
  (`onlyStops` in `sandbox/controller.ts`). It was the same for every tool that listens, so they are all covered.
- **Tested:** a unit test and a browser test that fail on the old code. `packages/sdk/src/input/pitch.ts` and `sandbox/input.ts` are untouched
  (`claude/tuner-vibrato` is changing the first).
- **Left:** starting the microphone in such a busy second can still be refused; the tool then says so and the microphone stays off.

**Next step:** land it (part app).

### 30 December 2026 — Staff Reader's Scales always fits a phone (`claude/note-reader-fits-phone`, Claude Opus, side session)

- **Why:** `phone-fit.spec.ts` "note-reader in scales" failed now and then. The page was at fault: it picks a scale at random, and one on ledger
  lines drew a taller staff. Of 30 openings, 25 had 4 to 5 px to spare and 5 ran 1 to 4 px past the screen (C♯ minor was the tallest).
- **What changed:** on phones the staff keeps one height in Scales and a taller scale is drawn a little smaller, so the answers don't move
  between scales either (template version 14). The grand staff is as before.
- **Test:** "note-reader in scales keeps its height and fits, whatever scale is drawn" draws the lowest and highest on purpose.

- **Run on the Mac (muted):** 30 openings all end 3 px above the bottom of the screen; the two scales tests passed 20 times each in a row; the 48
  tests of `note-reader` and `phone-fit` that name a reader passed; the new test fails on the old page. Not measured: the grand staff.

**Next step:** `npm run checks` hasn't run on this branch (the Mac was kept quiet for a landing). Then review and `npm run land -- worker,app "Staff Reader's Scales always fits a phone"` (`land` checks the parts).

### 29 December 2026 — The tempo fits beside Start on a phone (`claude/tempo-row-fits-phone`, Claude Opus, side session)

- **What changed:** on a phone, `<lab-tempo>` beside the wide Start button or a menu gives up its spare space, so an AI-built tool no longer
  runs up to 22 px past the screen or squashes the − and +. CSS only (`packages/sdk/src/ui/styles.ts`).
- **On the smallest phones** (375 px and under) a wide Start button beside a tempo is 24 px narrower, so three digits fit. Groove Pads and
  Trade Fours already had the narrower one: they don't change.
- **The slider** under the tempo takes its own line where the tap button leaves it no room.
- **The gear's More has its arrow back**, the same one as "What is Practice Lab?" on home, turning when open (`AiOptions`). `ai-auto-model.spec.ts`
  checks it and its 44 px.
- **Tests in `phone-fit.spec.ts`:** Start and a menu beside the tempo, at 393, 375 and 360 px. They use WebKit, so GitHub skips them.

- **Run on the Mac (muted, 272e67fb):** nothing sticks out sideways at 430, 412, 393, 390, 375 and 360 px at 500 BPM; both row tests pass; nine
  templates, before and after in Chromium and WebKit, move by 1.1 px at most (Chord Play-Along at 360 and 375 px); the phone, component, metronome,
  build and gear specs pass (95).

**Next step:** `npm run checks` hasn't run on this branch. Then review and `npm run land -- sandbox,app "The tempo fits beside Start on a phone"`.

### 30 December 2026 — Teachers' links and unsent recaps (Claude Opus, cloud session)

Branch `claude/teacher-links`, part app, not landed. Two repairs of TE1 ([plan](docs/proposals/teaching-assignments-and-reminders.md)).

- **Links:** one drill and the whole routine each keep their own link; sharing one no longer writes over the other.
- **Recaps:** one that doesn't reach the teacher says so, with Try again, and the note and results stay, also after a reload.
- **Checked:** `npm run checks`, 79 browser tests here and on GitHub, and `tests/live/teacher-links.spec.ts` on the emulators.
- **Known gap:** a drill taken out of the routine keeps its link, and the panel can't stop it
  ([where](docs/code-architecture/06-web-app.md#routines)).

**Next step:** on the Mac, `npm run test:e2e:live -- teacher-links --project chromium`, then land.

### 30 December 2026 — The tuner follows a wide vibrato (Claude Opus, cloud session)

Branch `claude/tuner-vibrato`, LI1 of [better listening](docs/proposals/better-listening.md#the-vibrato-fault-li1). Not landed.

- **What changed:** only `packages/sdk/src/input/pitch.ts`. When the 8192-sample window has no one period, short pieces of it are
  read and averaged, so a swing gives the note being sung. Slides, steps and noise still give nothing. The microphone window
  is as it was.
- **Not the plan's single short window:** that follows the swing, and the tuner then showed a wrong name 31% to 60% of the time at 100
  to 160 cents. The table and what is left out are in the proposal.
- **Same as before:** every reading the old code gave. **Costs:** a window with loud noise or wide vibrato takes two to two and a half times
  as long as it did, still less than a steady note's; a fast trill reads between its notes a little more often.
- **Not tried:** a real singer or a phone.

**Next step:** land it, parts `sandbox,app`; then [vibrato](docs/test-later.md#vibrato) with a singer.

### 29 December 2026 — Room for the Worker's settings (Claude Opus, side session)

Branch `claude/worker-settings-room`, part worker. Cloudflare refused the Worker deploy of the Drive round: 67 settings, and our plan
allows 64, secrets included.

- **What changed:** 17 fixed names and numbers moved from `wrangler.toml` to `apps/worker/src/settings.ts`, values the same. The environment
  still wins. 32 are left in `wrangler.toml`; with the deploy's commit, 17 secrets and 2 to come that is 52.
- **Checked:** all 49 settings and what `readConfig` makes of them are equal before and after. Both builds gave the same answers in
  Cloudflare's local runtime.
- **Can't happen halfway again:** `scripts/release/worker-settings.mjs` stops at more than 60, in `npm run checks` and in the Worker's preflight, before
  the database changes. A new secret goes in its list, by name.

**Live** since `682fefc4`, and My files with Google Drive with it, switched off.

**Next step:** [Bryan's own try of the real Drive](docs/human-tasks.md#a34-try). With Bryan's yes, land `claude/drive-on-for-staff` (part worker,
one line); not before.

### 29 December 2026 — The first key plays the real piano sooner; speed after the first load measured (Claude Opus, cloud session)

Branch `claude/vibrant-cannon-1wjxs7`, parts sandbox and app (downloaded tool files carry the same sound code). Landed with
the "Open a song" fix.

- **What changed:** a note played on an instrument nobody loaded beforehand is fetched first, then an octave either side, then
  the rest (`playedFirst` in `packages/sdk/src/sound/samples.ts`; `voice` in `sound.ts`). Keyboard and Scales does this, and AI-built
  tools that play without loading. A far-off key keeps the stand-in sound until its sample is in (`reaches`).
- **Measured** (`scripts/checks/measure-journeys.ts --only notes`, new): first key 8,963 to 779 ms on an imitated slow phone, 210 to 60 ms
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
