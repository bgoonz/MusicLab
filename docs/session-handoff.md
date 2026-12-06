# Session handoff

The shared notebook for Claude sessions working on Practice Lab, across accounts and machines. Several
sessions may work at once, in the same folder or on different computers, and none of them can see the
others' conversations. This file is how they know where things stand.

**Read it first. Update it last.** Setting up a computer is in [handoff.md](handoff.md); how the code fits
together is in [code-architecture](code-architecture/README.md). The [docs index](README.md) says which
other file to open. This file, the setup guide, and the [roadmap](roadmap.md) stay separate: this one
changes every session, the roadmap keeps phase status, and setup is only how to get a machine running.

## How to use this file

1. **When you start:** read this file, then `git fetch`, `git status -sb` and `git log --oneline -15`.
   Compare them with **Current state** below; commits newer than the last log entry are someone else's
   work you haven't been told about. Check **In flight** before touching any file listed there.
2. **Before you edit:** add a line to **In flight** with your session's label (account or machine, e.g.
   "Bryan / Mac, desktop app") and the files or areas you're changing. Commit that line on its own if
   another session is active, so it sees it.
3. **While you work:** follow **Working rules**. If you find something another session should know (a
   broken test, a gotcha, a decision), add it to **Decisions and gotchas** right away rather than at the end.
4. **When you stop:** remove your **In flight** line, update **Current state** and **Open tasks**, and add a
   dated entry at the top of the **Log**: what changed, the commits, what's deployed, what you didn't
   verify. Commit this file with your last commit (staged by name).

Keep it short: replace stale lines instead of adding to them, and trim log entries older than two weeks
(git history keeps them). Never put secrets, keys, account emails or personal data here.

## Current state

