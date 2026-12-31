# Practice Lab Music on iOS and Android with Capacitor: build plan

How the phone apps are built, and the reference for the app that exists. **The iPhone app is on the App Store**
(1.0 (29), 16 December 2026) and 1.0.2 is in review and TestFlight. **Android has not been released**: a guest preview
builds and runs ([build and test](../../../apps/mobile/README.md#android-guest-build-17-december)). Written 6 December and
updated as it shipped. Where this file and the code differ, the code wins.
The original phase-by-phase build list is [archived](../../archive/plans/phone-apps/capacitor-phases.md). This plan goes deeper than the
[mobile app plan](../../archive/plans/phone-apps/mobile-app.md), which compared Capacitor with React Native, and settles that choice in
favour of Capacitor. The store-rule background is in the [research notes](../../archive/plans/phone-apps/mobile-app-research.md).

> ⚠️ **Paid AI key.** Paid AI runs on its own OpenRouter key: a **$300 total** limit that **expires 31 May
> 2027**. Free AI is capped at $15 a month. The apps below leave AI out, so they don't spend either key. But
> anything that brings more paying customers to the website spends the paid key faster, so renew or raise it
> before it runs out. See [credits.md](../../features/app/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).

## Contents

1. [The short version](#the-short-version)
2. [What the app ships (Bryan's scope, 6 December)](#what-the-app-ships-bryans-scope-6-december)
3. [Architecture](#architecture)
4. [Hosting, allowlists and App Check](#hosting-allowlists-and-app-check)
5. [Sign-in](#sign-in)
6. [Payments](#payments)
7. [Audio](#audio)
8. [Live lessons (beta)](#live-lessons-beta)
9. [User-made tools and App Review](#user-made-tools-and-app-review)
10. [Native features](#native-features)
11. [Offline and caching](#offline-and-caching)
12. [Old app versions in the wild](#old-app-versions-in-the-wild)
13. [Distribution](#distribution)
14. [What's left](#whats-left)
15. [Costs](#costs)
16. [Risks](#risks)
17. [Decisions for Bryan](#decisions-for-bryan)
18. [Sources](#sources)

## The short version

- **Capacitor 9, bundled.** The built React app ships inside the binary. The app does not load
  practicelabmusic.com in a web view. Capacitor 9 went GA on 30 November 2026. It needs iOS 16+, Android
  API 26+, Xcode 27 and Node 24+; the repo's `.nvmrc` already says 26. A new `apps/mobile` workspace takes
  `apps/web`'s build as its `webDir`, so there's no second copy of the app.
- **No AI in the app.** Per Bryan's decision of 6 December, the app has **Library, Community and Templates**,
  every template included: tuner, looper, takes, metronome, Song Chord Map. **Calendar, Lessons, YouTube
  library and Live lessons** are present but off until switched on under **Settings → Beta features**, which
  already exists (`betaFeatures`, commit `9d305b1`). The AI builder and every other AI feature are left out
  **at build time**, not hidden behind a switch. This removes the Replit-style 2.5.2 risk (no code is
  generated in the app), the third-party-AI consent screen (5.1.2(i)), and almost all of the in-app-purchase
  question.
- **Nothing is sold in v1.** No prices, no Stripe, no credits in the app. The paid TURN relay for live lessons
  is not offered there. Store purchases (or a US link to the website) come only when the app gains something
  worth paying for, such as Pro or AI.
- **Three allowlists need the app's origins**, `capacitor://localhost` (iOS) and `https://localhost`
  (Android):
  1. `deploy.json` `appOrigins`, which feeds the sandbox's `frame-ancestors` and its postMessage checks;
  2. the Worker's `APP_ORIGINS`, which drives CORS and a hard 403 on any other origin;
  3. the Google Cloud API-key and Firebase domain settings.

  Firebase Auth's authorized domains already include `localhost` by default, and native credential sign-in
  doesn't use them. Without the first two lists, no tool runs and no Worker call succeeds.

- **Sign-in goes native.** Google blocks its sign-in page in web views, and Firebase's popup refuses to run
  on `capacitor://`. The app's own small plugin (`NativeSignInPlugin.swift`) does **Google + Sign in with
  Apple**, then `signInWithCredential` in the web SDK, so Firestore and the rest of the app don't change. Apple's 4.8
  requires Sign in with Apple once Google is offered. Add it to the website too.
- **One real security finding needs a fix before anything ships.** On iOS, Capacitor's bridge message
  handler doesn't check which frame sent a message. Capacitor also **grants microphone and camera to every
  frame without asking**. The tool iframe is protected today by its `sandbox`/`allow` attributes and opaque
  origin, but the spike must prove a tool cannot reach the bridge or a device. Patch the handler to accept
  only main-frame messages from the app's own origin. This is both a security line and guideline 4.7.2.
  **Done on branch `claude/app-store-prep` (9 December):** `MainFrameGuard` in `CapacitorView.swift` drops
  bridge messages from other frames or origins and grants devices to the app's own page only.
- **4.7 still applies.** Community tools and tools built on the website are still HTML that arrives over
  the network. The app needs:
  - an index of tools with universal links (4.7.4);
  - report (exists) **and block** (new);
  - filtering (the publish check exists);
  - age labels with an age gate (4.7.5).

  Publishing to the Community stays on the website in v1, because the publish check sends the tool to AI.

- **4.2 ("just a website") is now the main review risk**, since the AI builder no longer makes the app
  distinctive. The answer is native features that matter to musicians:
  - templates that work offline;
  - sound through the mute switch;
  - the screen kept on while practising;
  - iPhone MIDI keyboards (Safari has no Web MIDI);
  - opening MusicXML and audio from Files, AirDrop and the share sheet;
  - haptics;
  - a daily practice reminder.
- **Individual developer accounts** (Bryan, 6 December). Google Play therefore needs a closed test with
  **12+ testers for 14 days in a row** before release: recruit them now.
- **Spike first, on real devices**, with ten pass/fail checks ([below](../../archive/plans/phone-apps/capacitor-phases.md#the-spike-what-to-prove-first)).
  The sandbox, the bridge and iOS audio decide whether this design holds.

## What the app ships (Bryan's scope, 6 December)

Bryan, 6 December 2026: _"I don't want to ship the AI building features as part of the app. I only want the
library, community and templates, and we can also ship the other features but they have to be hidden behind
beta features in settings."_

| Area                                                                                                        | In the app                                                      | How                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Library** (`/`, `/tools`, `/t/:id`, routines `/routines/**`, `/shared/:shareId`)                          | Yes, main sidebar                                               | Unchanged pages; "Change with AI" menu items already read `useAiOff()` (`library/ToolCard.tsx:136`)                              |
| **Community** (`/community`, `/community/:publishedId`)                                                     | Yes: browse, run, rate, report, add to library, **block** (new) | Publishing from the app is left out in v1 (see [tools](#user-made-tools-and-app-review))                                         |
| **Templates** (`/templates`, `/templates/:file`, `/practice/:slug`)                                         | Yes, all                                                        | "Customize with AI" becomes nothing; see the Workshop row                                                                        |
| **Settings**                                                                                                | Yes                                                             | Without the No AI toggle, model, effort, key and AI-payer fields, and Plan & billing                                             |
| **Guides, About, Terms, Privacy, Feedback**                                                                 | Yes                                                             | Feedback posts to Formspree / the Worker; check Formspree's allowed-domains setting                                              |
| **Calendar** (`/calendar`)                                                                                  | Beta, off by default                                            | `betaFeatures: "calendar"`; the AI planner chat is already hidden when AI is off (`calendar/CalendarPage.tsx:300`)               |
| **Lessons** (`/lessons/**`)                                                                                 | Beta                                                            | `"lessons"`; lesson cleanup with AI hidden; manual lessons and the lesson score only                                             |
| **YouTube library** (`/videos`)                                                                             | Beta                                                            | `"videos"`; players stay on the remote sandbox player pages                                                                      |
| **Live lessons** (`/live/**`)                                                                               | Beta                                                            | `"live"`; direct calls only, no paid relay ([below](#live-lessons-beta))                                                         |
| **Workshop** (`/new`, `/t/:id/edit`, `/templates/:file/edit`)                                               | **Left out**                                                    | Even with AI off it is a code editor that runs what's typed, which is 2.5.2 territory. Routes not registered in the native build |
| **AI everywhere** (builder, repairs, lesson cleanup, planner, page help, free-AI offer, own OpenRouter key) | **Left out**                                                    | `useAiOff()` returns `true` on native; the settings and offer components aren't rendered                                         |
| **Credits, checkout, refunds UI**                                                                           | **Left out**                                                    | See [payments](#payments)                                                                                                        |
| **Import a tool from an `.html` file** (`library/LibraryPage.tsx:233`)                                      | **Left out**                                                    | Running a file the person picked is code from outside the app; tools arrive through the account instead                          |
| **Admin, Model Lab, `/dev/models`**                                                                         | **Left out**                                                    | Staff use the website                                                                                                            |
| **Unfinished flags** (`/audio`, profiles, help)                                                             | As on the web: off                                              | `app/features.ts`; profiles' posts are more UGC, so keep them off in the app until they pass the same 1.2 checks                 |

### The phone layout (10 December)

On a phone the app looks and moves like a phone app, not the website in a frame:

- **Tabs are the whole navigation.** Library, Community, Templates and Settings along the bottom
  (`app/frame/TabBar.tsx`). A tab stays lit on the pages under it (`tabFor`): a template open from Templates keeps
  Templates lit, your own tools and routines are under Library, About and Guides under Settings. The top bar
  has no menu button (`Sidebar.module.css`, `html.native-app`); what the website's drawer alone held is on the
  Settings tab: theme, account, feedback, and an **Open** button for each beta page that is turned on.
  Tablets keep the sidebar.
- **The lit tab does something** (12 December, [phone app M5](professional-phone-app.md#wave-2-the-habits-of-an-iphone-app-101)).
  On a page under it, it goes back to the tab's first page; on that first page, it scrolls to the top
  (smoothly, at once with reduced motion). `tabTap` in `app/frame/TabBar.tsx`. A tab does not remember the page it
  was on: the app has one history, which the back swipe and the ← button follow.
- **A tool is one screen.** A tool's page (`/templates/…`, `/t/…`, `/practice/…`) is the tool and one row,
  **About this tool** (`tool/ToolAbout.tsx`), which opens a sheet with everything the website puts around
  the tool: description, what it uses, Customize on the website, Link with settings, Export, Delete, How to
  practice, the practice page's words, and ratings. The page doesn't scroll, so a thumb on a pad never
  moves it. Community tool pages keep the website's layout (Add a copy, Report and Block stay in view).
- **Short pages don't scroll.** The page area fills the screen between the top bar and the tabs
  (`App.module.css`); the phone website gets the same rule.
- **Share opens the phone's share sheet** straight away where the web view has one (iOS); Android keeps
  the menu (`app/frame/PageShare.tsx`).

### How the build leaves things out

- **One switch, set at build time.** `scripts/build-prod.mjs` gains a `native` target that sets
  `VITE_TARGET=native`. A small `apps/web/src/platform.ts` exports `isNative`, a constant for Vite, so dead
  branches are removed from the bundle. That module also wraps `Capacitor.isNativePlatform()` for code that
  needs the runtime answer. `services.tsx` already chooses storage the same way.
- **Routes are left out, not just hidden.** In `App.tsx:194-235`, the Workshop, Admin and dev routes are
  wrapped in `isNative ? null : …`, so their lazy chunks are never in the app's bundle. A reviewer who digs
  through the binary finds no builder.
- **AI off is forced.** `useAiOff()` (`app/settings/settings.tsx:78`) becomes `isNative || settings.aiOff`, and
  Settings hides the No AI section on native.
- **Beta features use the existing setting.** Defaults stay off. They're stored per account, so turning
  Live lessons on in the app turns it on for the website too. That's fine and expected. Today a beta page is
  only left out of the sidebar and "still opens from a link" (`user-settings.ts:18-19`). Keep that in the
  app too: an invite link to `/live/:room` should just work.
- **Tell App Review.** Guideline 2.3.1 forbids "hidden, dormant, or undocumented features". The review notes
  list each beta feature, where the switch is, and a demo account with them on. The switch is a user
  setting, visible to anyone, not something flipped remotely after review.

## Architecture

### Bundled build, not a live-URL shell

|                        | **Bundled** (recommended)                                                                                                    | **Live URL** (`server.url = "https://practicelabmusic.com"`)                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it is             | `vite build` output copied into the app; served by Capacitor's local server at `capacitor://localhost` / `https://localhost` | The web view loads the live site                                                                                                                              |
| Capacitor's own advice | The normal model                                                                                                             | `server.url` is "intended for use with live-reload servers" and **"not intended for use in production"** ([config docs](https://capacitorjs.com/docs/config)) |
| App Review 4.2         | A real app with offline content                                                                                              | The very definition of a repackaged website                                                                                                                   |
| Offline                | Works for the app shell, templates, library                                                                                  | Nothing without a network                                                                                                                                     |
| Bridge security        | The bridge only talks to code we shipped                                                                                     | The bridge is exposed to whatever the site serves, and a bad deploy reaches native APIs                                                                       |
| Leaving out AI         | Build-time (above)                                                                                                           | Would need the live site to sniff the app, which is a "hidden feature" risk                                                                                   |
| Updates                | Through the stores, or later a live-update service                                                                           | Every web deploy, instantly, with no review                                                                                                                   |
| Origin                 | `capacitor://localhost` (iOS), `https://localhost` (Android): needs the allowlist work                                       | `https://practicelabmusic.com`: no allowlist work                                                                                                             |

Live URL saves the allowlist work and nothing else. **Bundled.**

### Versions and layout

- **Capacitor 9** (GA 30 November 2026; [support policy](https://capacitorjs.com/docs/main/reference/support-policy),
  [announcement](https://ionic.io/blog/capacitor-9-now-generally-available)). It needs:
  - iOS 16.0+, Xcode 27, Android Studio 2026.1.4+;
  - Android minSdk 26 and compile/target SDK 37 ([9.0 update notes](https://capacitorjs.com/docs/updating/9-0)).

  Play requires target API 36 today, so 37 is ahead of it. Capacitor 9 is a week old, and some community
  plugins may not support it yet. If one the app needs is missing at spike time, use **Capacitor 8**: iOS 15,
  API 24, Xcode 26. Moving up later is a short job.

- **Check the Mac.** Darwin 25.6 is macOS 26. Confirm Xcode 27 runs on it before the spike. Neither Xcode nor
  Android Studio is installed yet.
- **Layout:**

  ```
  apps/mobile/
    package.json             @practice-lab/mobile; depends on @capacitor/* and plugins
    capacitor.config.ts      appId com.practicelabmusic.app, appName "Practice Lab Music", webDir ../web/dist-native
    ios/                     Xcode project (committed; Swift patches and Info.plist live here)
    android/                 Gradle project (committed)
    native/                  small Swift/Kotlin plugins: MIDI, audio session, bridge guard
  ```

  `ios/` and `android/` are committed, as Capacitor recommends, because they hold hand edits. No signing
  files or keystores are committed: `.gitignore` gains `*.jks`, `*.keystore`, `*.p12`, `*.mobileprovision`
  and `fastlane/report.xml`.

### The Vite build in a web view

`apps/web/vite.config.ts` has no `base` and no `build` block, so assets are `/assets/...`. That works
unchanged under Capacitor's local server, which serves the `webDir` at the root. The native build differs
from the web build:

| Step today (`build-prod.mjs`)                                                                                                                    | Native build                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite build` with `VITE_SANDBOX_ORIGIN`, `VITE_SITE_URL`, `VITE_API=off`, `VITE_FREE_API`, `VITE_APP_CHECK_SITE_KEY`, … (`build-prod.mjs:53-66`) | The same, plus `VITE_TARGET=native`; `VITE_APP_CHECK_SITE_KEY` unused (native App Check); `VITE_FIREBASE_MEASUREMENT_ID` empty unless analytics is decided |
| Requires `VITE_FIREBASE_*` from `apps/web/.env.local` (`:35-49`)                                                                                 | Same requirement; same rule that sessions never open the file                                                                                              |
| `prerender-snapshots.ts` writes `shell.html`, `app.html`, `404.html`, `practice/{slug}/index.html` (`:208-210`)                                  | **Skipped.** The app needs one `index.html`. Pre-rendered `practice/{slug}/index.html` files would be served instead of the SPA for those paths            |
| Writes `dist/deploy-meta.json` (`:87`)                                                                                                           | Writes `dist-native/app-build.json` `{ commit, builtAt, appVersion }`, read by the version check below                                                     |
| Output `apps/web/dist`                                                                                                                           | Output `apps/web/dist-native`, so a native build never overwrites what Hosting deploys                                                                     |

Then `npx cap sync` copies `dist-native` into `ios/App/App/public` and `android/app/src/main/assets/public`.

### Routing

- `BrowserRouter` (`App.tsx:3,184`) works. Navigation inside the app never asks the server.
- **SPA fallback differs by platform.** Android's local server serves `index.html` for any path whose last
  segment has no dot (`WebViewLocalServer.java`, the `html5mode` branch). iOS routes through Capacitor's
  router to `index.html` in the same way, which the spike confirms. A path whose last segment contains a dot
  gets no fallback.
  - The only time a path reaches the local server is a full reload (`location.reload()`) or a cold start.
  - So **deep links must never load a URL into the web view.** `appUrlOpen` hands the path to React
    Router's `navigate()` ([below](#deep-links-and-universal-links)).
  - Reload buttons (`DatabaseStatus`, `UpdateBanner`) go to `/` on native rather than reloading a dotted
    path.
- **`location.origin` is used to build links people share.** Native, it would build `capacitor://localhost/...`
  links, which work nowhere else. Every share link must use `VITE_SITE_URL` (`https://practicelabmusic.com`)
  instead. Each of these files builds a link this way:
  - `live/LiveRoomPage.tsx:270` (invite links);
  - `community/CommunityPage.tsx:273`;
  - `practice/SharePanel.tsx:42`;
  - `app/page-meta.ts:34,75,82` (canonicals, harmless in the app);
  - `admin/AdminPage.tsx:825` (left out).

  One helper, `siteUrl(path)`, replaces them. `services/ai/builds/browser-generation.ts:24` (the OpenRouter referer)
  is AI and is left out.

### No service worker (and none possible on iOS)

The site has none today (no `vite-plugin-pwa`, no `sw.js`). WKWebView doesn't run service workers for a
custom scheme. Apple's only route, App-Bound Domains, breaks Capacitor's plugin injection ([Apple
forum 773539](https://developer.apple.com/forums/thread/773539),
[WebKit 227531](https://bugs.webkit.org/show_bug.cgi?id=227531)). The bundle _is_ the offline cache, so none
is needed; see [offline](#offline-and-caching).

### The reload banner becomes a version check

`UpdateBanner.tsx:14` fetches `/deploy-meta.json` every 5 minutes and on `visibilitychange`, then offers
`location.reload()`. In a bundled app this would fetch the bundled file, which never changes, so the banner
would never show. Fetching the live site's file instead would say "new version" after every web deploy,
which an app can't act on.

- **Native: no `UpdateBanner`.** In its place, `NativeVersionGate` (built 11 December,
  `apps/web/src/app/banners/NativeVersionGate.tsx`, rules in `app-versions.ts`) fetches
  `https://practicelabmusic.com/app-versions.json` (`apps/web/public/app-versions.json`, a static file on
  Hosting) once the first page is up, and again when the app comes back to the front, at most every 10
  minutes after a good answer:

  ```json
  {
    "ios": {
      "minimum": "1.0",
      "latest": "1.0.2",
      "url": "https://apps.apple.com/app/id…"
    },
    "android": { "minimum": "1.0", "latest": "1.0.2" }
  }
  ```

  - **Below `minimum`:** "Update Practice Lab" covers the whole app, with an Open the App Store (or Google
    Play) button when `url` is that store's https listing, and plain words to update from the store when
    there's no `url`. The app behind it stops drawing, so a tool that was sounding stops too. That can only
    happen at start or on a return to the front, when iOS has already paused the sound.
  - **Below `latest`:** a note under the banners, with Update and Dismiss. Dismissed, it stays away until
    the file names a newer `latest`.
  - **Anything else shows nothing:** no network, a slow answer (5 seconds), an answer other than 200, HTML
    instead of JSON, a missing platform, `minimum` above `latest`, or a version that isn't plain numbers.
    A failed check never takes away an answer already shown. Practice is never blocked by a missing network.
  - The app asks the live address with `cache: "no-store"`, never the copy inside its own bundle.
    `firebase.json` serves the file with `Access-Control-Allow-Origin: *` (the app's page is
    `capacitor://localhost` or `https://localhost`) and no caching. The app has no content security policy
    of its own, so nothing else needed changing.
  - Versions compare as numbers, part by part: "1.0" equals "1.0.0", and "1.0.10" is newer than "1.0.9".
  - **1.0 (29), the first public app, has no version check and never reads the file** (Bryan submitted it
    before this was built). The first app that reads it is the update after it (1.0.1, or whatever version
    Bryan gives that build). The file says 1.0 for both, so that app sees nothing either.
  - Raise `latest` when an update is in the store; raise `minimum` only when an old app would break, after
    the update is live ([old app versions](#old-app-versions-in-the-wild)). A test refuses a file with `minimum` above
    `latest`, or one that would block 1.0, and the file changes only with a Hosting deploy and a rollback
    row. Raising `minimum` never reaches 1.0 (29).

- **Why a static file:** it costs nothing, needs no Worker change, and is changed with a Hosting deploy (with
  a rollback row, as usual). Remote-config services aren't needed.

### The sandbox inside the app

This is the part that most needs the spike. Today `SandboxController` loads
`https://practice-lab-sandbox.pages.dev/run.html` into an iframe with `sandbox="allow-scripts"` and
`allow="autoplay"` (`apps/web/src/sandbox/controller.ts:181-198`). That gives the tool an opaque origin,
checked as `event.origin === "null"` (`controller.ts:402`).

1. **Embedding.** The sandbox answers with `frame-ancestors {appOrigins}` (`apps/sandbox/headers.mjs:28`;
   player pages `:76`, score page `:98`). `run.ts` only accepts a host origin listed in `__APP_ORIGINS__`
   (`run.ts:22,52,271-282`), and so do `players/bridge.ts:10-17` and `score.ts:179-189`. Adding
   `capacitor://localhost` and `https://localhost` to `deploy.json` `appOrigins` covers all of these,
   because `build-prod.mjs:23-26` feeds them. **Spike:** WebKit's CSP parser must accept a
   `capacitor://localhost` source in `frame-ancestors` (it is a valid scheme-plus-host source expression).
   If it doesn't, the sandbox build emits `frame-ancestors *` only for a separate native sandbox deploy, and
   the `__APP_ORIGINS__` check stays the real gate.
2. **Process isolation is lost, as on mobile Safari today.** Layer 1 of
   [the sandbox model](../../code-architecture/04-sandbox-and-protocol.md#1-separate-site) relies on site
   isolation, which gives the sandbox its own process. WKWebView has none, and Android WebView has no
   out-of-process iframes. A tool stuck in a loop can freeze the whole app, and the watchdog can't remove the
   frame while the main thread is blocked. This is the same as iPhone Safari now
   ([known gaps](../../security/sandbox-security.md#known-gaps)). Accept it for v1. The tools people can run
   in the app are templates, their own tools (made on the web) and published Community tools that passed
   the check, not fresh AI output.
3. **The bridge must not reach the tool frame.** Capacitor injects its JavaScript with
   `forMainFrameOnly: true` (`JSExport.swift`). But the iOS `bridge` message handler is registered for all
   frames, and `userContentController(_:didReceive:)` handles a message **without checking
   `message.frameInfo.isMainFrame` or the origin** (`WebViewDelegationHandler.swift`). A tool that calls
   `window.webkit.messageHandlers.bridge.postMessage({...})` directly could invoke plugins.
   - **iOS fix (~20 lines of Swift):** a subclass or patch that drops any message where
     `!message.frameInfo.isMainFrame`, or where `message.frameInfo.securityOrigin` isn't
     `capacitor://localhost`.
   - **Android:** Capacitor uses `addWebMessageListener` with Capacitor's allowed-origin rules and checks
     `isMainFrame` (`MessageHandler.java`). That's already right. It falls back to `addJavascriptInterface`,
     which every frame can see, on WebViews without `WEB_MESSAGE_LISTENER`. Set minSdk 26 and require a
     WebView recent enough to have it, or refuse to start the bridge without it.
   - **Spike pass:** a test tool that tries the iOS handler and `androidBridge` gets nothing, and the
     patched handler logs the drop.
4. **Devices are granted to every frame.** Capacitor answers `requestMediaCapturePermissionFor` with
   `.grant` for every origin and frame, and does the same for motion and orientation
   (`WebViewDelegationHandler.swift`). Android's `BridgeWebChromeClient.onPermissionRequest` grants
   whatever the runtime permission allows. Two things should still keep tools away from the microphone and
   camera:
   - the tool iframe has no `allow="microphone; camera"`, so Permissions Policy refuses it;
   - an opaque origin can't call `getUserMedia` at all.

   **Spike pass:** a test tool calling `navigator.mediaDevices.getUserMedia` directly is refused on both
   platforms after the app itself has the microphone. **Also patch** the iOS delegate to grant only the main
   frame at `capacitor://localhost`, so safety doesn't hang on one attribute. This also matters for 4.7.3
   (no sharing of permissions with mini apps without consent each time). Today the app asks per tool
   (`MIC_PURPOSE`), and the app, not the tool, holds the device (flow 6 in
   [runtime](../../code-architecture/03-runtime-architecture.md#flow-6-microphone-and-midi)).

5. **Remote or bundled sandbox?** See [offline](#offline-and-caching). v1 loads the sandbox from the network
   and falls back to a bundled copy when offline.

## Hosting, allowlists and App Check

### Every allowlist, and what changes

| #   | Allowlist                  | Where                                                          | Guards                                                                                                                                        | Change for the app                                                                                                                                                                                                                                                                                               |
| --- | -------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `deploy.json` `appOrigins` | `deploy.json` → `build-prod.mjs:23-26`                         | Sandbox `frame-ancestors` (`headers.mjs:28,76,98`); `__APP_ORIGINS__` in `run.ts`, `players/bridge.ts`, `score.ts`; `hosting-csp.test.ts`     | **Add `capacitor://localhost`, `https://localhost`.** Redeploy the sandbox. The web app's own build ignores the extra origins                                                                                                                                                                                    |
| 2   | Worker `APP_ORIGINS`       | `apps/worker/wrangler.toml:17` → `config.ts:95`, `index.ts:57` | CORS on `/free/*` (`app.ts:258`), the hard 403 (`app.ts:271`), feedback CORS (`feedback.ts:74`)                                               | **Add both origins.** Redeploy the Worker                                                                                                                                                                                                                                                                        |
| 3   | Firebase / Google Cloud    | Console only                                                   | Auth authorized domains (popup/redirect only); the **browser API key's** HTTP-referrer restrictions, if any; reCAPTCHA Enterprise key domains | Authorized domains: nothing (native sign-in uses credentials, and `localhost` is listed by default). API key: if it has referrer restrictions, add the app origins or move to app restrictions (bundle ID / SHA-1) for a separate iOS/Android key. reCAPTCHA: nothing (the app uses App Attest / Play Integrity) |
| 4   | Stripe return URLs         | `app.ts:543-551` builds them from `Origin`                     | Where Checkout returns                                                                                                                        | **The Worker refuses `/free/checkout` from the app origins** (403, "Buying happens on the website"). This makes "no purchase in the app" a server rule, not just a hidden button                                                                                                                                 |
| 5   | Hosting CSP (report-only)  | `firebase.json:175`                                            | The website only                                                                                                                              | No change; Capacitor's server sends no CSP. Add a `<meta http-equiv="Content-Security-Policy">` to the native `index.html` with the same `connect-src`/`frame-src`                                                                                                                                               |
| 6   | Local dev                  | `apps/server/src/main.ts:27` (`PRACTICE_LAB_APP_ORIGINS`)      | The dev API                                                                                                                                   | Not used by the app (AI is left out)                                                                                                                                                                                                                                                                             |

The memory note "three allowlists must include the domain" (deploy.json, wrangler.toml, Firebase Auth) is
rows 1–3. The app needs rows 1 and 2, the API-key check in row 3, and the server-side refusal in row 4.

**About `https://localhost` as an allowed origin.** Any web page served from `https://localhost` on someone's
own computer also sends that origin. The Origin check was never the security boundary: the ID token and App
Check are. So this widens nothing that matters. If wanted, Android can use a hostname of our own instead
(`server.hostname = "app.practicelabmusic.com"` with `androidScheme: "https"`, origin
`https://app.practicelabmusic.com`). That domain must then never serve anything on the web. The spike checks
it keeps a secure context. Not worth it for v1.

### Which Worker routes the app calls

AI is left out, so the app calls only:

- `/free/offer`, which is unauthenticated;
- `/free/practice/{start,finish,verify}`, the completion codes for shared routines
  (`services/practice/routines/completion-codes.ts:31-40`), which need App Check;
- feedback.

Live lessons (beta) would add `/free/turn`, but the relay isn't offered in the app. `/free/moderate` (the
publish check) is left out with publishing.

### App Check on the phone

The site uses reCAPTCHA Enterprise (`services/sign-in/app-check.ts:43-55`), which doesn't work from a
`capacitor://` origin. Natively:

- **`@capacitor-firebase/app-check`** gives **App Attest** on iOS and **Play Integrity** on Android
  ([plugin docs](https://capawesome.io/plugins/firebase/app-check/)). `getToken()` returns the same Firebase
  App Check JWT.
- **The app side:** `appCheckHeaders()` gets its token from the plugin when `isNative` is set. Pages,
  `useWarmAppCheck()` and `protected-requests.test.ts` don't change.
- **The Worker: no change.** It verifies against
  `https://firebaseappcheck.googleapis.com/v1/jwks`, issuer `…/138237056136` and audience
  `projects/138237056136` (`auth.ts:38-50`). That is Firebase's documented custom-backend check
  ([docs](https://firebase.google.com/docs/app-check/custom-resource-backend)). Optionally, log the `sub`
  (Firebase app ID) to tell web, iOS and Android apart.
- **Setup (Bryan, in consoles):**
  1. Register the iOS and Android apps in the Firebase project (bundle ID / package name).
  2. Turn on App Attest for the iOS app. The App ID needs the App Attest capability, and the entitlement
     must be `production` for TestFlight and the store.
  3. Link Play Integrity in the Play Console and register the app's signing-key SHA-256 in Firebase.
  4. Use debug tokens for simulators and emulators. They're registered in the console and never shipped.
- **Firestore and Auth stay unenforced**, as on the web.

## Sign-in

### Why the web sign-in can't work

- `services/sign-in/firebase-auth.ts:142` calls `signInWithPopup` and `:161` calls `reauthenticateWithPopup`.
- Firebase's popup and redirect need `location.protocol` to be `http:` or `https:`. On `capacitor://` they
  throw `auth/operation-not-supported-in-this-environment`
  ([Firebase JS reference](https://firebase.google.com/docs/reference/js/auth)).
- Google also refuses OAuth inside embedded web views with **403 `disallowed_useragent`**
  ([Google Developers Blog](https://developers.googleblog.com/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/)).

### The native flow (built 9 December 2026, iOS)

```
Sign in (native) → SignInChooser sheet: "Sign in with Apple" / "Sign in with Google"
  └─ NativeSignIn.signInWithApple({ nonce: sha256(raw) })   // ASAuthorizationController
     NativeSignIn.signInWithGoogle({ clientId })            // ASWebAuthenticationSession + PKCE
       └─ returns { idToken, accessToken? | authorizationCode?, givenName?, familyName? }
            └─ web SDK: signInWithCredential(auth, OAuthProvider("apple.com").credential({ idToken, rawNonce }))
                                         or GoogleAuthProvider.credential(idToken, accessToken)
                 └─ onAuthStateChanged fires → FirebaseAuthService works exactly as before
```

- **Our own plugin, not `@capacitor-firebase/authentication`.** Its latest release (8.7.0) needs
  `capacitor-swift-pm` 8.x, which doesn't build against Capacitor 9's local `capacitor-ios` package. The
  app's plugin is one Swift file, `apps/mobile/ios/App/App/NativeSignInPlugin.swift`, registered in
  `CapacitorView.swift` with `registerPluginInstance`. It uses only Apple frameworks, no Google SDK:
  - **Apple:** AuthenticationServices with a SHA-256 nonce. Needs the `com.apple.developer.applesignin`
    entitlement (`App.entitlements`).
  - **Google:** the system sign-in sheet (`ASWebAuthenticationSession`) on accounts.google.com with PKCE,
    using the Firebase project's **iOS OAuth client** (`googleIosClientId` in `deploy.json`, built in as
    `VITE_GOOGLE_IOS_CLIENT_ID`). The redirect is the client's reversed ID
    (`com.googleusercontent.apps.<id>:/oauthredirect`); iOS returns it to the session, so no URL scheme is
    registered. The code is exchanged at oauth2.googleapis.com/token (no secret for an iOS client).
  - Cancel returns `auth/user-cancelled`, which `sign-in-error.ts` treats like a closed popup: say nothing.
- **Only the web SDK holds the session** (`initializeAuth` with IndexedDB). The plugin keeps nothing, so
  sign-out is just the web `signOut`.
- **Code:** `FirebaseAuthService.signIn(method?)` branches on `IS_NATIVE` (`#signInNative`); the chooser
  registers through `services/sign-in/sign-in-method.ts`. The website keeps the Google popup and the label "Sign in
  with Google"; the app says "Sign in". Apple gives the name only on the first sign-in, so it's saved with
  `updateProfile` then.
- **Deleting an account** reauthenticates natively with the account's provider (`accountMethod` reads
  `providerData`). An Apple account always signs in with Apple again, so the fresh authorization code can
  revoke the Apple token (`revokeAccessToken`, best effort) before `deleteUser`. Revoking needs the Apple
  key in the Firebase Apple provider (Bryan's task); until then it fails quietly and the account is still
  deleted.
- **Android:** not built yet. It will need Credential Manager for Google (the iOS client can't be used).

### Sign in with Apple, required, and on the website too

- **Why it's required.** Guideline **4.8**: an app that uses a third-party login (Google) for the primary
  account must also offer one that limits collection to name and email, lets the person keep their email
  private, and doesn't track for ads ([guidelines](https://developer.apple.com/app-store/review/guidelines/#login-services)).
  Sign in with Apple meets it.
- **Add it to the website in the same release**, through the Firebase Apple provider and a popup on the web,
  so someone who signs up on an iPhone can also sign in on a laptop. The Apple setup:
  - a **Services ID** for the web;
  - a **key** for the Firebase Apple provider;
  - the return URL `https://practice-lab-dev-9d0aa3.firebaseapp.com/__/auth/handler`.

  Bryan does this in the Apple Developer account and pastes the key into the Firebase console. Sessions
  never handle it.

- **Hidden emails.** Apple's private relay address makes a second account for someone who already uses
  Google with their real address. Firebase's one-account-per-email setting can't link them. Settings needs
  "Link another sign-in" (`linkWithCredential`), and the sign-in screen should say "Use the same way you
  signed in on the website."
- **Free-AI abuse doesn't apply in the app.** The app has no AI, so cheap hidden-email accounts can't spend
  the free allowance there. On the website, Sign in with Apple makes new accounts slightly cheaper to
  create; watch the $15 monthly cap after it ships.

- **Set up so far (9 December, mobile app session, Bryan's request):**
  - **Apple Developer** (team `9DN5X6UGGU`):
    - App ID "Practice Lab Music", `com.practicelabmusic.app` (explicit), with Sign In with Apple as the primary App ID. The bundle ID is now registered.
    - Services ID "Practice Lab Music", `com.practicelabmusic.signin`, with Sign in with Apple on. Domains: `practice-lab-dev-9d0aa3.firebaseapp.com` and `practicelabmusic.com`; return URLs: each domain's `/__/auth/handler`.
  - **Firebase** (`practice-lab-dev-9d0aa3`): the Apple provider is enabled with Services ID `com.practicelabmusic.signin`.
  - **Still Bryan's: the key.**
    - On Apple's site, the key form is filled in: "Practice Lab Sign in with Apple", primary App ID `com.practicelabmusic.app`. He clicks Continue, Register, then Download. The `.p8` downloads only once, so he keeps an offline copy.
    - Then in Firebase › Authentication › Sign-in method › Apple › OAuth code flow configuration, he enters team ID `9DN5X6UGGU`, the Key ID and the `.p8` contents, and saves. Firebase won't save the team ID without the key.
  - **iOS sign-in code is built** (see [the native flow](#the-native-flow-built-9-december-2026-ios) above). The Apple provider key in Firebase is still Bryan's ([A17](../../human-tasks.md#a17)). Android sign-in is not built.

### Guest mode stays

Signed out, the app works fully on the device (`LocalAuthService` / guest IndexedDB, as today). Apple
prefers apps not to force sign-in for features that don't need an account (5.1.1). Library, Templates and
Community browsing work as a guest.

## Payments

### v1: nothing is sold in the app

There is no AI in the app, so no credits can be spent there. Practice features are free. The only paid item
reachable from the app would be the live-lesson **TURN relay** ($1 of credit an hour, `POST /free/turn`).

- **Credits and billing UI are left out**: `Credits.tsx`, Settings › Plan & billing, `PaidLimitNotice`, the
  credit balance.
- **The Worker refuses checkout from the app's origins** (allowlist row 4). Nobody can buy inside the app,
  even with a hand-made request.
- **No relay in the app.** When a direct call fails, the room says "Try another network, or join from a
  computer." It doesn't offer the relay. Spending web-bought credits in an iOS app is exactly what 3.1.3(b)
  allows only with in-app-purchase parity.
- **No "buy on the website" wording anywhere in the app**, which stays safe in every storefront (3.1.1(a)
  forbids it outside the US).
- **Terms and privacy** gain one line: purchases happen on the website.

Store purchases bring rules, refunds and costs the app gains nothing from today.

### When the app does sell something (Pro, Teacher or AI later)

| Option                                                     | Apple                                                                                                                                                                                                                                                                                                                                                                                                                   | Google                                                                                                                                                                                                                  | Fees                                                                                                                                                                                                                                                                                                                                             | Effort                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **IAP / Play Billing** (consumable packs or subscriptions) | Required for digital goods used in the app (3.1.1); credits "may not expire"; web purchases then usable in the app (3.1.3(b))                                                                                                                                                                                                                                                                                           | Required unless enrolled in an alternative program                                                                                                                                                                      | Apple 15% under the [Small Business Program](https://developer.apple.com/app-store/small-business-program/) (apply). Google: 10% service fee on the first $1M **plus a 5% billing fee** for Play Billing in the US, UK and EEA since 30 June 2026 ([Android blog](https://android-developers.googleblog.com/2026/06/play-expanded-billing.html)) | Medium                                                                                                                                                                                                                                                                 |
| **RevenueCat** on top of the stores                        | One SDK (Capacitor plugin) for both stores, receipts, refunds and webhooks; the Worker credits the ledger from verified webhook events, once per transaction id, like the Stripe webhook                                                                                                                                                                                                                                | Same                                                                                                                                                                                                                    | Free under $2,500 monthly tracked revenue, then 1% ([pricing](https://www.revenuecat.com/pricing/))                                                                                                                                                                                                                                              | Saves most of the receipt and refund work                                                                                                                                                                                                                              |
| **US link-out to Stripe**                                  | Allowed in the US storefront with **no Apple commission today**. Apple says it charges none while _Epic v. Apple_ is at the Supreme Court (cert. granted 30 June 2026, No. 25-1311; [Apple's stay application](https://www.supremecourt.gov/DocketPDF/25/25-1311/418814/20260812134307741_2026-08-12%20SCOTUS%20-%20Application%20for%20Stay%20of%20District%20Court%20Proceedings%20w%20Apps.pdf)). Expect a fee later | US external-links program since 1 October 2026: about 10–20% plus a **per-install fee** from 1 February 2027 ([Play help](https://support.google.com/googleplay/android-developer/answer/16470497); _verify_ the table) | Stripe's 2.9% + 30¢ (and Apple's future fee)                                                                                                                                                                                                                                                                                                     | Small: Stripe documents it ([digital goods in iOS apps](https://docs.stripe.com/mobile/digital-goods/checkout)): check the StoreKit storefront is US, open Checkout in Safari, return through a universal link, credit on `checkout.session.completed` (already built) |
| **Reader / "multiplatform" without IAP**                   | Reader apps (3.1.3(a)) are magazines, music and video, not credits or AI. **Doesn't apply**                                                                                                                                                                                                                                                                                                                             | —                                                                                                                                                                                                                       | —                                                                                                                                                                                                                                                                                                                                                | —                                                                                                                                                                                                                                                                      |
| **Web only, app shows nothing**                            | What v1 does                                                                                                                                                                                                                                                                                                                                                                                                            | Same                                                                                                                                                                                                                    | None                                                                                                                                                                                                                                                                                                                                             | None                                                                                                                                                                                                                                                                   |

**Recommendation for v1.1, if Pro or AI ever comes to the app:**

1. RevenueCat with consumable packs or subscriptions on both stores, priced so the store's cut comes out of
   the margin. At 15%, a pack built as AI cost + 40% earns about 19% over cost.
2. The US App Store link-out as well, while it carries no fee.
3. Refunds go through the stores. The automatic-refund promise in [credits.md](../../features/app/credits.md)
   covers Stripe only, and the terms must say so. A store refund of spent credit becomes a
   `credit_shortfalls` row, as a Stripe one does now.

### Tax

- **Store purchases:** Apple and Google are the merchant of record and collect and remit sales tax and VAT.
  Apple does this under Schedule 2 of its agreement
  ([PDF](https://developer.apple.com/support/downloads/terms/schedules/Schedule-2-and-3-English.pdf)); Google
  as merchant of record in the EU and UK and in listed US states
  ([Play help](https://support.google.com/googleplay/android-developer/answer/138000)). They add nothing to
  Practice Lab's own sales-tax returns.
- **Link-outs and alternative billing:** **Practice Lab** owes the tax. Stripe Tax (already on,
  `STRIPE_TAX = "true"`) calculates it on Stripe sales. **Stripe Managed Payments** would make Stripe the
  merchant of record instead ([docs](https://docs.stripe.com/payments/managed-payments/set-up-mobile)).
  That's worth a look only if link-out volume grows.
- **Agreements:** v1 sells nothing, so it needs only the free-apps agreement. Apple's Paid Apps Agreement,
  bank and tax forms (W-9) and Google's payments profile wait until something is sold.

## Audio

### What runs where (unchanged by Capacitor)

| Piece                                                       | Runs in                                                                                                                                           | Code                                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Microphone capture, onsets, pitch                           | **App page** (`InputBroker`): `getUserMedia` with `RAW_AUDIO` (echo cancellation, noise suppression and AGC off), an AudioWorklet from a Blob URL | `sandbox/input.ts:142,154`, `services/sound/raw-mic.ts:8,35-43` |
| Tool sound and clock (Tone.js 15, `lab.clock`, `lab.sound`) | **Sandbox iframe**                                                                                                                                | `packages/sdk/src/timing/clock.ts`, `sound.ts:243`               |
| Samples                                                     | Fetched from `{sandbox}/sounds/`                                                                                                                  | `samples.ts`                                              |
| Takes (`lab.takes`)                                         | App page: `MediaRecorder`, IndexedDB `practice-lab-tool-takes`                                                                                    | `sandbox/recording/takes.ts:588-590`, `services/recordings/tool-takes.ts`      |
| Looper (`lab.looper`)                                       | App page: its own `AudioContext` + `lab-looper-input` AudioWorklet, no `MediaRecorder`                                                            | `sandbox/looper/looper.ts:1244,1259,1279`                        |
| Tuner, pitch trace                                          | App page analysis → sandbox UI                                                                                                                    | `packages/sdk/src/input/`                                 |
| Basic Pitch (Song Chord Map, transcription)                 | App page module worker, TensorFlow.js, model `/models/basic-pitch/` (~912 KB)                                                                     | `sandbox/transcription/transcribe.ts:23`                                |
| `lab.media` (the musician's own file)                       | App page `MediaPanel` + `mediaGraph.ts`                                                                                                           | never uploaded                                            |

Everything is Web Audio inside the web view, so tools behave as they do in Safari and Chrome on the same
phone. What Capacitor changes is the **iOS audio session**, **permissions** and **background behaviour**.

### Web feature support in the web views

| Feature                  | iOS WKWebView                                                                                                                                                          | Android WebView                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `getUserMedia`           | iOS 14.3+ ([WWDC21](https://developer.apple.com/videos/play/wwdc2021/10032/)); the system prompt uses `NSMicrophoneUsageDescription`; Capacitor auto-grants after that | Capacitor maps the request to `RECORD_AUDIO` + `MODIFY_AUDIO_SETTINGS` at runtime (`BridgeWebChromeClient`); declare both in the manifest |
| AudioWorklet             | Safari 14.1+ ([WebKit](https://webkit.org/blog/11648/new-webkit-features-in-safari-14-1/))                                                                             | Chromium; updates through Play                                                                                                            |
| `MediaRecorder`          | Yes; `audio/mp4` (AAC). Takes already fall back to it (`takes.ts:588-590`)                                                                                             | `audio/webm;codecs=opus`                                                                                                                  |
| Autoplay / inline        | Capacitor sets `allowsInlineMediaPlayback = true` and no user action needed (`CAPBridgeViewController.swift`)                                                          | Allowed by default in Capacitor                                                                                                           |
| Web MIDI                 | **None** (WebKit 107250)                                                                                                                                               | Chromium has it; the spike checks WebView                                                                                                 |
| `navigator.audioSession` | Experimental; `playback` settable since iOS 17 ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/AudioSession))                                                  | n/a                                                                                                                                       |

### The iOS audio session (mute switch, speaker, latency)

Web Audio in WKWebView follows the **mute switch** by default. A metronome that's silent because the ringer
is off looks broken, so this is the top audio item. Two ways, both tried in the spike:

1. **From the page:** `navigator.audioSession.type = "playback"` when a tool starts, and `"play-and-record"`
   while the microphone is open. This needs no native code. But the session is per document, and the tool's
   sound plays in the **sandbox iframe**, so the spike must check it covers the iframe.
2. **Natively:** a small `AudioSession` plugin sets
   `AVAudioSession.setCategory(.playAndRecord, options: [.defaultToSpeaker, .allowBluetoothA2DP, .mixWithOthers])`.
   - `setPreferredIOBufferDuration(0.005)` asks for low latency.
   - It goes back to `.playback` when no microphone is open.

   WebKit may reset the category when the page starts or stops capture, so the plugin listens for route and
   interruption changes and re-applies it.

**Calls, Siri, alarms and headphones** (12 December, [phone app M7](professional-phone-app.md#wave-2-the-habits-of-an-iphone-app-101)).
The plugin also sends the page an `interruption` event (`began` or `ended`) and a `routeChange` event
(headphones gone or come). The page (`native/audio-session.ts` → `services/sound/phone-sound.ts` → `ToolFrame`):

- **The phone takes the sound:** every part of the tool stops through its own Stop. The tool gets the
  `interrupted` input event, so the SDK stops `lab.clock` and every sound (`interruptions.ts`). The app stops
  the microphone, the Looper, a take, the media player and a video. A note says why. Nothing starts again
  by itself when the sound comes back. iOS doesn't say whether it was a call, Siri or an alarm, so the note
  names all three. The late notice of a trip to the background (`reason` 1, `wasSuspended`) is ignored.
- **Headphones go away:** the sound plays on from the speaker (Bryan's decision 2). Web Audio does by itself.
  WebKit may pause the media player or a video, as Safari does; if one pauses up to 1.5 s after the
  notice, or at most 0.25 s before it, the app plays it on. A pause the app made itself (the musician's
  Pause, the tool, a take, a passage's end, the phone stopping the tool) is never played on, so pausing
  and then pulling the headphones out stays paused.
- **Old apps and old sandboxes:** a sandbox from before drops the new input event (its schema doesn't parse
  it), and the phone's own interruption still silences it. 1.0 (29) never sends it.
- Bryan's check on the phone: [iphone-interruptions-check.md](../../archive/plans/phone-apps/iphone-interruptions-check.md).

**What to watch:**

- **Route.** When the mic starts, iOS may switch output to the _earpiece_, which makes the click almost
  silent. `.defaultToSpeaker` is the fix and a pass criterion.
- **Bluetooth.** With `.playAndRecord`, Bluetooth headphones drop to the low-quality hands-free profile
  unless `.allowBluetoothA2DP` is set and the mic is the phone's own. The latency calibration
  (`latency.calibrate`, `services/calibration.ts:59`) should be offered on first use of a timing tool in the
  app, because Bluetooth output adds 150–250 ms.
- **Latency.** Compare `AudioContext.baseLatency`/`outputLatency` and the calibrated round trip with Safari
  on the same phone. Pass if within 10 ms.

### Background audio (metronome and backing tracks)

**Since phone app task M12 (built 15 December; Bryan's iPhone check passed 16 December on TestFlight 1.0.1 (37)): a tool's sound plays on with the screen locked, on iPhone.** It replaces
v1's "pause in the background, keep the screen on".

- **What makes it work.** Info.plist declares `UIBackgroundModes` `audio` (only that mode). WebKit lets a
  frame's Web Audio play in the background only when that frame's `navigator.audioSession.type` is "playback"
  or "play-and-record" (`AudioContext::shouldOverrideBackgroundPlaybackRestriction`). The SDK already sets it,
  but WebKit reads and writes a frame's audio session only where the frame's microphone permissions policy
  allows, so in the app the tool frame gets `allow="autoplay; microphone *"` (`sandbox/controller.ts`). The
  frame still can't open a microphone: `MainFrameGuard` (CapacitorView.swift) refuses every capture request
  from a frame. No native audio engine, no silent player.
- **The lock screen and Control Center are WebKit's.** WebKit's GPU process shows what plays, with the name
  from the frame's `navigator.mediaSession.metadata` (the SDK sets the tool's title, "Practice Lab" under it,
  when the host's new `lockScreen` init field says so) and a Pause. Its Pause doesn't call the page's
  `mediaSession` handlers for Web Audio: WebKit suspends the tool's audio context. The SDK
  (`packages/sdk/src/timing/lock-screen.ts`) takes a suspend while the page is hidden as the musician's Pause and
  stops the tool through its Stop (as a call does, M7). Headphones going away also make iOS pause it; the
  app sends the frame a `route-lost` input, and then the sound plays on from the speaker (Bryan's decision of
  11 December). A native `MPNowPlayingInfoCenter` was tried first and dropped: WebKit's own player took the
  lock screen from it (measured in the Simulator).
- **No listening in the background.** The background mode would let WebKit keep a microphone open behind
  the lock screen. `AudioSessionPlugin.swift` mutes the web view's microphone
  (`setMicrophoneCaptureState(.muted)`) when the app goes to the background and unmutes it on return. A tool
  that listens while it plays, or a take on its way, stops when the app leaves the screen, with the note
  "Stopped when Practice Lab left the screen: it doesn't listen in the background…" (ToolFrame). A tuner that
  only listens waits and hears again on return, as before. The Looper stops its own recording (`LEFT_APP`).
- **Unchanged:** keep-awake (M2) still holds the screen on while a tool sounds or listens; the website and
  1.0 (29) behave as before (the frame's `allow`, the `lockScreen` field and the `route-lost` input are app-only
  and old sandboxes ignore them); Android declares nothing new, and its web view goes on as before when the app
  leaves the screen (no background handling there was added or measured).
- **Checked on a real iPhone, 16 December:** a locked metronome, a drone, his own file, the lock screen card and its
  Pause, and Music beside a tool all worked ([C17](../../archive/completed-owner-tasks-2026-12-16.md#c17), [the check](../../archive/plans/phone-apps/iphone-lock-screen-check.md)).
- **Fallback, if a phone shows WebKit can't:** a native metronome and backing-track player (AVAudioEngine,
  `MPNowPlayingInfoCenter`). It would only cover the app's own metronome and `lab.media` files, not arbitrary
  tools. A separate project.

### Recording, files and formats

- **Takes and live recordings on iOS are `audio/mp4` / `video/mp4`.** Downloads are already named `.m4a`
  where the type says so (`AudioPracticePage.tsx:401`). Check `useRecorder.ts:22`'s video fallback list
  produces a playable MP4 in WKWebView.
- **Saving a file** goes through the native share sheet; see [downloads](#files-in-and-out).
- `showDirectoryPicker` ("record to a folder", `useRecorder.ts:35`) doesn't exist in web views. The code
  already falls back to recording in the browser.

### The tuner, looper and takes on a phone

All three take the microphone on the app page and are covered by the spike's audio checks. They add three
looper checks:

- the looper's sample-accurate alignment (`looper.ts`) holds with iOS's larger hardware buffers;
- `lab.looper.record({ at: "sound" })` triggers on a real guitar through the phone mic;
- overdubs line up within 5 ms.

The handoff notes no real microphone has been tried on Looper Pedal v3 yet. The spike is the first chance.

### Basic Pitch

TF.js in a module worker runs in WKWebView. Check that WebGL (TF.js's preferred backend) is available inside
a worker on iOS. If it isn't, TF.js falls back to CPU, which may take tens of seconds for a song. The spike
times the 10-second demo file. Pass: under 3× real time on a mid-range phone. Otherwise the app limits
Song Chord Map to short files and says so.

### MIDI (iPhone and iPad)

There's no Web MIDI in WKWebView. A small native CoreMIDI plugin (`apps/mobile/native/midi`) lists devices
and sends note-on and note-off with a host timestamp. `InputBroker` (`sandbox/input.ts:225`) and the looper
(`looper.ts:1347`) gain a MIDI source that uses the plugin when `requestMIDIAccess` is missing. Tools don't
change: they already get MIDI as `input` events from the host. On Android, if the WebView has Web MIDI,
nothing is needed; if not, the same plugin in Kotlin with `android.media.midi`. This is one of the strongest
4.2 features: Safari can't do it. **v1 or v1.1:** decision 7.

## Live lessons (beta)

Off unless the musician turns on Settings → Beta features → Live lessons.

| Concern                                       | iOS                                                                                                                                                                                                                                                                                       | Android                                                                                      |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| WebRTC                                        | WKWebView since iOS 14.3                                                                                                                                                                                                                                                                  | Chromium WebView                                                                             |
| Camera and mic prompts                        | `NSCameraUsageDescription` + `NSMicrophoneUsageDescription` in Info.plist (the system prompt once; Capacitor then grants the page)                                                                                                                                                        | `CAMERA`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS` in the manifest; Capacitor asks at runtime |
| Music mode (raw stereo 48 kHz, Opus 256 kbps) | Check stereo capture and that echo cancellation really turns off; iOS may force voice processing in `.playAndRecord` with `.voiceChat` mode, which the audio-session plugin must not set                                                                                                  | Usually fine                                                                                 |
| Speaker vs earpiece                           | `.defaultToSpeaker` (above); headphones recommended anyway in music mode                                                                                                                                                                                                                  | Use the `AudioManager` speakerphone default                                                  |
| Full screen                                   | iPhone has no element full screen in WKWebView. The existing CSS "fill the window" mode (`live/call/useFullScreen.ts`) is truly full screen in an app (no address bar); hide the status bar with `@capacitor/status-bar` while it's on. iPad: `isElementFullscreenEnabled` is set by Capacitor | `onShowCustomView` handles video; the CSS mode covers the rest                               |
| Background                                    | The call pauses when the app leaves the foreground (iOS stops camera capture for apps without the VoIP/background modes). The room's `useStaleSync` reconnect already handles return. Say so in the room                                                                                  | Same, less strictly                                                                          |
| Transcript                                    | `webkitSpeechRecognition` in WKWebView is unreliable and would need `NSSpeechRecognitionUsageDescription`. **Spike;** if absent, the app hides the transcript in live lessons                                                                                                             | Android WebView has no `SpeechRecognition`; hide it                                          |
| Relay                                         | Not offered (see [payments](#v1-nothing-is-sold-in-the-app))                                                                                                                                                                                                                              | Same                                                                                         |
| Recording                                     | MP4 in the app (IndexedDB as today), saved through the share sheet                                                                                                                                                                                                                        | WebM                                                                                         |
| 1:1 rule                                      | 3.1.3(d) lets real-time 1:1 services take outside payment, but nothing is charged anyway                                                                                                                                                                                                  | Play exempts live 1:1 if not recorded for replay; irrelevant while free                      |
| Age                                           | Video calls between strangers: keep Live lessons for adults (decision 5)                                                                                                                                                                                                                  | Same                                                                                         |

Purpose strings (keep them specific; Apple rejects vague ones):

- **Microphone:** "Practice Lab listens to your instrument for the tuner, timing and pitch feedback, the
  looper and takes, and live lessons. Audio stays on your device unless you're in a live lesson."
- **Camera:** "Live lessons show your camera to the other person in the lesson."

Add a speech purpose string only if the transcript stays in the app.

## User-made tools and App Review

### What runs and where it comes from

| Source                       | Code arrives                                                                | In the app                               |
| ---------------------------- | --------------------------------------------------------------------------- | ---------------------------------------- |
| Templates (49, `templates/`) | Bundled in the app's JavaScript at build time                               | Run offline; reviewed by us              |
| The person's own tools       | Firestore `users/{uid}/tools/**`, built on the website (with AI or by hand) | Run; not editable in the app             |
| Community tools              | Firestore `community/`, published on the website after the publish check    | Run, rate, report, block, add to library |

### Guideline 2.5.2 vs 4.7

- **2.5.2** forbids downloading code that "introduces or changes features or functionality of the app".
- **4.7** permits "HTML5 and JavaScript mini apps … not embedded in the binary" if the developer meets
  4.7.1–4.7.5 ([guidelines](https://developer.apple.com/app-store/review/guidelines/)).
- Apple froze Replit and Vibecode in March 2026 because they **generated** and ran apps in a web view
  ([research notes](../../archive/plans/phone-apps/mobile-app-research.md#the-march-2026-freeze-on-ai-app-builders)).
- With the builder left out, the app generates nothing. It runs single-page practice exercises inside a
  fixed SDK, which is 4.7's case. The checklist:

| Rule  | Requirement                                                                                                      | Status                                                                                                                                    | Work                                                                                                                                                                                                                               |
| ----- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.7.1 | Filter objectionable content; report with timely response; **block users**; privacy rules; IAP for digital goods | Publish check (AI moderation on the website) filters; **Report exists** (`CommunityToolPage.tsx:67-126`); no block; nothing sold in tools | **Block a user**: hide their published tools, ratings and posts for the blocker (a `blocked` list on the profile, applied to Community queries). Reports reach a person within 24 h: an admin queue with an email alert            |
| 4.7.2 | No native APIs exposed to mini apps without Apple's permission                                                   | Sandbox reaches only the protocol                                                                                                         | **Prove and patch** the bridge and permission delegates ([sandbox](#the-sandbox-inside-the-app))                                                                                                                                   |
| 4.7.3 | No data or permissions shared without consent each time                                                          | The host asks per tool for mic and MIDI                                                                                                   | Keep it; tools never see tokens, keys or the account                                                                                                                                                                               |
| 4.7.4 | An index of the software, with universal links to each                                                           | Community and Templates pages exist on the web                                                                                            | Universal links for `/community/:publishedId`, `/practice/:slug`, `/templates/:file`, `/t/:id`, `/shared/:shareId` ([deep links](#deep-links-and-universal-links))                                                                 |
| 4.7.5 | Identify software above the app's age rating; restrict by verified or declared age                               | None                                                                                                                                      | An **age label** on each published tool (set at publish, default "everyone"), and a **declared age** in the app from Apple's Declared Age Range API / Play Age Signals, or the person's own declaration. Tools above it are hidden |
| 1.2   | Filter, report, block, published contact details                                                                 | As above                                                                                                                                  | A contact line in the app (About, Settings)                                                                                                                                                                                        |
| 2.3.1 | No hidden features; describe new ones specifically                                                               | —                                                                                                                                         | Review notes: the sandbox, why it's 4.7, the beta switches, a demo account                                                                                                                                                         |

**Mini Apps Partner Program.** Apple's [program](https://developer.apple.com/programs/mini-apps-partner/)
gives 15% on in-app purchases inside mini apps, and requires the Advanced Commerce and Declared Age Range
APIs. Not relevant: tools sell nothing.

**Google Play:**

- [Device and network abuse](https://support.google.com/googleplay/android-developer/answer/9888379) allows
  "JavaScript in a webview". A JavaScript interface reachable by untrusted content is a listed violation,
  which the Android bridge check above covers.
- The [UGC policy](https://support.google.com/googleplay/android-developer/answer/9876937) needs report,
  block and terms before posting. Posting happens on the web, but the terms must be accepted there.

**Fallback ladder** if App Review still objects to Community tools: (1) as planned → (2) templates and the
person's own tools only, with the Community opening the website in Safari → (3) templates only. Each step is
a build-time choice made before resubmitting, never a remote switch.

## Native features

| Feature                                                     | Plugin / code                                                                                                                                                          | Notes                                                                                                                                                                                                           |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Keep the screen on** while a tool, routine or media plays | `@capacitor-community/keep-awake` 8.x (_verify_ Capacitor 9) or Capawesome's equivalent; or the web Screen Wake Lock API if the spike finds it works in both web views | The app already knows when music plays: `activity` messages from the sandbox (`LabHost.activity`)                                                                                                               |
| **Haptics**                                                 | `@capacitor/haptics`                                                                                                                                                   | App UI only: the tab bar, switches, a routine step done, a destructive confirm, a failed action (`services/sound/haptics.ts`, [M9](professional-phone-app.md#wave-2-the-habits-of-an-iphone-app-101)). A haptic beat for tools would mean a new protocol request mediated by the host; design it against 4.7.2 later                                             |
| **Share sheet**                                             | `@capacitor/share`                                                                                                                                                     | `app/frame/PageShare.tsx:15,69` already uses `navigator.share`; on native, call the plugin with the `siteUrl()` link. Share a take or recording as a file (below)                                                     |
| **Files in and out**                                        | `@capawesome/capacitor-file-picker`, `@capacitor/filesystem`, `@capacitor/share`                                                                                       | [Below](#files-in-and-out)                                                                                                                                                                                      |
| **Open in Practice Lab** (Files, AirDrop, Mail)             | iOS `CFBundleDocumentTypes` + `UTImportedTypeDeclarations`; Android intent filters for `ACTION_VIEW`/`ACTION_SEND`                                                     | MusicXML (`.musicxml`, `.mxl`), audio (`.mp3`, `.m4a`, `.wav`, `.aiff`), later Guitar Pro (`.gp`, `.gp5`, `.gpx`)                                                                                               |
| **Deep and universal links**                                | `@capacitor/app` `appUrlOpen`                                                                                                                                          | [Below](#deep-links-and-universal-links)                                                                                                                                                                        |
| **Home-screen shortcuts** (iOS)                             | `Info.plist` `UIApplicationShortcutItems`; `HomeShortcutsPlugin.swift`; `SceneDelegate.swift`; `native/shortcuts.ts` | Built 12 December ([M13](professional-phone-app.md#wave-3-what-only-an-app-can-do)). A long press on the icon offers Metronome, Tuner and the last tool opened. A shortcut opens as a universal link would ([below](#deep-links-and-universal-links)) |
| **Practice reminder**                                       | `@capacitor/local-notifications`                                                                                                                                       | v1: one optional daily reminder at a chosen time (Settings). With Calendar on (beta): each planned session. Local, no server, works offline                                                                     |
| **Push notifications** (optional)                           | `@capacitor/push-notifications` + FCM/APNs                                                                                                                             | Not in v1: nothing needs a server push. Adds an APNs key, a Worker sender and a privacy-label line                                                                                                              |
| **Orientation**                                             | `Info.plist` `UISupportedInterfaceOrientations`; `@capacitor/screen-orientation`                                                                                       | Allow all on iPad and portrait plus landscape on iPhone; tools are responsive. Lock to landscape only in full-page tool mode if the tool asks (later). iPad layout ([M15](professional-phone-app.md#wave-3-what-only-an-app-can-do), 12 December): up to 960px wide the tab bar, wider the sidebar, by CSS alone; with the sidebar the page starts below the status bar                                                           |
| **Status bar, splash, safe areas**                          | `@capacitor/status-bar`, `@capacitor/splash-screen`, CSS `env(safe-area-inset-*)`                                                                                      | `viewport-fit=cover` in `index.html`; check the sidebar and tool toolbar on notched phones                                                                                                                      |
| **External links**                                          | `@capacitor/browser` (SFSafariViewController / Custom Tabs)                                                                                                            | About 16 `target="_blank"` links (`RichText.tsx:19`, `PageShare.tsx:65`, `ProfilePages.tsx:71`…). A small click handler routes off-site links to the Browser plugin, so the app's web view never navigates away |
| **MIDI**                                                    | Custom CoreMIDI plugin                                                                                                                                                 | [Above](#midi-iphone-and-ipad)                                                                                                                                                                                  |
| **Ratings prompt**                                          | `@capacitor-community/in-app-review` or a native call                                                                                                                  | After a finished routine, never gating (3.2.2(x))                                                                                                                                                               |

### Files in and out

- **Picking files works today.** `<input type="file">` works in both web views: WKWebView shows Photos and
  Files, and Capacitor's `BridgeWebChromeClient` handles `onShowFileChooser`. Unusual extensions are the
  catch. iOS maps `accept=".mxl,.musicxml"` to file types, and types it doesn't know can't be selected. The
  native build uses the file picker plugin with explicit types for:
  - MusicXML (`ExcerptPicker.tsx:131`, `LessonScores.tsx:58`);
  - audio (`AudioPracticePage.tsx:297`, `looper.ts:1391`, `MediaPanel.tsx:316`, `MEDIA_ACCEPT` in
    `protocol/src/media/media.ts:17`).

  It passes the bytes to the same import functions.

- **Guitar Pro:** not in the app yet. The [alphaTab spike](../../archive/plans/songs-and-scores/alphatab-spike.md) recommends alphaTab as a file
  reader in the host, which runs unchanged in a web view. Add `.gp*` document types when that ships.
- **Saving files.** `services/files/download.ts` (`downloadBlob` via `<a download>`, 11 callers) does nothing
  useful in a web view. Natively, the file is written to the cache with `Filesystem` and the **share sheet**
  opens it, which offers Save to Files, AirDrop, Mail and other apps. One function changes; callers don't.
- **Opening from other apps.** iOS hands the app a `file://` URL through `appUrlOpen`. Read it with
  `Filesystem.readFile` and route by extension to the same import functions: MusicXML into an excerpt or
  lesson score, audio into `/audio` or the media panel.

### Deep links and universal links

**Status (9 December 2026, branch `claude/app-review-ugc`):** the Apple file and its rewrite are in
`firebase.json` (`apps/web/public/app-links/apple-app-site-association.json`), and `native/shell.ts` sends
`appUrlOpen` and `getLaunchUrl()` links to React Router. The Associated Domains entitlement is Bryan's (A22).
Android's `assetlinks.json` waits for the Play signing key.

- **Hosting.**
  - Serve `/.well-known/apple-app-site-association` (`TEAMID.com.practicelabmusic.app`) and
    `/.well-known/assetlinks.json` (the Play signing key's SHA-256) from practicelabmusic.com
    ([Capacitor deep links](https://capacitorjs.com/docs/guides/deep-links)).
  - **Gotcha in this repo:** `firebase.json` ignores `**/.*` (line 11), so a `public/.well-known/` folder
    is **never deployed**. Use **rewrites** (not redirects: Apple doesn't follow them) from each
    `/.well-known/...` path to non-dot files such as `/app-links/apple-app-site-association.json`, with
    `Content-Type: application/json` headers. The existing `/.well-known/security.txt` _redirect_ (line 24)
    shows the pattern to avoid for these two.
  - Apple's CDN caches the file for up to a week, so publish it before the first TestFlight build.
  - `www` redirects to the apex in `infra/www-redirect`, and universal links don't follow redirects, so list
    only `practicelabmusic.com`.
  - Firebase Dynamic Links shut down on 25 August 2025 and aren't an option
    ([FAQ](https://firebase.google.com/support/dynamic-links-faq)).
- **Paths:**
  - main: `/practice/*`, `/templates/*`, `/community/*`, `/t/*`, `/shared/*`, `/routines/*`;
  - beta pages, which open even when the beta is off: `/live/*`, `/lessons/*`, `/calendar`.

  Exclude `/admin`, `/settings`, `/new`, `/*/edit` and `/feedback`. Those open in Safari.

- **In the app:** `App.addListener("appUrlOpen", ({ url }) => navigate(new URL(url).pathname + search + hash))`,
  plus `App.getLaunchUrl()` on cold start. Never load the URL into the web view
  ([routing](#routing)).
- **Home-screen shortcuts use the same path** (M13, 12 December). Metronome (`/practice/online-metronome`)
  and Tuner (`/practice/chromatic-tuner`) are fixed in `Info.plist`, each with its page in the item's
  `UIApplicationShortcutItemUserInfo` → `path`. The last tool opened is the one dynamic item:
  `rememberOpened` (`services/tools/recent.ts`) tells `native/shortcuts.ts`, which calls the `HomeShortcuts`
  plugin's `setLastTool({ path, title })`; Metronome and Tuner never take its place. `SceneDelegate.swift`
  gets the chosen item, from the scene's connection options on a cold start and from
  `windowScene(_:performActionFor:)` while the app runs, and `HomeShortcuts.open` hands
  `https://practicelabmusic.com<path>` to `SceneDelegateProxy.shared.handle(userActivity:)`. Capacitor keeps
  it as the launch URL and sends `appUrlOpen` once the page is there, so `getLaunchUrl()` and `appUrlOpen`
  both arrive on a cold start; the second finds the page already open and does nothing. Capacitor keeps the
  launch URL set while the app runs, so after a reload of the page (the update banner's Reload, the version
  gate) `getLaunchUrl()` gives it again. `native/shell.ts` notes each link it follows in `sessionStorage`
  (kept across a reload, not a relaunch) and doesn't follow the same launch link twice; a new `appUrlOpen`
  still opens its page. Signing out or deleting the account clears the last-tool item
  (`clearLastTool`, called from `services/sign-in/firebase-auth.ts`), so a private tool's name doesn't stay behind.
  Paths are checked on both sides: only a tool's own page is sent, and Swift takes only an in-app path on
  the website's host.
- **Website to app:**
  - Safari's Smart App Banner (`<meta name="apple-itunes-app">`) on public pages, _not_ in the native
    `index.html`;
  - "Get the app" on practice pages after a finished routine.

## Offline and caching

**Built (9 December 2026, option 2):** see [mobile offline](mobile-offline.md) for what is cached, where, how big and how it updates.

| What                                                           | Offline in v1                        | How                                                                                 |
| -------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------- |
| App shell, pages, styles                                       | Yes                                  | Bundled                                                                             |
| Templates                                                      | Yes, **if the sandbox is available** | Template HTML is in the bundle; the sandbox runner and sounds are the question      |
| The person's tools, routines, library                          | Yes, once loaded                     | Firestore `persistentLocalCache` (`services/firebase.ts:55-58`) and guest IndexedDB |
| Takes, recordings                                              | Yes                                  | IndexedDB on the device                                                             |
| Community browsing, publishing, sign-in, live lessons, YouTube | No                                   | Each page says "Needs a connection"                                                 |

**The sandbox offline.** The runner (`run.html`, SDK chunks, AudioWorklets) and the sample library
(`apps/sandbox/public/sounds/`) come from `practice-lab-sandbox.pages.dev`. Options:

1. **Remote only (simplest).** Tools need a network. That fails the offline promise and invites a 4.2
   rejection: reviewers test in Airplane Mode.
2. **Bundled sandbox on a second origin (recommended for v1).** Ship the sandbox's built `dist-prod` in the
   app and serve it from a **different origin than the app**, so the opaque-origin and `frame-ancestors`
   model still holds:
   - **iOS:** a second `WKURLSchemeHandler` (for example `plsandbox://run/...`) that returns the files with
     the same CSP and `Permissions-Policy` headers `headers.mjs` produces. The build writes them to a JSON
     map the handler reads.
   - **Android:** a `WebViewClient.shouldInterceptRequest` for `https://practice-lab-sandbox.pages.dev/*`.
     It serves the bundled copy (with headers) when offline, or always, which keeps the same URL and needs
     no allowlist change.
   - **Online:** use the remote sandbox, which is newer. **Offline:** use the bundled one.
   - Player pages (`youtube.html`, `tiktok.html`, …) always load remotely: YouTube needs a real `https`
     referrer, and they're online-only anyway.
3. **Always bundled.** The most predictable, but a sandbox or SDK fix then needs an app release, and a new
   Community tool using a newer SDK feature may fail on an old app ([below](#old-app-versions-in-the-wild)).

**Spike** option 2. If a custom scheme can't carry the CSP headers on iOS, a `<meta>` CSP in the bundled
`run.html` covers everything except `frame-ancestors`. The host-origin pinning in `run.ts` already enforces
"only the app may talk to it".

**The sounds** are about the size of the MP3 library under `sounds/ms-basic/` (check the total before
bundling). If the app gets too large, bundle the samples the templates use and let the synth stand-ins
(`STAND_IN` in `sound.ts`) cover the rest offline.

## Old app versions in the wild

A website deploy reaches everyone at once. An app update reaches people over weeks. With a remote sandbox
and a shared Worker and Firestore:

- **1.0 (29) can never be told to update.** It was submitted before the version check existed, so it
  doesn't read `app-versions.json`. Everything below must stay compatible with it until Bryan decides it is
  old enough to drop, judged by how few people still run it, since the file can't block it.
- **Protocol.** Host-to-sandbox messages (`packages/protocol/src/messages.ts`) must stay
  backward-compatible with 1.0 (29) and with the oldest later app `app-versions.json` still allows. New request methods are fine.
  Changing or removing one, or tightening a schema the old host sends, isn't.
  `packages/protocol/src/app-1.0.test.ts` is the main guard for 1.0 (29). It replays what that app sends
  (one message of every kind and every input event, written from the host code and schemas it was built from,
  `main` `eaed28b4`; not captured from a phone) and checks that the
  sandbox still sends every message 1.0 waits for. Anything new the sandbox sends must be listed there with
  why a 1.0 app can do without it.
- **SDK.** A Community tool written against a newer SDK feature runs in whatever sandbox the app loads. With
  the remote-first sandbox (option 2) that's the newest one online. Offline, the bundled one may be older,
  and the tool shows the sandbox's normal error ("lab.x is not a function"). Acceptable. Consider bumping
  `sdkVersion` for real breaks, as the manifest intends.
- **Worker and Firestore rules.** Same rule: additive changes only, or raise `minimum` first.
- **Before a deploy:** stay compatible with 1.0 (29) until Bryan decides it is old enough to drop. For
  later apps, a deploy that breaks an old version needs the store update live **and** `minimum` raised in
  `app-versions.json` first, in that order. (Proposed on 11 December as a working rule for
  [rules.md](../../rules.md#deploying); Bryan hasn't decided yet, so for now it is guidance here.)

## Distribution

### Accounts

|                   | Individual                                                                                                                                                                                                                      | Organization (LLC or other entity)                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apple ($99/yr)    | Seller shown as Bryan's legal name                                                                                                                                                                                              | Entity's legal name; needs a free **D-U-N-S** number ([Apple](https://developer.apple.com/help/account/membership/D-U-N-S/)), which can take up to ~30 days |
| Google ($25 once) | **Closed test, 12 testers for 14 days in a row** before production ([Play](https://support.google.com/googleplay/android-developer/answer/14151465)); from 1 March 2027 an individual trader's **address and phone are public** | Closed-test rule doesn't apply (it's for personal accounts); D-U-N-S needed                                                                                 |
| EU                | Trader details shown to EU users (Apple)                                                                                                                                                                                        | Business address instead of home                                                                                                                            |

**Decided 6 December 2026: individual accounts.** Open them now and start recruiting the 12+ testers
immediately: that clock is the longest wait in the plan. Before 1 February 2027, declare trader status in
the Play Console with a contact address that isn't home if Google accepts one. Moving to an organization
later is possible on both stores (Apple converts through support; Google transfers apps between accounts).

### Identity

- **Bundle ID / package:** `com.practicelabmusic.app` (permanent; choose once).
- **Name:** "Practice Lab Music". App Store names are unique, so check availability and trademarks first.
- **Platforms:**
  - iPhone and iPad (lay out for iPad; sheet music readers use it);
  - untick "Mac (Designed for iPad)" in v1;
  - Android phones and tablets; no Wear, TV or Chromebook targeting in v1.

### Signing

- **iOS:** automatic signing in Xcode on Bryan's Mac for development. For release and CI, an **App Store
  Connect API key** (`.p8`) plus **fastlane match**, which keeps certificates and profiles encrypted in a
  private git repo, or Xcode Cloud's managed signing. The key and match passphrase live in Bryan's password
  manager and CI secrets, never in this repo.
- **Android:** **Play App Signing** (Google holds the app key). Bryan keeps the **upload key** keystore in
  the password manager plus one offline backup. A lost upload key can be reset through Play support; a lost
  app key couldn't, which is why Play holds it. Register the SHA-256 of both in Firebase (App Check, Google
  sign-in) and in `assetlinks.json`.

### Builds and CI

There's no CI in this repo today (no `.github/`), and deploys run on the Mac (`scripts/deploy.mjs`).

| Option                                     | Cost                                                                                                                                             | Fit                                                                                                                                                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Local + fastlane** (recommended start)   | Free                                                                                                                                             | `scripts/deploy.mjs ios` / `android` run `build-prod.mjs native` → `cap sync` → `fastlane beta` (TestFlight) / `fastlane internal` (Play internal track). Same "deploy from a clean worktree of a pushed commit" rule as the website |
| **Xcode Cloud** (iOS)                      | 25 compute hours a month included with the membership ([Apple](https://developer.apple.com/xcode-cloud/))                                        | Easy TestFlight from `main`; Android still needs something else                                                                                                                                                                      |
| **GitHub Actions**                         | macOS $0.062/min (~10× Linux) on private repos; Linux $0.006/min ([GitHub](https://docs.github.com/en/billing/reference/actions-runner-pricing)) | A 15-minute iOS build is about $1; Android on Linux is pennies                                                                                                                                                                       |
| **Codemagic**                              | Free for individuals, 500 macOS minutes/month ([pricing](https://docs.codemagic.io/billing/pricing/))                                            | Both platforms; another account to manage                                                                                                                                                                                            |
| **Ionic Appflow**                          | **Don't.** No new apps since 1 October 2026; ends 31 December 2027 ([Ionic](https://ionic.zendesk.com/hc/en-us/articles/29907381079831))         | —                                                                                                                                                                                                                                    |
| **Live updates** (Capawesome Cloud, Capgo) | From ~$9/month                                                                                                                                   | Skip for v1. Updating JS outside review is allowed only if the app's purpose doesn't change, and it makes "what did review see?" harder to answer                                                                                    |

### TestFlight and Play testing

- **TestFlight.**
  - Internal testers: up to 100 people on the team, with no review.
  - External testers: up to 10,000, after a short Beta App Review of the first build.
  - Builds expire after 90 days.
- **Play.**
  - The internal track serves up to 100 testers with no review, which is good for the first builds.
  - Then the **closed track with 12+ testers for 14 continuous days** (personal accounts).
  - Production review then usually takes up to a week.
- **Tester list:** students, teachers and friends of the project. Each needs a Google account added to the
  test, and they must stay opted in for all 14 days.

### Store forms

**Apple App Privacy (nutrition labels).** Per [Apple](https://developer.apple.com/app-store/app-privacy-details/),
for v1 as scoped (no AI, no ads, no tracking):

| Data                                                                                                     | Collected?                                                                                                                                                                         | Linked to the person | Purpose                     |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | --------------------------- |
| Name, email (Contact Info)                                                                               | Yes, when signed in (Google/Apple)                                                                                                                                                 | Yes                  | App functionality (account) |
| User ID (Identifiers)                                                                                    | Yes (Firebase uid)                                                                                                                                                                 | Yes                  | App functionality           |
| User content: the person's tools, routines, lessons, calendar, ratings, reports, live-lesson transcripts | Yes (Firestore)                                                                                                                                                                    | Yes                  | App functionality           |
| Audio data                                                                                               | **Not collected**: microphone audio is processed on the device; takes and recordings stay in IndexedDB; live-lesson audio and video go peer-to-peer, not to Practice Lab's servers | —                    | —                           |
| Feedback text                                                                                            | Yes, if sent (Formspree/GitHub)                                                                                                                                                    | Yes if signed in     | App functionality / support |
| Usage data, diagnostics                                                                                  | **None in v1** if analytics stays off in the app (GA only loads on the live web host, `services/firebase.ts:76-100`). If added: Product interaction, Not linked                    | —                    | Analytics                   |
| Purchases, financial                                                                                     | None (nothing sold)                                                                                                                                                                | —                    | —                           |
| Tracking                                                                                                 | **No** → no App Tracking Transparency prompt                                                                                                                                       | —                    | —                           |

- **Privacy manifest.** A `PrivacyInfo.xcprivacy` declares the required-reason APIs used (UserDefaults,
  file timestamps; Capacitor and the plugins ship their own manifests). Check the built app's aggregated
  report in Xcode before upload ([docs](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files)).
- **Google Play Data safety** has the same content in Google's categories: personal info (name, email),
  app activity (user content), no data shared with third parties, data encrypted in transit, deletion
  available.
- **Account deletion:** Google needs it **in the app and on a public web page**. Settings › Delete account
  exists. Add a public `/delete-account` page that explains the steps and links to Settings (sign-in
  required to delete).
- **Privacy policy update** (`/privacy`): name Apple (Sign in with Apple) and the app's local storage.
- **Encryption export.** Set `ITSAppUsesNonExemptEncryption = false`; the app uses only HTTPS.

### Age rating

- **Apple** now has 4+, 9+, **13+**, **16+** and 18+. New descriptors are required for all apps by
  12 January 2027 ([Apple](https://developer.apple.com/news/upcoming-requirements/?id=07242025a)).
- **Google** uses the IARC questionnaire.
- **v1's answers:**
  - user-generated content: yes (Community tools, ratings);
  - unrestricted web access: no (external links open in the system browser);
  - messaging or chat: Live lessons is video between users.

  Expect **13+**, with Live lessons turned on only for people whose declared age is 18+ (or 16+). Tools are
  labelled by age (4.7.5).

- **State laws.** Texas SB 2420 is in force: the stores share an age range, and developers must use it.
  Apple serves it through the Declared Age Range API and Google through Play Age Signals. This is the same
  signal the 4.7.5 gate uses ([research notes](../../archive/plans/phone-apps/mobile-app-research.md#age-ratings-and-state-laws)).
- **Not the Kids Category.**

### Review notes (2.3.1), drafted at submission

- **What the app is:** practice tools that run in a sandbox; tools are single-page HTML exercises using a
  fixed SDK.
- **4.7 compliance:** the index, report, block, age labels, no native APIs, and per-tool microphone
  consent.
- **What isn't in the app:** no code generation, and no purchases.
- **Beta features:** each one, where its switch is, and that the demo account has them on.
- **Demo account:** a staff Google or Apple account. Apple also accepts a test account with email
  sign-in, which Firebase can enable just for review; decide in phase 5.

## What's left

The phases that built the app (the spike, website groundwork, v1, TestFlight) are in [the archive](../../archive/plans/phone-apps/capacitor-phases.md). Don't start them again.

- **Submit the iPhone app** ([A24](../../human-tasks.md#a24)). Listing text is in [app-store-listing.md](app-store-listing.md). The real-phone checks are in [app-review-risks.md](app-review-risks.md).
- **Android** has a project and has not been released. Sign-in there is not built (it needs Credential Manager; the iOS client can't be used). Play's 12-tester, 14-day closed test applies to a personal account ([F6](../../human-tasks.md#f6)).
- **Launch, after approval:** a Smart App Banner and "Get the app" on the website, and the old-app-versions rule in the handoff. Not started.
- **Later, only if people ask:** MIDI on Android, Calendar reminders for planned sessions, a ratings prompt, store purchases, a native lock-screen metronome, a home-screen widget.

## Costs

| Item                                                                              | Cost                                                                         | When                       |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------- |
| Capacitor, official plugins, Capawesome Firebase plugins, file picker, keep-awake | Free (MIT/open source)                                                       | —                          |
| Xcode, Android Studio, fastlane, Maestro                                          | Free                                                                         | Phase 0                    |
| Apple Developer Program                                                           | **$99/year**                                                                 | Phase 0                    |
| Google Play Console                                                               | **$25 once**                                                                 | Phase 0                    |
| D-U-N-S number                                                                    | Free (allow up to ~30 days)                                                  | Phase 0, organization only |
| LLC / entity                                                                      | State filing fees, yearly report; varies (NJ)                                | Optional                   |
| CI                                                                                | $0 locally; Xcode Cloud 25 h/month included; GitHub macOS ~$1 a build        | Optional                   |
| Live updates (Capawesome Cloud, Capgo)                                            | ~$9+/month                                                                   | Not planned                |
| RevenueCat                                                                        | Free under $2.5K monthly revenue, then 1%                                    | Only if purchases come     |
| Store commission                                                                  | Apple 15% (Small Business Program, apply); Google 10% + 5% Play Billing fee  | Only if purchases come     |
| Test devices                                                                      | Use what exists, or a used iPhone and a mid-range Android (~$150–300 each)   | Phase 0                    |
| AI                                                                                | **$0 from the apps** (no AI in them); review and beta don't spend OpenRouter | —                          |
| TURN relay                                                                        | $0 from the apps (not offered)                                               | —                          |

The [adoption budget](../../features/operations/google-ads.md) (~$50 this month) isn't touched by any of this. The only
required spend is $124 in the first year.

## Risks

| Risk                                                           | Likelihood                                  | Impact                                | Mitigation                                                                                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **4.2 rejection** ("repackaged website")                       | Medium–high now that the AI builder is gone | Weeks                                 | The native feature set (offline, mute switch, keep-awake, MIDI, Files/AirDrop import, reminders, haptics); review notes that list them; a strong first-run on templates |
| 2.5.2 / 4.7 objection to Community tools                       | Medium–low                                  | Days                                  | The 4.7 checklist done before submitting; the fallback ladder                                                                                                           |
| Bridge reachable from a tool frame                             | Real today on iOS (no frame check)          | Security, 4.7.2                       | Patch, spike check 2, a regression test tool kept in `apps/mobile/test-tools/`                                                                                          |
| iOS audio session (mute switch, earpiece routing, Bluetooth)   | Medium                                      | 1-star reviews                        | Spike check 5; the native plugin; calibration on first use                                                                                                              |
| Frozen tool freezes the app (no process isolation)             | Low (reviewed and published tools only)     | App restart                           | Accept; same as iPhone Safari; consider a per-tool CPU budget later                                                                                                     |
| Capacitor 9 is a week old; a plugin lags                       | Medium                                      | Days                                  | Capacitor 8 fallback                                                                                                                                                    |
| Old app versions break after a web/Worker/sandbox deploy       | Medium over time                            | Broken tools for some users           | `app-versions.json` minimum; additive protocol changes; replay tests                                                                                                    |
| Play's 14-day test slips (testers drop out)                    | Medium for a personal account               | Weeks                                 | Recruit 15–20; organization account avoids it                                                                                                                           |
| Sign in with Apple hidden emails create duplicate accounts     | Medium                                      | Confused users                        | "Link another sign-in"; clear sign-in copy                                                                                                                              |
| Firebase API key has referrer restrictions                     | Unknown                                     | Sign-in or Firestore fails in the app | Check in phase 1; separate iOS/Android keys with app restrictions                                                                                                       |
| Universal-link files not deployed (Firebase ignores dot paths) | High if missed                              | Links open the website                | Rewrites, plus a deploy check with `curl -I`                                                                                                                            |
| Epic v. Apple outcome changes link-out rules                   | Certain to change                           | Only matters once something is sold   | v1 sells nothing                                                                                                                                                        |
| Paid OpenRouter key runs out or expires (31 May 2027)          | Certain by date                             | Paid AI stops on the **website**      | Not an app risk, but renew before then                                                                                                                                  |

## Decisions for Bryan

| #   | Decision                                              | Recommendation                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Capacitor** (this plan) vs React Native             | **Capacitor 9, bundled.** Settled by this plan unless you object; the old plan's other open items follow                                                                                                                                                                                                                                                                                |
| 2   | **Individual or organization** developer accounts     | **Decided 6 December: individual.** Seller name is Bryan's legal name; Google shows an individual's address and phone publicly from 1 March 2027 (a P.O. box or virtual address in the Play Console avoids the home address, _verify_ it's accepted); Play needs the 12-tester, 14-day closed test, so recruit testers now. Apple and Google both allow moving to an organization later |
| 3   | **Platforms and order**                               | **Both together.** Google's test runs while Apple reviews. iPhone + iPad; Mac off                                                                                                                                                                                                                                                                                                       |
| 4   | **Which AI-adjacent features count as "AI building"** | **Leave out all AI in v1**: builder, repairs, lesson cleanup, planner, page help, own key. That's simplest for review (no 5.1.2(i) consent screen) and for cost. Revisit lesson cleanup and the planner as beta features in v1.1 if wanted                                                                                                                                              |
| 5   | **Age rating and Live lessons**                       | **13+ app**; Live lessons (beta) available only to people whose declared age is 18+; tools carry age labels                                                                                                                                                                                                                                                                             |
| 6   | **Community in the app**                              | **Browse, run, rate, report, block, add to library; publish on the website only** (the publish check uses AI)                                                                                                                                                                                                                                                                           |
| 7   | **MIDI on iPhone in v1**                              | **Yes, v1**, if the spike shows the rest is on track: the clearest "Safari can't" feature for 4.2. Otherwise v1.1                                                                                                                                                                                                                                                                       |
| 8   | **Offline sandbox**                                   | **Bundled fallback in v1** (option 2), because reviewers test offline                                                                                                                                                                                                                                                                                                                   |
| 9   | **Lock-screen behaviour**                             | **Keep the screen on and pause in the background** in v1; a native metronome later if people ask. Superseded by phone app task M12 (15 December): tools play on with the screen locked, [Background audio](#background-audio-metronome-and-backing-tracks)                                                                                                                                                                                                                                                                                        |
| 10  | **Analytics in the app**                              | **None in v1** (simplest privacy labels); add Firebase Analytics (not linked, no tracking) once there's a reason                                                                                                                                                                                                                                                                        |
| 11  | **App name and bundle ID**                            | "Practice Lab Music", `com.practicelabmusic.app` (permanent)                                                                                                                                                                                                                                                                                                                            |
| 12  | **Purchases**                                         | **None in v1.** If Pro or AI come to the app: RevenueCat on both stores, plus the US link-out while Apple charges nothing                                                                                                                                                                                                                                                               |
| 13  | **Reminder**                                          | A daily practice reminder in v1 (Settings, off by default, asked after the first finished routine)                                                                                                                                                                                                                                                                                      |

**Decided and done since this table was written:** Capacitor, individual accounts, iOS project, native sign-in, TestFlight. The Apple key in Firebase is still [A17](../../human-tasks.md#a17). Submitting the iPhone app is [A24](../../human-tasks.md#a24). Android is not released.

## Sources

Checked 6 December 2026 unless marked.

- **Capacitor:**
  - [support policy](https://capacitorjs.com/docs/main/reference/support-policy) ·
    [Capacitor 9 GA](https://ionic.io/blog/capacitor-9-now-generally-available) ·
    [9.0 update](https://capacitorjs.com/docs/updating/9-0) ·
    [config (`server.url`, schemes)](https://capacitorjs.com/docs/config) ·
    [plugins](https://capacitorjs.com/docs/apis) · [App plugin](https://capacitorjs.com/docs/apis/app) ·
    [deep links](https://capacitorjs.com/docs/guides/deep-links)
  - source on `main` (frame and permission handling):
    [WebViewDelegationHandler.swift](https://github.com/ionic-team/capacitor/blob/main/ios/Sources/Capacitor/WebViewDelegationHandler.swift),
    [CAPBridgeViewController.swift](https://github.com/ionic-team/capacitor/blob/main/ios/Sources/Capacitor/CAPBridgeViewController.swift),
    [JSExport.swift](https://github.com/ionic-team/capacitor/blob/main/ios/Sources/Capacitor/JSExport.swift),
    [BridgeWebChromeClient.java](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java),
    [MessageHandler.java](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/MessageHandler.java),
    [WebViewLocalServer.java](https://github.com/ionic-team/capacitor/blob/main/android/capacitor/src/main/java/com/getcapacitor/WebViewLocalServer.java)
- **Plugins:**
  [Firebase Authentication](https://capawesome.io/plugins/firebase/authentication/) ·
  [Firebase App Check](https://capawesome.io/plugins/firebase/app-check/) ·
  [file picker](https://unpkg.com/@capawesome/capacitor-file-picker@8.0.3/README.md) ·
  [keep-awake](https://cdn.jsdelivr.net/npm/@capacitor-community/keep-awake@8.0.0/README.md) ·
  [Capgo on background audio](https://capgo.app/blog/how-to-play-audio-in-the-background-in-capacitor/)
- **Appflow:**
  [Ionic sunset notice](https://ionic.zendesk.com/hc/en-us/articles/29907381079831) ·
  [Capawesome partnership](https://capawesome.io/blog/announcing-partnership-with-ionic/)
- **WebKit / web platform:**
  [WWDC21 media capture in WKWebView](https://developer.apple.com/videos/play/wwdc2021/10032/) ·
  [WKMediaCaptureType](https://developer.apple.com/documentation/webkit/wkmediacapturetype) ·
  [isElementFullscreenEnabled](https://developer.apple.com/documentation/webkit/wkpreferences/iselementfullscreenenabled) ·
  [Safari 14.1 features](https://webkit.org/blog/11648/new-webkit-features-in-safari-14-1/) ·
  [MediaRecorder in WebKit](https://webkit.org/blog/11353/mediarecorder-api/) ·
  [AudioSession (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/AudioSession) ·
  [service workers in WKWebView](https://developer.apple.com/forums/thread/773539) ·
  [WebKit 227531](https://bugs.webkit.org/show_bug.cgi?id=227531) ·
  [background audio forum](https://developer.apple.com/forums/thread/713084)
- **Sign-in:**
  [Google: OAuth in embedded web views](https://developers.googleblog.com/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/) ·
  [Firebase JS Auth reference](https://firebase.google.com/docs/reference/js/auth) ·
  [App Check with a custom backend](https://firebase.google.com/docs/app-check/custom-resource-backend)
- **Apple:**
  [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (2.3.1, 2.5.2, 3.1.1,
  3.1.3, 4.2, 4.7, 4.8, 5.1.1) · [Mini Apps Partner Program](https://developer.apple.com/programs/mini-apps-partner/) ·
  [Small Business Program](https://developer.apple.com/app-store/small-business-program/) ·
  [App privacy details](https://developer.apple.com/app-store/app-privacy-details/) ·
  [privacy manifests](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files) ·
  [age-rating requirements](https://developer.apple.com/news/upcoming-requirements/?id=07242025a) ·
  [enrolment](https://developer.apple.com/programs/enroll/) ·
  [D-U-N-S](https://developer.apple.com/help/account/membership/D-U-N-S/) ·
  [EU link-out terms](https://developer.apple.com/support/apps-in-the-eu/) ·
  [Schedule 2 (tax)](https://developer.apple.com/support/downloads/terms/schedules/Schedule-2-and-3-English.pdf) ·
  [Xcode Cloud](https://developer.apple.com/xcode-cloud/)
- **Epic v. Apple:**
  [Ninth Circuit, 11 Dec 2025](https://cases.justia.com/federal/appellate-courts/ca9/25-2935/25-2935-2025-12-11.pdf) ·
  [Supreme Court No. 25-1311, Apple's stay application (Aug 2026)](https://www.supremecourt.gov/DocketPDF/25/25-1311/418814/20260812134307741_2026-08-12%20SCOTUS%20-%20Application%20for%20Stay%20of%20District%20Court%20Proceedings%20w%20Apps.pdf)
- **Google Play:**
  [Payments](https://support.google.com/googleplay/android-developer/answer/9858738) ·
  [US external links program and fees](https://support.google.com/googleplay/android-developer/answer/16470497) ·
  [June 2026 fee model](https://android-developers.googleblog.com/2026/06/play-expanded-billing.html) ·
  [testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465) ·
  [target API](https://support.google.com/googleplay/android-developer/answer/11926878) ·
  [developer verification](https://developer.android.com/developer-verification) ·
  [registration fee](https://support.google.com/googleplay/android-developer/answer/13628312) ·
  [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) ·
  [content rating](https://support.google.com/googleplay/android-developer/answer/9898843) ·
  [device and network abuse](https://support.google.com/googleplay/android-developer/answer/9888379) ·
  [UGC](https://support.google.com/googleplay/android-developer/answer/9876937) ·
  [tax](https://support.google.com/googleplay/android-developer/answer/138000)
- **Links:**
  [Firebase Dynamic Links FAQ](https://firebase.google.com/support/dynamic-links-faq) ·
  [App Links / Universal Links on Firebase Hosting](https://firebase.google.com/support/guides/app-links-universal-links)
- **Payments services:**
  [RevenueCat pricing](https://www.revenuecat.com/pricing/) ·
  [Stripe: digital goods in iOS apps](https://docs.stripe.com/mobile/digital-goods/checkout) ·
  [Stripe Managed Payments](https://docs.stripe.com/payments/managed-payments/set-up-mobile)
- **CI:**
  [GitHub Actions pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing) ·
  [Codemagic pricing](https://docs.codemagic.io/billing/pricing/)
- **Not confirmed (check in the spike or before acting):**
  - Capacitor 9 support in keep-awake and the file picker;
  - whether `navigator.audioSession` covers a cross-origin iframe in WKWebView;
  - iPhone element full screen in current iOS;
  - Speech recognition in WKWebView;
  - Web MIDI in Android WebView;
  - Google's US link fee table;
  - whether the district court has set Apple's link-out fee.
