# Session handoff

The shared notebook for sessions working on Practice Lab, across accounts and machines. Several
sessions may work at once, in the same folder or on different computers, and none of them can see the
others' conversations. This file is how they know where things stand.

**Read it first. Update it last.** How to work here (In flight lines, committing, deploying) is in
[rules.md](rules.md); setting up a computer is in [setup.md](setup.md); how the code fits together is in
[code-architecture](code-architecture/README.md). The [docs index](README.md) says which other file to open.

## How to use this file

- **Current state:** what is live now, newest first. Replace a line when it goes stale; don't add "before it" chains.
- **In flight:** one line per session, added before you edit and removed when you've committed.
- **Work in progress:** every unfinished branch, worktree and stash not on `main`, with its next step. Nothing is deleted without Bryan's OK.
- **Open tasks:** what's left, in rough order. Mark one as yours in In flight before starting it.
- **Decisions and gotchas:** what another session needs to know, added as soon as you find it.
- **Log:** a dated entry at the top when you stop. About the last two days stay here; older entries move to
  [history](history/README.md). Never write secrets, keys, account emails or personal data here.

## Current state

- **Production, 10 December.** App, sandbox and Worker are all at `main` `738ae5a5` (each part's `deploy-meta`, read after the deploy): the mobile app polish and the second improvement round. The [rollback log](rollback.md#deploys) records each part and its predecessor.
- **iOS.** TestFlight 1.0 (18), built from `e4f0fe6a`, uploaded on 10 December evening, is the latest; the next upload needs 19. Bryan's device and submission steps are in [A24](human-tasks.md#a24).
- **Builder and billing.** Signed-in accounts have two free builds, two repairs per free build and ten separate assists. The default prompt uses 13 curated examples and up to two more matched to a new tool. A paid build that runs short of credits pauses and can be continued; the AI bar shows what a finished build cost. Auto picks the model, free requests included. The free budget is $15 for the launch period and $15/month afterward. The paid key has a $300 lifetime cap and expires 31 May 2027. [Generation](code-architecture/08-ai-generation.md) · [Credits](features/credits.md)
- **Practice.** The bundled score catalog, sight reading by ear, the Looper's current flow and the band's recorded drummers, basses and guitar are live. [Score library](plans/score-library.md) · [Sight-reading](plans/sight-reading-listen.md) · [Looper](features/looper-flow.md) · [Band sound](features/band-sound.md)
- **Operations.** Daily admin alerts are on and a test sign-up received the welcome email. Bryan paused Google Ads on 10 December. [Admin alerts](features/admin-alerts.md) · [Google Ads](features/google-ads.md)

Earlier release notes are in the [dated handoff snapshot](history/handoff-snapshot-2026-12-10.md).

## In flight

_Who is changing what right now. One line per session; remove yours when you've committed._

- Template reduction — Bryan / Mac, desktop app (Claude Sonnet, template reduction worker), tasks 1–10 and 12 on `claude/objective-bhabha-0a7bc8`: [plan](plans/template-reduction.md) planned on `claude/templates-chat-reduction-5e1661` (worktree `admin-template-hide-b28871`). One worker at a time. Touches `templates/*.html`, `apps/web/src/library/` (templates, practice-routes, seo, search-details, template-match), `firebase.json`, `scripts/template-images.ts`, `packages/sdk/src/randomizer.ts` and `sound.ts`, `packages/generator/src/prompt-variants.ts`, their tests and docs.
- Bryan / Mac, Cursor (Grok): `docs/proposals/open-music-theory.md` (new), a row in `docs/proposals/README.md`.

## Work in progress

Checked 10 December with `git branch --no-merged main` and `git worktree list`; rerun them on your machine. Nothing is deleted without Bryan's OK. Backups and earlier removals are in the [dated snapshot](history/handoff-snapshot-2026-12-10.md#work-in-progress).

| Unmerged branch | State and next step |
| --- | --- |
| `claude/band-sound-97355c` (worktree `inv01-05-practice-measurement-79e251`) | **Being worked on:** band players (bass and chord parts, [plan](plans/band-players.md)), with uncommitted edits. Bryan hears renders before any merge. |
| `claude/templates-chat-reduction-5e1661` (worktree `admin-template-hide-b28871`) | **Planned, not started:** [template reduction](plans/template-reduction.md), twelve tasks in order. Only the plan is committed. Next step: the orchestrator assigns Task 1. |
| `claude/looper-echo-cancel-experiment` | Experiment, off by default. Not for merge or deploy until Bryan decides. |
| `claude/overdub-test-hardening`, `claude/zen-shannon-e63314` | Unfinished Looper overdub-cancel test work (the second contains the first). Compare with the shipped test before resuming. |
| `claude/music-gen-c13cb4` | Parked: AI-generated jam tracks ("Band for now"). |
| `claude/welcome-email-f30bef` | One handoff-only commit; the feature shipped and delivery was verified. Safe to drop once Bryan says so. |
| `worktree-agent-aa82337c611d2da8e` | `firestore.rules` refactor (`98ef2cb3`), kept in case the rules hit Firebase's "too complex to compile" again. |
| `wip/phone-fit-wave2a-squeeze` | Superseded per-template phone layout experiment. |

- **Detached release checkout** `ux-decisions-893fcf` (iPhone uploads) has a local `CapApp-SPM/Package.swift` change that `cap sync` makes; don't commit it.
- **Merged and clean, waiting for Bryan's OK to remove:** worktrees `ai-options-default`, `build-cost-line`, `claude-tool-edit-6be938`, `music-engine-34b074`, `orchestrator-chores`, `qwerty-piano-1d0e5d`, `standard-metronome`, the two under `~/.codex/worktrees/`, and the merged local branches (`git branch --merged main`).

## Open tasks

Mark one as yours in **In flight** before starting it. Tasks only Bryan can do are ranked in [human-tasks.md](human-tasks.md).

- **Growth and reliability first (Bryan, 7 December):** the [AI-first measurement and reliability queue](plans/exposure-plan.md#phased-execution), then the $0 organic and teacher pilot. It waits on [aggregate figures from Bryan](human-tasks.md#growth-inputs-ai-needs-from-bryan). No new spend or posting is approved. [Investigations](investigations/README.md) · [Outreach log](plans/outreach-posting-log.md)
- **Template reduction (Bryan, 10 December):** cut ten templates, fold Jam Tracks into Chord Play-Along, merge the readers and the key signature tools, and change eight tools. Step-by-step [plan](plans/template-reduction.md) for a cheaper model; Task 11 (Transcribe by Ear's chord chart) needs a strong model and can ship later.
- **Phone video panel is taller than the screen:** once a video loads on a phone, the stacked panel takes about 640 of 659px, so the tool's Clean rep sits below it. Needs a compact phone mode in `VideoPanel.tsx`, the sandbox player page (practice box collapsed, one action row) and `video-layout.ts`'s `controlsHeight`. Screenshot in the shared notes (`youtube-tools-phone/`).
- **10 December improvement round, decided, not built:** Bryan chose to act on all 21 findings (A–U) and five usability notes. Eight batches, each with files, changes and tests, in [bug-hunt-decisions-2026-12-10.md](plans/bug-hunt-decisions-2026-12-10.md): Worker (K–N), More always in the sidebar (A), app (O–Q), SDK and templates (R, T, U), triplets (S), export (B), legal wording that Bryan reads first (C–F), G–J for the Looper chat, and (added the same day) settings that can be changed while a tool runs, in three steps across 23 templates. Any session can take a batch.
- **Earlier bug hunt:** the "from the community" restriction is lost on copy, takes are keyed by device, App Check tokens aren't limited-use. Bryan decides ([E1](human-tasks.md#e1)). [Write-up](plans/bug-hunt-2026-12-06.md)
- **Build reliability check:** compare stranded and failed builds since 7 December with the [baseline](plans/build-reliability.md), reading Worker logs and D1 only. Waits for Bryan's OK on the D1 read ([A11](human-tasks.md#a11)).
- **Auto's cost and speed figures for Sonnet and Haiku are estimates** (`pick-model.ts`); replace them when `npm run bench` has measured them.
- **Everything else** is in the [active plans](README.md#plans). Older numbered tasks are in the [former queue](history/handoff-snapshot-2026-12-10.md#open-tasks).

## Decisions and gotchas

Grouped by area. Add yours under the closest heading.

### Testing

- **Phone e2e: a click leaves the mouse hovering where it clicked** (10 Dec). On a phone-sized page that can be the page tip's "?" (Exit full screen sits over it), and a mouse hover opens the tip, whose card covers the page below. `tap()` (with `hasTouch`) presses as a finger does and hovers nothing (`full-screen.spec.ts`).
- **A click right after a tool's frame grows can miss** (a `<details>` opens, fonts load, the video panel appears): Playwright only checks the button inside its own frame. In specs press the button with `.press("Enter")` (wait for `toBeEnabled()` first), or wait with friction-media's `steady(page)`, or retry the first `check()` in `expect(…).toPass()` as `looper-bleed.spec.ts` does. The video player can also drop its first Play passage press right after Load. Not product bugs.
- **Offline browser tests and the dev server** (9 December): `context.setOffline(true)` also cuts `localhost`, and the dev server serves each module on demand, so a lazy part still loading when the network goes makes chunk recovery reload the page (which then fails). Load everything online first and wait for `networkidle` (`tests/e2e/offline.spec.ts`). A fresh dev server can also reload once to optimise a new dependency (Firestore); rerun.
- **Screenshots of tools on phones (7 Dec):** Chromium's emulated `deviceScaleFactor: 2` doesn't reach the cross-site tool iframe, so the tool renders at half width (178px in a 356px frame). It's not a real bug; shoot phones in WebKit (`scripts/shots/`). And port 5283 is often another session's dev server: `reuseExistingServer` silently screenshots _their_ code, so pick unusual spare ports (5391/5392).
- **Headless Chromium's audio clock can stall on this Mac (7 Dec):** `AudioContext.currentTime` barely moved, so every
  tool's Play hung ("Ready") in e2e. Running with `launchOptions.args: ["--disable-audio-output"]` (a temporary config
  that spreads `playwright.config.ts`) uses Chromium's fake output, which keeps time; analysers still hear the graph.
- **Local runs use the real Firestore (7 Dec):** the shared folder's `apps/web/.env.local` points the dev
  server at the live Firebase project, so big screenshot sweeps or e2e runs spend the live site's
  Firestore quota (ratings load on every tool page). Keep sweeps small, or run them from a clean worktree
  (no `.env.local`, so no Firestore).
  Since 9 December `playwright.config.ts` runs e2e without Firebase and blocks Firestore's host in Chromium;
  hand-run dev servers and screenshot scripts still use the live project.
- **Keep-score card needs accounts (7 Dec):** "Sign in to keep your score" on public tool pages shows only where Firebase sign-in is set up, so in a worktree without `.env.local` the e2e test only checks that nothing is asked. Run `ux-decisions.spec.ts` in the main checkout to see the card itself.
- **The iOS Simulator can't test a refused microphone**: it uses the Mac's permission and `simctl privacy revoke` has no effect on it. The refused, revoked and stopped paths are in `tests/e2e/mic-permissions-phone.spec.ts` (mocked getUserMedia) and on a real phone ([app-review-risks.md](plans/app-review-risks.md#checks-only-a-real-iphone-can-do)).
- **Acceptance probes watch tools through the SDK, not their markup** (10 December, `tests/acceptance`): they wrap `lab.sound`'s sounding methods (the object is mutable; `lab` itself is frozen) and add a `lab.clock.onBeat` listener in the tool frame. A notation probe reads the shown note from `<lab-staff notes>` / `<lab-score notes>`; a tool that draws with `lab.notation.staff()` only is left to the reviewer. `build_done` is unchanged: it still means the model returned a tool.
- **Motion (7 Dec, UI polish branch):** dialogs animate in (`dialog-in`, phone `sheet-in`), so specs that measure a dialog's box must `expect.poll` it (see `iphone.spec.ts` sheets). Buttons press with `translate`, not `transform`, so a module's own `transform` survives `:active`.
- **Run `npm ci` in a new worktree.** Without its own `node_modules`, `@practice-lab/*` resolves to the main checkout's packages (uncommitted edits included): typecheck, tests and builds use the wrong SDK or protocol, and `packages/protocol/src/secrets.test.ts` fails there.

- **A clicked button matches `:focus-visible` once any key is pressed, in Chrome** (10 Dec): don't use it to tell a mouse-focused control from a Tab-focused one in a keydown handler; track the pointer press (`templates/looper.html`). And `appendChild` on an element that is already in place still moves it, which takes the focus off anything inside it.

### Phone apps

- **Mobile apps leave out AI (Bryan, 6 December):** the iOS and Android apps ship Library, Community and Templates; Calendar, Lessons, YouTube library and Live lessons only behind Settings → Beta features; the AI builder and every other AI feature are left out of the native build at build time. Details in [capacitor-app.md](plans/capacitor-app.md#what-the-app-ships-bryans-scope-6-december).
- **Phone apps open video links through `OpenLinkPlugin.swift`** (10 December): `native/video-link.ts` asks iOS itself, a universal link first (`.universalLinksOnly`), then `youtube://`, then Safari, so iOS shows "◀ Practice Lab". Android and builds without the plugin use App Launcher; the in-app browser sheet is the last resort. Both routes (a tool's `lab.openLink`, a link on the app's pages in `shell.ts`) go through it. To compile the app in a worktree: `npm ci`, `npx cap sync ios` (then restore `Package.swift`), and a web bundle in `apps/web/dist-native` (needs `.env.local`, or a throwaway test page for plugin checks).
- **Downloads in the app go through the share sheet** (10 December): a `blob:` link with `download` does nothing in the iOS web view (Capacitor hands unknown links to the system). `services/download.ts` calls `native/save-file.ts` → `SaveFilePlugin.swift` in the app's build. New code that saves a file must use `downloadBlob`, never its own `<a download>`.
- **`npx cap sync ios` rewrites `CapApp-SPM/Package.swift`** (10 December): it points `capacitor-ios` at `symlinks/capacitor-ios` (now gitignored). Commit the `../../../../../node_modules/@capacitor/ios` path; `apps/mobile/ios-project.test.ts` fails otherwise.
- **Never leave a page's `navigator.audioSession.type` at "playback" when it may open a microphone** (10 December): WebKit (the iPhone app and Safari) then refuses getUserMedia with "AudioSession category is not compatible with audio capture". `services/audio-session.ts` sets play-and-record just before every open; set it synchronously, before getUserMedia, in any new path that bypasses the wrapper.
- **In the iPhone app, setting `navigator.mediaDevices.getUserMedia = …` silently does nothing** (10 December): the object `navigator.mediaDevices` returns later doesn't have the property. Wrap `MediaDevices.prototype` with `Object.defineProperty` (as `installCaptureTracking` in `services/audio-session.ts` does) and check that it worked. Tests that replace getUserMedia on the instance still work.
- **Safari throws on `postMessage` to an origin it can't parse** (`capacitor://localhost`): broadcast to each allowed origin in its own `try` (`apps/sandbox/src/run.ts` `postTo`). In the iOS app the frame's first "ready" can't reach the capacitor origin this way; the app should speak first.
- **Phones (7 Dec):** phone layout changes go in `@media (max-width: 720px)` (app) or `(max-width: 520px)` /
  `(pointer: coarse)` (tools). Full page's bar is the tool bar itself (`tool-bar.tsx`, `fullPage` prop: title,
  Reset, Exit full page). The website has no `viewport-fit=cover`, so `env(safe-area-inset-*)` is 0: fixed
  things at the bottom need a real gap (24px) or the iPhone's corners and home bar cut them.
- **Touch-size minimums make round buttons ovals.** `global.css` and the SDK give every button `min-height: 44px` under `pointer: coarse`. A small round icon button needs `min-height: 0` (plus `aspect-ratio: 1; flex: none`) and an invisible `::after` ring for its target, as `.page-tip-mark` has. Fields under 16px zoom Safari; `global.css` forces 16px on touch screens (with `!important`).

### App, SDK and tools

- **A pasted video link loads at once; the app still guards the site** (10 December). `lab.video.show(link, { load: true })` loads the player with no "Load … video" press, but `controller.ts` honours it only right after typing or a press in the tool (`#pressedInTool`, the same check as `lab.openLink`, takes and `lab.view`); otherwise the Load button shows as before. Playwright's `fill()` and key presses count as that typing in Chromium, so a test that fills a link sees the player load by itself: use `loadVideo()` in `friction-media.spec.ts`, or call `lab.video.show` from `toolRealm(page).evaluate` to get the Load button. A video panel appearing by itself moves the page: wait for it before clicking (the moving-frame gotcha below).
- **Video tools echo their own range back** (10 December): `lab.video.onChange` reports the passage a tool just sent, sometimes after the musician has typed a new Start or End. Tools that sync fields from the player keep `lastRange` set to what they sent and never write into the focused field (Video Loop Practice, Bryan's Looper).
- **Video panel layout is measured, not media-queried** (9 December). `VideoPanel` measures the tool frame and `video-layout.ts` decides side or stacked (`data-layout`), keeping the tool at least `TOOL_MIN_WIDTH` (360px); the player's height is 16:9 plus `controlsHeight()`, measured in the sandbox player page. If the player page's Practice playback box changes, re-measure. Everything after the video panel in `ToolFrame` sits in `.tool-frame-main` (display: contents unless the video is beside it). Playwright `fullPage` screenshots leave cross-origin iframes (tool, player) blank or stale below the fold; scroll them into view for real shots.
- **A new template needs a public practice page and a picture** (9 December): a slug in `practice-routes.ts`, an entry in `seo.ts` (title + " · Practice Lab Music" ≤ 60 characters, `searchTitle` too) and `search-details.ts` (550–1200 characters), a capture in `scripts/template-images.ts`, then the jpg and `npm run card-thumbs` (it may redraw `thumbs/template-catalog.webp`; don't commit that). Otherwise `seo.test.ts` and `practice-art.test.ts` fail. Captures run through `tsx`, so pass `page.evaluate` a string, not a function (`__name is not defined`). Without `preview_start` approval, a throwaway Playwright config in `.cache/` that reuses `playwright.config.ts`'s webServer on spare ports can run the capture.
- **Card thumbnails (5 December):** every `apps/web/public/social/*.jpg` needs a WebP copy in `social/thumbs/`.
  Run `npm run card-thumbs` after adding or replacing one; `practice-art.test.ts` checks for both files.
- **Template previews (5 December):** each template has a screenshot at `apps/web/public/social/{slug}.jpg`
  (1200×630) for sharing and a 640×336 WebP for its card. Run `npx tsx scripts/template-images.ts [template-file ...]`
  against the local app and sandbox, then `npm run card-thumbs`. Bump `PREVIEW_REVISION` in `practice-routes.ts` when replacing the images so existing browsers request the new assets. `npm run social-images` draws the site icons and `social/home.png`.
- **Tools can't open tabs; the app does it for video searches only** (9 December). The tool frame is `sandbox="allow-scripts"` (no popups), on purpose. `lab.openLink` (`link.open` request) goes through `openableLink()` in `packages/protocol/src/open-link.ts`: YouTube/TikTok search and video links only, rebuilt from their parts, for tools with `video` (or `youtube`), and only when the app sees a press in the tool (user activation + focus in the frame, as for `lab.view`). `window.open` with `noopener` returns null, so the app can't tell if a pop-up blocker stopped it: tools keep the copyable link. Widen the allowlist there, not by adding allow-popups.
- **K plays C while a `<lab-keyboard>` is on screen (9 December, computer-keyboard piano).** The SDK's K start/stop shortcut gives way to the piano (`computerKeys.claims` in `ui/keys.ts`); Space still starts and stops. The app now forwards K, like the other piano keys, as a `piano-key` message with its keyup (`page-keys.ts`), not as a `key` message; old `key` messages with K still work in the sandbox. A keyboard that is only a picture needs `computer-keys="off"`.
- **`hidden` doesn't hide an element a tool styles with `display`** (`lab-keyboard` is `display: block` in the
  base stylesheet, a `.pads { display: grid }` too). New templates add `[hidden] { display: none !important; }`.
- **Every tool has the app's bar (6 December):** `sandbox/tool-bar.tsx` draws Reset and Full screen (plus Open tuner
  where offered) above every `ToolFrame`; pass `toolbar={false}` to leave it out (the tuner popup does). Full screen
  reuses `lab.view`'s full page (`full-page.tsx`): a fixed cover at 100dvh, plus the Fullscreen API where allowed.
  Browser Back leaves it, via one extra history entry that Exit and Escape remove again. Reset asks first, then
  clears the tool's `progress` key (only that tool's) and restarts it. Takes and loops are kept.
  The built-in browser pane blocks the sandbox iframe on `127.0.0.1:5174`, so tools show blank there. Use Playwright for tool content.
- **Stop goes through `lab.sound.cancelScheduled()` (7 Dec):** sounds asked for more than 0.15 s ahead reach Web Audio
  only ~0.1 s before they're due (`packages/sdk/src/cancelable.ts`), and everything but drones plays through a music bus
  that Stop fades out. Code that schedules audio some other way won't be cut by Stop. An engine made inside
  `Tone.Offline` (lab.render.wav) hands everything over at once, since offline timers don't run.
- **`lab.theory.noteName` spells sharps by default** since `53a406a` (live 3 December): `noteName(61)` is
  `"C#4"`, `{ flats: true }` gives `"Db4"`. Older templates that call `Note.fromMidi` directly still get flats.
- **Rhythm grids (7 Dec, Bryan):** in `lab.patterns.rhythm()`, `-` after `.` (or at the start) lengthens the rest; it never reaches back to the note before the rest. No template relied on the old reading. See [ux-decisions-2026-12-07.md](archive/ux-decisions-2026-12-07.md).
- **Design system (7 Dec):** style new UI with `apps/web/src/ui` components and the tokens in [design-system.md](design-system.md), and tools with the SDK `lab-*` classes; no raw colours, radii, font sizes or shadows in modules or templates. Old SDK class names are never removed (AI-made tools use them).
- **Tables use `DataGrid`** (`apps/web/src/ui/DataGrid.tsx`; import from `ui/DataGrid`, not `ui/index`, so the grid stays lazy). Build columns in `useMemo` and use `initialSort`, not `sort`, or a re-render resets the user's sort; keep callbacks stable. AG Grid v36 DOM has no `.ag-center-cols-container`: in e2e use `.ag-row` for data rows and `.ag-cell-last-left-pinned` for the pinned column. Community has no master/detail, so row details go in a panel under the grid.
- **Code-split with `lazyChunk`, not bare `lazy()` (7 Dec):** `lazyChunk(() => import("./X"), (m) => m.X)` and `lazyRoute(load, pick)` (`app/chunk-recovery.ts`) turn a chunk missing after a deploy into a reload of the same address, or a "just updated" message; a bare `lazy()` shows "Something went wrong". Don't `preventDefault` `vite:preloadError`: the importer then gets an empty module.
- **Lazy pages and templates** (mobile branch): a new page goes in `<Routes>` _and_ `LAZY_PAGES` in
  `App.tsx` (preloaded on landing, so the pre-rendered page isn't blanked). Template lists use
  manifests only (`?lab-manifest`, `apps/web/template-manifests.ts`, also in `vitest.config.ts`); a page
  that runs a template calls `loadTemplate(file)` or `useTemplateTool(file)`.
- **Reduced motion kills every animation app-wide** (`global.css`: `*` gets `animation-duration: 0.01ms !important`). A "still working" sign must use its own `!important` rule there (the spinner fades) or changing text. Reasoning models stream nothing while they think (`reasoning.exclude`), so progress needs `onActivity` keep-alives, not only `onText` (9 December).
- **A former member's Community entry belongs to nobody** (9 December). Account deletion sets `ownerId: "former-member"`, `ownerName: "Former member"` on the person's `community/{id}` entries and nothing else; the rules allow only that update, and afterwards only an admin can delete the entry. Don't write code that treats `ownerId` as a real uid without `isFormerMember` (`services/community.ts`): no warn/ban, no profile lookups, no same-owner de-duplication.
- **Robots meta is never absent now (7 December, `claude/search-images-ff66df`).** Indexable pages carry `<meta name="robots" content="max-image-preview:large">`, others `noindex`, from `robotsContent` in `site-meta.ts`. Tests that checked `toHaveCount(0)` for indexable pages now check the large-preview value. Unrelated: `public.spec.ts` "signed out, you can still pick a rating…" fails on `63ee97fb` too (button says "Post review").
- **Settings › Plan & billing** (`/settings#billing`) is its own view and holds everything about paying; the
  free-plan explanation lives there, not on the Library.

### Worker, data and deploys

- **A broken stream doesn't mean a failed build** (9 December). Requests carry a `runId`; with one, the Worker doesn't abort on disconnect and records the outcome in `run_results`. Wrap any new AI stream in `withRecovery` (`apps/web/src/services/run-recovery.ts`) and show errors through `friendlyError`, never the raw message. Without a `runId` a disconnect still aborts, as before.
- **Long Worker streams must be in `waitUntil` from the start (7 Dec):** Cloudflare cancels a request's unfinished promises when the browser disconnects. Settling only in `finally` stranded runs (slot or hold kept for 15 minutes, then a "busy" refusal). See [build-reliability.md](plans/build-reliability.md).
- **A new daily counter needs `firestore.rules` deployed before the app** (10 December, Investigation 03). The `analytics/{day}` rule lists the allowed keys with `hasOnly`, so a browser that adds a key the live rules don't know has its whole counter write for that flush refused. Deploy order rules → app already does this; don't ship the app alone.
- **App Check is on demand:** every Worker request it guards must spread `await appCheckHeaders()`;
  `services/protected-requests.test.ts` lists them, so add a new one there.
- **The TURN relay reads the lesson room as the caller (4 December):** `POST /free/turn` needs `{ roomId }`,
  and the Worker reads `liveLessons/{roomId}` through Firestore's REST API with the caller's own ID token
  (`apps/worker/src/lesson-room.ts`), so Firestore's rules decide. It works because Firestore does **not**
  enforce App Check; turning that enforcement on would stop anyone buying the relay.
- **Stripe API version:** the account is on **2020-08-27**. Don't use fields that only exist in newer API
  versions (e.g. a payment intent's `latest_charge`); read charges with `GET /v1/charges?payment_intent=…`.
- **Workers and `fetch`:** call an injected `fetch` on its own (`const send = options.fetch; send(…)`), never
  as `options.fetch(…)`; Workers throw "Illegal invocation". Tests use a strict fake that catches this.
- **Cloudflare can't send the welcome email for free (9 December).** Email Routing's `send_email` binding and Cloudflare Email Sending on the Workers Free plan only reach verified destination addresses (`E_RECIPIENT_PLAN_RESTRICTED`); any recipient needs Workers Paid ($5/month). Fine for the admin alert, not for users. Mail to users goes through Resend's free plan (100/day, hard stop, no overage); see [welcome-email.md](features/welcome-email.md).
- **The sandbox may fetch `/scores/` as well as `/sounds/`** (10 December, branch `claude/score-library-31dcf2`): `connect-src` in `apps/sandbox/headers.mjs`, a `_headers` rule and the offline copy. Still nothing outside the sandbox origin.
- **Vite plugins that run git must use the repository root** (9 December): `git ls-files` run from `apps/worker` lists only that folder. `repo-files-plugin.ts` uses `--full-name :/`.
- **Wrangler is pinned** (4.170.0, a dev dependency of `apps/worker`): run `npx wrangler …`, not
  `npx --yes wrangler@4`. Root `overrides` hold `@grpc/grpc-js`, `tar` and `ws` above their advisories; if
  `npm install` leaves a package where it was, use `npm update <name>` rather than editing the lockfile.
- **Wrangler outside `apps/worker`** needs `--name practice-lab-free`, or it can't find the Worker.
- **The app has a report-only CSP** (`firebase.json`). After a deploy, violations show in the browser console
  as "[Report Only]"; a new outside origin (script, frame, fetch) needs adding there and in
  `apps/web/hosting-csp.test.ts` before the CSP is enforced.
- **Rollback commits (7 Dec):** start the subject with `Rollback row` (or `Handoff`): the admin change log hides those as notes (`isHandoffNote` in `apps/web/src/admin/change-log.ts`), as Bryan asked.
- **Agent worktrees (7 Dec):** `isolation: worktree` agents start at an old commit (`44ec3f6` here), not `main`'s tip: tell them to reset to `main` first. Symlinking the main checkout's `node_modules` makes `@practice-lab/*` (SDK, protocol) resolve to the main checkout, so an agent changing the SDK sees main's copy in its sandbox build, and `packages/protocol/src/secrets.test.ts` fails there (passes in the main checkout).

### Scores and tabs

- **Score and tab sources: licence first** (10 December). Bundled files must be public domain, CC0 or CC BY. The Session's data licence forbids any use with LLMs (we have an AI builder), and classtab.org and the Nottingham ABC database state no licence: all three are out. OpenScore (CC0) and Mutopia (per piece; take PD and CC BY) are in. Details: [score library](plans/score-library.md).
- **Writing text tab our reader reads back exactly** (10 December): `text-tab.ts` leaves out up to two leading dashes before a bar's first note, so a bar whose first slot is empty shifts. `scripts/score-library/build.mjs` puts every note two dashes into its slot and adds two dashes per bar.

## Working rules

They are in [rules.md](rules.md).

## Log

- 11 Dec ~07:00 (Claude, orchestrator): bug hunt batch 9 merged at `17fc62d1` (`b868ae4f`); live on all surfaces at `e4f0fe6a` (Worker `5daf2b9c`); iPhone 1.0 (18) uploaded. Bryan confirmed the Play fix (`6d9acdb6`) works on his iPhone. Checks: typecheck, vitest 2321, Worker 283, full Playwright 870 of 873: community and notation passed on rerun; `mic-errors-phone.spec.ts:142` (mic again after Stop on a playback page) fails 3/4 already at `13ff677b`, sent to the Bug hunt chat.
- 11 Dec ~05:50 (Claude, orchestrator): Play did nothing on the iPhone website's Standard Metronome (Bryan). Likely cause: the page-wide unlock asked the audio to resume on a finger going down, which isn't a press on an iPhone; that resume() can wait for ever and every later press waited on it. Fix `packages/sdk/src/sound-recovery.ts`: before sound first runs, each press asks again and ends the waiting start. Sandbox live at `6d9acdb6` (tools load from it on the site and in the iPhone app, so no new TestFlight build). Checks: typecheck, SDK vitest 760 (new test fails on the old code), Playwright metronomes/looper-overdub 24, live iPhone WebKit Play turns to Stop. Not checked on a real iPhone.
- 11 Dec (Claude, bug hunt decisions; branch `claude/bug-hunt-cbb5c4`, not merged past `56a140a0`): batch 9 steps 2–3 and Score Player. `2ff54834` "Stop to change these." beside locked settings in 11 templates, Fretboard/Keyboard Shapes lock instead of ending a challenge; `1d9701b7` SDK `<lab-sheet>` speed/click/loop/count change while playing (`Sheet.adjust`); `a4511d6f` Standard Metronome meter, Polyrhythm ratio, Vocal Warm-Ups exercise, Offbeat Ladder round, Tempo Switch settings apply at the next boundary; `534cbab7` skips the templates being cut. Ships sandbox + Worker (REFERENCE) + app. Checks: typecheck, vitest 2320, Worker 283, Playwright 870 of 873 (three load flakes, 9/9 alone). Left for after the template reduction: chord-play-along, rhythm-reading, trade-fours, tab-riff-trainer. Batch 7 (legal wording) waits for Bryan.
- 11 Dec ~04:45 (Claude, orchestrator): bug hunt batches 5, 6 and 9 step 1 merged at `56a140a0` (`db67cce0`) and `claude/welcome-email-f30bef` docs (`a25aac48`); live on all surfaces at `13ff677b` (Worker `bc7d7209`); iPhone 1.0 (17) uploaded. Checks: typecheck, vitest 2320, Worker 283, Playwright 79 of 80 (friction-chords chord-change minute failed once, 27/27 on rerun). Template reduction tasks 1-10, 12 started in its own session.
- 11 Dec ~03:40 (Claude, orchestrator): bug hunt decisions batches 1-4 merged at `4458e624` (`20768f48`), live on all surfaces at `411f4582` (Worker `afbb66a4`); iPhone 1.0 (16) uploaded. Checks: typecheck, vitest 2315, Worker 283, Playwright 119 of 120 (looper-overdub headphones test failed once under load, 4/4 alone). K lets credit-short pauses repeat without the daily cap (Bryan's choice; each run is capped by the person's balance).
- 11 Dec ~02:30 (Claude, orchestrator): Looper bug hunt G-J merged (`6ea93c4b`), live on all surfaces at `095393f5` (Worker `5926c83f`); iPhone 1.0 (15) uploaded. Checks: typecheck, vitest 2305, Playwright 48 of 49 (looper-overdub Undo during count-in failed once under load, 4/4 alone). Band players and JJazzLab walking bass wait for Bryan to listen.
- 11 Dec ~02:05 (Claude, orchestrator): phone sheets stay below the status bar (`7b9a3b14`; Bryan saw About this tool's Close button hidden behind the clock on 1.0 (13)). App live at `be25800a`; iPhone 1.0 (14) uploaded 21:04 local. Checks: Playwright mobile, full-screen, page-share, help-snapshot (16).
- 11 Dec (Claude, Looper G–J, side session of the orchestrator; branch `claude/frosty-sanderson-7e8c2b`, not merged): `3cedec8f`. G: the hints say the first loop stops and waits for Play. H: `passes: null` overdubs until pressed (protocol, SDK, host, REFERENCE.md), sent for "Until I press again". I: keys work after a mouse click, Space/Enter go to the pedal and Play, not the clicked button; layer rows no longer lose focus on every render. J: Other already fixed by `b19a3193`; Play's min-width overlapped Stop on a phone. [Notes](features/looper-flow.md#bug-hunt-gj-10-december-branch-claudefrosty-sanderson-7e8c2b). Checks: typecheck, vitest 2,305, Worker `admin-chat.test.ts`, all 35 `tests/e2e/looper*` (new `looper-bug-hunt.spec.ts` fails on the old template). Not checked: WebKit and a real iPhone, Firefox's focus behaviour.
- 10 Dec (Claude, bug hunt decisions; docs only): Bryan answered findings A–U in a form: act on all of them. A: More is always in the sidebar, with a link to Settings → Beta features while pages are off; the homepage copy stays. B: export more. K: credit pauses and spending-limit failures don't count toward the daily limit. G–J go to the Looper chat. The step-by-step plan is [bug-hunt-decisions-2026-12-10.md](plans/bug-hunt-decisions-2026-12-10.md). Nothing is built; no code changed.
- 11 Dec ~01:45 (Claude, orchestrator): bug hunt round 2 merged (`0eefc831`), live on all surfaces at `738ae5a5` (Worker `f44b5aa3`); iPhone 1.0 (13) uploaded 20:43 local. Checks: tsc, vitest 2304, Playwright 27 (credits-resume, library, memory, full-screen, mobile, help-snapshot). Docs refresh finished and merged (`c078f111`); Worker redeployed for Admin Docs. Band players (`claude/band-sound-97355c`) waits for Bryan to listen.
- **10 December, documentation refresh finished (side session of the orchestrator; branch `claude/docs-refresh-finish-8d7871`, docs only).** Current state, Work in progress and Open tasks rewritten from git and the live markers; gotchas grouped by area; older log entries and 21 duplicate or stale gotchas moved to [history](history/session-log-2026-12-09-to-10.md); the finished builder-prompt audit archived; stale facts fixed in the app, feature and architecture docs, REFERENCE.md and Bryan's list (new [E20](human-tasks.md#e20)). Checks: doc links, `admin-chat.test.ts`, `reference-coverage.test.ts`. Left for Bryan: [rules.md](rules.md#the-shared-checkout-and-worktrees) still says two e2e specs fail without `.env.local`, which later fixes appear to have changed.
- 11 Dec (Claude, bug hunt / improvement round): a fresh round over the whole app, in [bug-hunt-2026-12-10.md](plans/bug-hunt-2026-12-10.md): three code reviews (Worker, app and SDK, words against code) and a headless, muted sweep of all 50 templates and 27 pages on desktop and phone. 14 fixes, each with a test that fails before. Already live: the docs bundle back under budget, a free fix keeping Auto's model, `build_calls.paid`, stale wording (`0da8efba`, `9d079f6a`, `d90437c7`). On the branch, not merged: `c4d77ecc`, `90b0cca6`, `a02e05cc` (see Work in progress). Checks: typecheck, vitest 2,304, Worker 279, 77 Playwright tests. Not done: nothing was listened to; 21 findings (A–U) are left for Bryan, among them the homepage selling the hidden lessons and calendar, two gaps in the privacy policy, and the Looper's hints.
- 11 Dec ~00:40 (Claude, orchestrator): mobile app polish merged (`b19a3193`) and live on all surfaces at `e76a9725` (Worker `999dd95c`); iPhone 1.0 (12) uploaded 18:37 local by the orchestrator (worktree `ux-decisions-893fcf`). Checks: tsc, vitest 2297, Playwright 46 (full-screen, mobile, looper*, about, help-snapshot). Next upload needs 13.
- **10 December, documentation refresh (Codex).** Reconciled the project README, operational guidance and active queues with main, updated the AI and mobile references, and indexed the dated records under [history](history/README.md). Admin Docs refreshes on the Worker release.
- 10 Dec ~23:50 (Claude, orchestrator): band sound (`321f266e`) and bug hunt's two committed fixes (`9a663d5d`) merged and live on all surfaces at `d7a76ac5` (Worker `e20e9967`); iPhone 1.0 (11) uploaded 17:42 by the orchestrator (App Store chat archived; same steps, worktree `ux-decisions-893fcf` at `d7a76ac5`); next upload needs 12. Checks: tsc, vitest 2293, Playwright 72 (about, timing, sandbox, friction-playalong, jam-clicks, help-snapshot, looper*). Bug hunt's worktree still holds uncommitted work and its audit spec; mobile app improvements is all uncommitted with one failing phone test (full-screen.spec.ts:91).
- 10 Dec ~23:30 (Claude, looper improvements; branch `claude/looper-improvements-d2fe80`): the looper-bleed flake "headphones keeps the click on" fixed in the test. It wasn't a settings load race: the tick on I'm wearing headphones landed on the app's `<iframe>` just after Advanced opened (see gotcha). Test only, nothing to deploy. Check: the spec 40× with 5 workers, 160 passed (it failed 1–4 in 30 before).
- 10 Dec ~23:20 UTC (Claude, mobile app polish; branch `claude/mobile-app-improvements-235617`, `7a0309d8` + `0c4f69ad`; not merged or deployed): in the phone app the tabs are the whole navigation (lit on the pages under them, no menu button, beta pages open from Settings), a tool's page is the tool plus an **About this tool** sheet, short pages don't scroll, Share opens the iOS share sheet ([plan](plans/capacitor-app.md#the-phone-layout-10-december)); the page tip's card stays on a phone's screen; the Looper's lengths and Other share a row. `full-screen.spec.ts:91` (phone) was the test's fault: its mouse stayed on the tip's "?" after Exit and opened it over Full screen; it now taps. Also fixed: a mouse couldn't reach the moved tip card; the app's Settings offered Open Live lessons. Checks: typecheck, vitest 2284, Playwright 40 (full-screen, mobile, looper*), the app build's layout headless (`VITE_TARGET=native`). Not checked on a phone.
- 10 Dec ~22:00 (Claude, orchestrator): Bryan listened to the ACE-Step backing tracks (`claude/music-gen-v2-f7376a`) and turned them down: they don't sound good. With his OK the branch and worktree were deleted and the 11 GB model folder moved to the Trash. Instead, side session band-sound makes `lab.band` sound real (free recorded instruments, Groove MIDI drummer grooves); Bryan hears before/after renders before any merge.
- 10 Dec (Claude Fable, band sound; branch `claude/band-sound-97355c`): eleven grooves play a real drummer from the Groove MIDI Dataset (CC BY 4.0), with fallback to the programmed pattern; electric bass, upright bass and clean guitar are new CC0 recordings with soft/loud layers. Sounds +2.5 MB; credits on /about. Details: [band sound](features/band-sound.md). Not done: Rhodes, jazz swing/bossa grooves, bass and comping feel ([band players](plans/band-players.md), a plan).
- 10 Dec ~21:30 (Claude, orchestrator): Looper round 3 (loop's echo out of speaker overdubs; check WAV and opt-in phone echo cancelling under Advanced) and Free stops after 5 s of quiet: merged (`763b8a5f`), live on all surfaces at `2aae763f` (Worker `6eaf40b7`). iPhone 1.0 (10) requested. WebRTC AEC3 (wasm) A/B waits on Bryan's OK to download the package, in app-final-review. looper-bleed "headphones keeps the click on" flakes 1 in 3 (settings load race, not round 3).
- **10 Dec ~19:40, Looper round 2 live (sandbox, Worker `efc50165`, app; main `8e7f5263`); 1.0 (9) requested.** Length row (bars, By sound), trimmed takes, ring on the audio clock, louder loop and bleed cancel on the speaker (synthetic: 15 dB silent, 8 dB while playing; not measured on a phone). Checks: tsc, vitest 2268, Playwright 34 (looper*, clock-start-webkit).

Earlier entries are in [history](history/README.md).