- **Vibrato and Range Coach v3** (live 6 December 20:42 UTC: app `96c4fa3`, Worker `6b039d4f-5613-48c6-951d-875b80120cf0`; rollback: app `d5a60e5`, Worker `b7595278-3068-4cf8-bd50-6619879e30b5`; not yet sung into a real microphone): a guided round. Choose even vibrato or straight tone, Play my note (piano; mic readings ignored while it sounds), sing it back on "ah" until a bar fills (3 s), then plain-word meters (speed slow/even/fast, width narrow/even/wide, steadiness, on the note flat/on it/sharp), a tip, and Next note a half step up (turning at the top of the range). A too-short try or a wrong note is named, not scored. Find my range is two steps (slide down, slide up) and starts notes a third of the way up. Play my note, the note (− / +), Find my range and the goal sit at the top; voice, hold time, note names and an optional drone while singing (headphones) are under a closed Advanced, as in the friction pass. v3 on top of the friction pass's v2. Page copy in `seo.ts`/`search-details.ts`, `template-images.ts` updated; its e2e is in `friction-intonation.spec.ts` (stubs `lab.mic.start` so the fake mic's A4 stays out).
- **Friction pass over the templates (live 6 December ~20:35 UTC, app `d5a60e5`; rollback: app `d1ac8e6`):** 33 templates from `docs/plans/friction-review.md` section 6: Start/Play at the top that becomes Stop, extra settings in a closed `<details class="lab-card" id="advanced">`, labelled selects, defaults matching each tool's "Try this", quizzes wait for Next after a wrong answer, Score Player sample score, one set of loop controls in Video Loop Practice, no sideways scroll at 390px. Tab Riff Trainer v4 re-applies Start-at-top and one Start/Stop on top of v3's editor. `sandbox/MicTiming.tsx`: the mic-timing line waits until the tool opens the mic. `RETIRED_KEYS` maps YouTube Practice's `video` to `link`. Specs `tests/e2e/friction-*.spec.ts` replace the old template tests. Live checks: Polyrhythm opens on "The low voice" with no console errors; Score Player shows "Try a sample score". Not checked: real mic, audio, MIDI, dark theme, real video sites. Default changes returning users may notice: Polyrhythm `play: "none"` saved without `listenFirst` opens on the low voice; Intonation Drone's long-tone timer starts off.
- **Change log links** (`8591417`, live in app `d5a60e5`, 6 December 20:34 UTC, with that release's other work; its rollback row notes it): admin → Change log entries link to the one page a commit changed (from `git log --name-only`; `pageOf`/`linkFor` in `admin/change-log.ts`), or to a `Link: /path` line in the commit body. 6 of the last 40 site commits link; the rest touch several areas or shared code.
- **Tab import and Tab Riff Trainer v3** (live 6 December ~20:10 UTC, from `main` `d1ac8e6`): app `d1ac8e6`, sandbox `e2d2471f`, Worker `b7595278-3068-4cf8-bd50-6619879e30b5` (rollback: sandbox `9a47ee1a`, app `8f63deb`, Worker `7c88ee0f-5860-4c2a-8bcd-287d7f9775b2`; no migrations). The passage picker imports Guitar Pro (GP3/4/5, GPX, GP7/8, `.gtp`, through `@coderline/alphatab/core`, its own chunk loaded only for a GP file) and text tab (`.txt`/`.tab`, or Paste tab); excerpt frets add vibrato, dead notes (`mute`), palm mutes and harmonics. `<lab-tab>` wraps into numbered lines (`bars-per-line`, `numbers="false"`), with `loop()`, `cursor()`, `pick` and the letters v x m n. Tab Riff Trainer v3: Practice/Edit modes, a tab editor (fret keys and keypad, technique letters and buttons, add/remove bars, grid, instrument, undo, Edit as text), My riffs saved with the tool, tap a bar to loop it, bars per line, speed trainer, click and count-in switches, four sounds, five new practice riffs. The app build is current `main`, so it also carries the merged duplicate templates (`399e277`). Live check: `/templates/tab-riff-trainer` imports `riff.gp5` (parts Lead Guitar and Bass, "From your score", bends, H/P, slide, vibrato, P.M., x, <12>) with no console errors. Not checked by ear, on a real phone, or with real Guitar Pro or web tab files. Not pushed. Not read: Power Tab `.ptb`, TuxGuitar `.tg` (no maintained JS reader).

- **Duplicate templates merged (live 6 December ~19:42 UTC, app `ec5db90`; rollback: app `90b6697`):** seven templates folded into the tool they repeated, each survivor with one Start, a few settings and a closed `#advanced` section: Tuner Long Tones → Chromatic Tuner (hold timer), Note Reading Race → Note Reader (Race mode, mic answers), Pitch Match → Sing-Back ("One note" mode, now the default), Chart Play-Along → Chord Play-Along (one box for chords or a chart, played by `lab.band`), Silent Bar Drift → Gap Click Ramp ("Tap the beat" pad, drift chart), Media Speed Trainer → Transcribe Helper (speed trainer), YouTube Practice → Video Loop Practice. Old `/practice/…` and `/templates/…` addresses 301 to the survivor (`firebase.json`). Saved routines naming a retired file open the survivor through `currentTemplate`/`templateManifest` and `drillSettings` (`RETIRED_TEMPLATES`, `RETIRED_PRESETS`, `RETIRED_KEYS` in `library/templates.ts`). New specs `tests/e2e/merge-*.spec.ts`. Live checks: redirects answer 301 to the right page; Gap Click Ramp and Chord Play-Along load. Not checked: real microphone or audio, dark theme, phones beyond the agents' 390px screenshots.
- **Publish preview** (live in app `8f63deb`, 6 December 19:50 UTC = `ec5db90` plus this; the later merge `399e277` is not live yet): on Community → Publish a tool, picking one of your tools shows it running below Publish to community (`publish-preview`, the version that would be published, with its own storage key `publish-preview:<toolId>` so trying it leaves saved progress alone).
- **SDK wave 1** (live 6 December ~19:30 UTC, from `07a2013` = merge `e32d887` + rollback row): app `07a2013`, sandbox `9a47ee1a`, Worker `7c88ee0f-5860-4c2a-8bcd-287d7f9775b2` (no migrations; the Worker now has the current `REFERENCE.md`, which closes open task 23's builder gap). `<lab-tab>` bends, slides, hammer-ons and pull-offs; `lab.excerpt` frets, fingers, tuning, capo and `toTab()`, Tab Riff Trainer v2; effects (EQ, reverb, delay, drive) on parts and the band; Vocal Warm-Ups in Your Range (`/practice/vocal-warm-ups-in-your-range`). The app build is current `main`, so it also carries the back arrow, the modals release and the announcement button. Live checks: both practice pages load with no console errors; importing `tab.musicxml` bars 1–2 on `/templates/tab-riff-trainer` gives "From your score" with the file's frets, H, P, "full" and a slide. Not checked by ear or on a phone. Not pushed.
- **Live now (6 December, 19:20 UTC): app `98b74c7`** = live `a8be41b` plus only the smaller Community picture (a local, unpushed build commit; the same change is on `main` as `2ebc28d`). Commits on `main` after `a8be41b` (modal/popover refactor `e92390f`, template merges, etc.) are **not** live yet; the next app deploy from `main` carries them and the picture together. Community intro picture is now a 240px thumbnail beside the heading (160px on phones).
- **Modals and pop-ups close on a click outside** (`e92390f`, **live 6 December 19:17 UTC in app `ce9288b`**; Worker and sandbox unchanged; rollback: app `a8be41b`): `app/Modal.tsx` (native `<dialog>` opened with `showModal()` while mounted; a press that starts and ends on the backdrop, or Escape, calls `onClose`) and `app/Popover.tsx` (`<Popover open onDismiss>` and `useDismiss`: a press outside, focus moving into a tool's iframe, or Escape). Every dialog uses Modal (confirm, paid limit, OpenRouter key, sign-in card, add to calendar, tuner, YouTube player); every pop-up uses Popover (account menu, which never closed on an outside click before, AI Options, model guide, page tip, Share, calendar menus). `app/dialog-backdrop.ts` is gone. The key dialog and sign-in card are native dialogs now (`.modal::backdrop` in `KeySettings.module.css`). New pop-ups and dialogs should use these two. e2e: everything touched passes; failures seen are the known calendar ones, `templates.spec.ts:32`, and flaky `settings.spec.ts:5` (fails about one run in two, page closed mid-evaluate).
- **Site banners (app `a8be41b`, live 6 December 19:03 UTC):** both banners use `app/SiteBanner.tsx` (icon, text clamped to one line, two on phones, More only when it overflows, an action button, a close ×). They start from the copy the browser saw last (`practice-lab:banner:*`), ignore Firestore's cache-only "missing" answer and read errors, and `prerender-snapshots.ts` leaves `[data-site-banner]` out of the HTML, so a reload no longer flashes them away. That release also carried what was on `main`: `7e5241c`, `572c927`, `7850e8c` and the back arrow `85fbfed`. The promotion is still off: `announcements/promotion` doesn't exist until an admin presses Show banner.
- **Community intro picture removed** (`f89368f`, live 6 December 20:54 UTC in app `9a9b9d2`; rollback: app `0b1de22`): the heading with the lede under it on the left, Publish one of your tools on the right (stacked on phones). `/social/community.jpg` stays as the page's share image. The bullet below is history.
- **Community intro** (`996919d`, **live 6 December 19:28 UTC in app `98d2d43`**, built from current `main` on top of live `07a2013`; rollback: app `07a2013`): the heading on the left; on the right the two-colour print sits on top of the lede, both the same width (`.intro-aside`, up to 460px); on phones they stack under the heading at full width. Replaces the full-width picture (`7850e8c`) and the 240px thumbnail (`2ebc28d`, live in `98b74c7`).
- **Back arrow** (`85fbfed`, committed on `main`, not deployed or pushed: **the owner decided it ships with the SDK wave 1 release**, which deploys from current `main`; that session's rollback row covers it, and the back-arrow row in rollback.md names `6f327cf` as the app to roll back to): `app/PageBack.tsx` puts a round ← at the top-left of every page, across from Share and ?, after an in-app navigation (`location.key !== "default"`); it calls `navigate(-1)`. It's positioned against `.app-main`; the friction-fixes session's uncommitted `.page-area` wrapper in `App.tsx` also works with it (checked in the dev server).
- **Feedback rewards (live 6 December ~18:55 UTC: app `6f327cf`, Worker `afcf5f0b-4423-4118-b439-2725a3b0b78c`, D1 `0013` applied, Firestore rules released):** promotion banner (Firestore `announcements/promotion`) linking to `/feedback?reward`; signed-in feedback kept in D1 `reward_feedback` (migration `0013`); Admin → Feedback rewards lists it, opens each message, and awards credits (a ledger `grant`, ref `feedback:<id>`, once per message) spent on paid AI (`OPENROUTER_PAID_KEY`). The paid-limit report now uses the same form. See [credits.md](features/credits.md#feedback-rewards-6-december-2026).
- **Shorter sidebar, beta features, no AI ribbon** (app `8cce5f9`, live 6 December 18:34 UTC; code `9d305b1` + `8cce5f9`): the sidebar is Library, Community, Templates. Lessons, Live lessons, YouTube library and Calendar are off by default and appear under More only when turned on in Settings → Beta features (new setting `betaFeatures`; More is hidden while none is on). The pages still open from a direct link. The bottom-right "I hate AI" ribbon is gone; No AI stays in Settings → AI. Worker and sandbox unchanged (the Worker's page-help copy of the sidebar in `guide.ts` updates on its next deploy). e2e `openFromSidebar` turns a beta page on before clicking it. Pre-existing e2e failures on `main` (not from this change): the four calendar tests on a Saturday, `media.spec.ts:150/339`, `takes.spec.ts:118`, `templates.spec.ts:32`.
- **Chord Progression Ear Trainer v4** (`387c793`, live 6 December 16:36 UTC): Stop pauses the loop and becomes Resume, which carries on from the same bar. App `387c793`, Worker `1f8ec017-7917-45d4-baee-31c4d09dfcb5`; sandbox unchanged (`66bbd26d`). Browser test covers it; not tried by ear on the live site.
- **Live now (6 December, 16:15 UTC): all of `main` as of `e0619a8`.** App `e0619a8`, sandbox `64b5c7f0`, Worker `6dc2c8a6-3b29-4b6b-8594-dd954002b91a`. That includes Looper Pedal v3 (`c587d9d`), Check my chord until Stop and Song Chord Map (`cafeef4`), and everything before. `main` is pushed. Older lines below record earlier releases.
- **Looper Pedal v3** (`c587d9d`): one big pedal (Record → Finish loop → Overdub → Finish overdub, Cancel while waiting) with a ring for where the loop is. Two ways to loop: with a click (tempo, Tap, 1/2/4/8 bars, count-in) or Free, where `lab.looper.record({ at: "sound" })` waits for the musician to play (status `waiting`, `recording.sound: true`; gives up after 30 s) and keeps the 30 ms before the first note. Keys: Space, Enter, Z, Shift+Z, 1–8 mute, C click, T tap. Input settings are folded under Input. Live page checked; a real microphone was not tried.
- **Open tuner styling:** live in Firebase Hosting `b702894` (6 December, 15:24 UTC). Shared ToolFrame launcher uses the app's outlined button, tuning icon, 44px target and inset toolbar. Live dialog open/close verified. Worker and sandbox unchanged.

- **Metronome templates:** Offbeat Click Ladder (`/practice/offbeat-click-metronome`), Metric Modulation Metronome (`/practice/metric-modulation-metronome`), and Tempo Switch Practice (`/practice/tempo-switch-practice`) are live in Hosting `deb7e06`. The builder includes the new examples in Worker `d83cb862-636f-4a3a-bd50-1b42b8794bed`. The templates use the current SDK and sandbox.
- **Polyrhythm Trainer:** template v2 is live in Hosting release `3235b33`. After a voice or input change, focus moves to the pad, and F/J work for a single selected voice. Existing saved copies keep their old code until someone updates them.
- **Chromatic tuner:** live in `f765686` (sandbox and hosting). Page `/practice/chromatic-tuner`. Tools that hear an instrument have Open tuner, a popup that closes when you click outside. Shows whole cents, as hardware tuners do (template v2); low notes in noise no longer read sharp.
- **Practice randomizer:** live in hosting `702925c` and the sandbox deploy from that commit. `lab.randomizer` rolls a progression, a one-bar rhythm and a lick. `/practice/random-chord-progression` returned 200. The roll was not tried in a browser on the live site.
- **FSRS spaced repetition:** live in hosting `71ed4b8` (FSRS code in `fc54af7`) and the sandbox deploy from `fc54af7` (preview `67f83208.practice-lab-sandbox.pages.dev`). `lab.review`'s schedule replays history through FSRS-7 (`ts-fsrs` 6, in `packages/sdk/src/spaced.ts`) instead of fixed Leitner boxes; boxes 1–5 now mean how long an item waits (≤2 days, ≤week, ≤month, longer). Tools get `lab.spaced`. The Spaced-Repetition Quiz is template v2 and carries old `[box, dueDay]` saves over. Checked live: a new card answered right said "Box 3: back in 5 days".
- **Notes from recordings (Basic Pitch):** commit `d375494`. The app runs Spotify's Basic Pitch (TensorFlow.js, one lazy ~1 MB chunk, model at `/models/basic-pitch/`) on audio it holds and gives tools only notes: `lab.takes.transcribe`, `lab.looper.transcribe`; `lab.theory.chordsIn` names chords; the Looper Pedal (v2) has Show the notes. `lab.media.transcribe` (commit `9cc40d0`) hears the musician's own file, the looped passage by default; Transcribe by Ear (v3) has Guess the notes. The model runs in a Web Worker (`transcribe-worker.ts`, commit `1a224a5`) so the page never freezes. **From the microphone:** `lab.takes.listen({ seconds })` (0.5–10 s, needs a press, keeps no take or audio; the recording sign says "Listening (not kept)") in `890146d`; Chord-Change Minute v2 has Check my chord under each shape. Live in sandbox `b41be5c5` and app `890146d`. Nobody has strummed a real chord into it yet. Rollback: [plans/rollback.md](plans/rollback.md).
- **Scores that play (`<lab-sheet>`):** live in hosting `6ace3a6` (code `562e0c2`) and the sandbox deploy from `6ace3a6` (preview `fac8e20c.practice-lab-sandbox.pages.dev`). The SDK element `<lab-sheet controls picker wait>` draws a musician's MusicXML with OpenSheetMusicDisplay (lazy chunk, ~1.4 MB, from the sandbox origin; stubbed out of exported tool files) and plays it through `lab.sound` with a cursor: bar range, loop, speed 25–200%, speed trainer, count-in, click, mute parts, `move` events with the notes, and wait mode on MIDI. New template **Score Player** (`/practice/musicxml-score-player`). The lesson Scores section (sandbox `score.html`) uses the same engine with a small built-in synth and scrolls the page to follow the cursor. Plan and what's left: [plans/score-player.md](plans/score-player.md). The .mxl reader moved to `packages/sdk/src/zip.ts`.
- **Lesson scores (OSMD):** live in hosting `2679d3a` and the sandbox deploy from it. A lesson's Scores section takes MusicXML or `.mxl` (five per lesson), kept in IndexedDB on the device only, so not in data export or on other devices. Drawn by OpenSheetMusicDisplay 3.0 on the sandbox's `score.html` (own CSP). A Soundslice-like player built on it is planned in [plans/score-player.md](plans/score-player.md), not started.
- **New practice pages:** Chord Progression Ear Trainer (`/practice/pop-chord-progression-ear-training`) quizzes 49 progressions across pop, rock, jazz, blues, classical, country, Latin, gospel, film, funk, hip-hop and reggae. Live in hosting `6ace3a6`. Scale Ear Trainer v2 adds Locrian, whole tone, both octatonics and hexatonic (`93e5ce9`). The Twelve-Tone Row Matrix is out of the catalog. `/practice/twelve-tone-matrix`, `/templates/twelve-tone-matrix` and its edit page return 301 to `/templates`.
- **Newest template box:** live in hosting `6ace3a6`. The Templates page features the template file added most recently. That is the Score Player.

_Last updated: 6 December 2026, 15:12 UTC._

- **Free AI is capped at $15** for the launch period through 31 December 2026, then **$15 each month**, on its own
  OpenRouter key ("MusicLab", $20/month limit). That monthly cap is the shared pool only. Each account's free
  builds and requests are once and do not come back. Keep `LAUNCH_CAP_USD` through 31 December so December's spend stays
  on one counter. Paid AI runs on `OPENROUTER_PAID_KEY`. ⚠️ the paid key "MusicLabPaidAutoTopUp" has a **$300 total**
  limit (not monthly) and **expires 31 May 2027**; when either runs out, paid AI stops for paying customers. See
  [credits.md](features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).
- **Git:** `main` pushed to `origin` at the handoff commit after `e0619a8` (6 December, ~16:20 UTC). Cursor's Open Music Theory proposal files stay uncommitted in the main folder.
- **Live site** (https://practicelabmusic.com, Firebase Hosting): `/deploy-meta.json` reads **`ab6eb7e`** (6 December, 02:43 UTC), with a `change` field. The reload banner names that change and has Dismiss. Worker and sandbox unchanged by it. Before it Hosting was `fd4320f` (Basic Pitch). Before that it read **`5ca19e8`**
  (6 December, 02:02 UTC). The Twelve-Tone Row Matrix is gone, and the three old addresses redirect to `/templates`. The sitemap does not list the page. The Templates page features the Pop Progression Ear Trainer. The main bundle is `index-C46XyBVh.js`.
  **Worker** version **`6d5ccc58-b300-4809-a388-720b6b3a622f`** from `5ca19e8`. No new D1 migration. **Sandbox** was not redeployed.
  Before this paragraph was rewritten, it recorded Hosting `0e0a5f8` (6 December, 00:45 UTC): a saved video can be attached to a lesson or routine from the YouTube library, and a lesson plays that video on the page. The library chunk was `YouTubeLibraryPage-CPVg5jWL.js`. The main bundle was `index-D3UQ2U2l.js`. Worker was `e350be3`. Sandbox remained the `702925c` deploy (preview `e3ad1e79.practice-lab-sandbox.pages.dev`). Later releases through lesson scores `2679d3a` are in the bullets above and in the log.
  Before it Hosting was **`9d8941b`**
  (6 December, 00:26 UTC). The Templates page features the most recently added template, Random Chord Progression and Rhythm. The main bundle was `index-2ckkFHAd.js`. That release includes the dialog backdrop (`702925c`) and the practice randomizer (`4a0763f`).
  Before it Hosting was **`702925c`**
  (6 December, 00:19 UTC). Confirm, paid-limit, calendar, and YouTube player dialogs close when you click the backdrop. The main bundle was `index-DYeoL-LI.js`. That release includes the practice randomizer (`4a0763f`) and the longer search descriptions (`4e5785c`).
  Before it Hosting was **`4e5785c`**
  (6 December, 00:09 UTC). Public pages have a longer description in their structured data; the short search snippet is unchanged. That release includes the chromatic tuner (`e350be3`). Worker and sandbox stayed `e350be3`.
  Before it Hosting was **`e350be3`**
  (5 December, 23:48 UTC). Chromatic tuner is at `/practice/chromatic-tuner`, and instrument tools have Open tuner. That release includes Admin Advertising (`7fe1fca`), Export all, and the Polyrhythm keyboard fix.
  **Worker** version **`77e35cf1-eb61-4a68-a19f-969ef3569bb3`** from `e350be3`. No new D1 migration.
  **Sandbox** production deploy from `e350be3`, preview `213dd6d2.practice-lab-sandbox.pages.dev`.
  Before it the notes recorded Hosting `d5592f0` (23:42 UTC) for the Advertising section.
  Before it `68be136`: library videos can be attached to a lesson or routine, lesson video plays inline, and dialogs dismiss from the backdrop.
  Before it `0bf9196` (22:49 UTC). Home, About, Guides and Community use their own jpg; Templates uses `template-catalog.jpg`; Terms stays on `home.png`.
  Before it `532173a` (22:46 UTC). Same site as `43f3521`, including the versioned template screenshots and `BingSiteAuth.xml`. Home, Templates, and the Bing file returned 200.
  Before it `43f3521` (22:33 UTC): versioned template images so browsers load the screenshots even with the old artwork cached. The Templates banner shows tool screenshots.
  Before it `d77cb2f` (22:23 UTC) shipped the template screenshot refresh and `BingSiteAuth.xml`
  at https://practicelabmusic.com/BingSiteAuth.xml (HTTP 200, `application/xml`, the file Bing provided).
  Before it `8702001` (21:53 UTC): practice pages no longer show the large illustration; cards and link previews still do.
  Before it `641e2c0` (21:49 UTC), Workshop publishing and version layout, new practice tools, and the keyboard quiz mode.
  Before that `4cd2d3f` (reuse and performance), `56fc47c` (Guides in the footer), and `8c31953`
  (5 December, 20:48 UTC), the two-minute timing drill entry and first-visit improvements. Before that `06538f1`
  (cleanup pass) and `4dade13` (tool pictures). `0f1526b` added the Send feedback fallback to file the GitHub
  issue even when the email does not send. Before it `65f3a8c`
  (20:59 UTC): audio interface input for the looper and takes, and the reworked Looper Pedal (see the
  log). Before it `fa59b15` (20:53 UTC): the fretboard highway, the relay's `roomId`, and the Key Signature Writer and Tab Riff
  Trainer pages (`/practice/key-signature-practice`, `/practice/guitar-tab-riff-trainer`). Before it `5823a1f`, which is the security hardening on top of `e0c6e12` (which added `<lab-tab>` and the `<lab-staff-input>` key-signature mode, `fb6f933`, to `8260f99`). Looper Pedal asks for the microphone and can record from an audio interface,
  MIDI, or a file. That commit also includes the search pictures (`a141bb3`) and the library tools page.
  Checked live: home, About, Guides, a guide, Templates and Community HTML point at their jpg. It also
  includes `05ad109` (feature flags), `afa9d55` (template pictures), `0c61c44` (Options button), `af22f58` (workshop
  layout), `0dd7875` (AI options), `9487fde` (the admin change log starts closed), `3b9bde8` (YouTube stills),
  `46d5c7f` (a tool build can include up to three pasted pictures), `2312287` (exported tools), and
  `3332e55` (calendar menu).
- **Worker** (`practice-lab-free`, Cloudflare): version **`77e35cf1-eb61-4a68-a19f-969ef3569bb3`** from `e350be3` on 5 December. No new D1 migration. Before it `e49a408e` from `0bf9196`. D1 migration **`0012_busy_run.sql`** is applied. A new free request can take the account's slot. Before it `a0a8552b` from `4cd2d3f`, with no
  new D1 migration. Before it `f93f0bbd-7dd5-4116-9cf1-38357edbe057` from `fa59b15` (the TURN relay only for
  the host or guest of an open lesson).
  Before it `92d1cab5` from `5823a1f` (public feedback refuses a message that looks like a key, and leaves private page paths off the issue). No new D1 migration.
  Before it `7ad7b76e` from `0dd7875` (a request can ask for free AI or paid credits; a person's free allowance does not reset),
  `96b96ef6` from `f02237c` (admin chat includes the architecture chapters), `4387eae9` from `46d5c7f`, `6d333b70` from `b0f26df`,
  `b7d91e3b` ($15 caps),
  `71aa8ef4` (visitor trial), `07ec8641` from `b75907e`, and `bb139b6b` from `f82dc53`. D1 migrations applied
  through **`0012_busy_run.sql`**. Firestore rules were released with this
  deploy: a new public profile link has to be an https URL. **`BILLING_LIVE = "true"`**
  with live Stripe keys. New checkout totals include applicable tax. `APP_CHECK = "true"`. Admin chat spends
  `OPENROUTER_PAID_KEY` up to `ADMIN_CHAT_MONTHLY_USD` ($10) a month.
- **Sandbox** (https://practice-lab-sandbox.pages.dev, Cloudflare Pages): deployed 5 December from `702925c` (preview `e3ad1e79.practice-lab-sandbox.pages.dev`), including `lab.randomizer`. Before it `e350be3` (preview `213dd6d2.practice-lab-sandbox.pages.dev`). Before that `4cd2d3f`.
  On 4 December (20:58 UTC) it was deployed from
  `65f3a8c`, preview `17fe4490.practice-lab-sandbox.pages.dev` (`lab.looper` channel, `monitor()`, `pedal()`).
  Before that 20:52 UTC from `fa59b15`, preview `d0dd99fa.practice-lab-sandbox.pages.dev` (the fretboard highway). Before that, 20:35 UTC
  from `e0c6e12`, preview `8e879399.practice-lab-sandbox.pages.dev` (adds `<lab-tab>`). The looper can list audio inputs,
  record MIDI into a layer, and add an audio file. That tree still has backing styles extras,
  `lab.export`, markers, `lab.takes` and `lab.looper`.
- **Payments are LIVE for everyone** (2 December): live Stripe account "Practice Lab", secret key "Practice Lab
  Worker" (full access except sensitive operations), webhook "Practice Lab Worker (live)" `we_1UiO9tIz…` with 5
  events. Stripe Tax live with a **New Jersey** registration (6.625%); the person files NJ returns (ST-50)
  themselves. Checked live: a staff $5 purchase ($5.33 with NJ tax), webhook delivered, 500 credits, then the
  automatic refund of $5.33 (no open refund requests or shortfalls). The sandbox account is no longer used.
- **Credits are shown as credits, never as dollars of AI:** 1 credit for each cent a pack costs ($5 = 500).
  The Worker returns `creditsPerUsd`; the ledger still stores model cost in millionths of a dollar.
- **Refunds are automatic** (decided 2 December): unused purchased credit goes back to the card straight
  away, tax included; Stripe failures fall back to `refund_requests` for a person. Memberships, when built:
  cancel any time, no refund for the period already paid. See [credits.md](features/credits.md).
- **Paid AI** may use the 13 recommended models (`PAID_MODELS` in `apps/worker/wrangler.toml`), each request
  capped by a $1 hold (`PAID_HOLD_USD`).
- **Docs:** the index is [docs/README.md](README.md). Finished records (the 1 December branches and the 33 autonomous tasks) are in [history](history/README.md). This file, [setup](handoff.md), and the [roadmap](roadmap.md) stay separate.
- **Google Ads, checked Dec 5:** `Practice Lab Campaign` in account `541-016-8637` is published/enabled, Search, **$50 campaign total Dec 5–30 (GMT)**. After the owner payment update the billing blocker cleared on recheck; ad review is pending. Billing lists a $10 manual payment, $0 balance, no upcoming payments; backup assignment remains unconfirmed. Search partners, Display and AI Max are on; Target ROAS 200% uses Page views. Earlier draft/save-error status is superseded. [Runbook](features/google-ads.md). The Admin Advertising section is live in `d5592f0`. It is a manual snapshot, not API monitoring.
- **Bing Webmaster Tools:** signed-in access to the canonical property worked on 5 December. Sitemaps showed one
  successful import with 70 URLs discovered. The [Bing runbook](features/search-and-indexing.md#bing-webmaster-tools)
  records the reports and public crawl checks; IndexNow is pending.
- **Exposure:** the [90-day plan](plans/exposure-plan.md) now includes first-week outreach and teacher drafts.
  The silent-bar funnel is live, and Google Search Console shows the drill indexed and sitemap accepted.
  The Library's two-minute drill link, mobile artwork placement and simpler click defaults are live in `8c31953`.
  **Budget (owner, 5 December 2026): about $50 for adoption over the next month**, so the $150 Google Search
  pilot is not funded for now; spend nothing without the owner's OK each time. The owner's Reddit Ads dashboard
  (account `k4qec00ld4x1`) is linked from the admin page and from the exposure plan. That link does not approve spend.

## In flight

_Who is changing what right now. One line per session; remove yours when you've committed._








- Bryan / Mac, desktop app (Claude, docs reorg): branch `claude/docs-reorg-f90283` in a worktree. Moving and renaming files under `docs/` (plans to `history/`, `rollback.md`, `handoff.md` → `setup.md`, roadmap archived), new `docs/rules.md`, `docs/proposals/README.md` rewritten, link fixes in comments/scripts and `apps/worker/src/admin-docs.ts`. Trims this file's Log last. Keep adding rows and log entries as usual; I merge yours in.
- Bryan / Mac, Cursor (Grok): `docs/proposals/open-music-theory.md` (new), a row in `docs/proposals/README.md`.
- Bryan / Mac, desktop app (Claude, Capacitor app): branch `capacitor-app` in a worktree, merged into main 6 December; more work continues there. Everything app-only sits behind `IS_NATIVE` (`apps/web/src/platform.ts`) or in `apps/web/src/native/` and `apps/mobile/`; the website build has none of it. Shared files it touches: `app/App.tsx`, `app/settings.tsx`, `app/SettingsPage*`, `app/PageBack.tsx`, `app/Sidebar.module.css`, `global.css`, `main.tsx`, `vite.config.ts`, `prerender.ts`, the Library/Templates/Your tools/Community pages, `package-lock.json`. No deploy.

## Open tasks

- **Feedback rewards, try it live:** deployed (see Current state); the banner is off until an admin turns it on in Admin → Feedback rewards. Signed in as staff: turn the banner on, send feedback from a second account, award it, and check that account's credits in Settings › Plan & billing. Bryan may want to remove the current announcement, which already asks for feedback by email for credits. Signed-in flows were only covered by Worker tests.

- **Polyrhythm release:** the template v2 keyboard fix stayed in the hosting release `d4b085b` (it was in `3235b33`). Existing saved copies still need an explicit update rather than being overwritten. Space and F/J were verified in the release tests, and the live script matches that build; they were not replayed in a browser on the production page.

In rough order. Mark one as yours in **In flight** before starting it. The earlier list of work a session
could finish alone is done ([autonomous tasks](history/autonomous-tasks.md)).

- **Google Ads follow-up:** confirm final backup assignment if desired (billing blocker cleared after owner update), check ad approval, review expanded networks/AI Max and Page views/ROAS measurement before spending. Enabled campaign can spend when blockers clear. Confirm Cloud payments-profile association separately. Deploy the Admin Advertising section only when requested; no Ads API connection exists. See [runbook](features/google-ads.md).
0. ⚠️ **Paid OpenRouter key: renew before 31 May 2027** (the person asked for reminders): the paid key "MusicLabPaidAutoTopUp" (`OPENROUTER_PAID_KEY`) has a **$300 total** limit (not monthly) and **expires 31 May 2027**; when either runs out, paid AI stops for paying customers. Raise
   or renew it before then, and keep OpenRouter auto top-up on.
1. **Test live lessons** on the live site: two browsers signed in with two Google accounts at `/live`;
   check camera, microphone, the transcript opt-in and the recording notice. See [live-lessons.md](features/live-lessons.md).
1a. **Live lessons on a real iPhone and in desktop Safari:** the automated suite now runs in Chromium, Firefox and
    WebKit plus mixed pairs and passes (`fd67c83`), so what's left is a person: an iPhone or iPad call (camera, mic,
    full screen fill) and desktop Safari with a real camera, ideally across two networks.
2. **Turn on 30-day deletion** (Firestore TTL); the person runs this in Google Cloud Shell:
   `for g in liveLessons transcript signals; do gcloud firestore fields ttls update expiresAt --collection-group=$g --enable-ttl --async --project=practice-lab-dev-9d0aa3; done`
3. **OpenRouter safeguards:** auto top-up on, a spending limit on the API key, and an
   `OPENROUTER_MANAGEMENT_KEY` secret so the admin page shows the balance (the person creates and pastes keys).
4. **Live-lesson relay:** the `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` secrets aren't set, so calls that can't
   connect directly can't use the paid relay yet.
5. **Benchmark the new models** (Amazon Ergo, Kimi K3.1 Pro, GLM 5.3 Prime, Grok 4.7, Gemini 4 Argon) with
   `npm run bench`; it spends real OpenRouter money, so ask first.
6. **Payments: after going live.** Watch the first real purchases (Stripe → Payments, webhook deliveries,
   `refund_requests`, `credit_shortfalls`). OpenRouter: check auto top-up is on (below $25, add $50) and create
   the management key (task 3). NJ sales tax returns are due quarterly even with no sales.
7. **Search discoverability and adoption:** Google Search Console marked the sitemap successful and the silent-bar drill indexed on 5 December. Bing's imported sitemap showed Success with 70 URLs discovered. Recheck Bing indexing after it crawls the live 72-URL sitemap, review the same-titled community entries and set up IndexNow. The Admin entry is committed locally and awaits a Hosting release. See the [Bing runbook](features/search-and-indexing.md#bing-webmaster-tools).
   The [exposure funnel](plans/exposure-plan.md#pilot-preflight-status) sends both events with the tagged
   landing session in `8c31953`. Reconcile them in GA4 reporting and listen on real phones. Run the first
   organic week and review completed drills and repeat teacher assignments.
8. **Media SDK on phones** (deployed 2 December): try a TikTok, a Facebook video and an Instagram reel on a
   phone, and listen to transpose and the focus filters.
10. **Drill timer and the group D templates on a real phone:** checked live at 375 px in the browser pane (read
    fine, no sideways scroll); not yet on a device, and nobody has played into the group D templates.
11. **Apple report fixes:** all eight are live (3 December), and fix 8's mic purpose line (`5b5d7e7`) went
   live with `f63e6ab`. Still open from the report: the six larger bets (see [proposals](proposals/README.md)).
12. **Mobile performance:** the [plan](plans/mobile-performance.md)'s code is live (`46fd41e`). Checked live:
    cold `/` makes 9 requests (no reCAPTCHA, App Check or Auth iframe); signed in, checkout opened a live
    Stripe session (App Check accepted; nothing bought), a free AI build ran in the sandbox, page help tips
    open. Still to check: Google sign-in completing on a real iPhone (Safari) and Android phone (the browser
    pane blocks popups it didn't see a person click, and has no iOS profile), paid AI, publishing; Lighthouse
    (PageSpeed's shared API quota was used up). The popup-blocked message uses plain words
    (`app/sign-in-error.ts`). The homepage font and deferred Firestore follow-up (`a38dfcc`) shipped in `a2f6250`.
    Local follow-up `516e431` is deployed in `ea98730`. Cold homepage JS was 321.3 KiB Brotli locally, including idle downloads (21.3 KiB over the 300 KiB budget; Firestore is still 142.5 KiB). Recheck live PageSpeed, hosted transfer size, real-device audio, live sign-in and first-practice attribution. A real-phone Share sheet was not checked.
13. **Mobile apps (in progress; branch `capacitor-app`, merged into main 6 December):** plan [capacitor-app.md](plans/capacitor-app.md)
    (bundled Capacitor 9; no AI in the app; Library, Community, Templates, the rest behind Beta features).
    Accounts: **individual** (Bryan, 6 December). Built so far: the native web build, `apps/mobile` with
    generated iOS and Android projects, a bottom tab bar, safe areas, splash and icon, Android back button,
    iOS swipe-back, links out in an in-app browser. Runs in the iPhone 18 Pro simulator and the Android 37
    emulator (Xcode 27.2 and Android Studio 2026.2 installed on Bryan's Mac). Next: the app origins in
    `deploy.json` `appOrigins` and the Worker's `APP_ORIGINS` (needs Bryan's OK: sandbox and Worker deploys),
    native sign-in, then the plan's [spike](plans/capacitor-app.md#the-spike-what-to-prove-first) on real
    phones. Bryan opens the Apple and Google developer accounts and recruits 12+ Android testers.
14. **GitHub feedback:** [issue #15](https://github.com/bgoonz/MusicLab/issues/15) and the playlist follow-up are
    in the live release `b0f26df` and on `main`. Issue #12 (the $5 pack charging $5.33) is the tax-inclusive price
    already live since `f82dc53`; the GitHub issue is still open.
15. **Backing styles extras** are on `main` and in the sandbox deploy `b75907e`. Still to do: listen (country groove
    and comping, funk comping, two-beat bass, Jam Tracks' Feel menu, Chart Play-Along's new examples). The duplicate
    branch `claude/backing-styles-c44f29` is deleted.
16. **Admin chat and change log** are on `main` and were deployed with `b0f26df` (Worker `6d333b70`). Ask a real
    question on the live admin page with a staff account. Only stubbed answers have been checked. It spends
    `OPENROUTER_PAID_KEY` up to `ADMIN_CHAT_MONTHLY_USD` ($10) a month.
17. **Takes and the looper** are in the site deploy `8959ba7` and the sandbox redeploy from that commit. A person
    still needs to listen with headphones: takes (Sing-Back) and loops (Looper Pedal) against the click, mic
    latency from Settings, and on iPhone Safari the record gate plus `audio/mp4` playback.
18. **Live-lesson follow-ups** (same-account prompt and full screen) are in the site deploy `8959ba7`. Full screen
    was not tried on a real iPhone or iPad. The two-account live test is task 1.
19. **Reddit draft** is [reddit-post.md](plans/reddit-post.md). Not posted. Check the target subreddit's rules first.
20. **Reusability follow-ups** are written in [plans/reusability-audit.md](plans/reusability-audit.md).
    Branch `claude/keen-wilbur-ba956d` (not merged) does the WAV writer, local day, marker id and count-in items,
    removes unused code, and plans the rest in [plans/codebase-survey.md](plans/codebase-survey.md).
    Do not start them while the looper, takes, fretboard, Worker, workshop, or practice page are in flight.
    Recheck the microphone section now that the interface-input work has landed (`65f3a8c`): `services/record-input.ts`
    and the looper's `openMic` share `inputConstraints`, but each opens and mixes channels its own way.
21. **Easy leftovers from ideation** are complete. The generator prompt and calendar download shipped in
    `4cd2d3f`. The new Keyboard Note Finder mode, Accidental Helper and Echo a Phrase shipped in `641e2c0`.
    See [plans/easy-wins.md](plans/easy-wins.md).
22. **Guitar Pro import (alphaTab):** spike done, see [plans/alphatab-spike.md](plans/alphatab-spike.md). Use alphaTab as a lazy-loaded file reader in the host (~242 KiB Brotli, parsing only), not its player. Next: try real `.gp5`/`.gpx`/`.gp` files, then the build (optional `frets` on `ExcerptNote`, `excerpts/guitar-pro.ts`, Tab Riff Trainer and Chart Play-Along).
23. **Score Player on phones, Pages and full page:** live in app `f164dba` and sandbox `d787201a` (6 December). Checked live in WebKit at iPhone 13 size: full page with the Exit bar, playing with the cursor, Exit. The Worker still has the old `REFERENCE.md` (AI builder won't know `lab.view` until a Worker deploy). Checked in Playwright (WebKit iPhone 13 and Chromium) and `score-player.spec.ts`. A person should try it on a real iPhone: Full page, scrolling with the cursor, pinch zoom on Pages.
24. **Friction review** ([plans/friction-review.md](plans/friction-review.md)): ranked suggestions for Library, Community, Templates and all 46 tools. Page-shell fixes are live in app `a8be41b` (`7e5241c`, `572c927`). Still to do: Templates/Community first screens, shared "More options" and Start→Stop in the SDK, per-tool items. Section 8 lists overlapping templates for Bryan to decide on.

## Decisions and gotchas

- **Mobile apps leave out AI (Bryan, 6 December):** the iOS and Android apps ship Library, Community and Templates; Calendar, Lessons, YouTube library and Live lessons only behind Settings → Beta features; the AI builder and every other AI feature are left out of the native build at build time. Details in [capacitor-app.md](plans/capacitor-app.md#what-the-app-ships-bryans-scope-6-december).
- **Sing-Back e2e fails on `main` (6 December):** `tests/e2e/takes.spec.ts:118` fails every run, both before and after Looper Pedal v3 (checked at `9d94616` in a clean worktree): after Next there is no "Recording a take" sign, or no Hear me button. Not investigated. It isn't `lab.takes.listen` (`890146d`): the Basic Pitch worker session (`1a224a5`) already saw it fail on a clean worktree of the commit before its own, and in failed runs the take is still recording at 0:15 (Sing-Back never ends the answer by itself). Under 6 workers, a few template tests (metronome, groove pads, rhythm reading) also lose presses into the frame; they pass with 2 workers.
- **Tests in a clean worktree with linked `node_modules` (6 December):** `packages/protocol/src/secrets.test.ts` fails there (the linked workspace package is the main folder's copy, so the module identity check differs) and passes in the main folder. Not a real failure.
- **Re-check the live release right before you deploy (6 December):** a clean worktree made earlier can be older than what's live. The Score Player app deploy (`f164dba`, 15:40) replaced the newer `62adb7d` (Full screen and Reset) for about ten minutes. Just before `deploy.mjs`, run `git fetch && git log --oneline -5 origin/main main` and read the top of `plans/rollback.md`; if anything newer went out, rebuild from current `main`.
- **Every tool has the app's bar (6 December):** `sandbox/tool-bar.tsx` draws Reset and Full screen (plus Open tuner
  where offered) above every `ToolFrame`; pass `toolbar={false}` to leave it out (the tuner popup does). Full screen
  reuses `lab.view`'s full page (`full-page.tsx`): a fixed cover at 100dvh, plus the Fullscreen API where allowed.
  Browser Back leaves it, via one extra history entry that Exit and Escape remove again. Reset asks first, then
  clears the tool's `progress` key (only that tool's) and restarts it. Takes and loops are kept.
  The built-in browser pane blocks the sandbox iframe on `127.0.0.1:5174`, so tools show blank there. Use Playwright for tool content.

- **Card thumbnails (5 December):** every `apps/web/public/social/*.jpg` needs a WebP copy in `social/thumbs/`.
  Run `npm run card-thumbs` after adding or replacing one; `practice-art.test.ts` checks for both files.
- **Build the live site with `apps/web/.env.local` present (4 December):** the `0f1526b` deploy was built from a folder
  without it, so the live site shipped with accounts off ("Accounts aren't set up on this copy") and nobody could sign in.
  `scripts/build-prod.mjs` now refuses to build without the Firebase names (`62178a8`). In a worktree, copy the file
  in (`cp apps/web/.env.local <worktree>/apps/web/`) without opening it.
- **Template previews (5 December):** each template has a screenshot at `apps/web/public/social/{slug}.jpg`
  (1200×630) for sharing and a 640×336 WebP for its card. Run `npx tsx scripts/template-images.ts [template-file ...]`
  against the local app and sandbox, then `npm run card-thumbs`. Bump `PREVIEW_REVISION` in `practice-routes.ts` when replacing the images so existing browsers request the new assets. `npm run social-images` draws the site icons and `social/home.png`.
- **The TURN relay reads the lesson room as the caller (4 December):** `POST /free/turn` needs `{ roomId }`,
  and the Worker reads `liveLessons/{roomId}` through Firestore's REST API with the caller's own ID token
  (`apps/worker/src/lesson-room.ts`), so Firestore's rules decide. It works because Firestore does **not**
  enforce App Check; turning that enforcement on would stop anyone buying the relay.
- **Clicking in a tool right after it redraws (e2e):** the tool frame resizes to its content, so a Playwright
  click aimed just after a component redraws can miss. Press Enter on the button instead (see the key
  signature writer test).
- **T3 delegation (4 December):** the coordinator assigns the work. Codex takes research, browser or application control, and small simple coding. Claude takes complex coding. Nothing is pushed or deployed unless the person asks.
- **Stripe API version:** the account is on **2020-08-27**. Don't use fields that only exist in newer API
  versions (e.g. a payment intent's `latest_charge`); read charges with `GET /v1/charges?payment_intent=…`.
- **Workers and `fetch`:** call an injected `fetch` on its own (`const send = options.fetch; send(…)`), never
  as `options.fetch(…)`; Workers throw "Illegal invocation". Tests use a strict fake that catches this.
- **Deploy with the script:** `node scripts/deploy.mjs worker` applies D1 migrations first;
  `node scripts/deploy.mjs app` compiles the Firestore rules first. It builds whatever is in the folder, so
  deploy committed code only; if another session's uncommitted files are present, ask before deploying.
- **Wrangler outside `apps/worker`** needs `--name practice-lab-free`, or it can't find the Worker.
- **The dev server** on http://localhost:5173 may already be running from another session; reuse it.
- **No money values in the UI** for credits (the person asked for this): no "$X of AI", no markup percentages.
- **Settings › Plan & billing** (`/settings#billing`) is its own view and holds everything about paying; the
  free-plan explanation lives there, not on the Library.

- **E2E beside another session:** `E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 npx playwright test --output <yours>`
  starts its own servers (sandbox built into `apps/sandbox/dist-e2e-<port>`, Vite locks bypassed), so it
  doesn't share `test-results/` or the dev servers. `App.tsx` gained `ScrollToTop` (`da4d661`); page help
  merged beside it cleanly.
- **`lab.theory.noteName` spells sharps by default** since `53a406a` (live 3 December): `noteName(61)` is
  `"C#4"`, `{ flats: true }` gives `"Db4"`. Older templates that call `Note.fromMidi` directly still get flats.
- **`hidden` doesn't hide an element a tool styles with `display`** (`lab-keyboard` is `display: block` in the
  base stylesheet, a `.pads { display: grid }` too). New templates add `[hidden] { display: none !important; }`.
- **Run `npm ci` in a new worktree:** without its own `node_modules`, `@practice-lab/*` imports resolve to the
  main checkout's packages, so tests and typecheck quietly use the wrong code.
- **In a worktree without `apps/web/.env.local`**, `public.spec.ts` "posting asks you to sign in" fails: with no
  Firebase the local community store lets anyone post. Run that test from the main checkout.

- **Wrangler is pinned** (4.170.0, a dev dependency of `apps/worker`): run `npx wrangler …`, not
  `npx --yes wrangler@4`. Root `overrides` hold `@grpc/grpc-js`, `tar` and `ws` above their advisories; if
  `npm install` leaves a package where it was, use `npm update <name>` rather than editing the lockfile.
- **The app has a report-only CSP** (`firebase.json`). After a deploy, violations show in the browser console
  as "[Report Only]"; a new outside origin (script, frame, fetch) needs adding there and in
  `apps/web/hosting-csp.test.ts` before the CSP is enforced.

- **Lazy pages and templates** (mobile branch): a new page goes in `<Routes>` *and* `LAZY_PAGES` in
  `App.tsx` (preloaded on landing, so the pre-rendered page isn't blanked). Template lists use
  manifests only (`?lab-manifest`, `apps/web/template-manifests.ts`, also in `vitest.config.ts`); a page
  that runs a template calls `loadTemplate(file)` or `useTemplateTool(file)`.
- **App Check is on demand:** every Worker request it guards must spread `await appCheckHeaders()`;
  `services/protected-requests.test.ts` lists them, so add a new one there.
- **E2E in a worktree without `apps/web/.env.local`:** `models.spec.ts` (the `/dev/models` comparison) and
  `public.spec.ts` "posting asks you to sign in" fail, because they need Firebase configured.

- **A worktree under `.claude/worktrees/` without its own `npm ci` imports `@practice-lab/*` from the main
  checkout's `packages/`** (uncommitted edits included): typecheck, tests and builds there can use the wrong
  SDK or protocol. Run `npm ci` in a worktree before deploying from it, or when your change is in `packages/`.

## Working rules

- Never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`, and never handle the person's keys,
  passwords or sign-ins: they paste secrets into `wrangler secret put` and sign in themselves.
- Commit only your own changes, staging files by name (never `git add -A`). Push and deploy only when the
  person asks.
- **Commit messages link their page.** The admin change log links a commit to the page it changed when every
  file it touches belongs to one page (a template, Settings, Community…). When a change is about one place but
  touches shared code, add a body line `Link: /path` (e.g. `Link: /settings#beta`); the log uses it and hides it.
- Run `npm run typecheck`, `npx vitest run`, the Worker tests (`cd apps/worker && npx vitest run`) and the
  relevant `npx playwright test` files before committing.
- Changes to the live database (D1 or Firestore) need the person's OK each time; write them so they apply
  once (guard with a `WHERE` on the current state).
- Payments, refunds and purchases on the live site happen only when the person clearly says so.
- **Deploying.** Merge your work into `main` first (a hotfix too), then deploy `main`'s commit from a
  clean worktree with `node scripts/deploy.mjs <part>`, never `wrangler` or `firebase` directly. The
  script enforces it: it refuses uncommitted changes, a commit not on `main`, and a commit that doesn't
  contain the part's live commit (it lists what would be lost: merge `main` and try again), and runs one
  deploy of a part at a time per computer. `--check` runs only the checks. `--rollback "<reason>"` is for
  real rollbacks only; `--allow-unknown-live` only when a part has no live marker yet. Add the
  `docs/plans/rollback.md` row first, as always.

## Log

### 6 December 2026 · Bryan / Mac, desktop app (Claude, side session) (Community picture removed)

- Removed the Community page's intro picture and its CSS (`f89368f`); the lede moved under the heading. The image file stays: it is the page's og/twitter share image. Rollback row `9a9b9d2`.
- Deployed by the orchestrator with Bryan's OK: app `9a9b9d2` (20:54 UTC). Live `/community` HTML has no intro picture; deploy-meta confirmed.
- Checked: typecheck, unit tests, `community`/`tool-picture`/`mobile` e2e specs, dev server at 1440px and 375px (no sideways scroll). Not pushed. The Capacitor worktree also touches the Community page; expect a small conflict when it merges.

### 6 December 2026 · Bryan / Mac, desktop app (Opus, orchestrator) (app origins, Tap tempo, main sync)

- App origins for the iOS/Android apps (`1f22431`): sandbox `f3aec297` then Worker `d87e2a1e-754e-4fec-bbed-2d5ec8c4bff2`, from `bb8476d`. Tool frames now load in the iPhone simulator (Capacitor session checked).
- Tap tempo label (`836aefe`) and the app-only empty-Community wording (`a4471f4`): sandbox `6d633939`, app `0b1de22` (20:47 UTC). Live now matches `main` for app, sandbox and Worker. Rollback rows `bb8476d`, `0b1de22`.
- The shared folder needed `npm install` (alphaTab, Capacitor packages) before the app would build; done, lockfile unchanged.
- Not pushed to GitHub.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (friction pass)

- Nine agents each took a group of templates from the friction review; integrated, replaced the old tests, refreshed share images, merged `main` (took the other session's Tab Riff Trainer v3 and re-applied the two fixes), rollback row, deployed app `d5a60e5` (Bryan approved). Full e2e: 350 passed; failing before this change too: `calendar.spec.ts` 45/102/172/236 (also fail on `90b6697`, likely date-dependent), `generate.spec.ts:84`, `media.spec.ts:128` (`<lab-lanes source="media">`).
- **Test gotcha:** a click in the tool frame right after something grows it (opening Advanced, adding answer buttons) can miss while the frame resizes. The new specs open Advanced and press buttons by keyboard (`press("Enter")`, `press("Space")`).
- `<lab-tempo>`'s button now says "Tap tempo" and stays on one line (`836aefe`, merged into `main` as `1f2f183`; sandbox only). Bryan approved it; the orchestrator session deploys it with the next sandbox deploy from `main`. Gap Click Ramp, Groove Pads and Rhythm Reading still relabel it themselves, which is harmless. Follow-up: Looper keeps its Input section as a separate disclosure next to Advanced.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (Capacitor app, branch `capacitor-app`)
- The iOS and Android apps build and run in the simulator and emulator. Commits on `capacitor-app`: native-only
  wording and home title (`c3328b6`), generated native projects (`7704868`), app feel: tab bar, safe areas,
  splash, icon, back button and gestures, links out in a browser sheet (`5399de1`), then `main` merged in
  (`58a9fda`). Website unchanged: unit tests, typecheck and the library/community/settings e2e pass; the
  website bundle has no Capacitor code (`leaveOutOfWebsite` in `vite.config.ts`). Merged and pushed to `main`; not deployed (the app
  isn't on the website).

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (tab import)

- Bryan asked for Guitar Pro import, other common tab formats, a bar count you control, tab that wraps onto lines, and the best features from competitors (Songsterr, Soundslice, Ultimate Guitar: loop bars, speed trainer, count-in, note entry by keys). Built on `claude/tab-import` (subagent did the GP and text-tab readers), merged `main` in, fast-forwarded `main`, rollback row `70d8b92`, deployed sandbox, app, Worker with Bryan's OK. Release notes: `docs/plans/tab-import-release.md`.
- The sandbox and Worker deploys needed `--allow-unknown-live` (their deploy-meta answers 404); the live ones were from wave 1 (`07a2013`, on `main`), checked against the rollback table and this file.
- e2e flakes under 2 workers that pass alone: drone, sliders named, jam tracks, rhythm reading one-take. The Tab Riff Trainer test now retries its taps on Edit and Edit as text, because the frame resizes right after a riff change and a quick click can land elsewhere.
- Follow-ups: Power Tab/TuxGuitar import; a tab view in the Score Player; MIDI import and `lab.excerpt.parts[]`; try real GP and web tab files.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (template merges)

- Merged seven duplicate templates (see Current state); Bryan asked for one tool each with a collapsed Advanced section and approved the deploy. Merged `main` in, rollback row, fast-forwarded `main` to `ec5db90`, deployed app from the worktree. Checks: typecheck, 960 unit tests, the merge specs plus community/public/resume/today/exposure e2e.
- Failing on this branch and on the old Gap Click Ramp too, so not from the merge: `generate.spec.ts:84` (the refine never shows the mocked tool) and `media.spec.ts:237` (`<lab-lanes source="media">` playhead stays on Bar 1). Not investigated.
- Follow-ups for Transcribe Helper (need host changes): opening a file still takes two clicks (the tool's button, then the player's picker), and the player's waveform and the tool's drag strip both show.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (promotion for everyone)

- The feedback promotion now shows to everyone by default (`effectivePromotion`: the saved `announcements/promotion`, else the default, which is on); Admin → Feedback rewards can still edit or hide it. Signed out, Give feedback opens Google sign-in from the click and the form behind it, which becomes the writing form once they're signed in (`93a98cc`). App deployed from `90b6697` with the deploy guard (rollback row added). Checked live as a fresh visitor: the banner stays up on `/community`, the button opens the Firebase sign-in pop-up and lands on `/feedback?reward`. Not checked: finishing a real Google sign-in. Bryan's own browser had the old announcement dismissed, which is why he saw no banner.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (deploy guard)

- `scripts/deploy.mjs` now refuses a deploy that would drop live work (`ef5a197`, docs `d7c0917`): before building it checks a clean tree, that the part's live commit is in `HEAD` (listing what would be lost), that `HEAD` is on `main`, and takes a per-part lock in the git common dir. `--check` runs only the checks (`all --check` for every part), `--rollback "<reason>"` for real rollbacks, `--allow-unknown-live` when a part has no marker. Rule in Working rules, `CLAUDE.md`, the rollback plan and chapter 9. Tests: `scripts/deploy-guard.test.ts`, `apps/worker/src/deploy-meta.test.ts`.
- Live markers: the app's `deploy-meta.json` as before; the sandbox gets `deploy-meta.json` and the Worker `GET /deploy-meta` (`DEPLOY_COMMIT`), both from their **next** deploy. Until then `sandbox` and `worker` deploys need `--allow-unknown-live` once. Nothing deployed. `apps/worker`'s `npm run deploy` now goes through the script.

### 6 December 2026, ~19:35 UTC — Bryan / Mac, desktop app (Claude, SDK wave 1 release)

Merged `claude/sdk-wave-1-ef044c` into `main` (`e32d887`), rollback row `07a2013`, deployed sandbox `9a47ee1a`, app `07a2013`, Worker `7c88ee0f-5860-4c2a-8bcd-287d7f9775b2` from a clean worktree (Bryan approved). Checks on the merge: typecheck, 953 unit, 135 Worker, the feature e2e files. Flaky on clean `main` too under 2–3 workers (not from this release): Jam Tracks key change (Play click lost), rhythm reading one-take, Tab Riff Trainer v1 loop test, chord play-along. Not pushed.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (announcement button)

- The site announcement can carry a button (`linkText`, `link`: a path on this site only, checked in the app and in `firestore.rules`); the admin form starts with Give feedback → `/feedback?reward` (`6bce225`). Rules released ~19:23 UTC; app deployed from `8d3c7d9` at 19:25 UTC (rollback row added). That build also restored the modals release (`e92390f`), which the Community-picture deploy `98b74c7` (built from `a8be41b`) had dropped. It does **not** include SDK wave 1 (`e32d887`): that session's own deploy was refused by its permission check, so its app side is still waiting for Bryan.
- The live announcement has no button until an admin presses Publish announcement again (the fields are filled in). Checked: unit test, e2e `feedback.spec.ts` "announcement can carry a button", live release `8d3c7d9`.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (misc: Community print, modals)

- Community hero is a two-colour print of six hands playing, full width (`7850e8c`); it went live with the banners release `a8be41b`.
- Community intro: picture on top of the lede, same width, beside the heading (`996919d`); deployed app `98d2d43` from current `main` after checking live `07a2013` is an ancestor. Checked live at 1440px.
- Every dialog is a `Modal` and every pop-up a `Popover` (`e92390f`); both close on a click outside or Escape, and the account menu now does. Deployed app `ce9288b` from a clean worktree (rollback row added); live: page tip and Share close on an outside press. Not checked live: the account menu (needs a sign-in) and dialogs that need data (calendar, paid limit).

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (banners stay put)

- Bryan saw the banner flash and vanish on reload. Causes: the announcement was baked into the pre-rendered HTML and `createRoot` threw it away, and Firestore's first cache-only snapshot said "missing". Fixed in `d20f00d` (SiteBanner, cached copy, snapshot strip) on top of the friction session's `7e5241c`; e2e `feedback.spec.ts` "promotion banner stays up". Deployed app `a8be41b` from a clean worktree of `main` (rollback row added). Checked live: no banner in pre-rendered HTML; the announcement stays from 0 ms to 6 s after a reload. Not checked live: the promotion (off), and pressing Show banner as an admin.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (friction fixes)

- **Live in app `a8be41b`** (deployed by the feedback-rewards session, 6 December 19:03 UTC): banners one line with More, Share and ? below banners (`7e5241c`, then handed to the feedback-rewards session, which is redesigning the banners); tool pages put the tool first (`572c927`): Customize with AI / Add a copy secondary, usage notes folded into How to practice, listening/recording pills in the tool bar's row, Open tuner only on acoustic mic tools (+ drone), visitor trial build line fixed.
- Correction to the review: signed-out Build tool is **not** a dead end; it's the visitor trial build (one per network). I spent this network's trial checking it.
- Tests: typecheck, unit tests; e2e resume/community/input/public/templates/looper/takes/full-screen pass except `takes.spec.ts:118` (known) and `templates.spec.ts:32` (YouTube "Mark rep" in a hidden frame; also fails on `main` without these changes). Checked locally by screenshot; not on the live site.

### 6 December 2026, ~19:30 UTC — Bryan / Mac, desktop app (Claude, SDK wave 1)

Four SDK and template tasks on branch `claude/sdk-wave-1-ef044c` (not merged to `main`, not deployed): `<lab-tab>` bends (`7@2b`), hammer-ons (`5@3h`), pull-offs (`7@3p`) and slides (`5@3s`) with screen-reader wording (`027699a`); `lab.excerpt.notes[].frets`/`fingers`, `tuning`, `capo`, `hasTab`, `toTab()` from MusicXML `<technical>`, Tab Riff Trainer v2 plays a score's own frets (`d036e8d`); `part.effects`/`band.effects` EQ, reverb, delay, drive through Tone with shared nodes and dry notes until the reverb is ready (`e4d987e`); new template Vocal Warm-Ups in Your Range, `/practice/vocal-warm-ups-in-your-range` (`97b7c27`). Checked on the merged branch: typecheck, 946 unit, 129 Worker, 147/148 e2e (notation, excerpts, timing, score player, sandbox, templates; the failure is the known `templates.spec.ts:32`). Release steps and the draft rollback row are in `docs/plans/sdk-wave-1-release.md` on that branch (sandbox, app, Worker together; the Worker deploy also refreshes `REFERENCE.md`, open task 23). Not verified: effects and warm-up cues by ear, a real voice, a phone, a real Guitar Pro/MuseScore tab export. Gotcha: a template that adds `"excerpt": true` gets the passage picker above it, which moves the frame; e2e clicks must wait for `excerpt-picker` first.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (feedback rewards)

- Promotion banner + reward feedback form + Admin → Feedback rewards with Award / Not used. Worker: `reward-feedback.ts`, routes in `app.ts`, migration `0013_reward_feedback.sql`, 6 tests. Web: `PromotionBanner.tsx`, `RewardFeedbackForm.tsx`, `FeedbackPage.tsx` (`?reward`, and the paid-limit report now goes to the Worker), `admin/FeedbackRewards.tsx`; `firestore.rules` allows `announcements/promotion` (dry-run compiled).
- Checked: typecheck, root vitest (931), Worker vitest (135), signed-out `/feedback?reward` in the browser pane. Not checked: signed-in sending, the admin panel and the banner in a browser (needs sign-in, a deployed Worker and the Firestore doc). Deployed ~18:55 UTC: Worker `afcf5f0b-4423-4118-b439-2725a3b0b78c` (D1 `0013` applied, table checked), app `6f327cf`, Firestore rules released (rules only, not indexes). Live `/feedback?reward` checked signed out; the new routes answer 401 without sign-in.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (friction review)

- New [friction review](plans/friction-review.md): live site walked signed out at desktop and phone; all 46 templates opened in Playwright (fake mic, no MIDI, no audio heard). Read-only; no app code, nothing deployed. Not checked: signed-in Library, real files in Song Chord Map / Transcribe, real pitch detection.
- Found live: signed-out **Build tool** goes to `/new` and shows "Designing your tool…" indefinitely with no Worker request; the mic "Stop mic" pill covers Reset and Full screen on mic tools.

### 6 December 2026 · Bryan / Mac, desktop app (Claude) (Capacitor plan)

- New [Capacitor app plan](plans/capacitor-app.md), linked from [mobile-app.md](plans/mobile-app.md) (decision 1 settled) and the [docs index](README.md). Planning only: no installs, no app code, no deploys. Bryan's scope of the day is in it: no AI in the app; Library, Community, Templates; the rest behind Beta features.
- Findings worth knowing before anyone builds:
  - **iOS bridge isolation.** Capacitor's iOS bridge handler doesn't check which frame sent a message, and Capacitor grants mic and camera to every frame. The plan patches both and makes them spike checks 2 and 3.
  - **`.well-known` files.** `firebase.json` ignores `**/.*`, so `.well-known` link files must be served by rewrites.
  - **Origins.** The Worker's hard origin check (`app.ts:271`) and the sandbox's `frame-ancestors` both need `capacitor://localhost` and `https://localhost`.
  - **Play testing.** An organization account skips Play's 12-tester/14-day test.
- Not verified: everything marked "Not confirmed" in the plan's sources; nothing was run on a device.

### 6 December 2026, ~18:35 UTC — Bryan / Mac, desktop app (Claude)

Sidebar cut to Library, Community, Templates; Settings → Beta features (Lessons, Live lessons, YouTube library, Calendar, all off by default) puts them under More; removed the "I hate AI" ribbon. Commits `9d305b1`, `8cce5f9`; app deployed from `8cce5f9` (rollback row added). Checked live: sidebar, Settings checklist, no ribbon. Turning a box on was checked locally, not on the live site.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Stop becomes Resume)

- Chord Progression Ear Trainer v4 (`templates/pop-schema-ear.html`, commit `387c793`): Stop calls `lab.clock.pause()` and turns into Resume; Resume calls `lab.clock.start()` and carries on. The browser test in `tests/e2e/templates.spec.ts` checks the label and that play resumes. Deployed app and Worker from a clean worktree of `387c793`; `/deploy-meta.json` reads `387c793`, and the live bundle has the new instructions. Saved copies of the template keep their old code until updated.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Song Chord Map: harder chords)

Bryan found the Song Chord Map missed more complex changes. `lab.theory.chordTimeline` is rewritten. It builds a pitch-class profile every 0.1 s (notes decay, so the next strum takes over) and compares it by cosine with 15 chord types on every root: triads, 7, maj7, m7, m7b5, dim, dim7, aug, sus2, sus4, 7sus4, 6, m6, add9. A bass on the root earns a bonus, and richer chords pay a small prior. Viterbi smoothing charges for each change of chord. The bass of each chord gives slash chords: inversions (C/E), and a held bass outside the chord (C/B, where a seventh heard only in the bass becomes a slash). Items now carry `root`, `quality` and `bass`, and Song Chord Map v2 respells them from those when transposed. Tests: 9 unit cases (ii–V–I, sus4→major, C C/B Am, C/E, m7b5/dim7/aug, changes every 0.5 s, a passing note, melody and silence) and a new `transcribe.spec.ts` e2e that runs synthesized strums through Basic Pitch in the browser (ii–V–I, Dsus4–D, C C/B Am, C/E G, a 0.6 s change, Am7 D7 Gmaj7 Em: all named right, on time). Unit 924/924, typecheck clean, Song Chord Map e2e passes. **Deployed** from a clean worktree at `38ddcbf` (rollback row `7f32715`): sandbox `66bbd26d`, app `38ddcbf` (`/deploy-meta.json` checked), Worker `c4c2f772-475d-4cfe-8c25-5993bf29d5b4` (no migrations). Live check: the template loads with no console errors, and the demo C–Am–F–G file gave C, Am, F, G on the live site. Pushed. Not tried on a real song or a full band mix.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Looper Pedal v3, deployed all of main)

Made the Looper Pedal easier with ideas from open-source loopers: SooperLooper (start on sound, undo), Loopers (one cycling control, coloured state), Loop Supreme (number keys per track, C for the click, tap tempo). The host's `record` takes `startOn: "sound"` (`apps/web/src/sandbox/looper.ts`, 3 new unit tests), and the SDK takes `at: "sound"`. Template v3 (`c587d9d`): free loops aren't rounded to the beat and show no tempo, and the first Record press goes on to record once the microphone is allowed. A stale `sources()` answer no longer switches the input back to MIDI. Looper e2e 20/20 over 4 runs. Deployed in two steps: `b899887` (sandbox `6d977ea8`, app), then all of `main` with the chord work `cafeef4`: app `e0619a8`, sandbox `64b5c7f0`, Worker `6dc2c8a6-3b29-4b6b-8594-dd954002b91a`. Rollback rows for both. Live: the new SDK on the sandbox, the Looper Pedal v3 page with both modes, Song Chord Map running. Not checked: recording with a real microphone, and Show the notes on the live site.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (finished Codex's chord work)

Codex ran out of credits partway through; this session finished and committed it. **Check my chord** (Chord-Change Minute v3, now `microphone` permission instead of `record`) listens until Stop listening (or the app's Stop mic) through `lab.mic.start({ chords: true })` and `lab.mic.onChordPitches`. The app reads an FFT spectrum every 80 ms and picks fundamentals with overtones discounted (`apps/web/src/sandbox/chord-spectrum.ts`). The tool counts a pitch class only when it appears in 2 of the last 3 readings, and it compares against the notes of the displayed shape. During the timed drill it follows the cued chord. **Song Chord Map** (new template, `/practice/song-chord-map`, Moises-style): `lab.media.transcribe` plus the new `lab.theory.chordTimeline` turn a passage of up to 90 s into a major/minor chart that follows playback, seeks on a tap and respells with transpose. Added here: settings (speed, key shift, loop) with presets and saved last values, `lab.result`, unit tests for `chordTimeline` and `chordPitches`, and the e2e Find press is now Enter (the frame resizes as the file opens). Tests: unit 917/917, typecheck clean, chord and Song Chord Map e2e pass. The YouTube bounded-video, groove-pads save and `<lab-lanes>` e2e tests also fail on clean `main`. **Not deployed.** `lab.takes.listen` stays in the SDK, but no template uses it now. Not verified: a real guitar into a real mic.

### 6 December 2026 · Bryan / Mac, Codex (tuner button Hosting release)

- Deployed `b702894` with `node scripts/deploy.mjs app` from clean worktree `/private/tmp/practice-tuner-button-b702894` after `npm ci` and the rules compilation dry run. Firebase reported release complete; live `/deploy-meta.json` reads `b702894`, deployed at `2026-12-06T15:24:05.570Z`, change "Style Open tuner as an outlined toolbar button". Previous live Hosting was `deb7e06`; rollback recorded in `docs/plans/rollback.md`.
- Live `/practice/one-minute-chord-changes` returned the new toolbar. Browser verified Open tuner is a 44px button with 12px radius, icon, dark-theme surface and no underline; dialog opens and closes. No microphone capture needed. Worker and sandbox were not redeployed. Other sessions' uncommitted full-page/shared-toolbar work stayed out. Not pushed.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Full screen and Reset on every tool)

- Shared bar above every tool: **Full screen** covers the window with only the tool and an always-visible Exit bar. It uses the real Fullscreen API where allowed and falls back to the fixed 100dvh cover on iPhone. Exit, Escape and Back all leave it, and the tool's iframe is never reloaded. **Reset** confirms, then clears only that tool's saved progress and restarts it. Full page now sits above the AI ribbon (z-index 10000), and the tool fills the space under the two bars. Fixed a race in `full-page.tsx`: Escape right after entering left the browser stuck in full screen.
- Checked: typecheck, 906 unit tests, new `full-screen.spec.ts` (desktop 1280×800 and phone 375×812; 18/18 over six repeats), the mobile, public, sandbox and score-player suites (29 passed), and the browser pane at desktop and mobile preset (layout, Exit/Esc/Back, Reset dialog above full page). Not checked: a real iPhone or Android device.
- **Deployed** `62adb7d` from a clean worktree, sandbox then app: sandbox `5a1405f6`, Hosting (live `/deploy-meta.json` reads `62adb7d`). This also released the Score Player commit `f164dba` (phones, Pages, `lab.view`), which needs both parts. Rollback row `80c97a9`: sandbox `b41be5c5`, app `b702894`. Pushed `main`. Live check: `full-screen.spec.ts` passed against practicelabmusic.com (desktop, phone, Reset). Score Player loaded at 375 px with no page errors. No Worker change.
- 15:40 the Score Player session deployed app `f164dba` (older, no tool bar) and sandbox `d787201a`. **Redeployed app from `436d496`** (current `main`, same code as `62adb7d`) at 15:45; live `/deploy-meta.json` reads `436d496`, and the live checks passed again. Sandbox stays `d787201a`. Rollback row `436d496`. The reload banner names that rollback-row commit, because `isHandoffNote` doesn't skip "Rollback row" commits.
- **All three parts now match `main` (16:05):** Worker redeployed from `2855681` → `335edde7-ba57-4f09-bdc2-64e23d59a494` (it was `d83cb862` from `deb7e06`, missing `f164dba`'s SDK reference, protocol and Score Player template). App `436d496`, sandbox `d787201a` (`f164dba`; sandbox code unchanged since). Every commit in the rollback table is an ancestor of `main`, so nothing that was live is missing. Rollback row `2855681`. Checked: the bundle contains `lab.view`, and `/free/offer` returns 200. Superseded 16:12 by the all-of-`main` release `e0619a8`, which includes all of this. My two warnings meant for the Score Player session went to the Looper Pedal session by mistake.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Score Player layout, full page)

- `<lab-sheet>` fits the width (smaller notes on phones, `sheetScale`), redraws on resize, and has a **Pages** layout (A4 pages with a shadow). Toolbar: one main row (Open, Play, bar, −/+, Pages, Full page) and Practice options folded under 520 px; 44 px targets and 16 px inputs on touch screens. No more sideways scroll on an iPhone.
- **`lab.view`** (new): `setFullPage(true)` after a press asks the app to cover the window with the tool; the app's own Exit bar (`sandbox/full-page.tsx`) is always on top, Escape works in the tool and the app, and desktop/Android also get real browser full screen. Protocol: request `"view"`, input event `{ kind: "view" }`. In full page the score fills the screen and scrolls with the cursor.
- Score Player template: the keyboard no longer shows when its setting is off (`[hidden]`), and Pages is remembered.
- The side session "Full screen + Reset on every tool" builds on `full-page.tsx`; its `tool-bar.tsx`, `ToolFrame` bar and CSS stay uncommitted (only my `ToolFrame.tsx` hunks were committed).
- `REFERENCE.md` documents `lab.view` and the new `<lab-sheet>` options; the AI builder reads it from the Worker, so it sees them after the next Worker deploy.
- **Deployed** from a clean worktree: app `f164dba` (`/deploy-meta.json` checked) and sandbox `d787201a` (new SDK bundle checked live). Rollback row in `plans/rollback.md`. Live check (WebKit, iPhone 13 size): Pages, full page, play with the cursor, Exit.
- Not done: a real iPhone; a Worker deploy so the AI builder reads the new `REFERENCE.md`.

### 6 December 2026 · Bryan / Mac, Codex (Open tuner button)

- Replaced the underlined link-like styling with the shared outlined button treatment: app surface/ink/border/radius/focus tokens, tuning icon, 44px minimum target and a padded surface-2 toolbar above the tool. Shared ToolFrame updates every instrument tool; popup behavior is unchanged. Added aria-haspopup="dialog".
- Inspected the local Chord-Change Minute page in the browser; confirmed the 44px button and 12px radius, and opened/closed the tuner popup. Typecheck, 900 root unit tests, 129 Worker tests and the public practice-page browser check passed. No new tests for the cosmetic change. Not deployed or pushed.

### 6 December 2026 · Bryan / Mac, Codex desktop (metronome templates)

- Offbeat Click Ladder removes a quiet beat reference after the first bar at each offset, then brings back quarter notes for a check. Metric Modulation Metronome loops a tempo pivot and reduces its preview cues over three rounds. Tempo Switch Practice shuffles three tempos and tallies self-rated clean takes at each speed. All three have routine settings, results, public practice pages and catalog artwork. Research included [GigClick](https://gigclickapp.com/practice/), [Prog Metronome](https://github.com/JayC180/prog-metronome), [Metrognome](https://github.com/elgeffe/metrognome) and [Allingham and Wöllner](https://journals.sagepub.com/doi/full/10.1177/03057356211073481).
- Deployed `deb7e06` from a clean checkout to Hosting and Worker `d83cb862-636f-4a3a-bd50-1b42b8794bed`. Rollback targets are `890146d` and Worker `890b26e5-bac6-4b07-8912-2674a0da154b`. No migrations, sandbox deploy or push.
- Typecheck, 900 unit tests and seven targeted Playwright checks passed. Played each live page in Chromium at 390 px and verified prerendered HTML, both image formats, sitemap entries and the hosted builder offer. The Worker bundle contains all three examples. Real-device audio and a hosted AI request were outside this check.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (chords from the microphone)

`lab.takes.listen({ seconds })`: the app records 0.5–10 s from the chosen input, transcribes it with Basic Pitch (skipping the device latency, as a take's offset), returns only the notes and keeps nothing. A press is required, as for `record`. While it listens, the state is `recording` with `take: null`, and the app's sign says "Listening (not kept)". `stop()` ends it early. Chord-Change Minute v2 (adds the `record` permission) has Check my chord: it names what it heard and lists missing and extra notes against the chord's spelling. Code `890146d`, rollback row `c424c4f`. Deployed from a clean worktree: sandbox `b41be5c5` and then app `890146d` (`/deploy-meta.json` checked). The app went out from `c424c4f` first and was redeployed from `890146d` two minutes later, so the reload banner names the change. Tests: unit tests (4 new), e2e "hears a chord from the microphone" (the fake mic's A4 is heard as A; C# and E are missing), and the takes and looper e2e, where the Sing-Back failure is the known one. Live check: the button reaches the app, but the browser pane has no microphone ("Requested device not found"). **Not verified: a real chord strummed into a real mic.**

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (alphaTab spike)

Read a Guitar Pro 7 file with alphaTab 1.9.0 into the `Excerpt` shape plus string/fret, bends, hammer-ons and slides; tempo and meter changes came through. Findings and a build plan: `docs/plans/alphatab-spike.md`. Nothing deployed; no app code or packages changed. Not tested: real GP3–5/GPX/GP8 files, Vite bundling, a browser.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (reload banner, dev environment plan)

- Finished the Grok session's reload-banner work (`a0cd756`, `ab6eb7e`). The prod build writes the newest change the admin log shows into `deploy-meta.json` (`change`). The banner shows it under "A new version…" and has Dismiss, remembered per deploy in localStorage. `isHandoffNote` now also skips "session handoff" and "Record the …" commits, so the admin log hides them by default too. The banner pads its right side so the page's Share and ? buttons no longer cover it. Checked: typecheck and 307 web unit tests. In a local serve of the prod build, a faked new deploy showed the banner at 1024 px and 375 px, and Dismiss hid it. Deployed Hosting from a clean worktree of `ab6eb7e`: live `/deploy-meta.json` reads `ab6eb7e`, and home, templates and a practice page returned 200. Rollback row added. Not pushed.
- New [plans/dev-environment.md](plans/dev-environment.md): a separate Firebase project, a `[env.dev]` Worker and D1, and a `dev` Pages branch, with Stripe test mode and a $5 OpenRouter key. Not started. It has open questions for the owner.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (chord progressions by genre)

- The progression ear trainer (`templates/pop-schema-ear.html`, still at `/practice/pop-chord-progression-ear-training`) now quizzes 49 progressions: pop, rock, jazz, blues, classical, country, Latin, gospel, film, funk, hip-hop and reggae. A genre menu limits the set. All genres asks four at a time. Twelve-bar and eight-bar blues are drawn in rows of four. Checked with the template, SEO and match tests, and the browser test (a mixed question, the pop set, and a blues form). Deployed from a clean worktree of `6ace3a6`: Hosting `/deploy-meta.json` reads `6ace3a6` (6 December, 02:17 UTC). The practice page returned 200 and names jazz and blues progressions. Sandbox production serves the new score bundle (preview `fac8e20c.practice-lab-sandbox.pages.dev`). Worker `808bb248-bbfa-42bc-be2b-23f891c449e6`, no new migration. This hosting release also includes the Score Player commit `562e0c2`.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (remove the twelve-tone matrix)

- Removed the Twelve-Tone Row Matrix from the catalog. The practice page, template, search match, pictures and the browser test are gone. The old addresses redirect to `/templates`. The Templates page now features the Pop Progression Ear Trainer. Checked locally: the list and a "twelve tone" search omit it, and both old addresses say the page is missing. Typecheck, 876 unit tests and 129 Worker tests passed. The public Playwright file did not run: the sandbox build in this folder is broken by an uncommitted `score-player` import that is not part of this change. Deployed from a clean worktree of `5ca19e8`: Worker `6d5ccc58-b300-4809-a388-720b6b3a622f` (no new migration) and Hosting. Live `/deploy-meta.json` reads `5ca19e8` (6 December, 02:02 UTC). The three old addresses return 301 to `/templates`, and the sitemap has no twelve-tone URL. Sandbox was not redeployed. Not pushed.

### 5 December 2026 · Bryan / Mac, Cursor (Grok) (Open Music Theory proposal)

- New proposal [open-music-theory.md](proposals/open-music-theory.md), from a crawl of OMT2's contents, workbook, and the chapters a checker would encode. Every chapter is mapped to a drill. Forty-seven fit today's SDK; six wait on an imported score. Indexed from the proposals README. Not committed. No app code.

### 6 December 2026 · Bryan / Mac, desktop app (Opus) (Basic Pitch for the musician's own file, worker)

- `lab.media.transcribe({ from, to })` (`9cc40d0`): the app decodes the file open in its media player once and hears the looped passage (or a range); 90 s at most, and a whole long file with no loop is refused with a message. Transcribe by Ear v3 has Guess the notes (lights them on its keyboard, Add to my notes).
- **Bug found live and fixed (`1a224a5`):** the first transcription on a page (loading and compiling the model on the main thread) blocked it for over 4 s, and the watchdog stopped the tool ("stopped responding"). This hit `lab.takes`/`lab.looper.transcribe` too since `fd4320f`. Basic Pitch now runs in a Web Worker. TensorFlow.js 3's `setTimeoutCustom` reads `window`, so the worker declares `window = undefined`. The watchdog also no longer counts time when its own timer fired late. Checked live on a fresh page: Am heard, no long tasks on the page.
- Deploys, each from a clean worktree after a rollback row: sandbox `dc13117a` + app `14cfa41` (after the reload-banner deploy `ab6eb7e` was live, which it includes), then app `1a224a5`. Live `/deploy-meta.json` reads `1a224a5`.
- Checked: typecheck, 890 unit tests, browser tests for transcription (chord, melody, Looper, Transcribe by Ear) and the media, looper, takes and templates suites. Under 4+ parallel workers some mic-timing template tests fail, but they pass alone. The two failures already noted below are unchanged.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (Basic Pitch, rollback plan)

- Started [plans/rollback.md](plans/rollback.md) at the owner's request; `CLAUDE.md` now asks for a row before every deploy.
- Basic Pitch for takes and loops (see Current state). Checked: typecheck, 885 unit tests; browser tests for a synthesized chord and melody (all notes heard), the Looper hearing the test microphone's A4, templates, takes and media.
- **Already failing before this work** (they fail the same way on a clean worktree of the commit before it): `media.spec.ts` "<lab-lanes source=\"media\"> follows the musician's file" (playhead stays on Bar 1) and `takes.spec.ts` "Sing-Back records each answer" (Hear me never appears). Not investigated.
- Deployed from a clean worktree of `fd4320f`: sandbox (preview `15b3dfce.practice-lab-sandbox.pages.dev`) and hosting; live `/deploy-meta.json` reads `fd4320f`, and the model files load from `/models/basic-pitch/`.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (`<lab-sheet>` and the Score Player)

- Built `<lab-sheet>` (SDK) and the Score Player template, and moved the lesson score page onto the same engine; see Current state. Phases 1, 2, 4 and 5 of the Score Player plan are partly done; recording sync, a score library page, tab/fretboard views and sharing are not.
- Added the template's practice page, search text, matcher words, README row and pictures. These went into files the pop-progression session was editing at the time (`seo.ts`, `search-details.ts`, `template-match.ts`, `template-images.ts`, `templates/README.md`): only my lines were committed, theirs are still in the working tree.
- Deployed from a clean worktree of `562e0c2` (the working tree had the pop-progression session's unfinished edits): sandbox (preview `547745b0.practice-lab-sandbox.pages.dev`) and hosting; live `/deploy-meta.json` reads `562e0c2`. Live check: a score played on `/templates/score-player/edit`, cursor at bar 2, no page errors; `/practice/musicxml-score-player` returns 200.
- Checked: typecheck, 882 unit tests, 133 browser tests (templates, notation, score player, lesson scores, excerpts, sandbox, export, input). Not checked: a real MIDI keyboard in wait mode, a long multi-page score on a phone, transposing parts (they play as written).

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (tuner, Open Music Theory templates, lesson scores)

- Compared our pitch detector with pitchy (McLeod) on synthetic tones with controlled noise: ours kept (equal or better; about 10x on inharmonic bass). Fixed YIN reading low pure tones sharp in noise; tuner shows whole cents. `f765686`, sandbox and hosting deployed.
- From [open-music-theory.md](proposals/open-music-theory.md): Pop Progression Ear Trainer and Twelve-Tone Row Matrix (`3f380f8`, placeholder bars `96b86b2`), Scale Ear collections (`93e5ce9`). Hosting deployed after each.
- Lesson scores with OpenSheetMusicDisplay (`2679d3a`): sandbox `score.html`, `services/scores.ts`, `LessonScores`. Sandbox and hosting deployed; live `/deploy-meta.json` reads `2679d3a`. Score page CSP and script checked live.
- Wrote [plans/score-player.md](plans/score-player.md) (Soundslice-like player; plan only, three decisions for the owner).
- Checked: typecheck, 878 unit tests, lesson, excerpt, sandbox and template Playwright files. Not checked: tuner on a real instrument, a score on a phone or in the dark theme, a teacher's real `.mxl` export on the live site.

### 5 December 2026 · Bryan / Mac, desktop app (Opus) (FSRS and open-source research)

- Researched open-source projects like Practice Lab; written up in [proposals/open-source-inspiration.md](proposals/open-source-inspiration.md) (licences: GPL/AGPL ones are ideas only).
- Replaced the Leitner review schedule with FSRS (`ts-fsrs` 6.0.1, MIT) and added `lab.spaced`; the quiz template is v2. Committed `fc54af7`. Someone else's commit `71ed4b8` (handoff, `.gitignore`, exposure plan) landed on top and `main` was pushed with both.
- Deployed sandbox from `fc54af7` (preview `67f83208.practice-lab-sandbox.pages.dev`) and hosting: `/deploy-meta.json` reads `71ed4b8` (6 December, 01:18 UTC). Worker not redeployed (unchanged).
- Checked: typecheck, 870 unit tests, the template, today, resume and library Playwright files (two microphone tests failed only under parallel load and passed on rerun). Live: one card answered right on `/practice/music-theory-flashcards`.
- Not checked: a routine's review over several days (only unit-tested), a saved copy upgrading in a real browser with old boxes (covered by the e2e test). `ts-fsrs` declares Node ≥24; this Mac has 26, the repo says ≥22.12.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (YouTube library attach)

- A saved video can be attached to a lesson or routine from the YouTube library. A lesson plays that video on the page. Committed `0e0a5f8`. This note sits on top of it. Not pushed.
- Deployed hosting from a clean checkout of `0e0a5f8`. `/deploy-meta.json` reads `0e0a5f8` (6 December, 00:45 UTC). Checked live at 390 px: saved a video, attached it to a new lesson, the lesson showed the player, then removed it. No page errors and no sideways scroll. Worker and sandbox were not redeployed. The exposure-plan notes and `.gitignore` stayed uncommitted.
- Checked before the commit: typecheck, 860 root tests, 129 Worker tests, and both YouTube library Playwright tests.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (newest template)

- The Templates page features the template whose file was added most recently. Right now that is Random Chord Progression and Rhythm. Committed `9d8941b` and pushed (`4a0763f..9d8941b`, which also published the dialog-backdrop commits).
- Deployed hosting from a clean checkout of `9d8941b`. `/deploy-meta.json` reads `9d8941b` (6 December, 00:26 UTC). The live Templates HTML includes the featured box. The main bundle is `index-2ckkFHAd.js`. Worker and sandbox were not redeployed. YouTube library edits, the exposure-plan notes, and `.gitignore` stayed uncommitted and out of the build.
- Checked before the commit: typecheck, 860 root tests, 129 Worker tests, and 12 Playwright tests (public pages and resume).

### 5 December 2026 · Bryan / Mac, T3 (dialog backdrop)

- Confirm, paid-limit, calendar, and YouTube player dialogs close from a click on the backdrop, using the same `clickedDialogBackdrop` check as the tuner popup. A click inside the dialog stays in the dialog. Committed `702925c`. Not pushed.
- Hosting `/deploy-meta.json` reads `702925c` (6 December, 00:19 UTC). The live bundle `index-DYeoL-LI.js` contains the backdrop check. Home returned 200. This release also publishes the practice randomizer, which was already on `main` (`4a0763f`). `/practice/random-chord-progression` returned 200. The sandbox is preview `e3ad1e79.practice-lab-sandbox.pages.dev` and includes `lab.randomizer`. The roll was not tried in a browser on the live site. Worker was not redeployed (still `77e35cf1` from `e350be3`).
- Checked before the commit: typecheck, 857 root tests, 129 Worker tests, and 21 Playwright tests (YouTube library, calendar, library). The YouTube test closes the player by clicking the corner.
- Left uncommitted: YouTube library page, inline lesson player, exposure-plan notes, `.gitignore`, and the other session's Templates featured box. That box was saved after the hosting bundle was built, so it is not in this release.

### 5 December 2026 · Bryan / Mac, T3 (Grok) (newest template)

- The Templates page header now has a featured box for the template file added most recently, read from git when the app is built. It shows Random Chord Progression and Rhythm, with its picture, and opens `/practice/random-chord-progression`. A search hides the box when that tool doesn't match. Checked in the browser in dark and light, and at 390px. Not committed. The dialog-backdrop session's files were left alone.

### 5 December 2026 · Bryan / Mac, T3 (practice randomizer)

- Added `lab.randomizer` (a progression that starts at home and ends so it can loop, a one-bar rhythm, and a scale lick, repeated from a roll number) and the Random Chord Progression and Rhythm template at `/practice/random-chord-progression`. Lock a numeral and roll the rest. Color level can add a secondary dominant or a borrowed chord. Share image is `social/random-chord-progression.jpg`.
- Checked: randomizer unit tests, template checks, and the page in the browser (a new roll, a key change to G, and the count-in). Committed and pushed. Not deployed. YouTube library edits and the exposure-plan notes stayed uncommitted.

### 5 December 2026 · Bryan / Mac, Cursor (search descriptions)

- Every public page now has a longer description in its structured data, in `apps/web/src/library/search-details.ts`. The short line under the title, the search snippet, and link previews stay as they were. Home, About, Guides and each guide, Templates, Community, Terms, Privacy, and every built-in practice page are covered. Signed-in app pages stay `noindex`.
- Deployed hosting from `4e5785c`. `/deploy-meta.json` reads `4e5785c` (6 December, 00:09 UTC). Checked live: interval ear training, Templates, home, About, a guide, and Privacy. Each meta description is still the short snippet (under 160 characters). The structured-data description is the longer one (about 600–700 characters). Worker and sandbox were not redeployed. Not pushed. The in-progress Practice Randomizer was left out of this deploy; that session still has it uncommitted.

### 5 December 2026 · Bryan / Mac, T3 (admin advertising deploy)

- Finished the Admin Advertising section and deployed it. The panel matches the December 5 recheck: billing blocker cleared, ad still under review, campaign enabled and not serving. `/deploy-meta.json` reads `d5592f0` (23:42 UTC), on top of `d4b085b`. The live admin script contains Advertising, Practice Lab Campaign, and "not serving yet". Export all is still in the Your tools script. Hosting only. Not pushed. The chromatic tuner stayed local.

### 5 December 2026 · Bryan / Mac, Cursor (chromatic tuner)

- Added a chromatic tuner for any instrument: `templates/chromatic-tuner.html`, practice page `/practice/chromatic-tuner`, and `lab.tuning.instruments` (guitars, basses, ukuleles, orchestral strings, banjo, and B♭, E♭ and F winds). `<lab-tuner instrument>` shows the nearest string and cents to a tenth. The needle eases over about a quarter of a second and jumps when the note changes.
- Tools that hear an instrument (microphone, MIDI, or a recorded input) get an Open tuner link. It opens the chromatic tuner in a popup; clicking outside the popup closes it and stops that microphone.
- Pitch detection is YIN (FFT, as in aubio) refined on the spectrum, on an 8192-sample window. Steady tones from the guitar's low E up read within a tenth of a cent; the lowest bass notes within about a third of a cent. In the browser, the popup heard A4 a little flat and read in tune, and a click outside closed it.
- Pushed `e350be3` and deployed it. Hosting `/deploy-meta.json` reads `e350be3` (23:48 UTC). Worker `77e35cf1-eb61-4a68-a19f-969ef3569bb3`. Sandbox preview `213dd6d2.practice-lab-sandbox.pages.dev`. `/practice/chromatic-tuner` returned 200, and the pitch-matching page includes Open tuner. Uncommitted YouTube and dialog edits were left out.

### 5 December 2026 · Bryan / Mac, T3 (export all deploy)

- Deployed Your tools Export all. `/deploy-meta.json` reads `d4b085b` (23:24 UTC). The release is the live YouTube commit `68be136`, the Polyrhythm keyboard fix, and `8fae49d`. The live Your tools script contains "Export all". Home and the Bing verification file returned 200. Hosting only. Not pushed. Worker and sandbox were not redeployed.

### 5 December 2026 · Bryan / Mac, T3 (Polyrhythm hosting deploy)

- Finished the hosting release that stopped while the public pages were being generated. Clean checkout `/tmp/practice-poly-release-3561c71` is `3235b33`: YouTube release `68be136` plus the keyboard fix from `3561c71`. Firebase Hosting `/deploy-meta.json` reads `3235b33` (23:05 UTC). The live Polyrhythm script, YouTube library script, practice page, and main bundle match that build byte for byte. The script includes the focus move after a voice or input change. Hosting only. Not pushed. Worker and sandbox were not redeployed. Saved copies of the trainer keep their old code.

### 5 December 2026 · Bryan / Mac, T3 (export all tools)

- Your tools (`/tools`) has Export all. It downloads `practice-lab-tools.zip`, one HTML file per current tool, the same file a single export saves. Search does not limit it. Duplicate titles are numbered. Empty libraries hide the button. Unit tests and the browser test passed. Not committed or deployed.

### 5 December 2026 · Codex / YouTube attachments and dialogs

- Firebase Hosting live at `68be136`, verified via deploy metadata. Library-to-lesson/routine attachment, inline lesson video, and native modal backdrop dismissal. Isolated release checkout `/tmp/practice-youtube.bWrW6o` contains `747181f`, `5d789ce`, and `68be136`; carry these changes into the next release. No push. Typecheck, 819 root tests, 129 Worker tests, and both YouTube browser tests passed. Real YouTube playback and signed-in production writes were not tested.

### 5 December 2026 · Bryan / Mac, Codex (polyrhythm keyboard fix)

- Reproduced the reported zero-hit behavior with native F/J key events: selecting a voice leaves focus on a select, and the trainer ignores all keys from selects. Focus now moves to the active pad after voice/input selection. F/J also work for the corresponding single voice; labels and instructions updated, template v2.
- Added real keyboard regression coverage and audio-clock-timed Space inputs: all three hits score without stopping playback. Existing test had called tap() directly and missed the input issue. Four focused browser tests passed; single-voice F/J assertions subsequently passed. Typecheck, 820 unit and 129 Worker tests pass. Initial real-time test sampled too slowly and missed its targets; corrected polling to 10 ms, no scoring/tolerance changes.
- No push or deploy. Existing saved/customized copies are not rewritten. Pending Ads/Admin and other sessions' YouTube changes stay outside this fix. No microphone claim: user confirmed keyboard input.

### 5 December 2026 · Bryan / Mac, Codex (Bing Webmaster Tools)

- Confirmed Bing's canonical property and successful imported sitemap; 70 discovered URLs, no warnings
  or errors. URL Inspection showed Community discovered but not crawled. Recommendations had no data.
- On build `43f3521`, all 72 live sitemap URLs passed HTTP, canonical and initial HTML checks. Three
  Fretboard Intervals community pages share a title and description. Documented the duplicate review,
  IndexNow setup and reporting steps. No live submissions or account changes.
- Added Bing shortcuts under Admin → Services and tools → Analytics and search. Typecheck, 820 unit
  tests, 129 Worker tests and 6 public-route Playwright tests passed. Browser coverage includes the
  guest admin gate; the Bing entries were checked in unit tests. No push or deploy.

### 5 December 2026 · Bryan / Mac, T3 (push and hosting deploy)

- Pushed `main` to origin at `532173a` (`d2de210..532173a`). Deployed Firebase Hosting from a clean checkout of that commit. `/deploy-meta.json` reads `532173a` (22:46 UTC). Home, Templates, and https://practicelabmusic.com/BingSiteAuth.xml returned 200 (`application/xml`, 85 bytes). Hosting only. The Worker and sandbox were not redeployed. Uncommitted Abort and start, search images, and the Admin Advertising section stayed local.

### 5 December 2026 · Bryan / Mac, Codex (payment update recheck)

- Fresh Billing summary no longer shows account billing-information blocker after owner payment update. Last payment now $10 manual on Dec 5; balance $0, no upcoming payments. Current-month payments card still $0: reconciliation not confirmed. No agent payment or method changes. Settings still showed no backup; owner then said it was added, final assignment unconfirmed. Fresh Ads page still Pending / Under review. Enabled campaign can spend once approved.
- Updated Admin snapshot, Services, runbook and exposure summary. Typecheck checked for this update; prior targeted service tests passed. Not deployed or committed; other sessions' changes untouched.

### 5 December 2026 · Bryan / Mac, Codex (Ads billing and management audit)

- Read-only Ads review: published **Practice Lab Campaign**, enabled, Search, $50 total Dec 5–30 (GMT), Eligible (Learning). An unfinished Performance Max draft remains. Billing balance/current-month net cost $0, no upcoming payment, Postpay and a primary method present. No backup method is a separate warning; it does not establish why the billing-information blocker remains. Ad Pending / Under review, strength Poor. No live campaign, card, billing or agreement changes made.
- Networks include Search partners and Display; AI Max on; Target ROAS 200%, account-default Page views. Recorded these differences from the plan. Published ad copy differs from the earlier draft; ad-table link uses HTTP www homepage. Geographic/language settings, final URL redirects, keyword match types, conversion implementation and linked Cloud balance/profile isolation not verified. Old performance ranges excluded launch day; no claim of zero launch-day traffic.
- Added `docs/features/google-ads.md` (evidence, open issues, operation/pause steps, reporting caveats). Updated exposure plan/docs index. Added Admin Advertising navigation/section, dated snapshot, issues and dashboard links; Services entry uses the same link source. It cannot read live spend or pause ads. No private payer/card data stored.
- Typecheck and targeted admin Services tests (2) pass; diff whitespace check passed. Not browser-tested locally, not pushed, committed or deployed. Other sessions' work is untouched. Local changes remain for review/release; runbook GitHub links become usable once pushed.

### 5 December 2026 · Bryan / Mac, Codex (template image cache fix)

- Deployed `43f3521` to Firebase Hosting. The first screenshot release reused the 35 existing thumbnail URLs, which browsers could cache for 24 hours. All 39 cards and share previews now use a revision parameter, and the catalog banner is a collage of real tools.
- Typecheck, 816 root and 126 Worker tests, and three browser tests passed. A Chromium tab seeded with cached paintings loaded the screenshot replacements without clearing its cache. The live 39 cards, share tags, banner, and all 78 versioned assets matched the build. Hosting only. No push.

### 5 December 2026 · Bryan / Mac, Codex (template screenshot release)

- Deployed `d77cb2f` to Firebase Hosting from a clean detached worktree. The Firestore rules dry run passed. A concurrent session added the Bing verification file from `1591346` to the build. Hosting only.
- Verified the live deploy marker, all 39 catalog thumbnail references, the Open Graph and Twitter images on all 39 practice pages, and the bytes of all 78 live assets. Typecheck, 815 root and 126 Worker tests passed in the deploy worktree. No push.

### 5 December 2026 · Bryan / Mac, T3 (Bing verification)

- Added `apps/web/public/BingSiteAuth.xml` (`1591346`) and noted it in the search docs and roadmap. It went out with the hosting release whose `/deploy-meta.json` reads `d77cb2f` (22:23 UTC). Live check: https://practicelabmusic.com/BingSiteAuth.xml and the web.app copy return 200, `application/xml`, 85 bytes, the file Bing provided, with no redirect. The Google verification file still returns 200. Not pushed. The owner still clicks Verify in Bing Webmaster Tools and submits `https://practicelabmusic.com/sitemap.xml`.
- This folder's unfinished Abort and start and search-image edits were not part of the build. Hosting only.

### 5 December 2026 · Bryan / Mac, Codex (Google Ads campaign draft)

- The user clarified the campaign should introduce Practice Lab Music as a whole. Alternate Ads account `541-016-8637` lists `Search-1` under Draft campaigns with seven broad-site keywords, seven headlines and two descriptions; other assets remain incomplete. An earlier Performance Max draft is also listed. Neither is published or enabled. Search-1 budget screen shows $50 campaign total (Dec 5–30) but also reports a save error and flags Budget/Review; confirm successful saving before resuming. This is not a launch authorization. No payment method or billing setup was added. The alternate account's linked Cloud balance remains unverified.
- The user completed the Enhanced Conversions consent step during browser takeover. Confirm account-level data settings before launch.
- Updated `docs/plans/exposure-plan.md` and the Admin Services entry/tests to match draft status, budget and billing uncertainty. Google Ads overview visibly lists Search-1 under Draft campaigns, and the account still shows zero campaigns. No tests were run; nothing was deployed or committed.

### 5 December 2026 · Bryan / Mac, Cursor (abort and start, search pictures)

- Committed `0bf9196` and deployed it from a clean checkout. The Worker is `e49a408e`; migration `0012_busy_run.sql` applied first. Firebase Hosting `/deploy-meta.json` reads `0bf9196` (22:49 UTC). Firestore rules dry run passed. Not pushed.
- When free AI says a request is already running, the Workshop, lesson cleanup and the planner show Abort and start. That sends `X-Replace-Running` and the new request takes the account's slot. Checked before the commit: typecheck, 819 unit tests, 129 Worker tests.
- Live HTML: home, About, Guides and Community point at their own jpg. Templates points at `template-catalog.jpg`. Terms stays on `home.png`. The Google Ads admin files in this folder were not in the commit or the build.

### 5 December 2026 · Bryan / Mac, T3 (deploy finished artwork)

- Deployed `8702001` to Firebase Hosting from the clean pending-release checkout. `/deploy-meta.json` reads that
  commit (21:53 UTC). Practice pages no longer include the large illustration; the Polyrhythm page's `og:image`
  is still the jpg, and Accidental Practice and Echo a Phrase return 200. Hosting only. Not pushed.
- The unit test for practice artwork passed before the deploy. The author of `44dc5e8` had already run typecheck,
  815 unit tests, 126 Worker tests, and 14 browser tests.
- Left unfinished, so not deployed: Abort and start (the button component and migration `0012` are untracked; the
  Worker and page wiring is still in the stash), and the template-screenshot capture (an uncommitted script and
  route edits, still in flight).

### 5 December 2026 · Bryan / Mac, Codex desktop (pending changes release)

- Pushed and deployed `641e2c0` from a clean checkout. It includes Workshop publishing, the version dropdown,
  practice title alignment, three template updates and the docs reorganization. Firebase Hosting was the
  only release target. The unfinished Abort and start component and migration `0012_busy_run.sql` remain local
  with their implementation in a stash.
- Typecheck, 815 unit and 126 Worker tests passed. In browser checks, 115 passed on the first run, two on
  retry, and the sign-in prompt passed with Firebase configured. Production smoke checked the public
  URLs, canonicals and sitemap and exercised all three changed practice tools in phone-sized Chromium.

### 5 December 2026 · Bryan / Mac, desktop app (Claude coordinator: release `4cd2d3f`)

- **Live from `4cd2d3f`** (pushed to GitHub): site, sandbox and Worker (`a0a8552b`; no D1 migrations pending).
  Integrated on `claude/release-dec5` in a scratch worktree (the main checkout had staged files then): easy wins 1–2
  (`165a495`), the three e2e fixes (`e7a5fb1`: planner effort low by default, drops under the toast, looper test),
  reuse-next items 1–6 (`claude/reuse-next-52ea08`) and performance-next 1–5 (`claude/perf-next-54434d`, with
  `994e139` mounting the media and video panels statically again). Local `main` fast-forwarded to it.
- Checks: typecheck, 811 unit, 126 Worker; full Playwright 235 passed, 2 skipped; the live-lesson suite (Chromium,
  Firefox, WebKit, mixed pairs) 24 passed, 6 skipped. Live `/deploy-meta.json` reads `4cd2d3f`; `/`, `/templates`,
  `/calendar`, `/live` return 200; the sandbox's `run.html` matches the build.
- **Gotcha:** `media.spec.ts` "<lab-lanes source="media"> follows the musician's file" fails whenever `.env.local`
  (real Firebase config) is present, on unchanged `main` too; it passes without it. Test-environment issue, not
  investigated further.
- Not checked: Google sign-in on real phones (Auth now loads at startup only on a device that was signed in), the
  shared microphone code with headphones on a real device, the `.ics` import on a phone, lessons by hand signed in.

### 5 December 2026 · Bryan / Mac, desktop app (reuse-next)

- Branch **`claude/reuse-next-52ea08`** (own worktree, not merged, pushed or deployed), one commit per item of
  [reuse-next.md](plans/reuse-next.md), behaviour unchanged except where noted:
  1. `866f484` one raw microphone (`services/raw-mic.ts`: constraints, the missing-microphone sentence,
     stopping tracks, `addWorklet`) for tool input, the looper, takes, `/audio` and live lessons. Visible: the
     looper and takes now show "This browser can't use the microphone here." on its own (it was a lower-case
     copy after "Couldn't open the microphone:").
  2. `2989269` one peak loop (`services/peaks.ts`); edges and rounding are arguments; outputs pinned in a test.
  3. `b2b1eaf` lessons on `IndexedDbRecords` / `FirestoreRecords` at the same database, store and Firestore
     path. Not checked by hand while signed in (the e2e suite runs as a guest).
  4. `4e23d8d` one Markdown splitter (`app/markdown.ts`) and `parseInline` for page copy, admin chat and page
     help, with the link rule passed in; help still links only this site's paths. Visible in help only:
     emphasis, inline code, headings and code fences render instead of showing their marks.
  5. `de2d7d7` `SECRET_PATTERNS` in `packages/protocol` (`secrets.ts`). **Deploy the Worker and the app from
     the same commit.**
  6. `5728e1d`…`b97755f` `workerFetch` (`services/worker-request.ts`, explicit `appCheck`), one caller per
     commit: completion codes, billing, help credits, admin chat status, Credits page, admin page, TURN relay.
     `protected-requests.test.ts` is unchanged and passes.
- **Skipped:** item 6's `services/publish-check.ts` (the publish panel is in flight); item 7, template pieces
  (several days, changes the AI's prompt, needs a sandbox deploy first, `npm run bench` spends money, and
  templates have uncommitted work in the main checkout).
- Checked: typecheck, 795 unit tests (Worker included), live lessons 24/24, and Playwright input, looper, takes,
  timing, templates, lessons, media, help, public, about, guidance, generate, models, settings, today and
  community on ports 5393/5394. With other sessions loading the machine (load average about 40), some timing
  tests failed and then passed alone; the looper's "checking the input" step also fails now and then on the
  base commit. `media.spec.ts:299` (lanes follow the file) fails on the base commit too. `feedback.spec.ts`
  skips itself (no Formspree form in this build). Not done: headphones on a real device for item 1.

### 5 December 2026 · Bryan / Mac, desktop app (perf-next)

- Branch **`claude/perf-next-54434d`** (own worktree, not merged, pushed or deployed), one commit per item of
  [performance-next.md](plans/performance-next.md); numbers are in its Results section.
- 1: the templates list shows 640 px WebP copies (`public/social/thumbs/`, `npm run card-thumbs`); all 47
  pictures 9.5 MB → 1.3 MB. 2: `firebase.json` caches `/social/**` for a day (drop that commit to keep
  `no-cache`). 3: `ToolFrame` loads the recorder, looper and media panels only for tools that ask
  (`ToolFrame` chunk 25.4 → 9.8 KB Brotli). 4: Firebase Auth loads at startup only on a device that was signed
  in (flag `practice-lab:signed-in`); otherwise at the first tap or sign-in. Homepage JS **327.0 → 308.5 KiB**
  Brotli for new and signed-out visitors (entry 188.3 → 169.4). 5: measured only: zod is 91 KB raw in the
  entry and `zod/mini` cut a prototype from 22.1 to 6.4 KB Brotli; Tone and its shim are ~44% of the sandbox's
  `run-*.js`.
- Checked: typecheck, 780 unit, 126 Worker, full Playwright (232 passed; 4 failures that also fail on
  `2678b9f`: `public.spec.ts:28`, `calendar.spec.ts:102`/`:172`, `models.spec.ts:34`). Auth paths checked on a
  dev server with stand-in Firebase and a stored user (signed-in devices never show the guest view). Not run:
  the emulator live-lesson suite (no Java on this Mac).
- **Before release, on real devices and live:** Google sign-in on an iPhone (Safari) and Android, including as
  the very first tap of a fresh visit; a returning signed-in cold load; checkout with App Check; free and paid
  AI; publishing; live lessons; Safari takes/looper straight after opening a tool; live PageSpeed; and
  `curl -sI` a `/social/` picture for the cache header after deploy.

### 5 December 2026 · Bryan / Mac, T3 (sidebar)

- **Deployed `56fc47c`** to Firebase Hosting from a clean checkout. `/deploy-meta.json` reads that commit
  (21:09 UTC). Guides is gone from the side menu under More; the footer still links to it, and the homepage
  "See how it all fits together" link does too. Firestore rules dry run compiled. Hosting only: no Worker,
  no sandbox. Not pushed. The commit also includes doc-folder moves that were already staged (history,
  maintenance, plans, reference). The new practice tools and other sessions' uncommitted files were not shipped.

### 5 December 2026 · Bryan / Mac, desktop app (easy wins 1–2)

- **On branch `claude/easy-wins-1-2-16ee2a` as `165a495`**, not merged, pushed or deployed. Items 1 and 2 of
  [easy leftovers](plans/easy-wins.md) are done there (the plan doc is untracked, so its status line was not
  edited: items 1–2 can be marked done when it is committed).
- Item 1: the generator prompt's "How to build a good tool" says new tools start easy (playable from the first
  press, slow tempo with the click on and only the notes the exercise is about, one guided-to-free setting);
  `generator.test.ts` asserts the three sentences. No live generation.
- Item 2: **Add to my calendar** on the Calendar page asks for a start time (default 9:00) and downloads
  `practice-lab.ics` for the week on screen and the next three (`calendar/AddToCalendar.tsx`, pure builder
  `services/calendar-ics.ts` with unit tests for escaping and 75-octet folding). Floating local time,
  `DURATION` from `totalMinutes`, uid `practice-lab-{date}-{routine ids}@practicelabmusic.com`. With nothing
  planned it says so instead of downloading. Not tried on a real phone's calendar import.
- Checked: typecheck, 780 unit tests, 126 Worker tests, `generate.spec.ts`, and the new calendar e2e test
  (ports 5383/5384). ⚠️ Two older calendar tests fail on this branch **and without the change** today
  (Saturday 5 December): "the planner proposes changes…" and "routines dragged from the tray…" (3 slots
  expected). Likely date-dependent; not investigated.

### 5 December 2026 · Bryan / Mac, Codex desktop (adoption deploy)

- Published `8c31953` to Firebase Hosting from a clean detached checkout with the owner's approval.
  The Firestore rules dry run compiled successfully. The release published Hosting only.
- Verified the public release metadata, homepage drill link, canonical, guide and sitemap. Phone-sized
  Chromium and WebKit each completed two cycles and restarted. Chromium sent one start and one activation
  in the tagged session. WebKit played through with analytics blocked. Real phones and GA4 reporting remain open.

### 5 December 2026 · Bryan / Mac, Codex desktop (adoption)

- Added a signed-out Library link to the two-minute timing drill, moved the drill ahead of its artwork,
  and set two bars of clicks, two silent bars and a fixed tempo as the new Gap Click defaults. The drill
  suggests a next exercise on stop after a full cycle. Added tagged links, outreach drafts and a seven-day
  check to the exposure plan. Prepared a 20-second vertical clip with the actual click pattern.
- Verified the live funnel in signed-out Chromium, with analytics blocked and with collection on. On
  `06538f1`, the tagged page view and both practice events shared a session. Verified the sitemap and
  drill indexing in Google Search Console. GA4 reporting, Bing and real-phone audio remain open.
- Clean snapshot checks included typecheck, web build, 772 unit tests and the focused browser suites.
  Worker tests passed. The adoption changes are local. No outreach, spend, push or deploy from this session.

### 5 December 2026 · Bryan / Mac, T3 (easy tools)

- Wrote the three practice tools from [easy leftovers](plans/easy-wins.md): Keyboard Note Finder can name the
  lit key, Accidental Helper (`/practice/accidental-practice`) asks which sign a note takes in a key, and
  Echo a Phrase (`/practice/echo-a-phrase-by-ear`) plays a short phrase, scores the tapped rhythm, then asks
  for the notes on the keyboard. No SDK change. The new pages borrow an existing share picture, so
  `public/social` stayed untouched. Checked: template lint, the SEO page list, and the Playwright tests for
  these three tools (load, both keyboard directions, the accidental staff, pitches, and the rhythm score).
  Not committed. Not deployed. The generator prompt and the calendar file are still open on that plan.

### 5 December 2026 · Bryan / Mac, desktop app (task 1a: live lessons in Safari and Firefox)

- **On `main` as `fd67c83`** (test-only: `playwright.live.config.ts`, `tests/live/live-lesson.spec.ts`), from
  `claude/live-lessons-browsers` rebased on `main`. The live suite runs in Chromium, Firefox and WebKit, plus three
  mixed pairs (Chromium→WebKit, WebKit→Firefox, Firefox→Chromium) checking video and music-mode audio both ways.
  **No Safari or Firefox app bug found.** Test-side fixes: contexts closed after each test (WebKit slowed down from
  leftover calls), Firefox's media permission is a preference and it has no phone emulation, and Firefox's full
  screen resizes the window, so on-screen checks use the window's own size. 24 passed, 6 skipped, twice in a row.
- `cf27eef` (on `claude/live-lessons-fix-5dcfd8`) is superseded: `8b8f139` on `main` has identical live-lesson code.
- Not pushed, not deployed (nothing to deploy). Not checked: a real iPhone or desktop Safari with a real camera
  (task 1a now covers that).

### 5 December 2026 · Bryan / Mac, desktop app (cleanup, reuse and performance pass)

- Branch `claude/keen-wilbur-ba956d`, on top of `main` `02898b2`, merged into `main` the same day. Removed
  unused code; folded together the download, local-day, WAV, marker-id, count-in and profile tool-card copies;
  kept the practice pages' copy out of the first download (homepage JavaScript 332.2 → 327.0 KiB Brotli with a
  stand-in config). Plans: [codebase survey](plans/codebase-survey.md), [faster loading](plans/performance-next.md),
  [shared code](plans/reuse-next.md), [large modules](plans/large-modules.md). `packages/sdk` changed, so the next
  sandbox deploy carries it.
- Checks: typecheck, 772 unit tests, 126 Worker tests. Full Playwright before the rebase: 230 passed, 3 skipped,
  5 failed. **All 5 also fail on unchanged `main` `02898b2`:** `calendar.spec.ts` "the planner proposes changes"
  (the request's effort is `medium`, the test expects `low`) and "routines dragged from the tray" (2 slots, expects
  3; 5 December is a Saturday), `looper.spec.ts` "records a loop in bars" (`looper-recording` never appears), plus
  the two known ones without `.env.local` (`models.spec.ts`, `public.spec.ts`). Because of the looper failure, the
  browser did not reach that test's WAV save; the new writer was compared byte for byte with the old one instead.
- Not checked: live-lesson downloads (needs the live suite), sign-in, real devices.

### 5 December 2026 · Bryan / Mac, desktop app (three e2e failures on `main`)

- Branch `claude/frosty-franklin-7c9a64`, not merged, pushed or deployed.
- **Planner effort (app):** `0dd7875` made the planner send the shared effort, so with nothing saved it ran at
  medium instead of low. It now sends low until the musician picks an effort, and its Options panel shows Low.
- **Routine drag (app):** dragging across past days raises the "Past days can't be planned" toast mid-drag, and
  it swallowed a drop near the bottom of the window (seen on a Saturday). The toast now lets the drop through.
- **Looper Pedal e2e (test):** Record was refused with "Too many requests" (a tool gets 10 requests a second;
  the test set up faster than a person can). It waits first, uses a tall window, and presses Keep and Delete
  from the keyboard, because a press into the tool's frame is sometimes lost just after the page moves.
- Checks: typecheck, 771 unit, both spec files (13 passed). The looper test alone, 80 runs on 4 workers: 79
  passed; the miss was the input check reading no level from the fake microphone for 5 s.
- `PlannerChat.tsx` is also in the `abort-and-start` stash: expect a one-line merge there.

### 5 December 2026 · Bryan / Mac, T3 (easy plan from ideation)

- Read the ideation folder against the templates and the proposals. The eight cheap Apple fixes and the
  mobile layout notes are already shipped. Rhythm Reading already has one-take sight-reading and Hear your
  timing. Chord Play-Along already moves a progression through the keys. Tap tempo is already on `<lab-tempo>`.
- Chose five small items and wrote them up as [plans/easy-wins.md](plans/easy-wins.md), linked from the docs
  index and open task 21. The proposal lines for those three drills now say shipped. Nothing built, nothing deployed.

### 5 December 2026 · Bryan / Mac, desktop app (looper leftover)

- `d53e8af` (branch `claude/take-recording-d2fb0f`) is settled: its looper docs, the phone position of the looper's
  recording sign and the 390 px test were already on `main` (via `2ab1ff4` and later, newer wording) and live since
  `4dade13`. The one missing piece, an e2e wait for normal speed and forwards before saving, is **`69960c4`** on `main`.
  It is a test only, so nothing waits on a deploy. Checks: typecheck, 771 unit, looper and takes e2e (8 passed).
  Both branches `claude/take-recording-d2fb0f` and `claude/looper-leftover` can be deleted. Not pushed.

### 5 December 2026 · Bryan / Mac, Cursor (docs layout)

- Reorganized `docs/` without folding the session handoff, the setup guide, and the roadmap into one file. The [index](README.md) now says which is which.
- Moved the finished 1 December branch record and the finished autonomous-task list to [history](history/README.md). Moved the Reddit draft next to the exposure plan, the interview guide to `reference/`, and Bryan's notes from the misspelled `maintainance/` folder to `maintenance/`.
- Setup (`handoff.md`) is only how to get a machine running and publish. The November "where things stand" section was stale and is gone; deploy state stays in this file.
- The security proposal no longer repeats the open-findings list. That list stays in [security work still open](security/remaining.md), and phase 21 stays the checklist. The proposal keeps the privacy rules for new SDK capabilities.
- Ideas stay in [ideation](ideation/README.md) as written. Proposals stay the status list. No code, deploy, or product change.

### 4 December 2026 · Bryan / Mac, desktop app (tool pictures)

- **Tool pictures, deployed (`4dade13`, the person asked):** sandbox preview `ca1c46ab.practice-lab-sandbox.pages.dev`, Worker version `cecfcf42-3455-4aa0-9551-68f0795730ad` (no migration), rules, then the site (`/deploy-meta.json` reads `4dade13`; Sign in with Google checked live). a tool built with AI (versions `created`, `changed`, `repaired`) gets a
  picture of itself 2.5 s after it first runs in the Workshop or on its tool page. The sandbox draws its own page
  (`apps/sandbox/src/snapshot.ts`, new `snapshot` messages); the picture is kept on the `ToolRecord` (`thumbnail`) and
  shown on the library card in place of the label square. Template copies and hand edits keep the label. Published
  tools carry it as `community/{id}.image` (community card picture), and the Worker serves it at
  `/community-image/{id}.jpg` for the page's `og:image` and structured data (Google results, link previews).
  See [04 sandbox and protocol](code-architecture/04-sandbox-and-protocol.md#tool-pictures).
- Pictures exist only for AI tools run after the deploy, so no community tool has one yet; pre-rendered
  community pages pick theirs up at the next site build. Not yet seen live: a real picture taken on the live site.
- Verified: unit tests (web 771, Worker 126), `tests/e2e/tool-picture.spec.ts` in Chromium (the picture shows
  styles, a `::before` and a canvas), community, generate, library, sandbox, public and templates e2e (three
  timing failures under a full parallel run passed on rerun). Not checked: Safari and Firefox (if they taint the
  canvas there is simply no picture), a real Google crawl.

### 4 December 2026 · Bryan / Mac, desktop app (sign-in outage)

- Sign-in was broken on the live site after the `0f1526b` deploy: the bundle had no Firebase config. Rebuilt and
  deployed **`62178a8`** (the same code plus a build guard) from a clean worktree with `.env.local` copied in, 21:10 UTC.
  Checked live: Settings shows Sign in with Google and the button opens the Google popup. A full sign-in by a person
  was not done.

### 4 December 2026 · Bryan / Mac, desktop app (audio interface input, looper rework)

- **`65f3a8c`** on `main`, deployed (the person asked) to the sandbox and then the site from a clean worktree.
  Live `/deploy-meta.json` reads `65f3a8c`; the served looper and ToolFrame chunks and the sandbox runtime carry
  the new code. Not pushed. The branch `claude/interface-input` can be deleted.
- **Looper:** `lab.looper.setInput({ channel })`, 0 mixes every input of an interface (the average), 1–8 records
  one input; `state.input.channel`/`channels`; a channel the device doesn't have is mixed. `lab.looper.monitor(on)`
  checks the level before recording (from a press; the app shows "Looper checking the input" with Stop; it stops on
  a recording, an input change, or after 60 s). `lab.looper.pedal()` is the one-footswitch logic for tools built on it.
- **Looper Pedal template:** separate Play and Stop (Stop cancels a count-in, keeps a recording without playing),
  a hint line saying what the next press does, beat marks on the bar, tap tempo, keys (Space, Enter, Z, Shift+Z, T;
  hidden on touch screens), tempo and length locked once a loop exists, an Input channel select and Check input meter.
- **Takes:** under tools that call `lab.takes.record` (Sing-Back), a "Recording from …" picker: device, input
  channel, Check input. Kept on this device (`practice-lab:record-input`). Multi-channel inputs go through an
  AudioContext to a mono stream; a one-channel mic is recorded as before.
- Checks: typecheck, 755 unit tests, looper and takes e2e, `templates.spec.ts` and `sandbox.spec.ts` (failures
  under four workers passed on rerun). **Gotcha:** "Looper Pedal records a loop in bars…" flakes on unchanged
  `main` too (2 of 6 runs alone, at the Record step); this change made it no worse (1 of 6).
- **Not tried:** a real audio interface (input 2 alone, all inputs mixed), Safari or an iPhone (a suspended
  AudioContext would record silence on a multi-channel input), and nobody has listened.

### 4 December 2026 · Bryan / Mac, T3 (feedback issue)

- Send feedback files the public GitHub issue on its own. If Formspree refuses the email, the issue is still created, and the page says so. A key is still emailed only, not posted.
- **Deployed** the site from `0f1526b`. `/deploy-meta.json` reads **`0f1526b`** (21:05 UTC). The live page says the email and the issue are sent separately. Worker and sandbox were not redeployed. Not pushed. Not tried: a real feedback message on the live site.

### 4 December 2026 · Bryan / Mac, T3 (security audit)

- Combined [GitHub issue 18](https://github.com/bgoonz/MusicLab/issues/18), the 1 December audit, and a source pass. Easy fixes are in `5823a1f`. What is left is [security work still open](security/remaining.md).
- **Deployed** the site (`/deploy-meta.json` is **`5823a1f`**, 20:50 UTC), the Worker **`92d1cab5-b53f-4b23-a4f1-31fbe6309383`** (no new migration), and the Firestore rules (https-only profile links). Sandbox was not redeployed. Not pushed.
- Checked live: HSTS, camera off on `/` and on for `/live`, `/security.txt`, the `/.well-known/security.txt` redirect, and the About page's private-report line. Worker unit tests for feedback passed before the commit. Not tried: filing a real feedback issue, or a profile save.
- `fa59b15` landed on `main` after this deploy (fretboard, relay lesson check, two templates). It is not live. The lesson check is not in Worker `92d1cab5`.

### 4 December 2026 · Bryan / Mac, T3 (reusability audit)

- Read-only pass. Wrote [plans/reusability-audit.md](plans/reusability-audit.md) and linked it from
  the docs index, the architecture index, and open task 20. No code changes: the looper, takes,
  fretboard, Worker, workshop, and practice page were already being edited. Nothing deployed.

### 4 December 2026 · Bryan / Mac, desktop app (fretboard highway, relay tie, two templates)

- **`<lab-note-highway for>` a `<lab-fretboard>`**: notes fall onto their fret, show the fret number and are
  coloured by string; `show()` takes `{ string, fret }` (0 is the lowest string) or a pitch.
- **TURN relay tied to an active lesson** (security audit, the last open part of task 32): the host or guest of
  an open, unexpired room only; the live page sends `roomId`. Not deployable in effect until the relay
  secrets are set (open task 4).
- **Templates:** `key-signature-writer` (Theory, `<lab-staff-input key-signature>`) and `tab-riff-trainer`
  (Technique, `<lab-tab>` with the fretboard highway), with practice pages `key-signature-practice` and
  `guitar-tab-riff-trainer`. Both pages borrow an existing picture (`socialImage`); painted ones are wanted.
- Checked: typecheck, 753 unit and 120 Worker tests, `notation.spec.ts` and `templates.spec.ts` (92 passed; "the
  sing-back check" failed once under four workers and passed 6 of 6 alone). Nobody has played along or listened.
- **Deployed** (the person asked) from a clean worktree of `fa59b15`: sandbox, site, then Worker `f93f0bbd`. Live
  `/deploy-meta.json` reads `fa59b15`; both new pages return 200 and run (the riff trainer's notes fall live).
  Not pushed to GitHub.

### 4 December 2026 · Bryan / Mac, T3 (browser DAW research)

- Wrote [docs/proposals/browser-daw.md](proposals/browser-daw.md): open-source browser DAWs, which
  licences allow commercial use, and a recommendation to keep a host timeline on the saved audio
  library instead of embedding openDAW or any other DAW. Linked from the proposals index and from
  media item 3. Nothing built, committed, or deployed.

### 4 December 2026 · Bryan / Mac, desktop app (live lessons in Safari and Firefox, parked)

- The person asked to fix Safari and Firefox, then parked it. Automated two-browser calls in Firefox, WebKit and
  mixed pairs all connect (video and music-mode audio both ways); no app bug found. Test work is on
  `claude/live-lessons-browsers` (`c675f65`), unmerged, last run 22 passed / 2 test-side failures (fixed, not
  rerun). See Open task 1a. Nothing deployed.

### 4 December 2026 · Bryan / Mac, desktop app (deploy mistake, undone)

- Asked to "deploy anything that is done", this session deployed the Worker and the site from an old
  release branch (`b75907e`) over the newer live `8260f99` without re-checking main. Live was behind for
  about 20:24–20:28 UTC. Undone: Worker rolled back to `7ad7b76e` (100%), sandbox and site redeployed
  from `8260f99` (sandbox serves the same bundle as before; `/deploy-meta.json` says `8260f99`).
  Checked `/`, `/videos`, `/about` and a practice page return 200. Nothing new from this session is live;
  the backing-styles extras were already in `8260f99`.
- Rule this taught: right before any deploy, fetch main, read Current state and the live
  `/deploy-meta.json`, and never deploy a commit older than what is live.
- `claude/backing-styles-c44f29` and `claude/release-dec4` are obsolete and can be deleted.
- Then deployed latest main `e0c6e12` (site and sandbox; the Worker is unchanged since `0dd7875`, so it
  stays `7ad7b76e`). Typecheck and SDK unit tests passed; `<lab-tab>` is in the sandbox `run` bundle.

### 4 December 2026 · Bryan / Mac, desktop app (tab and key signatures)

- **`<lab-tab>`**: guitar or bass tab without a staff, drawn as its own SVG. Takes `3@6` (fret on a
  string), `G3@4` (a pitch on a chosen string) or a plain pitch (highest string that can play it),
  chords, rests, bar lines and lengths; `tab`, `tuning`, `capo`, `written`. Parsing in
  `ui/tab-model.ts`. **`<lab-staff-input key-signature>`**: the musician writes sharps or flats in
  order; `.signature` gives `{ key, minor, inOrder, … }`. Documented in `packages/sdk/REFERENCE.md`.
- Removed the stale admin-chat budget gotcha (`admin-chat.test.ts` passes). The 14 moderate advisories
  are still there, all in `firebase-tools`; production dependencies have none.
- Checked: typecheck, all unit tests, Worker tests, `notation.spec.ts` (9 passed). Committed, not
  pushed or deployed. Nobody has tried either on a phone or with VoiceOver.

Newest first. One entry per session: date, label, what changed, commits, deployed or not, not verified.

### 5 December 2026 · Bryan / Mac, Codex (template screenshots)

- Replaced the 39 template cards and share images with screenshots of the actual exercises. Four pages now have their own preview instead of borrowing one. The 39 WebPs total 310 KiB, down from 992 KiB for the previous 35 files.
- The capture script ran through all 39 tools. Typecheck, 815 root and 126 Worker tests, 42 browser tests, and the local build and prerender passed. Checked card decoding at 390 and 1440 px and share tags on all 39 pages. No push or deploy.

### 5 December 2026 · Bryan / Mac, Codex desktop (practice preview artwork)

- `44dc5e8` removes the large illustration from public practice pages. The Templates cards and link
  previews still use the artwork. Verified the Polyrhythm card and immediately visible Play button in
  Chromium, and checked both share-image tags in the local build. The aligned practice header is included.
- Typecheck, 815 unit tests, 126 Worker tests, and 14 public, mobile and exposure browser tests passed.
  The account-dependent rating test was excluded in the isolated copy. Deployed later as `8702001`. Not pushed.

### 5 December 2026 · Bryan / Mac, desktop app (merge and deploy the cleanup pass)

- At the person's request merged `claude/keen-wilbur-ba956d` into `main` (`06538f1`, which includes `fd67c83`) and
  deployed the **sandbox** and then the **site** from a clean worktree. `/deploy-meta.json` reads `06538f1`
  (20:35 UTC). **Worker and Firestore rules not redeployed** (no Worker or rules changes; the shared protocol only
  gained `newMarkerId`). Not pushed.
- Checks on the merged tree: typecheck, 772 unit and 126 Worker tests; browser tests for public, library, looper,
  takes, media, sandbox, community and mobile: 54 passed, 3 failed, of which two passed on rerun and
  `public.spec.ts` posting fails without `.env.local`. The full browser suite was not rerun after the merge; the
  cleanup pass reported 5 failures that also happen without its changes (see its entry), still open.
- Live: a practice page, Templates and Gap Click Ramp load with no console errors and the tool draws in the sandbox.
  Not checked: sign-in, looper recording and WAV download, live-lesson downloads, real devices.
- Other sessions' uncommitted files in the main folder were left as they were and are **not** in this deploy. In
  `docs/README.md` the uncommitted docs reorganisation now also carries the new Codebase survey row.

### 4 December 2026 · Bryan / Mac, desktop app (take recording, wrap-up)

- Branch `claude/take-recording-d2fb0f` is **done and superseded**: its takes commits and the looper
  snapshot `8fcbe9d` are on `main` (via `claude/take-recording-looper-26919d`, `2ab1ff4`). Its last commit
  `d53e8af` repeats `2ab1ff4` with older text, so **don't merge it**; the branch can be deleted.
- Before finishing, rechecked on that branch: typecheck, 661 unit and 96 Worker tests; `looper`, `takes`,
  `sandbox`, `input` and `templates` specs pass, except two that **fail on `009f167` too**: "YouTube practice
  loads a bounded video" (Start reads 12, not 12.5) and "rhythm reading's one-take mode" (flaky, 2 of 4 fail
  on the base). By ear, phone and Safari checks for takes and the looper are open task 17.

### 4 December 2026 · Bryan / Mac, T3 (looper input)

- Looper Pedal asks for the microphone before recording, lists audio inputs so a guitar can use an
  interface, and can record from a MIDI keyboard or add an audio file as a layer. The app opens the
  devices; the tool never gets the sound.
- Checked: looper unit tests, and Playwright `looper.spec.ts` (allow microphone, pick MIDI, record,
  overdub, save, and 390 px with no sideways scroll). Not listened to on a real interface.
- **Deployed** the site and the sandbox from `8260f99`. Live `/deploy-meta.json` reads **`8260f99`**
  (20:15 UTC). Sandbox preview `befe030b.practice-lab-sandbox.pages.dev`. Worker unchanged. Not pushed.
  Not listened to with a real microphone, interface, or MIDI keyboard.

### 4 December 2026 · Bryan / Mac, T3 (publish from workshop)

- A saved tool in the workshop has **Publish to community** on its own line under **Build a new tool instead**.
  It opens the same publish form (name, category, instrument, level). An empty workshop and a template
  edit do not show it. Uncommitted. Not deployed. Playwright: the new workshop test, plus
  `community.spec.ts` and `resume.spec.ts`. Two community tests failed once under parallel load (Run
  clicked before the editor had the tool file) and passed on a second run.

### 4 December 2026 · Bryan / Mac, Cursor (merge origin)

- Merged and pushed `origin/main`. ImgBot (`e6a8f4b`, #14) had compressed the old title-card pngs.
  Those files stay deleted; the jpg pictures stay. The smaller app icons, favicon, and `social/home.png`
  are kept. Uncommitted work from the other sessions was set aside for the merge and put back.
  Nothing else was deployed.

### 4 December 2026 · Bryan / Mac, T3 (practice header)

- On a practice page, Customize with AI sits in the vertical center of the title block beside it,
  instead of pinned to the top. Uncommitted. Not deployed. Checked in the browser at a wide window
  (centers line up) and on a phone (the button still follows the exercise).

### 4 December 2026 · Bryan / Mac, T3 (your tools)

- The Library preview lists the five tools you open most, then the five you created most recently.
  Show more opens `/tools`, which lists every tool you've made, newest first. Opening a tool, or
  playing it in a routine, counts as a use on this device. Tools opened before this change count as one.
- Unit tests: 719 passed. Worker tests: 114 passed. Playwright `resume.spec.ts`: 6 passed.
  Typecheck of the whole folder fails in the in-flight looper change (`input` is required and
  `sandbox/looper.ts` does not set it yet). That file was not part of this change.
- **Deployed the site** from `5829971`. Live `/deploy-meta.json` reads **`5829971`** (20:07 UTC). The
  built CSS includes the uncommitted workshop version menu, so that menu stayed in the bundle. Looper
  and abort-and-start were left out. Worker unchanged. Not pushed. Not checked on the live site while signed in.

### 4 December 2026 · Bryan / Mac, Cursor (search images)

- Painted pictures for the public pages that still shared the dark title card: home, About, the guides
  list and each guide, the templates list, and Community. Each picture is on that page, except the home
  page, whose picture is the share image and structured data. The Library layout is being edited in
  another session, so that picture is not placed in the layout. Terms and privacy still use the title
  card.
- **Deployed.** Live `/deploy-meta.json` reads **`5829971`** (20:07 UTC), which includes `a141bb3`.
  Checked live: home, About, Guides, Templates and Community point at their jpg. Worker unchanged. Not pushed.
  Google shows the new pictures after it recrawls.

### 4 December 2026 · Bryan / Mac, Cursor (feature flags)

- The admin Feature flags section lists the switches the app already reads: profiles, audio, and help.
  Each row says what the flag does and whether it is on for everyone. Checking the box turns it on;
  unchecking hides it again. Under the list, a console line previews one flag in this browser only.
- Typecheck passed, and 712 unit tests passed. Worker tests and Playwright were not re-run. Not checked
  while signed in on the live admin page.
- **Deployed the site** from `05ad109`. Live `/deploy-meta.json` reads **`05ad109`** (20:03 UTC). The
  bundle also includes the uncommitted workshop version menu, so that menu stays on the site. Other
  in-flight work was left out. Worker unchanged. Not pushed.

### 4 December 2026 · Bryan / Mac, Cursor (template art)

- Practice-desk illustrations for all 35 templates, `apps/web/public/social/{slug}.jpg`. Shown on each
  templates card and on the practice page. Search markup points at the jpg (`og:image`, Twitter card,
  `ImageObject`). The old title-card pngs for those pages are removed. `social/home.png` stays.
- Checked locally at 1100 and 390 px: 35 cards, every image returns 200, no sideways scroll, the
  practice image sits under the title.
- **Deployed the site** from `afa9d55`. Live `/deploy-meta.json` reads **`afa9d55`** (19:50 UTC). Worker
  unchanged. Not pushed. Checked live: the metronome page includes the jpg, `og:image` and `ImageObject`;
  `/templates` includes 35 jpgs; the image URL returns 200. Google shows them after it recrawls.

### 4 December 2026 · Bryan / Mac, T3 (options button)

- Options, beside Edit, Clean up with AI, and Delete, was a smaller pill with grey payer text. It now uses the same size, type, and corners as those buttons. The payer (Your key, Free, or Credits) stays on the button.
- Checked in the browser on a lesson page: Edit, Clean up with AI, Options, and Delete share height, padding, and corner radius. Typecheck and 711 unit tests passed. Worker tests and Playwright were not re-run; the change is this stylesheet.
- **Deployed the site** from `0c61c44`. Live `/deploy-meta.json` reads **`0c61c44`** (19:42 UTC). Worker unchanged. Not pushed. Not checked on the live site while signed in.

### 4 December 2026 · Bryan / Mac, Cursor (workshop layout)

- On a wide workshop page the title row was sliding under the side panel, so Stop (and Export and Show code) sat behind it. The row wraps, and it paints above that panel.
- Options was wider than the side column, so the model menu and its ? spilled out of the card. The card now matches the column, the menu shrinks to fit, and it scrolls instead of running off the window.
- Checks: typecheck, 711 unit tests. In the browser at 1200×900, 1440×1000 and 390×844, Stop and Change this tool stay clickable, and the model menu and its ? sit inside the card.
- **Deployed the site** from `af22f58`. Live `/deploy-meta.json` reads **`af22f58`** (19:35 UTC). Worker unchanged. Not pushed. Not checked on the live site while signed in.

### 4 December 2026 · Bryan / Mac, T3 (AI options)

- Options, beside Build, lesson cleanup and the planner, chooses an OpenRouter key, the one-time free allowance, or paid credits, plus model and effort for a key or credits. Nothing saved still prefers a key, then free, then credits.
- A person's free builds and requests stay used up when the shared monthly budget starts again. The monthly cap is only the shared pool.
- Checked: 711 unit tests, typecheck, and the Workshop Playwright tests for the key, model and effort.
- **Deployed** the Worker (`7ad7b76e-6f04-49c5-a3f4-033bc246f0b7`) and the site. `/deploy-meta.json` reads **`0dd7875`** (18:54 UTC). Not pushed. Not checked with a signed-in account on the live site.

### 4 December 2026 · Cline (admin change log collapsed)

- The admin page's Change log section starts closed (`apps/web/src/admin/Changelog.tsx` in `9487fde`). The "N new since your last visit" badge stays in the summary. That commit also adds the authentication and integrated-services architecture chapters and raises the admin-chat doc budget to 320k characters.
- Checks in a clean worktree at `9487fde`: typecheck, 708 unit tests, 111 Worker tests. The Cline in-flight line was already gone from this file.
- **Deployed the app only** from that worktree. Before the deploy, `/deploy-meta.json` read `3b9bde8`. After it, the file reads **`9487fde`** (18:47 UTC). Worker and sandbox were not redeployed. Not pushed. `f02237c` is a docs-only commit on top of this one; it is not the hosting commit.
- **Not verified:** the collapsed Change log on the live admin page (needs a staff sign-in).

### 4 December 2026 · Bryan / Mac, Cursor (architecture chapters)

- Finished the code-architecture notes Cline had in progress: chapters on authentication and on integrated services, refreshes of the overview, map, web app, data model and AI chapters, and notes for pasted pictures and YouTube stills. The admin-chat doc budget is 320k characters so those chapters no longer push the services list off the end.
- Checks before the notes commit: typecheck, 708 unit, 111 Worker. YouTube stills were already on the site as `3b9bde8`.
- **Deployed** the site from `f02237c` (live `/deploy-meta.json` at 18:46 UTC) and the Worker `96b96ef6-5ee3-47de-bd20-49053a997c8d`. No new D1 migrations. Sandbox unchanged. Not pushed. The admin change log now starts closed.

### 4 December 2026 · Bryan / Mac, T3 (YouTube stills)

- Saved videos, playlist rows, and lesson or routine video links show YouTube's public still (`mqdefault`). Pasting a link previews it before save. No new stored fields.
- Checks: typecheck, the thumbnail unit test, and the YouTube library Playwright file (save, play, lesson, routine) at 390 px. Full unit run was 707 passed; `admin-chat.test.ts` failed because uncommitted architecture chapters push `wrangler.toml` out of the admin-chat doc budget. That failure is not in `3b9bde8`. Worker tests hit the same failure. Not pushed.
- **Deployed the site** from `3b9bde8`. Live `/deploy-meta.json` reads `3b9bde8` (18:37 UTC). Worker and sandbox were not redeployed. A browser check saved a video and saw the still on the desktop page and at 390 px, with no sideways scroll.

### 4 December 2026 · Bryan / Mac, Cursor (pasted pictures on tool builds)

- The library box and the workshop box take up to three pictures of a tool (paste, drop, or choose a file). They are shrunk to JPEG and sent with the build. The model is told to use them as a reference and not to copy logos or artwork. The privacy note mentions pictures. Generate requests may be up to 2 MB.
- Checks: typecheck, 708 unit, 111 Worker, and 29 e2e (library, generate, resume, settings), including a picture sent with the build.
- **Deployed** the app from `46d5c7f` (live `/deploy-meta.json` reads `46d5c7f` at 18:31 UTC) and the Worker `4387eae9-4f3e-40c2-b7e5-cccf3e02417a`. No new D1 migrations. Sandbox unchanged. Not pushed. Not tried on the live site with a real screenshot.

### 4 December 2026 · T3 coordinator, exported tool player

- Export now writes one HTML file with the site page styles, the SDK styles, and a player that runs the tool. Importing that file returns the original tool. Microphone, video, takes and the looper still need the app. Sampled instruments load from the public sandbox when the file is online.
- Typecheck and 699 unit tests passed. A browser check opened an exported file: the button used the SDK's pill shape, the page used the site background, and `lab` set the button label.
- **Deployed the site** from `2312287`. Live `/deploy-meta.json` reads `2312287`, and `/lab-standalone.js` returns the player (about 1.1 MB). Worker and sandbox were not redeployed. Not pushed. Not checked: exporting a real tool from the live site and opening that file.

### 4 December 2026 · Bryan / Mac, Cursor (calendar menu stacking)

- A day's Move-to menu was painted under the rows below it. A past day fades its body, which made that
  body its own layer, so the next day covered the menu. While a menu is open the day is lifted and not
  faded (`CalendarPage.module.css`).
- Check: the calendar Playwright test that opens "More for 10-minute warm-up" confirms a point in the
  menu hits the menu. It passed. **Deployed** the app from `3332e55` at 18:10 UTC. Worker and sandbox unchanged.

### 4 December 2026 · T3 coordinator, tool download stopped

- Claude Opus hit its 5-hour limit before editing (resets 3:10pm America/New_York). The worktree `t3/b3ce06d4` is clean at `d1e2637`. Exported tools are unchanged. Not started again.

### 4 December 2026 · T3 coordinator, tool download assigned

- Assigned Claude to make an exported tool file look and run like the tool inside the site, including the SDK styles. Export today is only the manifest plus the tool HTML (`serializeToolFile`). No push or deploy.

### 4 December 2026 · Bryan / Mac, Cursor (Reddit Ads on the admin page)

- Added the owner's Reddit Ads dashboard to Services and tools and to Deployment health
  (`apps/web/src/admin/services.ts`, `AdminPage.tsx`). Account `k4qec00ld4x1`, business
  `7c8a9d42-e4a4-4dbe-9a4f-db95a4361544`. The same link is in the [exposure plan](plans/exposure-plan.md#reddit-ads-account)
  and the roadmap's services note. The link does not approve spend.
- Checks: `services.test.ts` passed (2 tests). The admin page was not opened in a browser (it needs a staff
  sign-in).
- **Deployed** the app from `8959ba7` at 18:03 UTC (`/deploy-meta.json` matches; the looper practice page returns
  200). **Deployed** the sandbox from the same commit (Cloudflare Pages deployment `c2bb1ad2`). The Worker is
  unchanged since `b0f26df`, so it was not redeployed. Not listened to on a phone.

### 4 December 2026 · Bryan / Mac, Cursor (land the live release and the lesson follow-ups)

- Merged the live release `b0f26df` into `main` (`2f954d2`). That commit is what the site and Worker were already
  running: takes, the looper, the $15 free cap with December's launch window kept, the playlist test waits, the
  Reddit draft, and the admin chat. Not pushed. Nothing new deployed.
- Merged the live-lesson follow-ups `97f912d` (same-account prompt) and `647e365` (full screen) onto `main`.
  Not deployed.
- Discarded an uncommitted `wrangler.toml` edit in this checkout that dropped `LAUNCH_CAP_USD` and `LAUNCH_ENDS`
  and left only `MONTHLY_CAP_USD = "15"`. The release keeps both caps at $15 through 31 December so spend already
  recorded this month stays on one counter.
- Cleared the stale in-flight lines (looper still being built, admin chat unmerged, free-budget edit, Reddit draft).
- Checks: typecheck, 696 unit, 111 Worker, 7 live-lesson e2e. Not pushed. Not deployed.

### 4 December 2026 · Bryan / Mac, desktop app (live lessons: full screen)

- The two-account lesson worked live. Added **Full screen** (the person asked): the call's video and controls on
  the whole screen, through the Fullscreen API (webkit prefix too) where an element can go full screen; on iPhone
  Safari, which can only make a video full screen in its own player (hiding mute, camera, leave and the recording
  notice), the call fills the window with CSS instead. Exit button, Esc, and the lesson ending all leave it;
  `aria-pressed` on the button. The fill layout sits above the AI-off ribbon (z-index 2000).
- Test: computer (native, 1280) and a 390-pixel phone without element full screen (fill), controls on screen in
  both, Esc and the exit button, ending from full screen. 7 live specs, typecheck, 614 unit tests pass. Screenshots
  were checked at 1280 and 390. Not tried on a real iPhone or iPad. Merged onto `main` the same day; not deployed.

### 4 December 2026 · Bryan / Mac, desktop app (live lessons, second test: the phone used the host's account)

- After `8b8f139` went live (`e817feb`), the person tested again (host on the computer, guest on the phone) and both
  sides waited. Production (read only, with the person's OK): the newest room has **no guest at all** (guestId,
  guestName, guestSession null; no offer, no signals), created by the account that also hosted this morning's rooms
  from the phone. "Waiting for the other person to join" is shown only to a host, so the phone opened the link
  signed in to the host's own account, quietly became the host and pushed the computer's page aside (its banner
  said so, easy to miss). Not a Firestore, rules or ICE problem this time.
- Fix, now on `main` and not deployed: a page whose account's side is already held by another page asks first
  (**Sign out to join as someone else** / **Use this device instead**); a reload in the same tab doesn't ask
  (`sessionStorage` remembers the tab's session). The host's waiting line names the account and says the other
  person joins with their own. Tests: the same account on a second device is asked, signs out, signs in as another
  account and connects; moving the lesson on purpose works and a reload doesn't ask again. 6 live specs, typecheck,
  614 unit tests pass.
- Still needs a two-person live test with **two different Google accounts** (the phone signed in to the other one).

### 4 December 2026 · Bryan / Mac, desktop app (admin AI chat and change log)

- **On `main` and deployed** (site `b0f26df`, Worker `6d333b70`). The admin page gains two sections:
  **Ask AI** (`admin/AdminChat.tsx`), a chat for staff about the website, its code and integrations, with a model
  picker and each answer's cost; and a collapsible **Change log** (`admin/Changelog.tsx`) of the build's commits by
  day, marking those since your last visit as New and outlining the last 7 days.
- Worker: staff-only `GET`/`POST /free/admin/chat` (`admin-chat.ts`), App Check on POST. Its system prompt is a
  ~58k-token docs bundle (`admin-docs.ts`, `admin-context.ts`: architecture, features, handoff current state,
  services, `wrangler.toml`, ...), scrubbed of keys, tokens and emails, rebuilt with each Worker deploy. It spends
  **`OPENROUTER_PAID_KEY`** (the person's choice), capped by `ADMIN_CHAT_MONTHLY_USD = "10"` and counted in
  `free_budget` as `admin-chat:YYYY-MM` (no migration). New `[vars]`: `ADMIN_CHAT_MODELS`, `_EFFORT`, `_MAX_TOKENS`,
  `_MONTHLY_USD`.
- Web: the change log comes from `git log` at build time (`apps/web/changelog-plugin.ts`, a lazy chunk).
- Checks: typecheck, 637 unit, 110 Worker (14 new), Worker and web production builds. Both sections were
  checked in the browser on a scratch page with stubbed answers. **Not checked:** a real OpenRouter answer, and the
  live admin page (needs a staff sign-in). No Playwright test: e2e can't sign in as an admin.

### 4 December 2026 · Bryan / Mac, desktop app (Claude coordinator: live release merged into main)

- Merged `refs/heads/claude/live-fix-release` (`e817feb`, what's live) into `main` as **`6bf64bc`**, with the
  person's OK. This brings `b75907e` (`claude/release-dec4`: backing-styles extras `9acaf1c` and the social links
  `dbd0978`), Codex's visitor trial `46a71d6` and the live lessons fix `8b8f139` onto `main`. Handoff conflict:
  kept `main`'s. Codex's uncommitted copies of those files in the main checkout were identical to the merge, so
  they're now committed; its `wrangler.toml` cap change and handoff lines stay uncommitted, untouched.
- Checks on the merge: typecheck, 628 unit, 97 Worker, 5 live-lesson e2e, page-share e2e. Not pushed, not
  deployed (nothing new to deploy: `main` = live + YouTube playlists).

### 4 December 2026 · Bryan / Mac, desktop app (Claude coordinator: live lessons fix released)

- **Live lessons fix** (`8b8f139`, branch `claude/live-lessons-fix-resume-85c09c`): after a phone pauses the
  page, Firestore restarts its connection when the page is visible or back online; until the call connects,
  the room is re-read from the server every 4 s and the connection restarts if the local copy is stale. Likely
  cause from production data (read only): guests joined, but the host never saw them or the offer came 22
  minutes late. Not proven; TURN secrets are still unset, so strict networks still can't connect.
- **Released to the site only** from a clean worktree, branch `claude/live-fix-release`: first `326fd85`
  (`b75907e` + the fix, 17:07 UTC), which by mistake replaced Codex's visitor trial `46a71d6` (deployed 17:00 UTC
  from the same base). Redeployed at 17:10 UTC as **`e817feb`** = `326fd85` + `46a71d6`. The served `LiveRoomPage`
  and AI files match the build byte for byte; `/live` returns 200. Worker and sandbox not touched.
- Checks: typecheck, 627 unit, 97 Worker, 5 live-lesson e2e (`npm run test:e2e:live`, Java on PATH).
- **Not verified:** a real lesson between two people (computer + phone, two Google accounts). Later the same
  day this fix was on `main` and in the live release `b0f26df`. Lesson for coordinators: check
  `/deploy-meta.json` right before deploying, not only when starting the release.

### 4 December 2026 · Bryan / Mac, Codex desktop (YouTube playlists and playback)

- Added private, ordered playlists with rename, reorder, and removal, plus search in the saved video library. Lessons and routines link to the same playlist and can save pasted links directly or into a playlist. A routine made from a lesson keeps its video links and playlists. Routine sharing keeps these resources private.
- Saved videos and playlist tracks open the existing sandbox YouTube practice player. It handles speed, decimal-second passage markers and repeat. Playlist playback can advance after a full video ends, with manual previous and next controls.
- Guest-to-account moves and backup, restore and account deletion include playlists. Release requires the web app and Firestore rules. The player uses the existing sandbox.
- Checks: typecheck, root and Worker unit tests, Firestore emulator owner isolation and transactions, mobile browser playlist flows and YouTube template playback with a stubbed provider. The isolated routine review test passed on rerun. The calendar tray drag test also failed in a clean baseline at the same step. Production account sync and playback with real YouTube media remain to be checked.

### 4 December 2026 · Bryan / Mac, desktop app (December 4 release, resumed)

- Deployed **`b75907e`** (`claude/release-dec4`: `main` at `dc8a1b3`, backing styles extras `9acaf1c`, a copy of
  the social-links commit `dbd0978`) at 16:56 UTC: **site** (later replaced by `46a71d6` and `e817feb`, which
  contain it) and **Worker** `07ec8641` (builder prompt text only; no D1 migration). The **sandbox** was already
  live from `b75907e` (the earlier release chat deployed it at 16:42 UTC before its account ran out).
- Checked before: typecheck, 625 unit, 96 Worker; Playwright 209/217 on 5403/5404. Failures: `models` and
  `public` (no Firebase in a worktree), `help` and rhythm reading passed alone, the note-reading race is flaky,
  and calendar "routines dragged from the tray onto a day" fails every time, **also on `dbd0978`** (existing;
  the drop never registers in headless Chromium).
- Checked live after: `/deploy-meta.json`, main pages 200, the Worker's `/free/offer`, Chord Chart Play-Along
  running in the sandbox with no console errors. **Not listened to:** see the backing-styles extras entry below.

### 4 December 2026 · Bryan / Mac, desktop app (backing-styles extras, checkpoint)

- **`claude/backing-styles-extras` (`9acaf1c`)**, built on `main` at `a1da826`: **not merged, pushed or deployed.**
  On top of task 26 (already on `main` via `5fc03fa`) it adds: styles written in charts (`[B: bossa]`,
  `[B: medium swing, comping=pulse]`; every `[B]` plays it; the tool's `sections` win; `lab.patterns.readStyle`);
  chart time signatures (`| 3/4 C |`, `chart.meterAt`, `chart.meterMap` for `lab.clock.setTempoMap`);
  `bass: "two-beat"` (root, then the fifth below), now used by the `bossa`, `country` and new `train` styles; a
  `country` groove and comping and `funk` comping (the `funk` style uses it); and a part turned off on the band
  (comping `"off"`, `bass: false`) staying off in every section. Templates: Improv Jam Tracks gets a Feel menu;
  Chord Chart Play-Along shows section styles and meters, sends `chart.meterMap` to the clock, and has three new
  examples. SDK, templates and docs only. Changes for existing tools: `bossa` bass is now root–fifth, and `country`
  is the new two-beat (the old train feel is the `train` style).
- **`claude/backing-styles-c44f29` (`f491f7f`) is superseded:** a duplicate task 26 written before the resume
  session's version was merged. Don't merge it; it can be deleted.
- Checks on `9acaf1c`: typecheck, 625 unit, 96 Worker; templates Playwright 76/78 on ports 5333/5334. The 2
  failures (rhythm reading's one-take mode, chord-change minute) were load flakes that passed when rerun alone.
- **Not listened to.** Listen to: the country groove and comping, funk comping, the two-beat bass under bossa,
  Jam Tracks' Feel menu, and Chart Play-Along's new examples (bossa A section into a swing bridge, with the crash;
  gospel verse into a slow-blues chorus; "Changing meter": does the 3/4 bar land right).
- In progress when written: the person asked to deploy everything finished. Release branch
  **`claude/release-dec4`** (`b75907e`) = `main` at `dc8a1b3` + `9acaf1c` + the live social-links commit
  `dbd0978` (live since Codex's release but never on `main`, so a deploy from plain `main` would remove it). Typecheck,
  625 unit and 96 Worker pass; full Playwright running. If this entry isn't followed by a deploy entry, nothing was
  deployed from it.

### 4 December 2026 · Bryan / Mac, desktop app (Claude coordinator, stopping: account out of usage)

- Running when this account stopped (each was asked to write its own checkpoint here and keep going):
  **live lessons fix** (`claude/live-lessons-fix-5dcfd8`; the person reported lessons don't work live: the host
  never sees the guest; waiting on the person's OK to read the room records in Firestore), **take recording**
  (`claude/take-recording-d2fb0f`: `lab.takes` + `record` permission built in `4b6bafe`, `4b22bee`, `95b3aa1`;
  a looper was still being built), **backing styles extras** (`claude/backing-styles-extras`, `9acaf1c`, not
  listened to). None merged, pushed or deployed.
- The **YouTube library** (issue #15) is Codex's; Claude sessions shouldn't take it.
- `main` was 13+ commits ahead of GitHub (another coordinator's merges, already deployed); push only with the
  person's OK. To resume: read each branch's In flight line and log entry, then continue or merge with the OK.

### 4 December 2026 · Bryan / Mac, Codex desktop (YouTube library release)

- Released the YouTube library from `dbd0978` on `codex/release-youtube-library`. The isolated checkout starts at `ea98730` and adds the library, the fix to wait for attachment writes before updating the lesson, and the Hosting rewrite for direct links. The final Hosting release preserves the social-sharing release `d1afbf3`. Fixes on `main` are `a1da826` and `38dd469`.
- Firebase Hosting and the updated Firestore rules are live. The Worker and sandbox were not redeployed. No GitHub push or issue update.
- Verified release typecheck, 614 unit tests, 19 browser tests and Firestore rules compilation. On production, the rules matched the release, `/videos` returned HTTP 200 and a fresh mobile Chromium session saved, categorized, attached and removed a video across reloads. Production sign-in and cross-device sync were not exercised.

### 4 December 2026 · Bryan / Mac, Codex desktop (social sharing)

- Public-page Share now offers direct links for X, Facebook, Reddit, Bluesky, and LinkedIn. It keeps copy and native sharing, and uses the canonical URL without query strings or fragments. Private pages still have no public share control.
- Typecheck, three unit tests, and two targeted browser tests passed, including the menu at 320 px without native sharing.
- Deployed Hosting only from isolated commit `d1afbf3` after confirming its parent `8fc7484` was live. Verified the new live deployment marker and all five generated social links at 320 px, clean canonical URLs, Escape dismissal, and no Share button in Settings. No social posts were submitted. The source changes in the main checkout were left for a separate commit and push.

### 4 December 2026 · Bryan / Mac, Codex desktop (YouTube library)

- Implemented issue #15 in the accompanying commit. More → YouTube library saves links with a title and category. From a saved lesson, attach a video from the library. The lesson keeps its own title and link if the library entry is edited or removed. Included in device-to-account moves, export, restore and account deletion.
- Typecheck, 616 unit tests, 96 Worker tests and 19 targeted Playwright tests passed. The Firestore emulator verified owner-only library access and lesson attachment writes, including older lessons. No push or deploy. Live account sync and playback on YouTube were outside the local checks.

### 4 December 2026 · Bryan / Mac, Codex (exposure pilot implementation)

- This commit adds `practice_start` and `practice_activated` to the existing GA4 connection for direct
  landings on the public silent-bar tool. A full cycle with a returning click qualifies. It adds
  a two-minute lesson, a privacy disclosure and the tagged links and preflight steps in the plan.
- Checked typecheck, production web build, 615 root Vitest and 96 Worker tests, plus the narrow-screen
  exposure and Gap Click template browser checks in a clean snapshot. The shared checkout had a
  transient sidebar test failure while the YouTube library was in flight. The live tagged links and
  guide return 200. App changes are local. GA4 reporting, real-device audio, organic baseline and the
  ad forecast and approval are pending. No ad was enabled.

### 4 December 2026 · Bryan / Mac, Codex desktop (Admin sidebar placement)

- Moved Admin from More to just below Settings in the sidebar and mobile drawer. Admin access still
  gates the link, and visiting `/admin` no longer opens More.
- Verified in Chromium at desktop and phone widths with a mock admin role, and checked that the link
  stays hidden for guests. Typecheck, 613 unit, 96 Worker and 14 targeted browser tests passed in an
  isolated copy. One sign-in check skipped without Firebase. The shared checkout's tour test saw the
  concurrent YouTube library nav edit. Not pushed or deployed.

### 4 December 2026 · Bryan / Mac, Codex (unused bindings cleanup)

- The accompanying commit removes unused context bindings from Lessons and Routines and an unused type import from the SDK timeline lanes. The service hooks still run as before.
- Typecheck, 613 root unit tests and 96 Worker tests passed in an isolated copy of `main` plus this change. All 12 targeted Playwright tests passed in the shared checkout. The shared unit run had one failure because the in-progress YouTube library sidebar link was absent from the page-help navigation. No push or deploy.

### 4 December 2026 · Bryan / Mac, Codex (sidebar cleanup)

- Confirmed all 32 numbered source copies and four temporary scripts removed by `3fb11b9` are absent from the current checkout. The accompanying commit removes redundant aliases and type assertions from `Sidebar.tsx`.
- Typecheck, 613 root unit tests, 96 Worker tests and 11 mobile and guidance browser tests passed. Checks ran locally. No push or deploy.

### 4 December 2026 · T3 coordinator, site deploy and issue review

- Merged the four finished branches and deployed the site from `ea98730`. Live `/deploy-meta.json` reads `ea98730`. About's HTML includes Share. Typecheck and 613 unit tests passed before the deploy. Worker and sandbox were not redeployed. Not pushed.
- Not checked: the share sheet on a real phone, live PageSpeed, and hosted transfer size.
- Codex read the two open GitHub issues. Build [issue #15](https://github.com/bgoonz/MusicLab/issues/15) next: a personal YouTube library, organized by category, that can be added to a lesson. [Issue #12](https://github.com/bgoonz/MusicLab/issues/12) is the tax-inclusive pack price already live. [PR #13](https://github.com/bgoonz/MusicLab/pull/13) is closed.

### 4 December 2026 · T3 coordinator, page share result

- Codex finished the public-page Share control on `t3/public-page-share-control` (`62295dc`). Share sits beside the page tip on indexable pages, opens the system share sheet with the title and canonical URL, and copies the link when the sheet is unavailable. Merged and deployed in `ea98730`.
- Typecheck and 613 unit tests passed. Playwright at 390 px: Share is on `/about` and absent on `/settings`. A real-phone share sheet was not checked.

### 4 December 2026 · T3 coordinator, page share assigned

- Assigned a public-page Share control to Codex. Pages already have share-preview tags; there is no in-page share action yet. The three earlier branches still await integration. No push or deploy.

### 4 December 2026 · T3 coordinator, mobile delegate result

- Codex finished mobile-performance follow-through on `t3/mobile-first-visit-budget`: `516e431` loads detailed practice-page copy with the practice page and measures idle JS; `288b309` records the budget and release limits. Cold homepage JS 325.7 → 321.3 KiB Brotli including idle downloads. Not merged, pushed or deployed.
- Production build and typecheck passed, with 610 root and 96 Worker tests. Public headings, metadata and links matched the parent on three routes. Playwright: 107 passed, 2 passed on retry, 3 failed and reproduced on the parent. Lighthouse was unavailable. Local production assets and synthetic Firebase config only. All three delegates are finished and awaiting integration.

### 4 December 2026 · T3 coordinator, planning delegate result

- Claude finished planning reconciliation: `66a1634`, `41cdd40` on `t3/reconcile-planning-status`, 21 docs, no code. Not merged, pushed or deployed. Links/anchors and cited commit ancestry checked; no app tests needed.
- Confirmed all 33 autonomous tasks are implemented and merged; remaining product, owner and device-validation work separated. Corrected origin/main and mobile follow-up release status here.

### 4 December 2026 · T3 coordinator, first delegate result

- Cursor completed completion-code copy in `6a4b082` on `t3/completion-code-copy`: app and Guides describe signed time reports rather than proof of practicing. Not merged, pushed or deployed.
- Delegate reports typecheck, 610 unit tests, 96 Worker tests and 8 browser tests passed (1 skipped). No live Worker start/finish/verify check. Claude planning reconciliation and Codex mobile work remain pending.

### 4 December 2026 · Bryan / Mac, T3 delegation coordinator

- Reviewed roadmap, proposals, autonomous tasks and mobile-performance plan against the handoff and Git history. No existing In flight claims; all 33 autonomous tasks are marked done, with stale merge/deploy labels.
- Started three isolated T3 delegates: Claude Sonnet 5.5 to reconcile planning status; Codex GPT-6.2 Astra to measure and finish bounded mobile-performance work; Cursor Composer 2.5 to clarify signed completion-time reports. Results pending; no implementation merged.
- Owner-dependent account setup, live payments, paid benchmarks, physical-phone checks and mobile-app decisions remain pending. No push or deploy. Coordinator claim recorded in `de93f39`; only handoff documentation changed locally.


### 3 December 2026 · Bryan / Mac, Codex desktop (issue #12 release)

- Deployed Firebase Hosting first, then Worker `bb139b6b-2aac-4658-b388-6c564072ef93`, from a clean
  worktree at `f82dc53`. No pending D1 migrations. Verified live deploy metadata, the updated Terms,
  and the signed-in 500-credit pack at $5.00 with “Includes applicable tax.”
- Stripe's sandbox accepted the new checkout parameters on API version 2020-08-27 and showed $0.31
  in New Jersey sales tax with $5.00 due. Automated checkout and refund tests passed. Automatic approval
  review blocked submitting the sandbox payment, so the generated invoice PDF and Stripe refund were
  not verified. No live payment or refund was made.

### 3 December 2026 · Bryan / Mac, desktop app (coordinator: file export merged and everything deployed)

- With the person's OK, merged `claude/file-export-resume-a21aff` (tasks 27, 29) as `7196b9b`; kept both
  builder-prompt lines (markers and export). Typecheck, 608 unit; full Playwright 211 passed, 1 skipped, 1 failed
  (Instagram in `media.spec.ts`). `media.spec.ts` fails 2–5 of 24 when repeated in parallel at load ~22 **on
  `a2f6250` too**, and passes 16/16 with `--workers 1`: load, not the merge.
- **Deployed `7196b9b`**: Worker `3425ea9b` (no migrations pending), sandbox, site. Checked live:
  `deploy-meta.json` reads `7196b9b`.
- ⚠️ **A Codex session edited billing, Stripe, Worker and terms files in this folder while I deployed**
  (issue #12, tax-inclusive prices, now `f82dc53`). I checked the deployed builds: the Worker bundle (built
  17:31:49) still says `tax_behavior: "exclusive"`, and the site bundle (17:32:14) has the old terms and billing
  text, so **nothing of `f82dc53` is live**. It changes live checkout (prices become tax-inclusive, invoices
  itemize tax) and the Terms, so it needs the person's OK and that session's live check before any deploy.
  Lesson: run `git status` right before each deploy step, not once before all three.

### 3 December 2026 · Bryan / Mac, Codex desktop (issue #12: credit pack total)

- New checkouts use the listed pack price as the total. Stripe Tax calculates the included tax and the
  paid invoice PDF itemizes it. Stripe charges for these invoices. Settings labels the price using the
  Worker's pricing policy. Older sessions still reconcile at their pre-tax price and refund against what
  Stripe charged. Deploy the app before the Worker so the app can display either pricing policy.
- Typecheck, 610 unit, 96 Worker and 12 browser tests passed, plus a mocked signed-in browser check of
  both pack labels and checkout redirects. The change is local. Verify the total, invoice PDF and refund
  in Stripe test mode before deploying. No Stripe payment or refund was made.

### 3 December 2026 · Bryan / Mac, desktop app (file-export: tasks 27 and 29)

- **Task 27, saving files** (`1400052`): `lab.export({ name, type, data })` behind a new `"export"` manifest
  permission. The host checks every request (`protocol/src/export.ts`: 8 allowed types, format signatures, no
  scripts in SVG, 24 MB cap, a clean name with the type's own extension), asks "Save *Groove at 92 BPM.mid*?" in
  its own dialog (one at a time; each Cancel in a row doubles the pause before it asks again, up to a minute),
  and downloads only on Save (`sandbox/save-file.ts`). `lab.notation.toMidi` (Standard MIDI Files from
  patterns, events or staff items), `lab.render.wav` (offline render with the SDK's instruments; decoded
  samples are now shared between sound engines). Groove Pads has Save MIDI / Save audio. Badge, intro text,
  `REFERENCE.md` and the builder prompt updated. Brought over the earlier `file-export-c50a9c` work (that
  folder is untouched and can be removed).
- **Task 29, spaced repetition** (`0aef79f`): `lab.result({ correctItems })`; the routine player works out
  Leitner boxes from the session history (`services/review.ts`, nothing new stored) and brings back what's
  due, lowest box first; `lab.review.items` gives box and due date, and the recap says what moved up a box.
  Tools that only report `missed` keep the old behaviour. The init message carries boxes in a new
  `reviewItems` field so an older deployed sandbox still boots. Interval Ear and the Spaced-Repetition Quiz
  report `correctItems` (the quiz keeps its own deck, so it didn't get simpler).
- **Deploy order:** sandbox and app together; the Worker only needs redeploying for the new builder prompt.
- Checked: typecheck, all unit tests (incl. Worker), Playwright sandbox, templates, media and today on spare
  ports (four timing tests flaked once under heavy machine load, then passed on repeat). Not checked: saving on a real phone (iOS Safari downloads), Firefox.
- Not pushed, deployed or merged. Branch `claude/file-export-resume-a21aff`.

### 3 December 2026 · Bryan / Mac, desktop app (coordinator: merge group G)

- With the person's OK, merged five group G branches into `main`: backing styles (26), media markers (30),
  SDK element fixes (31), Worker hardening (32), page help leftovers (33). Only this file conflicted. File export
  (27, 29) waits on its branch. **Not pushed or deployed.**
- **Before the next Worker deploy:** D1 migration `0011` (Worker hardening) must be applied first;
  `node scripts/deploy.mjs worker` applies pending migrations, which changes the live database, so it needs the
  person's OK. **Before the next site deploy:** the person approves the page help privacy sentence in
  `apps/web/src/legal/messages.ts` (page help stays behind its `help` flag).
- Not heard by anyone yet: the new grooves, comping and walking bass. Markers not tried on real video embeds.
- **Deployed `a2f6250`** with the person's OK: Worker `517322df` after applying migration `0011` (new table and
  indexes only), then the sandbox and the site. Checked live: `deploy-meta.json` reads `a2f6250`, the CSP header is
  sent, `/`, `/templates` and `/practice/polyrhythm-trainer` return 200, `/free/offer` answers, the sandbox runtime
  has the markers and meter code. Not checked by hand: a relay call, markers on a real video, page help with the flag on.
- Checks on the merged `main`: typecheck, 577 unit (Worker included); full Playwright on 5363/5364: 209 passed,
  1 skipped, 1 failed (`timing.spec.ts:155`, the tempo map, a 10 s timeout at load average ~30; passed 5/5 alone).

### 3 December 2026 · Bryan / Mac, desktop app (page-help-leftovers, task 33)

- On branch **`claude/page-help-leftovers-ad5663`** (not merged, pushed or deployed):
  - **`data-help-private`** on the key field and saved key, Settings › Account (name, email, photo), the
    account menu's name and email, credit history and refund amounts, lesson notes, transcripts, titles,
    summaries and plan details, the lessons list's previews, live-lesson titles, names, invite link and
    transcript, and the whole admin page. The reader (`help/snapshot.ts`) also skips dialogs inside a private
    area and private labels, and **no longer leaks a field's text through a `<label>` that wraps it** (React
    keeps a textarea's starting value as its text: a lesson plan item's "How" box would have been sent).
    Tests: `help/private-areas.test.ts` (markers stay put) and `tests/e2e/help-snapshot.spec.ts` (the reader
    in a browser), plus a lesson and Settings check in `help.spec.ts`.
  - **Admin counter:** staff-only `GET /free/help/stats` (questions, answered, people, credits used over a day,
    7 and 30 days; totals of `help:` holds, no uids) and a Page help table in the admin's Usage section.
    **No migration** (the holds table already has it). Worker edits: that route beside `/free/help`, and one
    new method at the end of `ledger.ts` (`prefixTotals`); worker-hardening is also in `ledger.ts`, so expect
    a small merge there.
  - ⚠️ **Privacy policy sentence: needs the person's approval.** Drafted as `PAGE_HELP_PRIVACY_DRAFT` in
    `apps/web/src/legal/messages.ts`; it's **not in the policy** yet, so merging doesn't publish it. Once
    approved: add it to Privacy › AI requests after the first paragraph and update `LEGAL_UPDATED`.
  - **Architecture docs:** `06-web-app.md` gains deferred Firestore (`a38dfcc`: `loadDb`, account storage
    before first render, `DatabaseRoute`) and the homepage text paint; flow 8 and the admin and page help
    notes updated.
- Checks: typecheck, 529 unit and 78 Worker tests. Playwright on 5353/5354 (the whole suite ran): 198 passed,
  2 skipped; `public.spec.ts` posting and `models.spec.ts` failed as in any worktree without `.env.local`,
  `community.spec.ts` failed once under load and passed on its rerun with the help specs (18/18).
- Not verified: the admin Page help table in a browser (needs an admin and staff sign-in; the Worker route
  is tested), and a live lesson room's outline (no two-account test).

### 3 December 2026 · Bryan / Mac, desktop app (worker-hardening, task 32)

- Branch `claude/worker-hardening-9b2814`, not merged, pushed or deployed. **Migration
  `apps/worker/migrations/0011_turn_requests.sql` must be applied before this Worker is deployed** (a
  `turn_requests` table and an index on `credit_holds.created_at`); without it `POST /free/turn` fails.
  `node scripts/deploy.mjs worker` applies it first, so it needs the person's OK for the live D1 change.
- TURN relay (`POST /free/turn`, `CreditLedger.holdRelay`): the account's daily hours, a new service-wide cap
  (`TURN_SERVICE_DAILY_HOURS = "100"` in `wrangler.toml`), the idempotency key and the credit are checked and
  the hold written in one D1 batch; failed and expired holds don't count; Cloudflare's answer is validated
  (`validIceServers`) before settling, else the hold is released; `{ requestId }` replays a paid hour with a
  fresh credential ending at the same time (none stored). `live/useIceServers.ts` sends a per-room
  `requestId`, cleared on success. Old clients sending `{}` still work. Lesson tie left open (needs Firestore
  access from the Worker).
- Feedback: the rate limit is one atomic `INSERT … SELECT … WHERE`; where feedback goes is unchanged.
- `test-d1.ts`: every query now waits a turn of the event loop (as D1's round trip does) and a batch runs
  without yielding, so `Promise.all` race tests really interleave. The new race tests fail on the old code.
- Verified: Worker suite 93/93 (cd apps/worker && npx vitest run), root `npx vitest run` 523/523,
  `npm run typecheck`, Worker build. Not verified against real Cloudflare TURN or real D1; no E2E run.

### 3 December 2026 · Bryan / Mac, desktop app (sdk-element-fixes, task 31)

- On `claude/sdk-element-fixes-936607` (not merged, pushed or deployed). `d2f25d2`: `notesToAbc` spells
  against the key, so `<lab-staff>`, `<lab-score>`, `lab.notation.staff` and the tab sound as written
  (`F4` in G gets a natural, `F#4` no sign, signs last to the bar line). The speller and `keySignature`
  (now with modes: `D dor`, `Amix`) live in `notation.ts`, shared with `<lab-staff-input>`.
  `b154e99`: `<lab-lanes>` lyric items take `words: [{ time, text }]` and light the word being sung
  (classes only, no announcements, no transition under reduced motion). REFERENCE.md (staff and lanes
  sections) and media proposal 4 updated.
- Checks: typecheck; 517 unit; Playwright on 5343/5344 for notation, media, templates and sandbox: 98
  passed, 1 failed: the Chord-Change Minute template's countdown (`templates.spec.ts:760`, 4 s wait),
  which flaked 2 of 4 runs under load and uses no staff or lanes. Not checked: VoiceOver by ear, a real
  song with timed words.

### 3 December 2026 · Bryan / Mac, desktop app (media-markers, task 30)

- On `claude/media-markers-0efe1e`, `ec388cc`: markers and named loops on `lab.media` and `lab.video`
  (`markers`, `addMarker`, `removeMarker`, `renameMarker`, `loopBetween`, `set({ markers })`). Saved in
  `localStorage` (`practice-lab:markers`, newest 200 recordings): a file by name, size and rounded length, a
  video by site and id. Media panel: ticks on the waveform and a marker row; video panel: the same row
  (add needs the site's state, jump its control, loop its loop). Protocol: player pages now use
  `VideoPlayerControl`/`VideoPlayback` (no markers); tool-facing `VideoState`/`MediaState` gain `markers`
  with a default of `[]`, so an older app or sandbox still parses. Transcribe by Ear (version 2) keeps its
  phrases as recording markers and moves old tool-saved ones once. REFERENCE.md and the builder prompt
  updated (the Worker needs a deploy for the prompt).
- Checked: typecheck, vitest (515), Playwright media (8, incl. two new marker tests with the fake TikTok
  player and real WAV files), templates and sandbox (86; three timing tests failed once at load average
  ~110 and passed when rerun alone). **Not checked:** real YouTube, TikTok, Facebook or Instagram embeds
  (only the fakes), phones, and nobody has used the marker buttons by hand. Not merged, pushed or deployed.

### 3 December 2026 · Bryan / Mac, desktop app (backing-styles, task 26)

- Task 26 done on `claude/backing-styles-resume-0f1033` (`5fc03fa`, rebased on `4e6faf1`), SDK only, **not merged
  or deployed**. Tempo-map marks take a `meter`, and beats, bars, ranges, the count-in and `lab.band` follow it
  (`lab.clock.meterAt`, `meter` in callbacks; `lab.excerpt.tempoMap()` carries meter changes); brought over from
  the stopped session's uncommitted work in `mobile-perf-followups-6d580f`, which can now be discarded.
- New grooves (gospel, 12/8 blues, motown, disco, cha-cha, jazz waltz), comping to match, ghost notes (`g`),
  19 named styles (`lab.band({ style })`), per-section styles (`lab.band({ chart, sections })`), and walking bass
  through scale tones and chromatic steps with half-step or fifth approaches. REFERENCE and the timing proposal updated.
- Checked: typecheck, `npx vitest run` (521), Playwright timing, templates and sandbox on 5313/5314 (100 passed).
- **Not verified: nobody has listened to the new grooves, comping or bass lines.** The tests check which drums
  and notes are scheduled, not how they sound. Worth a listen before deploying.

### 3 December 2026 · Bryan / Mac, desktop app (coordinator, late: resume and delegate)

- Found unfinished: file export (task 27) and backing styles (task 26) had stopped with uncommitted work in their
  worktrees and no commits; the architecture docs (task 28) were done but unmerged. Merged task 28 (`d71af5b`,
  docs only; it predates `a38dfcc`, so deferred Firestore is handed to the page-help session to add).
- Added group G (tasks 29–33) to [autonomous tasks](history/autonomous-tasks.md) and started one session per
  concern (see In flight). `main` is ahead of GitHub (including `a38dfcc`, not deployed); push and deploy wait
  for the person.

### 3 December 2026 · Bryan / Mac, Codex desktop (mobile performance follow-up)

- On `codex/mobile-performance-followups`, made the homepage description use the system font and
  moved Firestore into a deferred chunk. Signed-in pages wait for their account repositories. Guest
  catalog requests load Firestore on demand, and announcements, flags and analytics load it after paint.
- Local entry JS dropped from 308.8 to 174.8 KiB Brotli. In a throttled homepage comparison, LCP
  went from 2.61 s to 0.52 s. Verified the hero with delayed fonts at three phone widths, the first
  guest Community load, and the returning-account path with synthetic Firebase data.
- Checks: typecheck, 507 app unit and 77 Worker tests. Playwright: 195 passed in the main run, two
  Firebase-dependent tests passed with synthetic config, and a YouTube test passed on its isolated
  rerun. Two tests were skipped. Live Lighthouse and real-device checks remain. See the
  [measurement details](plans/mobile-performance.md#follow-up-for-the-homepage-and-firestore).

### 3 December 2026 · Bryan / Mac, desktop app (architecture docs, task 28)

- Brought `docs/code-architecture/` up to date as of `a5b015a`, on branch **`claude/arch-docs-dec3-11eeda`**
  (`231249c`; **not merged, pushed or deployed**): tool activity and the drill timer, `lab.tuning.set` and the
  tuner strip, group C elements, all 34 templates, lazy routes and startup, sign-in errors, page help, the two
  OpenRouter keys, deploying from a clean worktree, counts. Task 28 is marked done on that branch. Tasks 26 and
  27 (backing styles, `lab.export`) were still in flight and aren't covered.
- Docs only. Relative links and anchors in the folder resolve; 505 unit and 77 Worker tests passed (counted for
  the testing chapter). Found while checking: the worktree package gotcha above.

### 3 December 2026 · Bryan / Mac, Codex desktop (Workshop preview height)

- Running Workshop previews now use the same content height as full tool pages. The desktop jam-track
  test checks the frame with the code editor open and closed, and reaches the lower controls via the
  page scroll.
- Passed typecheck, 505 unit tests, 77 Worker tests, and 30 Workshop, media, mobile and sandbox browser
  tests. The full browser suite was not run. Not deployed.

### 3 December 2026 · Bryan / Mac, desktop app (coordinator: ship group F)

- Merged `claude/templates-group-f-8a5290` (`cb52f7c`) as `bb58f8f` (only this file conflicted). `today.spec.ts`
  picked the routine's Intervals setting by label, which now also matches the add-drill list (Sing-Back mentions
  intervals); it uses the setting's `-focus` id now (`cc7ec96`). Pushed; deployed Worker (`16e62e5c`, bundles the
  templates) and site from `cc7ec96`; sandbox unchanged. Both new `/practice/` pages return 200.
- Checks: typecheck, 505 unit, 77 Worker, full Playwright 197 passed / 1 skipped before the test fix; today spec
  10/10 after it. Not checked: the new templates with a real MIDI keyboard or microphone.

### 3 December 2026 · Bryan / Mac, desktop app (coordinator: ship tuner + sign-in fix)

- Merged `claude/tuner-leftovers-a84df4` (`e5e5693`) into `main` with the release session's sign-in error fix
  (`3061151`); pushed `8f13bbb`. Deployed sandbox, Worker (`32ed7379`) and site from a clean worktree of `8f13bbb`;
  live `/deploy-meta.json` and the sandbox's `run.html` match the build.
- Checks: typecheck, 501 unit, 77 Worker; full Playwright on 5323/5324: 192 passed, 1 skipped, 2 mic tests
  (rhythm reading mic measure, note-reading race) failed under load and passed 3/3 alone.
- The mobile perf follow-ups session (fonts LCP, Firestore on demand) was deleted by the person before it
  committed anything; its branch `claude/mobile-perf-followups-6d580f` is empty. Task 12's two items are still open.
- Not checked: the tuner strip or plain sign-in messages in a browser on the live site; anything on a phone.

### 3 December 2026 · Bryan / Mac, desktop app (growth research)

- Research only, no code: `docs/ideation/reports/Reaching musicians and user testing.md` (where musicians ask
  for practice help and each community's promotion rules, search keywords free tool pages could win, a
  plan for 5–8 moderated usability tests, and a one-month action plan); notes in
  `docs/ideation/research_notes/Reaching musicians and user testing/`.
- Not verified: Reddit couldn't be read by any tool (rules and member counts come from third-party
  summaries); keyword volumes are Semrush top-5 only, no difficulty; Discord, Facebook and most forum rules
  need joining. Read the rules yourself before posting anywhere.

### 3 December 2026 · Bryan / Mac, desktop app (mobile app plan)

- Research and plan only, at the person's request (no code): [mobile app plan](plans/mobile-app.md) and
  [research notes](plans/mobile-app-research.md); roadmap phase 23; docs index row; open task 13.
- Recommends Capacitor for iOS and Android over a React Native rewrite (the person suggested React Native for
  Android; tools need a web view either way). Main store risk: Apple froze AI app builders under 2.5.2 in March
  2026; the plan builds around 4.7 (HTML5 mini apps: filter, report, block, age labels, index with universal
  links) with a fallback ladder. Credits: launch without buying in the app, store purchases in v1.1.
- Found: Community reporting, the publish check and account deletion exist; **blocking users, an age gate,
  an AI consent screen and Sign in with Apple don't** (both stores need them). Every origin allowlist
  (sandbox `frame-ancestors`, `run.ts`, Worker `APP_ORIGINS`, Firebase Auth) needs the app's origins.
- Not verified: Apple's US link-out fee and Google's US fees (in court or changing); whether Capacitor's
  bridge reaches iframes; Android WebView Web MIDI. The plan lists these as spike questions or *verify*.

### 3 December 2026 · Bryan / Mac, desktop app (tuner leftovers)

- Finished section 5 of the [listening proposal](proposals/sdk-listening-and-analysis.md) on branch
  **`claude/tuner-leftovers-a84df4`** (`e5e5693`), **not merged, pushed or deployed**:
  `<lab-tuner history>` (a strip of the last 4 s of cents, `history="8"` for more, screen-reader summary
  once a second; Tuner & Long Tones uses `history="6"`) and `lab.tuning.set(options)` / `.current`:
  `lab.mic` readings (plus `name`, `written`), `lab.analysis.pitchTrace`, `<lab-pitch-trace live>`,
  `<lab-tuner>` and `lab.tuning.frequency`/`name` without options follow it. Unset, nothing changes.
  SDK only, no protocol or host changes.
- Checked: typecheck, all unit tests (498), templates spec (73 passed; three rhythm-reading tests flaked once
  under load and passed alone), the strip at 390 px. `tests/e2e/templates.spec.ts` gained strip checks in the tuner
  test; the templates group F branch edits the same file, so expect a small merge.

### 3 December 2026 · Bryan / Mac, desktop app (templates session, group F)

- **Two templates on branch `claude/templates-group-f-8a5290`** (one commit; not merged, pushed or deployed), using
  only the SDK as it is. `wait-mode-play-along`: three built-in two-hand passages (or an imported excerpt) on two
  `<lab-score>` staves; wait mode moves only when every note of the step (chords too) comes from MIDI or the screen
  keys, right, left or both hands, the other hand played for you, keys hinted; then play in time with a count-in,
  `<lab-note-highway>` and a score coloured on the staff. `sing-back`: intervals (five levels) and short melodies
  (five levels) sung back, the mic's pitch stream cut into notes, each judged in cents within 15–50, any octave,
  three right moves up a level and two misses down; missed intervals go to `lab.review`. Pitch Match already does
  single notes, so this one doesn't.
- Each has a README row, a public page (`piano-wait-mode-play-along`, `sing-back-intervals-melodies`), a share image
  and an e2e test (fake MIDI note-ons posted like `sing()`). **`public.spec.ts` changed:** the new sing-back page
  pushed Chord Ear Training out of Interval Ear Training's three related links, so two tests now follow Pitch
  Matching Practice instead.
- Checks: typecheck, 495 unit, Worker tests; Playwright on 5303/5304 for templates, public and library: all pass
  except the worktree-only review test; in the full run (load average ~22) the YouTube, chart play-along,
  note-reading race and jam tracks tests timed out and passed when rerun alone. The new tests passed 4 repeats.
  Screenshots at 1280 and 390 px, no sideways scroll.
- **Not checked by ear or on a real instrument:** nobody has played a real MIDI keyboard into the play-along (chords
  pressed slightly apart, velocity-0 note-offs, doubled sound on digital pianos with "Sound for MIDI keys"), heard
  the auto-played other hand's timing in wait mode, or sung into a real microphone: the note splitting (250 ms
  held, a 0.6-semitone jump or a 200 ms gap starts a new note) is tuned only against synthetic pitch messages, so
  scoops, vibrato, legato singing and repeated notes need trying, as does whether 0.9 s after the piano is long
  enough for its sound to fade on speakers. The two built-in staves aren't bar-aligned (one per hand, not a grand staff).

### 3 December 2026 · Bryan / Mac, desktop app (www redirect)

- Why `www.practicelabmusic.com` failed: **no DNS record existed for `www`** (Cloudflare answered NXDOMAIN).
- Fixed with a new, separate Worker, `practice-lab-www-redirect` ([infra/www-redirect](../infra/www-redirect/README.md)),
  on `www` as a custom domain: Cloudflare created the record and certificate. **Deployed** (the person ran
  `wrangler deploy`). Verified: https and http on `www` return 301 to the same path and query on
  `https://practicelabmusic.com`; `www/` ends at 200. `practice-lab-free` and Firebase untouched; no allowlist needs
  `www`. Docs in roadmap phase 22 item 3. Not pushed.

### 3 December 2026 · Bryan / Mac, desktop app (release session)

- Tested `53a406a` (noteName sharps) merged onto `main` in a scratch worktree: typecheck, 491 unit, 77 Worker,
  73/73 Playwright templates. With the person's OK merged it (`d12ba1f`; only this file conflicted, kept `main`'s).
- Full checks on `main`: typecheck, 491 unit, 77 Worker; Playwright on 5293/5294 191 passed, 3 failed with the
  load average at 31 (community reporting, voicing lab, note-reading race) and all passed alone, twice each.
- With the person's OK pushed `main` to `46fd41e` and deployed the site and sandbox from a detached worktree.
  No Worker deploy: only its wrangler pin changed since `f63e6ab`, so it stays `e111f211`.
- Live checks: see Open task 12. All seven group D pages and share images return 200 and are in the sitemap.
- Not verified: real-device sign-in, paid AI, publishing, Lighthouse.

### 3 December 2026 · Bryan / Mac, desktop app (coordinator: merge, stopped for an account switch)

- With the person's OK, merged `claude/templates-group-d-efdb11` (`c42ea45`) and
  `claude/mobile-performance-12aa5f` (`349d30a`) into `main`; only this file conflicted. **Not pushed or deployed.**
- Checks on the merged tree: typecheck, 487 unit (Worker included). **The full Playwright suite was stopped
  partway** (the person ran out of usage): run it next, on spare ports, before any deploy.
- The person is switching accounts; every session was asked to stop. **Still running when asked:** "Fix
  lab.theory.noteName flats/sharps inversion" (started by the templates session, own worktree; see the
  noteName gotcha). It has since stopped: `53a406a` on `refs/heads/claude/brave-feistel-9b2bd8` (not merged; typecheck and
  471 unit pass, its Playwright not run). It changes `noteName` to sharps by default and adjusts the note reader
  and tuner templates. Merge it with the person's OK after running the Playwright templates spec.
- The mobile change needs a live check after deploy: App Check on checkout, free and paid AI, publishing,
  page help; Google sign-in on iOS Safari and Android Chrome. ⚠️ Paid OpenRouter key: $300 total, expires
  31 May 2027; free AI is capped at $10/month.

### 3 December 2026 · Bryan / Mac, desktop app (mobile performance session, own worktree)

- **The [mobile plan](plans/mobile-performance.md)'s code**, on branch `claude/mobile-performance-12aa5f`
  (one commit; not merged, pushed or deployed). Numbers and method are in the plan's new results section.
- Reproduced the hero problem on a throttled production build: on phones `getAuth()` loads Google's
  sign-in iframe before Auth reports who's signed in, and `ServicesProvider` rendered nothing, so the
  pre-rendered hero vanished 10.9–11.5 s. Now `initializeAuth()` without the popup (resolver passed at
  sign-in, warmed at the first tap on phones and Safari), and `main.tsx` renders once Auth and the
  landing page's code are ready. Throttled LCP: `/` 11.4 → 7.0 s, practice page 11.4 → 0.8 s.
- App Check starts in `appCheckHeaders()` (shared start, retry, 15 s cap); model list, `/free/offer`,
  analytics, deploy check, announcement and flag listeners load when used or after load. Cold `/`:
  no reCAPTCHA, App Check, Auth iframe or model list (24 → 10 requests).
- Lazy routes (all but Library and Templates), template HTML per template, browser-generation sources,
  page help and AI dialogs split out: entry JS 466.5 → 304.5 KiB brotli (budget 300; Firestore is next).
- Checks: typecheck; 468 unit (20 new); Playwright on 5293/5294 175 passed, 4 failed (2 flaky under
  load, pass alone; 2 need `.env.local`, fail the same at `e896684`); production-build smoke of lazy
  pages, pre-rendered text unchanged, sign-in popup opens on desktop and phone profiles.
- Not verified (needs a deploy): real App Check tokens and the Worker accepting them for checkout,
  free and paid AI, publishing, page help, completion codes and the relay; completed Google sign-in,
  popups on iOS Safari and Android Chrome, returning sessions, reauthentication; Lighthouse.

### 3 December 2026 · Bryan / Mac, desktop app (templates session, group D)

- **Group D is done, on branch `claude/templates-group-d-efdb11`** (fast-forwarded to `main` at `39605fc`, then
  one commit): seven templates using only the SDK that's there. `polyrhythm-trainer` (3:2 to 7:4, mute a voice
  and play it or both hands on F/J, per-voice scoring per cycle); `functional-ear` (I–IV–V–I cadence, name the
  degree, hear it resolve; major/minor, triad to chromatic; review per mode); `note-reading-race` (staff notes
  answered by mic, MIDI or screen keys, 20 notes or 60 s, stars and bests); `chord-change-minute` (two shapes on
  guitar, ukulele or keyboard, count clean changes, best and history per pair); `improv-jam-tracks` (six vamps
  through 12 keys as one `lab.band` chord list, scale on keyboard or fretboard); `sight-reading-placement` (eight
  seeded levels written as ABC, one take each, pass to move up, two misses to place); `spaced-repetition-quiz`
  (Leitner boxes with due days in saved data, four generated theory decks, `lab.review`).
- Each has a `templates/README.md` row, a public page in `seo.ts` (slugs `polyrhythm-trainer`,
  `functional-ear-training`, `note-reading-race`, `one-minute-chord-changes`, `jam-tracks-all-12-keys`,
  `sight-reading-level-test`, `music-theory-flashcards`), a share image, and an e2e test.
- Checks: typecheck; 467 unit; Playwright on 5283/5284 for templates, public and library: all pass except the
  worktree-only review test (see gotchas). In each full run one or two older timing tests (chord loop ramp,
  rhythm reading at 50 % or by mic, voicing lab) failed with the Mac's load average near 18, and passed on rerun;
  the new tests passed 5–8 repeats in a row. Each template was screenshotted at 1280 and 390 px (no sideways
  scroll). **Not checked: nobody has listened to these or played into them** (by ear, a real mic or MIDI keyboard,
  a phone). The mic test posts pitch messages like `sing()`. Not pushed, merged or deployed.

### 3 December 2026 · Bryan / Mac, desktop app (coordinator: autonomous tasks D, E and the mobile plan)

- Asked to find work that needs no human and take it up or delegate it. Started two sessions in their own
  worktrees (branches, not merged into `main`): **templates** (group D, tasks 16–22) and **mobile performance**
  (the code in [the mobile plan](plans/mobile-performance.md)). Their In flight lines stay until they finish.
- **Group E, hardening, done here** (committed with this entry): `wrangler` pinned at 4.170.0; a report-only
  CSP in `firebase.json` with `apps/web/hosting-csp.test.ts`; no high `npm audit` advisories left
  (`overrides` for `@grpc/grpc-js` 1.14.7, `tar` 8, `ws` 8.23; 14 moderate remain in `firebase-tools`).
- Checks: typecheck, 453 unit (Worker included), `wrangler deploy --dry-run`, full Playwright on 5303/5304:
  180 passed, 1 skipped. The built site was served through the Hosting emulator with the new header: no CSP
  reports on `/`, `/templates`, the silent-bar page, `/settings`, `/guides`, `/live`, and an injected outside
  script was reported (so the check works). Not checked: Google sign-in, reCAPTCHA, analytics and a tool's
  sandbox frame under the policy (they need the live hosts). **Not pushed or deployed.**

### 3 December 2026 · Bryan / Mac, desktop app (autonomous tasks, group C)

- **Group C is done.** `98d5630` `<lab-note-highway for="keys">`: notes fall onto a `<lab-keyboard>`,
  measuring its keys (so it follows the octave window on a phone), timed on `lab.clock.inputTime()`,
  coloured by `mark(result)`. `815636c` `<lab-lanes source="media"|"video"|"clock">`: timed chords and
  lyrics past a playhead, tap to seek, `place()` and keyboard editing with a `change` event; element
  services now include `media` and `video`. Checks: 448 unit, the full Playwright suite on 5273/5274
  (180 passed, 1 skipped), including a lanes test driven by a real file in the media player.
- **Pushed and deployed `f63e6ab`** at the person's word, page help included (they chose to release it with
  the flag off): Worker `e111f211` (no migrations pending), sandbox, then site (after the page-help session's
  `4a45e06` deploy). Checked: `deploy-meta.json` reads `f63e6ab`; the sandbox's `run` bundle has
  `lab-note-highway` and `lab-lanes`; `/free/offer` 200; `/free/help` without a sign-in 403.
- **Pushed and deployed `81e8de8`** (the four below): site, sandbox and Worker; `deploy-meta.json`
  reads `81e8de8`, the sandbox's `run` bundle has the new elements, `/free/offer` answers. No D1
  migrations were pending. A stray command deployed the Worker twice from the same commit
  (`dd1f90e3`, then `83757216`): identical code, nothing else changed.
- **C, SDK-only features**, the first four:
  `e4db215` `<lab-pitch-trace>` (pitch over time against target notes with a tolerance band; `live`
  follows `lab.mic`, or `add()`/`show()`; a screen-reader label with the note and cents); `1df7710`
  `<lab-score hide="current"|"played">` blanks bars as they play, `layout="line"` puts the score on one
  scrolling line that follows the playhead; `baa4687` `<lab-staff-input>` (tap or keyboard entry,
  lengths, rests, bar lines, accidentals spelled against the key, chords, a `rhythm` mode, changes
  announced), and `notesToAbc` / `<lab-staff notes>` take lengths (`E4:2`); `11f5552` guitar and bass
  tab (`tab`, `tuning`, `capo` on `<lab-staff>` and `<lab-score>`, through abcjs; open position only).
- Checks: typecheck; 418 unit (root run, Worker included); Playwright on 5273/5274 for input, timing,
  templates, sandbox, excerpts and the new `notation.spec.ts`: 95 passed. Full suite not rerun. Not
  checked: VoiceOver by ear, the staff input by touch on a real phone, the live trace with a real voice.
- abcjs gotchas: `.abcjs-staff` is a group of line paths; tab numbers get no position classes (the
  score pairs them with notes by position); a tab staff's height is counted short (36 units of padding
  below). The staff spelling found here was fixed in task 31 (`d2f25d2`).

### 3 December 2026 · Bryan / Mac, desktop app (autonomous tasks)

- New [autonomous tasks](history/autonomous-tasks.md): 25 tasks a session can do without the person, by risk.
  Groups A and B are done; C (SDK-only features), D (templates) and E (hardening) are open.
- **A, docs** (`d71abd1`, `72295da`, `8f73ed6`, `3c8f06b`): proposals mark the Apple fixes and 3 December SDK
  work as shipped; pending-work-branches is marked as history with superseded decisions noted; architecture
  docs 01, 02, 06–10 match the code (repository map, routes, shell, D1 tables, Worker secrets, counts);
  roadmap statuses as of 3 December.
- **B, app and tests:** `da4d661` a page opened by a link starts at the top (routine Play on a phone kept the
  Calendar's scroll; `ScrollToTop` in `App.tsx`); `5b5d7e7` while the browser asks for the mic, a line above the
  tool says why (`MIC_PURPOSE`, only when not already allowed); `1cd5d30` the last 14 `window.confirm` use
  `useConfirm` (new `tone: "primary"` for Publish, Start recording, Lift); `06b6cb2` e2e on spare ports
  (`tests/e2e/origins.ts`, see gotcha); `51d540b` + `269425a` practice speed 50/70/85/100 % in Rhythm Reading
  and Chord Chart Play-Along.
- Checks: typecheck, 405 unit (the root `npx vitest run` includes the Worker's 70), 70 Worker on their own,
  full Playwright on ports 5273/5274: 166 passed, 1 skipped. The scroll test fails without its fix.
  Not checked: the post, live-recording and admin dialogs (need Firebase or two people); anything on a real
  phone; nobody has played Rhythm Reading at half speed by ear. **Not deployed or pushed.**
- `0ef8cf7` committed a stale copy of this file by mistake (a script emptied it mid-edit); the next commit
  restores it, and the other sessions' uncommitted lines were put back from git's copy (`79ddb2c`).

### 3 December 2026 · Bryan / Mac, Codex desktop (interview guide)

- Added the [Practice Lab Music interview guide](reference/practice-lab-music-interview-guide.pdf) and linked it from
  the docs index. It traces the app, sandbox, AI, data, live lessons, services, payments and policies, with
  interview questions and a hands-on study plan.
- Confirmed the public Terms, Privacy and app deploy metadata. Rendered and inspected all 22 PDF pages and
  checked internal navigation and repo paths. Typecheck, 405 app unit, 70 Worker and 18 targeted browser
  tests passed. Guide only. Existing production TTL, live call and TURN checks remain open.

### 3 December 2026 · Bryan / Mac, Codex desktop (mobile PageSpeed analysis)

- Added the [mobile performance plan](plans/mobile-performance.md) after comparing the supplied audit
  with a fresh run on `f7f75a5`. The repeat scored 62 with 7.3 s LCP, 490 ms TBT and zero CLS.
  Both runs had no field data. The hero's startup behavior still needs a trace. Plan only, saved locally.

### 3 December 2026 · Bryan / Mac, desktop app (Apple UX research session: page help built and merged)

- **Page help** (the credits-only "Ask about this page" chat behind each ?) built per
  [page-help-chat.md](plans/page-help-chat.md) (decisions accepted by the person): commit `59bda80`,
  **merged into `main` at `4a45e06`**, then **pushed and deployed** at the person's request: Worker first
  (version `9cff228f`; the Worker line in current state then recorded `e111f211`), then the site
  (`/deploy-meta.json` reads `4a45e06`, its bundle calls `/free/help`). Pushed only up to `4a45e06`; group C's
  commits were pushed by their own session. Behind the `help` feature flag (off); preview with
  `localStorage.setItem("practice-lab:features", "help")`.
- Moves `apps/web/src/app/tour.ts` and `guides/glossary.ts` into `packages/protocol` (`guide.ts`, `glossary.ts`;
  the web files are now re-export shims). New Worker route `POST /free/help` (credits only, `HELP_*` vars in
  `wrangler.toml`); `paidRun` takes options; `help:` holds don't block builds (`ledger.ts`). Merging needs a
  Worker deploy before the flag goes on.
- Checks on the merged `main` (in the worktree, E2E on spare ports 5293/5294): typecheck; 441 unit and Worker
  tests; Playwright 174 passed, 2 skipped, 2 failed (`models.spec:34`, `public.spec:27`, which also fail on
  unchanged code in a worktree without Firebase config in `.env.local`).
- Not done: trying it live with staff accounts (no real answer has been seen yet), the cost per question, the
  privacy policy sentence, an admin counter, `data-help-private` on sensitive areas.

### 3 December 2026 · Bryan / Mac, Codex desktop (exposure research)

- This docs commit expands the growth proposal and adds a linked [90-day exposure plan](plans/exposure-plan.md)
  with a Search pilot, creative, success and pause criteria, organic search, teacher and creator outreach,
  and [78 research sources](plans/exposure-research.md). The campaign remains proposed.
- Verified eight live practice destinations and the tagged URL on site build `f7f75a5`, plus the 50-entry
  sitemap. Typecheck, 405 app unit, 70 Worker and nine public/guidance browser tests passed. Real-device
  audio, live dashboard attribution and Keyword Planner forecasts are pending preflight.

### 3 December 2026 · Bryan / Mac, desktop app (Apple fixes)

- `8a09e09` (merged as `89666aa`) and `bbb96d5`: Apple report fixes 1, 2, 4, 5, 7, 8. Build signed out opens a
  "Build your first tool" sign-in card (`app/SignInCard.tsx`, `ai.askForAi`); the Library offers a template that
  already does what's typed (`library/template-match.ts`, local keyword match); model names, effort and
  per-token prices only for own-key users, credits users get Quality (`ai.quality`); empty Calendar leads with
  Today + the warm-up button and tap-to-plan, then one progress line; one "Saved on this device" line under
  Sign in plus a one-time `SignInNudge`; mic calibration tip only in timing tools, once the mic opens, under
  the tool. Also: the month view takes dragged routines (any week).
- Deployed the app from `bbb96d5` (clean worktree); checked live: template card, sign-in card ("12 free
  builds"). Sandbox and Worker not redeployed (no changes there).
- Checks: typecheck, 405 unit, 70 Worker, Playwright 159 passed on spare ports (2 failures only because
  those tests hard-code ports 5173/5174; the rhythm-reading calibration test is flaky under load before
  and after this change). Not checked: signing in through the card, the Quality picker (needs a credits
  account), the sign-in prompt on a phone.
- **Gotcha:** the mic timing tests (`timing.spec.ts`, rhythm reading's calibration) fail now and then when
  many run at once, on old code too; rerun them alone before blaming a change.

### 3 December 2026 · Bryan / Mac, desktop app (text refactor)

- Part 2: Settings and Plan & billing text moved to `app/SettingsPage.messages.ts` and
  `app/Credits.messages.ts`. Checked with a throwaway test rendering 10 signed-in/guest/billing states
  before and after (identical HTML), plus typecheck, 403 unit tests and settings/guidance e2e.
- Page text moved out of JSX into `messages.ts` files: `legal/messages.ts` (terms, privacy) and
  `guides/messages.ts` (every guide and the /guides page words). `guides/guides.tsx` is now `guides.ts`
  (lookups only). New `app/RichText.tsx` + `app/rich-text.ts` draw blocks with a small markup; convention
  in code-architecture/11. Checked: all 9 pages give the same HTML locally as on the live site; typecheck,
  403 unit tests and about/guidance/library e2e pass. Not deployed (no visible change).
- Playwright runs from two sessions at once share `test-results/` and fail with ENOENT; use `--output`.

### 3 December 2026 · Bryan / Mac, desktop app (UX fixes session, part 4: templates)

- Four templates on the new SDK helpers, each with a public practice page (`seo.ts`), a share image and
  an e2e test: `silent-bar-drift` (`lab.score.drift`, /practice/rushing-dragging-timing-test),
  `chart-play-along` (`lab.charts` + walking `lab.band`, /practice/jazz-chord-chart-play-along),
  `intonation-long-tones` (`lab.tuning` + `lab.analysis.stability`, /practice/long-tones-intonation-tendencies),
  `vibrato-range-coach` (`lab.analysis.vibrato`/`range`, /practice/vibrato-and-vocal-range-test).
- The mic tests post pitch messages to the tool frame, as the app forwards the microphone's (`sing()` in
  `templates.spec.ts`), so they don't depend on Chromium's fake microphone.
- Checks: typecheck, 398 unit, 70 Worker; templates + sandbox + public specs 72/72 in one run. Other runs
  failed when another session's Playwright run deleted `test-results/` mid-run (ENOENT on traces), plus
  the known chord play-along flake. Nobody has sung or played into the new tools on a real mic yet.
- Pushed `7b035f1` to main and deployed it (site, sandbox, Worker) from a clean worktree. That includes the
  SDK expansion `8595ae4` and `b5fc465`. Live: the four /practice pages, share images and the sitemap
  return 200, and the chart play-along reads its chart on practicelabmusic.com. Not pushed: `4dae931`
  (the text refactor session's commit, after mine), so that session decides when it goes out.

### 3 December 2026 · Bryan / Mac, desktop app (UX fixes session, part 3: SDK)

- `8595ae4`, SDK-only items from `docs/proposals/sdk-*` (no host, protocol or permission changes):
  `lab.charts.parse` and `lab.band({ chart, bass: "walking" })`, 7 grooves and 4 comping rhythms,
  `lab.tuning` (reference, temperaments, transposing instruments, solfège; also on `lab.score.pitch`/
  `cents` and `<lab-tuner>`), `lab.analysis` (pitch trace, stability, vibrato, range), `lab.score.drift`,
  tenor/percussion/treble-8 clefs. REFERENCE.md and the builder prompt updated; proposals marked.
- Left (need host work or the person): take recording, export, share links, spectrum and chord
  detection, MIDI out, pedals, `<lab-pitch-trace>`, per-section band styles.
- Checks: typecheck, 390 unit, 70 Worker, Playwright 149 passed / 1 skipped; the resume search test
  failed once and passed 18/18 rerun. Nobody has listened to the new grooves or the walking bass.
  Not deployed or pushed.

### 3 December 2026 · Bryan / Mac, desktop app (UX fixes session, part 2)

- Live check of `3d6c85a` in the browser pane: routine Play shows "2:00" and "Ready: starts when the tool
  plays"; pressing the ear trainer's Start started the timer; the 375 px layout reads fine. Seen in passing
  (not fixed): on a phone, routine Play opens scrolled down, keeping the Calendar's scroll position.
- `b5fc465`: "Words we use" glossary on Guides; the sidebar's pages now live in `app/nav.ts`, and
  `tour.test.ts`/`guidance.spec.ts` check that help names pages the way the sidebar does and that Sign in is
  at the bottom of the sidebar; Next drill is plain until a drill starts; the rhythm reading timing test no
  longer assumes both notes are in bar 1 (a random bar can hold one note). Not deployed.
- **Gotcha:** "the chord play-along follows the progression" fails 2 in 5 when run 5 at once in the shared
  folder, but passes 10/10 the same way from a clean worktree of the same code (same Tone, Vite and
  Playwright versions; the shared-folder runs are slower). Treat a lone failure there as load.

### 3 December 2026 · Bryan / Mac, desktop app (UX fixes session)

- Reviewed PR #13 (see task 9): conflicts with `main` because `main` already pre-renders `/templates`; the
  rest rebased cleanly and, with the person's OK, is on `main` as `7f6ab35`. Not pushed or deployed.
- **Drill timer fix** (`d139444`): new sandbox → host `activity` message from the SDK (`lab.clock`
  start/stop, `lab.sound` plays; `packages/sdk/src/activity.ts`); `ToolFrame` `onActivity` adds mic/MIDI
  listening and the media/video players; `services/drill-timer.ts` is the timer's state machine; routine
  Play shows "Ready", a Start drill button, and "Paused while the tool is stopped".
- Checks: typecheck, 362 unit, 70 Worker, full Playwright 147 passed / 1 skipped; "rhythm reading marks
  each note early or late" failed once in the full run and passed 3/3 alone. Not deployed or pushed; not
  checked on a phone or listened to by a person.
- With the person's OK: pushed `main` (`3d6c85a`) and deployed the site, then the sandbox, from a clean
  worktree. Checked live: `/deploy-meta.json` shows `3d6c85a`, `/templates` returns 200, the sandbox bundle
  sends `activity`. Not tried by hand on the live site.
- After the merge: typecheck, 362 unit; generate, library, guidance and today specs 22/22. A first run of
  that set failed two `today` routine tests (passed 5/5 alone and 22/22 on the rerun); watch them for flakiness
  under load, since drill 1's timer now waits for the ear trainer's first sound.

### 2 December 2026 · Bryan / Mac, Codex desktop (search release)

- Deployed `b0e162b` to Firebase Hosting after the Firestore rules dry run passed. Verified live
  `/templates` returns HTTP 200 with all 21 tool links in the initial HTML and the canonical URL also
  points to the custom domain on the Firebase alias. The live sitemap lists 46 URLs, including 11
  community snapshots which all returned HTTP 200. Verified the new guide, FAQ data, crawler rules,
  and Google verification file. Search submissions and ranking checks are pending.
- Typecheck, 351 unit, 70 Worker and 23 targeted Playwright tests passed for the deployed commit.

### 2 December 2026 · Bryan / Mac, Codex desktop (search discoverability)

- The accompanying commit sets public search metadata to Practice Lab Music, keeps canonical links on the
  public host, and pre-renders `/templates`. About and Guides have visible FAQs with matching structured data.
  The silent-bar metronome links to a new practice guide, and the README links to the site.
- Typecheck passed, along with 351 unit, 70 Worker and 23 targeted Playwright tests. The Hosting emulator
  served all 35 locally built public URLs with canonical links, including Templates with JavaScript disabled.
  Confirmed the current live `/templates` returns 404 and the live `robots.txt` allows crawling.
- Pending: deployment, Firebase-backed community snapshot checks and indexing/ranking checks. The local build
  used device-only data. The full Playwright suite was outside this pass.

### 2 December 2026 · Bryan / Mac, Codex desktop (AI ribbon footer)

- The footer reserves space for the fixed “I hate AI” ribbon so every link, including Privacy policy,
  clears it. The accompanying commit adds a browser regression check at 360, 720 and 1024 px.
- Passed typecheck, 351 unit tests, 70 Worker tests, and 14 Playwright tests across About, mobile and
  settings. The full Playwright suite was not run. Not deployed.

### 2 December 2026 · Bryan / Mac, desktop app (SDK gap research session)

- Research and docs only, no code. Surveyed 115 practice tools (about 112 products) against the SDK:
  report `docs/ideation/reports/Music practice tools survey.md`, notes in
  `docs/ideation/research_notes/Music practice tools survey/`. The SDK builds the core of 16, part of 74;
  23 need something it lacks. Top gaps: take recording (23 tools), sharing and teacher flows, chords heard
  by the mic, export, staff note entry, timed lyric/chord lanes, spectrum features, tab.
- New **`docs/proposals/`**: every proposed or planned feature sorted by area (5 SDK docs, 6 app docs,
  4 service docs) with shipped/open status and sources; its README ranks the survey's gaps with links.
  `docs/ideation/sdk-expansion.md` gained proposals 13–35 from the survey; the other ideation docs got a
  pointer line and are otherwise unchanged. `docs/README.md` links the proposals.
- **When an idea changes status, update it in `docs/proposals/`** (the roadmap keeps phase status).
- Not committed (the shared index has other sessions' staged files). Not verified: vendor claims in the
  survey (mostly vendor pages and app-store listings).

### 2 December 2026 · Bryan / Mac, desktop app (coordinator session)

- Started the media SDK and payments go-live sessions from this file's In flight and Open tasks.
- E2E: lessons and today specs opened Calendar/Lessons from the sidebar, which now sit under More. New
  helper `openFromSidebar` in `tests/e2e/helpers.ts` opens More first. lessons, today, generate, calendar
  and guidance specs pass (25 tests). Full suite not run. Not pushed.

### 2 December 2026 · Bryan / Mac, desktop app (payments go-live session, part 3)

- App Check checked on the live site: `exchangeRecaptchaEnterpriseToken` returns 200; the token is RS256,
  issuer `firebaseappcheck.googleapis.com/138237056136`, audience includes `projects/138237056136`, which is
  what the Worker verifies.
- `APP_CHECK = "true"`, commit `bb39eb0`; 68 Worker tests pass. The Worker bundles `packages/generator`,
  `packages/protocol` and `packages/sdk/REFERENCE.md`, so **deploy the Worker from a clean worktree too**
  while another session has uncommitted edits there.
- With the person's OK: **deployed the site and the Worker from `bb39eb0`** (clean worktree at this session's
  scratchpad), so the sidebar, page tips, Guides, marigold and icon work is live again. Checked the new
  sidebar and `/deploy-meta.json` live.
- With the person in Chrome: Stripe live account active (ID verified); **NJ sales tax registered** (free, by the
  person) and added to Stripe Tax live, filing done by the person; OpenRouter "MusicLab" limit **$15/month**;
  new key "MusicLabPaidAutoTopUp" ($300 total, expires 31 May 2027) set as the `OPENROUTER_PAID_KEY` secret.
- **Two OpenRouter keys + $10 free caps** (`dcd927d`): paid requests use `paidChat`; the credit check reads the
  paid key. 69 Worker tests. A first deploy from `bb39eb0` rolled back the media builder
  prompt for ~40 minutes; redeployed from `dcd927d` with the person's OK. Not checked live: a paid request on the paid key.
- Auto top-up: the person was enabling it (below $25, add $50); check OpenRouter → Credits.
- Private business notes now live in `docs/notes/` (gitignored, `maintenance.md`).
- **Paid AI limit notice** (`cc0424f`): a paid request blocked by an OpenRouter spending limit gets `paid_limit`
  ("still in testing", nothing charged) and a dialog: refund unused credits, or report it through the feedback
  form for **$5 of credits** (granted by hand: `node scripts/grant-credits.mjs <account> 500 "…"`). Also a
  sidebar **Feedback** link and the bottom-right **"I hate AI"** ribbon that flips No AI. Checks: typecheck, 70
  Worker, 96 web unit, 29 Playwright. Deployed site + Worker; checked the ribbon and Feedback link live.
- With the person: both live Stripe secrets set (the person pasted them); a **real staff $5 purchase** ($5.33
  incl. $0.33 NJ tax, webhook OK, +500 credits) and its automatic refund checked; then **`BILLING_LIVE = "true"`**
  (`eb5a7bd`) deployed with their OK. **Payments are live.**
- Test-mode checkout with App Check enforced, in the person's Chrome (signed in as staff): Buy on the 500-credit
  pack opened a Stripe **Sandbox** checkout for $5.00, so `/free/checkout` accepted the live App Check token.
  Not paid this time (purchase, tax and refund were already tested end to end on 1–2 December).

### 2 December 2026 · Bryan / Mac, desktop app (payments go-live session, part 2)

- In the person's Chrome: the live Stripe account (was "Medium", set up for Medium Partner Program payouts and
  a Ghost blog webhook) is now **Practice Lab**: website practicelabmusic.com, new product description, support/
  privacy/terms URLs, statement descriptor `PRACTICELABMUSIC.COM` (short `PRACT LAB`). Live webhook "Practice
  Lab Worker (live)" `we_1UiO9tIzTmCXpXdE0Occ1CSp` → `<worker>/stripe/webhook`, 5 events, API 2020-08-27;
  its secret not revealed or set yet. Stripe Tax live: no registrations.
- Google Cloud: reCAPTCHA Enterprise API on, key "Practice Lab web (App Check)" for the 3 hosts; Firebase App
  Check registered with it (no enforcement on Firestore/Auth). Site key in `deploy.json`.
- Privacy policy names Stripe, Cloudflare and reCAPTCHA. Commits `a120f32`, `ba94a18`.
- **Deployed the site from `75d4ed6`** = `6e097ab` + only this session's two commits (cherry-picked in a clean
  worktree), so other sessions' committed UI work (marigold, sidebar, guides, page tips, icon) is **not live
  yet**. Worker not redeployed; `BILLING_LIVE` and `APP_CHECK` still `false`.
- Not verified: App Check tokens on the live site (check was interrupted).

### 2 December 2026 · Bryan / Mac, desktop app (media SDK session, finished after an account switch)

**Committed `924594c`; deployed (person's OK) from `f4ec2f5`: sandbox, Worker, site** (clean worktree). Not pushed.
Live check: the TikTok template on practicelabmusic.com showed the one-tap hint, then looped and counted a pass. Asked for: embeds for Instagram,
TikTok and Facebook with whatever controls each allows; the musician's own MP3/MP4 etc.; every builder
model told what the SDK offers; templates for the new features.

- **Protocol**: `video.ts` (`readVideoLink` for YouTube/TikTok/Facebook/Instagram, short links refused,
  `VIDEO_CAPABILITIES`, controls incl. batched `set`, player-page bridge messages), `media.ts` (speed,
  transpose, focus filter, A–B loop, gap, speed trainer, mirror). Permissions `"video"`, `"media"`.
- **SDK**: `lab.video`, `lab.media` (`lab.youtube`/`lab.audio` still work). REFERENCE.md has a "What the
  SDK gives you" overview. **Builder prompt** points every model at it.
- **Sandbox**: player pages `youtube/tiktok/facebook/instagram.html` sharing `src/players/{loop,bridge}.ts`,
  per-site CSP (`PLAYER_SOURCES` in `headers.mjs`). **App**: `VideoPanel.tsx`, `MediaPanel.tsx` +
  `mediaGraph.ts` replace `YouTubePanel`/`AudioPanel`.
- **Templates** `video-loop-practice`, `media-speed-trainer`, `transcribe-helper`, with public pages in
  `seo.ts` using their own share images. Architecture docs 04 and 05 updated.
- **TikTok, solved:** the real player sends only `"[tea-sdk]ready"` on load and sends `onPlayerReady` (then
  obeys play/pause/seekTo) **only after the person presses ▶ inside it once**, from localhost and from a
  public HTTPS page alike. The player page now says "Press ▶ in the TikTok player once…", and the SDK
  reference, builder prompt and template say so. Checked with the real embed: one tap, then a 3–6 s
  passage looped and counted.
- **Facebook and Instagram checked with the real sites** (browser pane, local sandbox): Facebook's SDK
  loads with no app ID, plays, seeks and loops a 2–5 s passage; Instagram's `/embed/` shows the post. No
  CSP changes needed, no CSP errors.
- **Gotcha:** the sandbox's `vite build --watch` (from `npm run dev`) stopped rebuilding during this
  session; Playwright reuses that server, so it tested a stale build. `cd apps/sandbox && npx vite build
  --bypass-lock` refreshes `dist`.
- Checks: typecheck, 349 unit, 68 Worker, `media.spec.ts` + `templates.spec.ts` 55/55, full Playwright
  (see commit message). Not checked: phones, an Instagram reel (only a photo post), and nobody has listened
  to transpose/filters.

### 2 December 2026 · Bryan / Mac, desktop app (Apple-style UX research session)

- Research only, no code changed. Report: `docs/ideation/reports/Apple intuitive design principles.md`
  (Apple's principles, then 8 quick fixes and 6 larger bets for Practice Lab); sources in
  `docs/ideation/research_notes/Apple intuitive design principles/`. Not committed.
- Found on the live site (`4de34d2`): `/templates` is served as a 404 with a "Not found" title before the app
  loads (probably not pre-rendered); the Library page tip still says tools are "beside the box"; signed-out
  Build opens the OpenRouter key guide, and Escape doesn't close it; the routine drill timer starts before the tool plays.

### 2 December 2026 · Bryan / Mac, desktop app (payments go-live session)

- Started going live with Stripe. App Check was already built into the app and Worker; the production
  build now passes `deploy.json` `appCheckSiteKey` as `VITE_APP_CHECK_SITE_KEY` (empty until the person
  creates the key), and `APP_CHECK_PROJECT_NUMBER` is set. `UPSTREAM_LOW_USD`/`UPSTREAM_STOP_USD` now spelled
  out in `wrangler.toml` (same values, 20 and 5).
- Decided: OpenRouter is funded by its own auto top-up, not by the Worker buying credit per pack (its
  machine-payment API would put a spending key in the Worker). Recorded in credits.md.
- Checks: 68 Worker tests, typecheck, wrangler dry run. Nothing deployed; `BILLING_LIVE` and `APP_CHECK`
  still `false`. Not tested: App Check in a browser (no site key yet).

### 2 December 2026 · Bryan / Mac, desktop app (sidebar session)

- 3 December: the More button now closes More on its own pages too (it used to stay open there); arriving on
  one of its pages still opens it. `fe815e4`, live since the `d7b9909` deploy (checked on the live site).
- Sidebar: only Library and Community are always shown; Templates, Calendar and Lessons moved under More.
  Commit `4de34d2`.
- Page tips: the full-width bar is now a "?" in each page's top-right corner; hover shows the tip, click pins
  it, Escape or a click elsewhere closes it; "Hide on this page" is inside the card. Commit `e10073f`.
- Guides page (`/guides`) redesigned: header, the core loop as one strip, paths as cards with numbered steps,
  guides as link cards, Good to know beside the developers' guide. `HowItFits` and `GoodToKnow` in
  `StartPage.tsx` use `guides/GuidesPage.module.css`; the old `.start-*` rules are gone. Commit `a9bd53f`.
- **Deployed** the site from `a9bd53f` (includes `a120f32`, whose App Check key is still empty, and the site
  icon commit `b54b15b`/`19a33fa`); checked live. Not pushed.
- Checks: unit tests; guidance, library, mobile and generate Playwright files (one generate test flaked under
  load and passed alone). Typecheck fails only in the media SDK session's uncommitted files. Full Playwright
  and Worker tests not run.
- Gotcha: to deploy while another session has uncommitted work: `git worktree add --detach <dir> <commit>`,
  `npm ci`, symlink `.env.local` and `apps/web/.env.local` into it, then `node scripts/deploy.mjs app` there.
  A worktree for this is at the sidebar session's scratchpad; `git worktree prune` cleans it up once it's gone.
- Gotcha: other sessions stage files in the shared index; commit with `git commit --only -- <paths>` so their
  staged files aren't swept in.

### 2 December 2026 · Bryan / Mac, desktop app (styling session)

- The site icon (favicon, app icons, apple-touch-icon) is now the sidebar's **metronome** on near-black with
  the marigold frame, replacing the orange ♪ (asked for). `scripts/social-images.ts` draws it, and the share
  images were redrawn to match (near-black, marigold kicker). The media SDK session's three new practice pages
  got share images too (`social/loop-tiktok-…`, `slow-down-…`, `transcribe-…`), left uncommitted for that session.
- The lime highlight on dark panels is now **marigold** `#ffc24b` (asked for): the `--lime` token is renamed
  `--highlight` (plus `--highlight-hover`) in `global.css`; the planner, the featured template card, its
  Featured pill (`.pill.highlight`), beat dots and the sidebar logo use it. The planner's own success green
  is now a cooler `#7dd3a0`. The app-wide success greens (`--good*`) are unchanged.
- Checks: unit tests and the Library/Calendar Playwright specs pass. Typecheck fails only in
  `PermissionBadges.tsx`/`ToolIntro.tsx`, from the media SDK session's uncommitted protocol changes.
  Not deployed or pushed.

### 2 December 2026 · Bryan / Mac, desktop app (UI redesign session, merge and deploy)

- Library: "Pick up where you left off" removed (asked for); Your tools shows 4 with Show more; rows clip
  with … instead of overflowing; new **Templates** page at `/templates` (all templates, search, categories)
  with a sidebar link; the Library keeps three featured templates. Community and community tool pages in the
  new design: publish from the Community page, ratings as ten numbered buttons (same 1–10 scale).
- Reviewed `main...ui-redesign` for lost features: every route, test id and service call is still there
  except the resume section. Commits `e5e291c`, `fe0e70e`, `6e097ab`; `main` fast-forwarded to the branch.
- Checks: typecheck, 326 unit, 68 Worker, 138 Playwright (1 skipped) all pass. Deployed the site and the
  sandbox from `6e097ab`; checked the live Library, a template tool and Community. Pushed `main` to GitHub.
- Left behind: 32 untracked "… 2.tsx" / "… 3.css" copies (older snapshots, safe to delete) and
  `scripts/.ui-capture.mjs`, `.overflow.mjs`, `.community-capture.mjs`, `.dbg.mjs` (temporary). Not checked on a real phone.

### 2 December 2026 · Bryan / Mac, desktop app (UI redesign session)

- New UI from the Claude Design concept ("Practice Lab Homepage") on branch `ui-redesign`, commit
  `f0b0073`, not merged, pushed or deployed. Theme tokens and fonts (Space Grotesk, Inter, JetBrains Mono),
  sidebar, Library and Calendar layouts; the sandbox palette (`packages/sdk/src/ui/styles.ts`) follows it.
  All features kept. Also fixes the month view's "Next month" sticking when a month starts midweek.
- Gotcha: a `transition` on every `<button>` in `global.css` made clicks inside tool iframes fail in the
  template e2e tests; don't add one back.
- Checks: typecheck, unit and Worker tests pass; Playwright passes except a different 1–3 audio-timing
  tests per full run, which pass when rerun alone (load flakiness). Not checked on a real phone.

### 2 December 2026 · Bryan / Mac, desktop app (billing session)

- Took over payments and live-lesson testing from the "Practice Lab Mac setup" session.
- Set `STAFF_UIDS`; created the Stripe sandbox webhook and Stripe Tax test setup (the person pasted both
  Stripe secrets).
- Fixed checkout ("Illegal invocation"); built **Settings › Plan & billing** (credits as credits, packs,
  membership "coming soon", activity, refunds); a real model picker listing every OpenRouter model plus 5
  newly researched ones; credits keep the planner and builder working after the free allowance; planner moved
  to the top of Calendar; Recent practice removed; Library search and free-AI line tidied; **automatic
  refunds** with the policy in the terms.
- Commits: `c999bdc`, `f80fe1e`, `7a502c0`, `61ceeae`. Site deployed from `7a502c0`, Worker from `61ceeae`.
  Not pushed.
- Verified live: purchase, paid planner request, automatic refund ($26.64 across 3 test payments). Reset the
  owner's free-AI counts after testing (2 builds, 1 request used).
- Not verified: live lessons, the TTL setting, anything on phones.

### 1 December 2026 · "Practice Lab Mac setup" session

- Security and pre-deploy review: Firestore rules fixed and hardened for live lessons, credit ledger
  migrations 0005–0010, Stripe webhook safeguards, paid-AI bounds, OpenRouter credit watch, sandbox message
  budget, mic timing moved into the tools that listen, UI review across desktop and mobile.
