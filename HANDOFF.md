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
- **My files sync** (Bryan, 21 Dec): through the musician's own Google Drive or Dropbox, website and apps. Google Drive on the website is live for every account, Dropbox for staff; Dropbox for everyone is on `claude/dropbox-for-everyone`, see Latest. The iPhone app is still off. [Plan](docs/plans/product/my-files-sync.md).
- **Archived branches:** tags `archive/<branch>`; bring one back with `git branch <branch> archive/<branch>`.

**Known test faults**, on old code too: a scripted click lost just after a page scrolls; `listening-latency` and
`settings.spec.ts:20` under load. The release checks rerun failures alone themselves.

## Latest — Moving My files between Google Drive and Dropbox (`claude/intelligent-edison-93p3bp`, cloud, 31 December)

Steps 1 to 5 of [the plan](docs/plans/product/move-between-clouds.md#as-built) are built and switched off (`CLOUD_MOVE`): copying, changing over, the screens, removing the originals. Nobody sees a change, but a new device
no longer opens the wrong service. Parts **worker,app**, migration `0029`. Tried only with a pretend Drive and Dropbox, not in Safari.
Read again and brought up to main on 1 January (`claude/move-between-clouds-grouped`, **the branch to land**): an edit no longer gives way to its older copy on the device that copied, a file written over a fresh copy isn't taken for a bad one, and Stop leaves no original half removed. **Next:** Bryan's yes, then land it; then step 6 with Bryan ([A38](docs/human-tasks.md#a38)).

## Latest — Attacks keep their time on a busy device (`claude/note-times`, 1 January), live

Found behind two tests that stumbled on GitHub: an attack the microphone heard while the audio was held up reached the tool 50 to 60 ms late (`sandbox/input.ts`). Fixed, also after a short pause, with tests that fail on the old code;
the microphone and lesson echo tests now wait out broken sound. Part **app**; no migration, rule or limit. Left alone: a note whose sound breaks off for a moment can count twice. Stepping over that lost real notes from a gated microphone
([why](docs/gotchas/app-sdk-tools.md)), so **`claude/attack-times` must not land**. Not tried on a real phone ([the check](docs/test-later.md#clap-on-a-busy-phone)). After it, `claude/beep-test` (nothing to deploy): the microphone test no longer minds an extra attack and logs it, and a second one fails if attacks are dated late. Also there: tests that waited for a label shown under a second now record every change (`notation`, `chord-play-along`). **Next:** the check on a phone.

## Latest — The last small faults that needed nobody (`claude/last-small-faults`, 1 January), not landed

On top of `claude/plans-copies-and-videos`; goes out in the release after it. Parts: sandbox, worker, app. No migration, rule or limit. Vocal Warm-ups carries on from any key, a tab
without named strings opens in the right octave, a loop's climbing tempo goes on from one set by hand, a saved setup that couldn't be opened isn't replaced, a stopped import goes on without copies, and three rare storage faults.
What each was and why it was missed: [the plan](docs/plans/code/bug-hunt-2026-12-30.md), "What is left, in order". Next: Main Chat lands it; then only what waits for Bryan, a phone or an ear is left of the hunt.

## Latest — Plans, copies and videos (`claude/plans-copies-and-videos`, 1 January), not landed

The next ones from [the list](docs/plans/code/bug-hunt-2026-12-30.md#the-small-faults-that-are-left-31-december): a tool built for a lesson's plan is linked after a reload, typing on makes no second copy of a template, two unsaved planner answers both stay, a video added to a routine offline is sent later, and Admin says who can still build.
Parts **worker,app**; no migration, rule or limit. **Next:** land it, then [what is left, in order](docs/plans/code/bug-hunt-2026-12-30.md#what-is-left-in-order). Showing that Stripe took a refund is [a design that waits for a yes](docs/plans/ai-and-money/credit-reconciliation.md#showing-that-stripe-took-a-refund).

## Latest — Bug hunt, round 13 (`claude/bug-hunt-round-13`, 31 December), on main as `701518d9a`

Sixteen readers: 1 serious fault, 14 medium, about 28 small. The serious one: a loop in the Looper was gone after leaving, a reload or Reset; now it stays on the device until Clear (also alone on `claude/looper-keeps-loop`).
[What was wrong, why it was missed, and what is left](docs/plans/code/bug-hunt-2026-12-30.md#round-13-a-full-pass-sixteen-readers). A drone by itself now counts as practice time.
Parts **sandbox,app**; no migration, rule or limit. **Not tested:** an iPhone ([the check](docs/test-later.md#hunt-round-13)). The last round unless Bryan says otherwise.
After it, on `claude/golden-path-swapped-frame` (nothing to deploy): the after-deploy check follows a tool that the app starts again in another frame, and [where the Safari start's 4 s go](docs/plans/code/bug-hunt-2026-12-30.md#round-13-a-full-pass-sixteen-readers). **Next:** land that.

## Latest — Play on a band's page sounds as the band played it (`claude/band-play-first`, 31 December), not live

No service, limit or stored data changes. [What, and the numbers](docs/features/tools/song-studio.md); [off](docs/rollback.md#band-as-played). It holds the playback code `claude/song-studio-piano` shares (`songPerformance`, `performed`), the same text,
so this can go first. **Next:** land **sandbox,worker,app** (the worker carries the SDK reference).

## Latest — No long flat folders left, code or docs (`claude/eager-mccarthy-46fq25`, cloud, 31 December)

About 700 files moved into folders named for a subject; only paths changed. What went where and what stays flat: [the plan](docs/plans/code/folder-grouping.md#the-second-round).
Parts **sandbox,worker,app**. Unfinished branches come over with `sh scripts/group-folder-redo.sh branch <old branch>`. **Next:** land it. If main moved first, run `sh scripts/group-folder-redo.sh` on the branch, never a plain merge.

## Latest — What the AI is thinking, shown while it builds (`claude/upbeat-newton-ufm20x`, 31 December), not landed

Under the build's progress, a sentence at a time of the model's own thinking, filtered in `packages/generator/src/thinking.ts`, kept nowhere. All builds have it. Parts **worker,app**, no migration.
Off: `SHOW_THINKING` in `apps/worker/src/settings.ts`. [Choices and models](docs/plans/ai-and-money/live-thinking.md). **Next:** land, then watch a real build on Claude, GPT, Kimi and Gemini.

## Latest — Lesson notes from a picture: plain text, and how to draw diagrams (`claude/affectionate-babbage-5tpkma`, 31 December)

Docs only, on Bryan's word through the main chat; no AI was asked. [The plan](docs/investigations/lesson-notes-from-a-picture.md) changed:

- **The handwritten look and its switch are out.** Notes are plain typed text.
- **Our own code draws the diagrams** from what the AI read, staves of up to about 8 bars and boxes with arrows included. An outside model isn't needed ([why](docs/investigations/lesson-notes-from-a-picture.md#why-outside-models-dont-draw-the-music)).
- **Outside drawings are back as an optional last step 9** (Bryan typed this in the cloud chat after the main chat's word to drop them): free sketches only, up to 10 credits, never free, and [only if a small test](docs/investigations/lesson-notes-from-a-picture.md#an-outside-drawing-last-and-only-if-it-proves-itself) shows they are worth it.
- **Three notes free per account, once,** up to 12 diagrams each, a limit Bryan left to us (Bryan, 31 December: "Keep those three"). After that each note costs credits or uses the person's own key, at the real cost of the AI call.
- **The $5 trial** is all for reading handwritten notes.

The same branch holds step 1, built and unused: the format, our checks, 13 made-up pages, the scoring, a trial script that asks no AI
([what there is](docs/investigations/lesson-notes-from-a-picture.md#step-1-what-is-built)). It doesn't have the new kinds yet (staff, keyboard, boxes). Main was merged in on 31 December. Lands with `none`.
**Next:** what [somebody who built this before](docs/investigations/lesson-notes-from-a-picture.md#questions-for-somebody-who-has-built-this-before) says; then step 2, which waits for
Bryan's notes, a key with a $5 limit, and their go.

## Latest — Opus 5.6 as a choice for Auto (`claude/great-shannon-0bkh0d`, 31 December)

When someone builds a new tool on Auto, the plan (still Sonnet 5.5) may now name Opus 5.6 or Opus 5.5 for a hard one. If 5.6 is refused or its service fails, Opus 5.5 writes the tool at once,
without an error, and "Auto chose" shows the new name. Free builds, changes, fixes, lessons and the planner are as before ([how](docs/features/app/credits.md#auto-model-choice-9-december-2026)).
Parts **worker, app**; no migration, rule or limit changes. Nobody has timed 5.6 on our tools: no AI call was made. To switch it off, take Opus 5.6 out of `PAID_MODELS` and deploy the Worker (own keys need the app put back).
**Next:** merge main once free builds for anyone and `claude/brave-hypatia-pncnoy` are live, then land.

## Latest — Builds finish after their page is closed (`claude/brave-hypatia-pncnoy`, 31 December), not landed

A hosted build now runs to its end when the person closes the page, tab or phone browser, and the tool lands in Your tools on whichever device opens next, on
any page. Built in a cloud session; **the last commit switches it on for everyone who is signed in** (`BACKGROUND_BUILDS = "everyone"`), with the privacy sentence. [Plan, choice and cost ($0)](docs/plans/ai-and-money/builds-outlive-the-page.md).

- **What changed:** each build runs in a Durable Object of its own (`apps/worker/src/ai/build-host.ts`) through the same run engine. Its result waits under the account, up
  to 30 days, until an app saves it (`apps/web/src/workshop/build/collect-builds.ts`), always as the same version, so never twice. A run that dies half-way releases its hold and is never
  started again. The build bar says when the page may be closed, and, on the person's own key, that it must stay open.
- **Also changed with the setting off:** a page that reads nothing for 10 seconds (a phone asleep) no longer holds up its build's result; a build replaced in its last moment says so; a deleted account's build results go with it, and old ones are swept daily; the line about keeping the page open on your own key shows.
- **Parts: `worker,app`.** The Worker's deploy applies D1 migration `0028_background_builds.sql` (two empty columns) and adds a Durable Object class. No Firestore rule, no secret, no sandbox change.
- **Rollback:** set `BACKGROUND_BUILDS = "off"` and land the Worker. Off for good? Revert the last commit instead (`worker,app`), which also takes the privacy sentence out. **The Worker can't go back to a version from before this deploy**, by dashboard or old commit: [why and what to do](docs/rollback.md#background-builds).
- **Merged with `main` `c310c7d5c`** (31 December), free builds for anyone and Song Studio's new wording among it. A signed-in person's build that the monthly pool pays for goes on after closing too; if the pool can't finish it, the
  account's own rules do, and only one of them is paid. **Without an account nothing changes:** not handed over, never listed, never told the page may close. The daily sweep and the account clean-up of build results are one each, main's.
- **Checks, in the cloud:** `npm run checks` passed (7,794 unit and 661 Worker tests), and so did the 65 browser tests of the AI specs and the admin page, the hosted builds among them (GitHub skips those: they need `E2E_FREE_API`).
  GitHub passed the merge before this one (`679541da5`): 982 browser tests, one of them (`golden-path.spec.ts:47`) only when rerun alone. The home page is 220.2 KiB of its 225 limit. **Look at on the Mac:** Chord Play-Along's start-up as in Safari (limit 620); this machine can't measure it.
- **Not tested:** the Worker's real deploy (a dry run is not allowed here), the live service (whether a build of several minutes survives there, and what a deploy does to one: the local runtime doesn't apply Cloudflare's 30-second limit), a real AI call, two real devices, an iPhone.

**Next step:** it goes out with Auto's Opus 5.6 and the lesson-picture plan on `claude/ai-builds-31-december`, switched on. Then [the try](docs/human-tasks.md#a37-try), and the bug hunt fixes that
[wait for this](docs/plans/code/bug-hunt-2026-12-30.md#round-5) (rounds 5 to 8). Off again: [each part's switch](docs/rollback.md#background-builds).
## Latest — Bar lines and key of a song's page (`claude/song-bars-and-key`, 31 December)

Song Studio's page now uses the beats and bar lines the note service already sent: where its beats are the page's, it says which beat starts a bar, and three to the bar;
where they disagree the page is as before. The key gives way to one that suits the notes clearly better. [What was measured and what isn't solved](docs/features/tools/song-studio.md).
A song whose bars were moved by hand before keeps them. Parts **sandbox,app** (and **worker** if it carries the SDK reference); no stored data, limit or service changes. `key.ts` holds the piano branch's
`keyByAccidentals` too, the same text, so they merge. **Next:** land it. Then the band's playback lengths, after the piano's shared code is committed, and the guitar's extra notes.

## Latest — A browser Google's check turns away hears why (`claude/free-build-check-words-2`, 31 December)

The first signed-out build on the live site, from an automated browser, was refused by App Check ("App attestation failed") as it should be, but the page said there was no free build and still offered one underneath.
Now `POST /free/pool` answers `unchecked` instead of open to such a browser, and `/free/generate` refuses with `app_check` (403). The page and the sign-in card say to reload, try another browser or sign in, in every language.
An account's own free builds don't need the check, as before. Parts **worker,app**; no stored data, limit or protection changes. **Next:** land it. A real person's signed-out build is still to be seen.

## Latest — Bug hunt, round 12 (`claude/bug-hunt-round-12`, 31 December), not landed

A full pass by twelve readers on the AI release: 2 serious, 13 medium, about 20 small ([what, and why it was missed](docs/plans/code/bug-hunt-2026-12-30.md)). All fixed here, Song Studio's too (its chat handed them over), but for the small ones on the list there. Two readers checked the fixes; what they found is mended.
The serious ones: a tool first opened while the connection hung could save its starting values over the account's progress, and a finished "Record yourself" take was kept nowhere (now in Saved recordings). Parts **sandbox, worker, app** (the lint and the AI builder's examples are the Worker's too); no migration or rule.
One limit, Bryan's yes of 31 December: songs written apart are 4 a day per person and 8 per signed-out network, were 15 and 30 ([back again](docs/rollback.md#notes-per-person)).
**Next:** merge main once round 11 is live, the checks and browser tests, then land; then measure Chord Play-Along's start on a calm Mac.

## Latest — Notes lost on the way are fetched again, the app's side (`claude/song-studio-notes-again`, 31 December)

When the connection drops while a song's notes come in, the app fetches them again instead of saying that they were lost (`hosted-parts.ts`). It works with the Worker and
service of `song-studio-notes-kept`, both live since 31 December (a test there: fetched twice the same, and gone after 10 minutes). No song is sent or counted twice. The privacy page already says that the notes stay about 10
minutes. Built on `claude/song-studio-stored-songs`, so it lands with or after it. Part **app**. **Next:** land it, with all of `claude/song-studio-stored-songs`. Not tried: a real dropped connection on the live site.

## Latest — Settings lists the separated songs on this device (`claude/song-studio-stored-songs`, 31 December)

Bryan's yes of 31 December: name, date, size and Delete (with Undo) for each, the total, and a warning from 500 MB, there and in Song Studio before another song is separated.
Nothing is deleted by itself. [How it works, and why 500 MB](docs/features/tools/song-studio.md). Built on `claude/song-studio-score-staves`. Parts **sandbox,app** (and **worker** for the list of SDK names).
Fast runs on guitar and keys are written as runs, no longer as pairs struck together (`ring.ts`). Clear this device deletes them too (not one whose result waits); Delete account leaves them, and its question says so. The iPhone and Android apps offer neither separating nor notes (`SENDS_SONGS` in `sandbox/media/stems/stems.ts`): the Worker would refuse them there. The public guides of Song Studio and the Score Player say all this. All its browser tests passed. **Next:** land it after `tool-guides`.

## Latest — Scores: every instrument its own staff with its name; a clef shows one staff, a press on a bar goes there (`claude/song-studio-score-staves`, 31 December)

Bryan's wish of 31 December. Every chosen instrument has a staff, named on every line, with rests when nothing was heard; those a model can't tell apart share one
(`with`). A clef shows its staff alone and again shows all; a press anywhere else on a score moves the playing to that bar, or sets where Play starts. This replaces "tap a staff to see it alone" in
Song Studio, the Score Player (Pick start bar is gone), lesson scores and every tool with `<lab-sheet>`. [How it works](docs/features/tools/song-studio.md).
Built on `claude/song-studio-finishes-away`, so it lands with or after it. Parts **sandbox,app**.
**If** names crowd a score or a press goes to the wrong bar, look at `nameStaves` and `drawClefs` in `packages/sdk/src/score/sheet.ts`. **Next:** lands with `claude/song-studio-stored-songs`.

## Latest — Song Studio finishes a song after its page is left (`claude/song-studio-finishes-away`, 31 December)

Bryan's wish of 31 December: separating and writing the notes go on when they go to another page; a notice there says "Your song is ready", with Save to My files and
Open in Song Studio, and Song Studio opens the song by itself on the next visit. [How it works](docs/features/tools/song-studio.md#the-work-goes-on-after-the-page-is-left-31-december-2026).
Built on `claude/dettato-notes` (the Auto mix, behind a switch of its own), so it lands with or after it. Parts **sandbox,app**
(and **worker** only for the list of SDK names the AI builder is checked against). No new server storage, limit or charge.
**If** a song is written twice or Song Studio opens an old song, look at `apps/web/src/sandbox/media/song-work/song-work.ts`. A separation is lost if Practice Lab is closed
meanwhile (the notice says so); keeping it would need the service to hold results, which is Bryan's decision. **Next:** lands with `claude/song-studio-stored-songs`, then Bryan tries it with a real song.

## Latest — What the site says about a song sent to our service is true again (`claude/song-studio-privacy-wording`, 31 December)

The privacy page, the guide on your data, the FAQ, the search text and Song Studio's own offers said that a song sent to be separated or written down is deleted straight after. Our copy is; Modal, whose
computers the service runs on, can hold what went in and came back for up to 7 days ([its security page](https://modal.com/docs/guide/security)). Bryan approved the privacy page's sentence word for word (31 December); the short
texts say no more than it does. Its "written notes about 10 minutes after they are finished" becomes exact with the service of `song-studio-notes-kept`. Parts **sandbox,app**.
On `main` with `song-studio-notes-kept` (merge `497294927`). App Store: audio is "not collected" only while the iPhone app sends no song; it offers to, and should be refused ([listing](docs/plans/phone-apps/app-store-listing.md)).

## Latest — A guide for every tool (`claude/dreamy-keller-wr4rmc`, cloud, 31 December)

Bryan, by voice: a guide for every template, the tool at the top and again below the guide, how it works after that, findable on Google. **Nothing is live.** Part **app** only.

- **19 guides** at `/guides/{practice page}-guide`, for every tool the site lists. Left out, because the site leaves them off its lists and out of search (`UNLISTED_TEMPLATES`): chord-change-minute, gap-click-ramp,
  keyboard-shapes, practice-randomizer, sing-back, staff-writer, video-loop-practice.
- **One running tool that changes places** (`guides/tools/two-places.ts`, `use-two-places.ts`): only its row in the page's grid changes, so the frame never reloads and it plays on. It moves only while out of view.
- **Search:** how a tool's page and its guide stay out of each other's way is in [search and indexing](docs/features/operations/search-and-indexing.md#a-tools-page-and-its-guide).
- **Changed a tool's controls? Change its guide too:** `tool-guides.test.ts` fails for a listed tool with no guide, a setting nobody explains, and a name in bold the tool doesn't show.
- **The privacy branch** (`claude/brave-hypatia-pncnoy`): Song Studio's guide says a song is sent only on a press and links to the privacy policy for what is kept, so new wording there needs no change here.
- **Tool texts found not quite true, not changed:** Interval Ear's description says every mode brings misses back (Progressions doesn't); Key Signature Reader says missed keys return (when writing, only in a routine). Staff
  Paper: K presses Save PDF. Groove Pads: after a click on a pad, Space changes that pad and doesn't stop the beat. Rhythm Reading by microphone, on speakers: the click may count as notes. All read in the code, not tried.
- **Next step:** review and land it (`app`). WebKit couldn't run in the cloud: the release checks cover it. The guides stay in English until Search Console shows which are found ([E37](docs/human-tasks.md#e37), decided).

## Latest — Room on the practice pages, and a refund during a bank's inquiry (`claude/practice-page-lighter`, 31 December)

## Latest — Community rules (`private/community-rules`, 31 December)

`firestore.rules` for posts and comments, with their tests (`npm run test:rules`, 62 pass). Part **rules** only: the app already says why a write was refused (`services/community/public-write.ts`).
Going back is the rules alone, to the version before it. **Next:** land it.

## Latest — A routine made offline keeps its steps (`claude/offline-routine-steps`, 31 December)

Signed in with no connection, someone makes a routine and adds steps: when the connection came back the routine could arrive without them, unsaid. The steps were sent before the routine itself had reached the account, which answered
"no longer available", and that was taken as final. Now they stay on the device and go again once the routine is there (`services/practice/routines/routine-edits.ts`); a routine really deleted elsewhere still drops its waiting edit.
Shown against the Firestore emulator (`npm run test:rules`), where it failed before. Part **app** only; no stored data, rule or limit changes. Found by the bug hunt's tenth pass; the rest of round 10 is on `claude/bug-hunt-round-10`.
**Next:** land it, then round 10.

## Recent

- 1 Jan — Presses lost after the page moved are the tests' (a finger's press: 3 of 333 during a glide, none 4 ms after a jump), so the app is left alone and specs share `press()` in `tests/e2e/helpers.ts`. `claude/lost-presses`, nothing to deploy.
- 1 Jan — Live: a build's Continue isn't lost by starting another, a refund is only called refunded once it is, settings changed offline join another device's, and the app's guides name only what the app has (`claude/builds-kept-together`). In the iPhone app the words come with its next build.
- 31 Dec — Live: two lots of small faults (`claude/small-faults-left`, `claude/noticed-small-faults`): about a dozen, then climbed tempos, a routine's mode, a PDF in a new lesson and searches that forgive accents.
- 31 Dec — The sound check no longer takes a metronome in the room for its own chirps and saves a made-up delay (`sound-check/probe.ts`): in doubt it says nothing was heard. Calculated, not tried on a phone: [sound-check-beside-metronome](docs/test-later.md#sound-check-beside-metronome). Values saved before are untouched. `claude/sound-check-steady-beat`, **app**.
- 31 Dec — Scores: a press on a clef or a bar while the music plays counts for what was under the finger as it went down; the page glides to each new line, and the press was lost or went to another bar (`packages/sdk/src/score/sheet-press.ts`). `claude/clef-press-while-playing`, **sandbox,app**. Not tried on a phone: [press-while-playing](docs/test-later.md#press-while-playing).
- 31 Dec — Song Studio: a separated song opened again shows its chords within a second again, not once every part is written. Its parts arrive as it opens, so it listens twice, and the second listen was given the first one's "stopped" (`song-work.ts`, since songs are finished after their page is left). `claude/stems-phone-wait`, **app**.
- 31 Dec — Song Studio's notes: 166 songs a month and 16 a day, not 181 and 18 (`claude/song-limit-166`, **worker**), for the guitar's check in the next notes service (`claude/guitar-check`, not deployed). Goes live before it.
- 31 Dec — The pool's "last of the money" test failed once on GitHub: only the test, which now holds the first build open; the hold itself is one statement and was never at fault (`claude/pool-test-grouped`, nothing to deploy).
- 31 Dec — The launch settings (`LAUNCH_CAP_USD`, `LAUNCH_ENDS`) are gone: free AI is $30 each UTC month (`MONTHLY_CAP_USD`), no limit changed.
- 31 Dec — Our free budget finishes a build whose credits run out, live; at most $125 a month in all, as before. [Rules](docs/plans/ai-and-money/finish-from-free-budget.md), [its switch](docs/rollback.md#finish-free). Left: look at the first one in Admin.
- **Bug hunt, round 11** (31 December, `claude/bug-hunt-round-11`): what round 10 left, and a check of our own fixes; parts sandbox, app.
- 31 Dec — Bug hunt, round 10, live: about 28 faults, and the three privacy corrections (deleting an account takes the sender off feedback sent for credits; if the Worker goes back, so must the app). [The plan](docs/plans/code/bug-hunt-2026-12-30.md#round-10-the-full-broad-pass).
- 31 Dec — A routine made offline keeps its steps (`services/kept-edits/kept-edits.ts` since round 10), part app; and the Community rules for posts and comments, part rules. Both live.
- 30 Dec — Dropbox in My files for staff on the website, live (`5869e739`), then for everyone (below). [How to undo](docs/rollback.md#dropbox-off): keep its secret, and no Worker from before `22971268`.
- 29 Dec — Google Drive in My files, built and first landed switched off, migration `0026` (`claude/drive-key-at-google`); live for everyone since. [Plan](docs/plans/product/my-files-sync.md#automatic-and-no-folder-to-pick).
- 31 Dec — Practice pages start lighter, and a payment refunded during a bank's inquiry no longer comes back as credit too (`claude/practice-page-lighter`), live. The My files chooser is in `files/opening/pick-dialog.tsx`, loaded once the page is quiet; no limit was raised.

## Latest — Dropbox in My files for everyone on the website (`claude/dropbox-for-everyone`, 31 December)

- **Bryan's yes:** "Have it go live for everyone", by voice, passed on by the main chat, after trying the real Dropbox ("It works").
- **What changes:** `CLOUD_SYNC_DROPBOX_EVERYONE = "true"`, and a visitor's card offers "Google Drive or Dropbox" (`FOR_EVERY_ACCOUNT`). The "Your data" guide says it for both, in every
  language. The privacy text was live already and is untouched. The iPhone app stays off.
- **Admin › Home** shows how many Dropbox accounts are connected, only the number, and warns from 35 people on and at 50.
- **Enable additional users** is on at Dropbox since 31 December ([A35](docs/human-tasks.md#a35-everyone)): 1 of 500 users then. Before that only the app's owner could connect.

Parts **worker, app**, no migration. Back to staff only: [rollback](docs/rollback.md#dropbox-off). An empty folder from before the empty-folder fix, such as Bryan's "Gigs", still can't be removed in My files.

- 31 Dec — Practice pages start lighter (the My files chooser and export code load later), and a payment refunded during a bank's inquiry no longer comes back as credit too. Parts sandbox, worker, app, live (`97d99260`). `claude/practice-page-lighter`.
- 31 Dec — Bug hunt, round 9, seven small faults, live (`ebdd64c6`); go back all together, the app first, to `17071b4e`. A routine's recap keeps every mode's score; practice from before signing in is found after it. [Plan](docs/plans/code/bug-hunt-2026-12-30.md#round-9-the-light-pass).

## Latest — Song Studio: a model for each part (`claude/dettato-notes`, 31 December)

On a separated song, Tsumugi writes the keys, the tune and the bass, Dettato the guitar, MuScriptor the voice and the drums; what fails, MuScriptor writes. Bryan's go-ahead to put it live, the paid
service included: 31 December, about noon; his "Go on" to about 7 cents a full song, 200 songs a month and 20 a day, the same morning. The drums are MuScriptor's by our tests (one line of `AUTO` goes back).
[Plan, licences, cost](docs/plans/songs-and-scores/song-studio-transcription.md#release-a-model-for-each-part). **These notes stay free** (Dettato's author's condition).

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

- 31 Dec — Bug hunt, round 9, seven small faults, live (`ebdd64c6`): a routine keeps every mode's score. Next: a full broad pass; the hunt ends when one finds nothing new. [Plan](docs/plans/code/bug-hunt-2026-12-30.md#round-9-the-light-pass).
- 31 Dec — Bug hunt, round 8, 29 findings, live (`17071b4e`), with a lighter home page. If a recording is missing after leaving Song Studio, look at `sandbox/media/recording/keep-recording.ts`. For Bryan: [hunt-round-8](docs/test-later.md#hunt-round-8). [Plan](docs/plans/code/bug-hunt-2026-12-30.md#round-8).
- 31 Dec — Bug hunt, round 7, about 25 fixes, live (`68553726`). If the layout is wrong on a sideways phone or tablet, look at the `(max-width: 1020px) and (max-height: 500px)` queries. [Plan](docs/plans/code/bug-hunt-2026-12-30.md#round-7).
- 31 Dec — Bug hunt, round 6, 56 fixes, live (`95c8159a`). If a tool's saved settings seem not to stick, look at `load` in `packages/sdk/src/saving/save.ts`. [Plan](docs/plans/code/bug-hunt-2026-12-30.md#round-6).
- 31 Dec — Live lessons (`claude/live-lesson-camera-stays-off`): a reload keeps the microphone and camera off when they were (not known: both off), and after Leave the lesson opens at the sound check. `apps/web/src/live/this-tab.ts`. App only; live when its rollback row says so.
- 31 Dec — Bug hunt, round 5, about 180 fixes, live (`2a3448c4`); go back all together, the app first. If the page tips' "?" stays away, look at `app/frame/PageTip.tsx`. [Plan](docs/plans/code/bug-hunt-2026-12-30.md#round-5).
- 30 Dec — iOS 1.0.2 (45) is in TestFlight (`claude/ios-build-45-c600b2`, from `8182f004`), not submitted for App Review; the first with the My files tab. iPhone sync stays off. [Log](docs/log/releases/2026-12-30-ios-build-45.md). Next: Bryan tries it on his phone ([C22](docs/test-later.md#c22)).
- 30 Dec — The home page is lighter: Firebase's core loads only when something needs it (`claude/firebase-core-later`), live (`64c9531d`). 217.3 KiB of JavaScript, against 224.6. Known, on old code too: `tests/live` `template-admin` and `tool-memory` fail in Chromium. Next: Bryan signs in for real on a computer and an iPhone and reloads; undo this if signing in fails.
- 30 Dec — My files: Dropbox, and the iPhone app's syncing, live switched off (`22971268`), tried with pretend services only. App Review has to be told ([plan](docs/plans/product/my-files-sync.md#privacy-and-store-rules)). Next: Dropbox for staff (Latest); for the iPhone a TestFlight build and [iphone-sync](docs/test-later.md#iphone-sync).
- 30 Dec — A signed-out visitor downloads none of Firebase until the first tap, or until Analytics starts (`claude/firebase-core-later`, with `claude/feedback-link-apart`): the home page is 217.3 KiB with the My files branches, limit 225. Tried in Chromium and WebKit against the emulators. Next: land with `app`, then one real Google sign-in on the live site.
- **29 Dec, first visits:** a practice tool plays in about 2 s on a slowed phone, not 5.6 (3.7–4.2 as in Safari). The page starts the tool, then the app
  takes the running frame over; [numbers and what is left](docs/plans/code/performance-next.md). Next: Bryan's [first-visit](docs/test-later.md#first-visit).
- 30 Dec — **Play after Stop is heard in Chrome again** (`claude/score-player-first-sound`, parts **sandbox,app**). A Stop pressed while a click sounded, then a wait of more than 2.5 s, left the whole next Play silent: Chrome 159 drops a planned volume change when the sound ends before it is due. Fixed in the one place every sound but drones passes (`createStopGate`, `sound/sound.ts`). `play-after-stop.spec.ts` listens in real sound; its @release test runs in three browsers at every release. Also: Score Player's Stop test listens from the press, and three microphone specs say why they are Chromium only. Left, as before: Play within 0.3 s of Stop lets old notes ring on ([follow-ups](docs/plans/follow-ups.md#sound)). Undo by reverting this branch's merge.
- 30 Dec — "Skip to the tool" works in Firefox (`claude/skip-link-firefox`, part **app**). Firefox won't move the focus into a tool's frame while a key is being handled, so the link did nothing there, on every tool's page tried; the focus now moves just after the press. Test in `hands-free.spec.ts`. Next: land it.
- 30 Dec — The clock no longer doubles or drops a beat after a quick stop and start (`claude/no-missing-first-beats`, parts **sandbox,app**). Stop now drops the ticks Tone hasn't handed out yet (`dropWaitingTicks` in `packages/sdk/src/timing/clock.ts`). The doubled beat was seen in a real browser only with Stop 9 to 54 ms after Repeat (24 of 300 runs on the old clock), never with presses a person makes; it failed the tempo switch test in two releases. The missing beat was seen only in simulation. **The change to undo if** beats go missing at the start of a take, or Stop reacts late. Tests on the real Tone: `clock-real-tone.test.ts`.
- 30 Dec — Four browser tests no longer fail on a busy Mac (`claude/steadier-under-load`, tests and docs only). It was the tests' own timing each time, not the tools (three saved traces, and slowed runs for the video markers): two clicks landed beside the button and are now pressed by key, the rhythm test measures both marks in one go, and the tuner's hold runs on the test's clock. Next: land with `none`.
- 30 Dec — Song Studio: a transcriber for each separated part beats today's way, measured only ([README](tests/bench/specialists/README.md)), `claude/split-transcribers-experiment-a77818`. Next: Bryan's pick on [E31.4](docs/human-tasks.md#e31).
- 30 Dec — The SDK's files are in folders (`packages/sdk/src`: `sound/`, `timing/`, `music/`, `chords/`, `theory/`, `score/`, `recordings/`, `saving/`; `input/` as it was), on `claude/group-sdk`, parts **sandbox,app**; moves only ([plan](docs/plans/code/folder-grouping.md)). Next: land it; then services, library and `tests/e2e`.
- 30 Dec — The generator's files are in folders (`packages/generator/src`: `prompt/`, `checks/`, `models/`, `assistants/`), on `claude/group-generator`, parts **worker,app**; moves only ([plan](docs/plans/code/folder-grouping.md)). Next: land it; then the SDK, services, library and `tests/e2e`.
- 30 Dec — Song Studio: marking one bar after tapping moves only the bar lines (`claude/marked-bar-keeps-tempo`, parts **sandbox,app**). Before, it could turn 96 beats a minute into 144, or 4/4 into 2/4, depending on the beat marked. Unit tests in 4/4, 3/4 and 6/8; the browser test checks the tempo right after the mark. Next: land.
- 30 Dec — My files: "Open in <its tool>" on a file: Song Studio, Tab Riff Trainer, Score Player, Play It as Written (`files/opening/open-in.ts`), and Drive's list comes sooner, on `claude/open-in-its-tool`. Next: land it.
- 30 Dec — The template admin live test brought up to date (`claude/template-admin-live-test`, tests only, on `claude/live-tests-up-to-date`): a signed-out visitor's open page reads the hidden templates again every five minutes, so the test moves that page's clock on. Passed three times in Chromium. Next: land with `none`.
- 30 Dec — Three live tests brought up to date (`claude/live-tests-up-to-date`, tests only): recording a lesson checks again a piece every 4 seconds and a video that plays with sound, unchecked since 18 December; the kept score ends on Score Player's opening page; signing in waits for the restart after signing out. Passed three times each on the Mac. Next: land with `none`.
- 30 Dec — Releases also run the feedback form's 7 tests (with the hosted Song Studio tests, `scripts/checks/browser/e2e-hosted.mjs`) and three more first-visit tests, `claude/release-runs-feedback-tests`. Next: land it (`none`).
- 30 Dec — Every release that runs `song-studio.spec.ts` also runs the hosted Song Studio tests it used to skip (`scripts/checks/browser/e2e-hosted.mjs`), `claude/release-runs-hosted-tests`. Next: land it (`none`).
- 30 Dec — My files: "Open in <its tool>" on a file (`files/opening/open-in.ts`), Drive's list sooner, how far an upload is, and the offer to connect Drive after a download (`claude/offer-drive-on-save`). The last two stay off until [Bryan's try](docs/human-tasks.md#a34-new-try).
- 29 Dec — The Worker keeps only plain values between requests, never a promise (Cloudflare error 1101, about 1 request in 15), `claude/worker-stuck-promise`. Next: once live, probe `/free/offer` again and count the 1101s.
- **29 Dec, cloud first** (Bryan): new work that can safely run in the cloud goes there; the rule is in AGENTS.md and
  [cloud-sessions.md](docs/cloud-sessions.md). It needs `main` pushed to GitHub regularly, which only Bryan does.
- **29 Dec, cloud sessions:** the `Music Lab` environment is saved on claude.ai and its first test passed (checks in
  1 min 23 s). The `git push` rule moved from the repository to the Mac's own settings (`~/.claude` and `~/.claude-t3`), so
  cloud chats can push their own `claude/...` branch; it works there once Bryan pushes `main`. The landing tests are skipped
  on Linux. The four tests that failed in GitHub's own checks (three in `scripts/cloud/cloud.test.ts`, one in
  `land-merge.test.ts`) are fixed, so a red Checks run there now means a real fault.
- 29 Dec — The AI is told which text to follow, live (`5a769190`). Next: [what to watch](docs/features/app/ai-material-rule.md); no real AI call was made.
- 29 Dec — A quiet gear for how tools are built, live (`b141df5a`). Syncing its choices needs a higher limit in `firestore.rules`, with Bryan's yes.
- 29 Dec — Open a song goes straight to the files in Safari, and in automated Firefox, live (`5e79daec`, `c8987a37`). Next: Bryan's [open-song](docs/test-later.md#open-song).
- 29 Dec — Cheaper AI calls: no model pick before a change, live (`8736795a`); `lean-v2` built, off. Next: Bryan's [quick-change](docs/test-later.md#quick-change). No more paid builds unless he asks.
- 29 Dec — Every push is [checked](docs/push-check.md) before it is public, on main (`a21a3a65`). Next: watch the first cloud push.
- 29 Dec — The Worker's `app.ts` split by area, live (`84a4d518`): routes in `routes/`, the AI runs in `run-engine.ts`, tests in `app-<area>.test.ts`. Left: B4 of the [refactor plan](docs/plans/code/refactor-plan.md), the upload size and start-up time.
- 29 Dec — A pushed `claude/` branch gets its [browser tests on GitHub](docs/proposals/operations/branch-tests-on-github.md); Song Studio, the Looper and clapping stay on the Mac. On main (`68acee1a`, `efb6c2ba`). Nothing left.
- 29 Dec — The site's security policy is enforced, live (`79789e13`). Next, if not done: `scripts/heavy.sh npx tsx scripts/checks/csp-sweep.ts`, then Bryan signs out and in, and writes down a song.
- 29 Dec — Your tools shows the picture Community shows, live (`31988279`). Keep `scratch/community-redraw/` for Put back. Next: a look at Your tools signed in as Bryan.
- 29 Dec — Keyboard Shapes: every chord can be built on the computer keys, live (`ae968cbd`). Nothing left.
- 29 Dec — [One retry](docs/retries.md) for every service call, and a song is never sent to be separated twice, live (`ac4be74a`). Next: Bryan's [try-again](docs/test-later.md#try-again).
- 29 Dec — Landing: docs-only branches go beside a release (`88528cf7`), and a release waits for room for its browsers (`5f410e9d`, `df188e0a`). On main. Next: watch `land.jsonl` for `"route":"docs"`.
- 29 Dec — The phone items from the iPhone review, E12, live (`7a5034a1`, [log](docs/log/website/2026-12-29-phone-nine-items.md)). Next: Bryan's [C32](docs/test-later.md#c32).
- 29 Dec — Docs: one [archive](docs/archive/README.md), one [test-later list](docs/test-later.md), and Admin › Docs says how old its docs are, live (`851fd425`, `bd405f05`). Next: Bryan's "Start here" and [docs-date](docs/test-later.md#docs-date).
- 29 Dec — [The modern web in 2027](docs/proposals/website-and-phone/modern-web-2027.md), researched; nothing built. Next: Bryan picks ideas when a focus slot is free.
- 29 Dec — `npm run who` shows each Claude account the other's work, on main (`bd405f05`). T3's chats show as T3's only when they start in their worktree.
- 29 Dec — Looper: AirPods, count-in and speaker overdubs, live (`3a709363`), passed on Bryan's phone; [bleed research](docs/proposals/tools/looper-bleed.md) on main. Open fault: if the sound pauses while the app answers Play, the click stays apart from the loop until Stop. Next: run the bench's `phone.mjs` on Bryan's silent overdub ([C30](docs/test-later.md#c30)).
- 29 Dec — Presses lost in Safari, fixed in every tool, live (`2be6b57d`). Next: Bryan's [held-stop](docs/test-later.md#held-stop), then the rule in the AI builder's prompt (steps 1 to 3 of the archived entry).
- 29 Dec — New tools get an engraving like the template cards, live (`677d3880`). Not seen live: [tool-engravings](docs/test-later.md#tool-engravings). Redrawing published tools needs Bryan's OK.
- 29 Dec — Security and account fixes, live (`643d245a`). Next: [Bryan's steps](docs/human-tasks.md#e2-live). Open: the notes service drops its answer when a download breaks off.
- 29 Dec — "Your audio" retired, live (`b223a25c`): `/audio` goes to My files. Nothing left.
- 29 Dec — Everything for this project stays inside its folder, on main (`5ea481aa`, `526d1590`). Next: when every branch has it, `rm ~/Developer/pl-release-main` (a shortcut), then `pnpm install` in the main checkout.
- 29 Dec — Bug hunt of 25 December live (`f7e1e338`): about 65 fixes, Looper v13, Chord Play-Along v15 ([report](docs/plans/code/bug-hunt-2026-12-25.md)). Nothing tried on a phone, by ear or on a real call. Next: Bryan's [C28](docs/human-tasks.md#c28) and E33. Known: `song-studio.spec.ts:534` can lose a checkbox click, on old code too.
- 29 Dec — Sheet music, first wave of the Aria plan, landed (`9f2e33c0`): Score Player v12, Song Studio v6 ([what was built](docs/plans/songs-and-scores/aria-sheet-music.md#built-first-wave)). Nobody has listened. Next: Bryan's [C29](docs/human-tasks.md#c29), then A17 by itself. A count-in before a pickup still counts whole bars, then the pickup.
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

Older entries, of work that is live or put down elsewhere: [docs/archive/records/handoff-entries-2026-12-30.md](docs/archive/records/handoff-entries-2026-12-30.md).
