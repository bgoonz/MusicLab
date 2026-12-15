# Professional phone app plan (11 December 2026)

Status: **wave 1 in progress** (11 December). Bryan answered the [four decisions](#decisions-for-bryan)
([E24](../human-tasks.md#e24)) on 11 December: a build 30 or later (29 went out with the Terms sentence) if M1 and
M2 are ready by 15 December, headphones pulled out keep playing, the text size followed with a cap, unit checks
on every push. **M2 is merged and in TestFlight 1.0 (30)**; M1, M3 and M4 are with another session
([status](#status-11-december)). Each task goes to an
**Opus 5.5** session (Bryan, 11 December), one at a time, and the session that wrote this plan reviews the
committed diff before it merges.

Bryan asked what could be taken up "in terms of professionalization", with the phone app first: "a
professional product as far as Capacitor allows", and the website still in view. This plan is the phone
app's half of the [professional tool plan](professional-tool.md). That plan decides what the tools must do
(the bar, the daily five, the frame wave); the app gets all of it for free, because the app is the website's
own bundle. This plan covers only what is different on a phone: the shell around the pages, what iOS does to
a running practice, and the things only an app can do.

Checked against `main` at `75311b9b`. Facts come from two read-only inventories by Sonnet subagents (one
of the repository and website, one of the phone app, 20 points each with file references); the claims this
plan leans on were read again by hand. Nothing was run on a phone or in the Simulator, so every item that
says "check on the phone first" is a guess until someone does.

## The short version

The app is in better shape than its age suggests. Safe areas, the tab bar, swipe-back, native sign-in, the
share sheet, universal links, offline templates, account deletion and the privacy manifest are all there and
tested. What still reads as "a website in a wrapper" is a short list, and it falls in three groups:

1. **Two things must be inside the first public build, because they can't be added to it afterwards.**
   - **A version check.** A website deploy reaches everyone at once; an app stays on phones for months.
     [The design](capacitor-app.md#the-reload-banner-becomes-a-version-check) for telling an old app to
     update exists and was never built. Build 28 has no such check. If 1.0 goes out as build 28, a 1.0 phone
     can never be told anything, so every later change to the sandbox messages, the Worker and the Firestore
     rules must stay compatible with 1.0 for as long as anyone has it installed.
   - **The screen staying on.** The app supports iOS 16 and later, and keeps the screen awake with a web
     feature that only works in a web view from iOS 18.4. On an older iPhone the screen dims and locks in
     the middle of a metronome or a long tuning, and iOS then stops the sound. For a practice tool that is
     the one fault a musician will not forgive. A few lines of Swift fix it.
2. **A handful of habits every iPhone app has, and this one lacks:** tapping the lit tab does nothing, a
   tool starts as a blank white box, the phone's text-size setting is ignored while pinch-zoom is off, a
   phone call or pulled-out headphones are not handled on purpose, only the tab bar gives a tap you can
   feel, and nothing shows which version you are running.
3. **Nothing tests the app's own build.** The app-only layout (tab bar, safe areas, no AI) was checked by
   hand once. Every later change to the website can break it unseen until Bryan opens TestFlight.

The website and repository need much less: the first inventory found the trust pages, security headers,
error boundary, doc links, types and lint in order. Five small items are [listed at the end](#the-website-and-the-repository).

The order is: **wave 1** (the two things for the first build, the version line, and the app-build test),
**wave 2** (the habits, as 1.0.1), **wave 3** (what only an app can do, after App Review has approved the
app). Android stays where it is until the iPhone app is approved.

## What is already right (don't redo it)

| Area                | Today                                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Screen edges        | `viewport-fit=cover`, safe-area padding, sticky top bar, fixed blurred tab bar (`global.css`, `TabBar.module.css`).                           |
| Going back          | Edge swipe on iOS (`CapacitorView.swift`); Android's back button closes a dialog, goes back, then leaves (`native/shell.ts`).                 |
| Not a web page      | No tap highlight, no text selection on the app's own controls, no long-press link preview, no pinch or double-tap zoom, no keyboard form bar. |
| Status bar          | Follows the app's light or dark theme (`shell.ts`).                                                                                           |
| Launch              | Splash in light and dark, hidden when the first page has drawn.                                                                               |
| Sign-in and account | Apple and Google, native; delete account, terms, privacy and feedback in Settings.                                                            |
| Files and links     | Share sheet for downloads; universal links open the right page; video links open the YouTube app.                                             |
| Offline             | Templates and saved tools run from the copy of the sandbox in the app; an offline note; pages that need a connection say so.                  |
| Sound               | The audio session plays with the mute switch on, switches for the microphone, and is re-applied after an interruption or a route change.      |
| Store rules         | Privacy manifest, usage strings, no background modes, tool frames kept away from native code.                                                 |

## The bar for the app

These join [the bar](professional-tool.md#the-bar) as its phone rows. Targets are proposals.

| Measure                    | Proposed target                                                                                                                           | How it is measured                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| It never sleeps on you     | With a tool sounding or listening, the screen stays on for 10 minutes on iOS 16, 17 and 18.                                               | Simulator on the oldest and newest iOS; Bryan's phone |
| An old app can be reached  | An app below the stated minimum shows the update screen within one foreground; offline it shows nothing and practice works.               | App-build test                                        |
| It survives the phone      | A call, Siri or an alarm leaves the tool visibly stopped, with one press to resume; unplugged headphones leave it playing on the speaker. No stuck sound or dead Play. | Bryan's phone, from a script                          |
| It reads at your text size | At the three largest iOS text sizes, every app page is usable: no clipped label, no control off screen.                                   | App-build test at scaled sizes; one look on the phone |
| It behaves like an app     | The checklist in [wave 2](#wave-2-the-habits-of-an-iphone-app-101) passes.                                                                | App-build test where countable; Bryan's phone         |
| The app's build is tested  | The app-build test runs with the browser tests and fails when the tab bar, the safe-area layout or the "no AI in the app" rule breaks.    | The test itself                                       |
| We know which build        | Settings shows version and build; a feedback message carries them.                                                                        | e2e                                                   |

## The work

Effort: S is a day or two, M about a week. Every task is for **Opus 5.5**; the plan's author reviews the
committed diff (`git diff main...<branch>`) before it merges, as the [deploy rule](../rules.md#deploying)
says. Each task is its own branch in its own worktree, one session at a time
([stagger rule](../rules.md#the-shared-checkout-and-worktrees)). Swift changes only reach people in a new
TestFlight build, which the release checkout makes; the web half of each task ships with the next website
deploy and does nothing there.

Rules for every task:

- **The website must not change.** App-only code sits behind `IS_NATIVE` or `html.native-app`, and native
  plugins are imported only from files the website never loads (as `native/app-settings.ts` does).
- **A tool frame never reaches native code** (`MainFrameGuard`, App Review 4.7.2). Anything a tool needs
  from the phone goes through the app's page and a request in `packages/protocol`, and old apps must keep
  working with the live sandbox ([old app versions](capacitor-app.md#old-app-versions-in-the-wild)).
- **Tests make no sound**, the Simulator included. It plays through the Mac's speakers, so find a way to
  silence it before the first run (the Mac's output volume at 0 for the run and restored after, or a test
  build with sound off) and write it in the handoff's testing gotchas.
- **Every new Swift file gets its checks in `apps/mobile/ios-project.test.ts`**, since the project has no
  Swift test target.
- **Don't commit `CapApp-SPM/Package.swift`** as `cap sync` rewrites it (handoff gotcha).

### Wave 1: in the first public build

Bryan chose a build with M1 and M2 if they are merged and checked on his phone by 15 December
([decision 1](#decisions-for-bryan)), so M1 and M2 go first. Build 29 went to TestFlight on 11 December with the
Terms sentence only, so that build is 30 or later. If they miss the date, 29 is submitted, the same four tasks
become 1.0.1 and M1's note about 1.0 applies.

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Done when                                                                                                                                                       | Effort |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| M1  | **The version check**, as [designed](capacitor-app.md#the-reload-banner-becomes-a-version-check): `app-versions.json` on Hosting (`minimum` and `latest` for iOS and Android), fetched at start and on return to the foreground. Below `minimum`: a full-screen "Update Practice Lab" with the store link. Below `latest`: a note that can be dismissed and stays dismissed for that version. Offline, a bad file or a slow answer: nothing. The first file says 1.0 for both, so nobody sees anything. Add the [old-versions rule](capacitor-app.md#old-app-versions-in-the-wild) to [rules.md](../rules.md#deploying), and a protocol test that replays the messages a 1.0 app sends. | Unit tests for the comparison and each failure; the app-build test (M4) shows both screens from a stubbed file; the file is live and the app ignores it at 1.0. | S      |
| M2  | **Keep the screen on, natively.** A small plugin sets `UIApplication.shared.isIdleTimerDisabled`; `createScreenAwake` uses it in the app (and still uses the web feature on the website). It turns off when the tool stops, when the page is left, and when the app goes to the background.                                                                                                                                                                                                                                                                                                                                                                                             | On an iOS 16 or 17 Simulator a sounding tool keeps the screen on past the auto-lock time and lets it sleep after Stop. Bryan's phone confirms once.             | S      |
| M3  | **Version and build in Settings**, in the app only ("Practice Lab Music 1.0 (30)"), and sent with a feedback message from the app, so a report says which build it came from.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | e2e in the app-build test; the feedback record has the field.                                                                                                   | S      |
| M4  | **A test of the app's own build.** A Playwright project that builds with the app's target, serves it, and opens it in WebKit at phone size with touch: the tab bar is the navigation and lights the right tab, the body keeps clear of the bars, no AI entry point is reachable, the offline note shows, a template plays. Native plugins are stubbed by a small fake `Capacitor` object, so M1 to M3 and every wave 2 task can be tested here. It runs with the browser tests, muted.                                                                                                                                                                                                  | The test fails when the tab bar is removed, when a page slides under it, or when a link to the builder appears.                                                 | S–M    |

<a id="status-11-december"></a>

**Status, 11 December.**

- **M2 is merged** (`66833e2c`) and in **TestFlight 1.0 (30)** (`b89f01d1`). `ScreenAwakePlugin.swift` sets
  `isIdleTimerDisabled`; `sandbox/wake-lock.ts` uses it in the app (every holder on the page shares one switch,
  off while the page is hidden), the website keeps the web API, and going to the background turns it off
  natively too. Checked: unit tests, the full suites, and in the Simulator (iOS 27.2) the plugin answers the
  app's page. Not checked: the screen actually staying on. The Simulator never auto-locks and this Mac has no
  iOS 16 or 17 runtime, so that is Bryan's phone check in [A24](../human-tasks.md#a24).
- **M1, M3 and M4** are being built by another session's agent (branch `worktree-agent-a68165fcb67c387d8`),
  which started them from the plan branch at the same time as this session. A second M1 written here was
  dropped in favour of that one (`claude/phone-m1-version-check`, kept until Bryan says so).

### Wave 2: the habits of an iPhone app (1.0.1)

Ordered by what a musician would notice first. M5 to M8 need no decision.

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Done when                                                                                               | Effort        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------- |
| M5  | **The lit tab does something.** Tapping the tab you are in goes back to that tab's first page; tapping it there scrolls to the top. **Built 12 December** on `worktree-agent-a312b9f049856e83a`, waiting for review (`tabTap` in `app/TabBar.tsx`). **Per-tab pages dropped:** the app has one history, which the back swipe and the ← button follow, so a page a tab remembered would go "back" into the other tab, not up to the tab's first page as in iPhone apps; and the page would start again (a tool restarts), since only its address could be kept. Doing it properly needs a history per tab, a second navigation stack. | App-build test. | S |
| M6  | **A tool never starts as a white box.** While the sandbox starts, the tool area shows the tool's title and a quiet placeholder in the page's colours, in both themes. This is the website's gain too ([left for later](app-review-risks.md#left-for-later)). Lazy pages get the same treatment in place of an empty screen. **Built 12 December** on `worktree-agent-a312b9f049856e83a`, waiting for review. The tool's placeholder (`tool-starting.ts`, `ToolFrame.tsx`) covers the frame, the same size, until the sandbox's existing `loaded` message. There is no new message, so old apps are unaffected. It is still (no shimmer) and fades out over 0.2 s, or at once with reduced motion. Lazy pages: `app/PagePlaceholder.tsx` replaces the "Loading page…" line. It shows only when the app or site opens on a page whose code takes over 4 seconds. Moving between pages keeps the old page until the new one's code is here (React Router's transitions), so there was no empty screen there. Headless Chromium and WebKit never painted the waiting frame white, even with the placeholder made see-through. The white box Bryan saw may be the light theme's empty white tool area, or something only a real iPhone does. That needs one look on the phone.                                                                                                                                                                                                                                                                                            | No blank frame in a slowed-network run, on the website and in the app.                                  | S             |
| M7  | **The phone interrupts, and the app copes.** Decide each case on purpose and show it: a phone call, Siri or an alarm stops the tool and says "Stopped by a call" (or similar) with Play ready; headphones or Bluetooth going away leaves the sound playing, moved to the phone's speaker, with nothing stuck or doubled (Bryan, 11 December: [decision 2](#decisions-for-bryan)); coming back from the background leaves no stuck sound and no dead Play. `AudioSessionPlugin.swift` already hears these events; it needs to tell the page, and the page needs a way to stop the running tool (find the existing stop path before adding a message). **Built 12 December** on `worktree-agent-a312b9f049856e83a`, waiting for review. The page stops every part through its own Stop. The tool needed one new input event, `interrupted`: there was no host-to-tool stop, and old sandboxes drop it. Headphones gone: Web Audio plays on by itself, and the app plays on a media player or video that WebKit paused. Background and back: unchanged. How it works: [capacitor-app.md](capacitor-app.md#the-ios-audio-session-mute-switch-speaker-latency). Bryan's ten-minute check: [iphone-interruptions-check.md](iphone-interruptions-check.md) ([C12](../human-tasks.md#c12)). Ships as app and sandbox together, plus a TestFlight build for the Swift. | A script Bryan runs on his phone in ten minutes passes; the web half has unit tests.                    | M             |
| M8  | **Your text size.** Zoom is off in the app, so the phone's text-size setting is the only help a low-vision player has, and the app ignores it today. Tie the app's base size to it (`font: -apple-system-body` on the root, so every `rem` follows), cap how far the tab bar and tool controls grow, and fix what breaks at the three largest sizes. Tools in the sandbox follow in a second step only if the first reads well. **Built 12 December** on `worktree-agent-a312b9f049856e83a`, waiting for review. The app's pages used px, not rem, so the root alone changed little: on iOS the root takes `-apple-system-body` (17px at the default), and the type scale (`--text-*`, titles) is re-based on it, one default point being `1rem / 17`, so the default setting looks exactly as before. Raw px sizes in `global.css` now use the scale (the website's sizes are the same). Caps: page text at most 2 times (from about the second accessibility size), so a phone line still holds a few words; the top bar with Share and ?, the tab bar and the tool's bar at most 1.35 times (the largest standard size), so their buttons stay on one row; titles 1.35 times, being large already. Fixed at the largest sizes: the tab bar's height grows with its label and the page keeps clear of it (`--tab-bar-height`), the skip link no longer peeks out, Community's selects grow with their text, and a tool's name in its bar keeps room for two lines so the tool doesn't jump down when the name wraps. The app-build test reads five pages at 17, 23 and 53 pt (the stand-in for the phone's setting, since a Mac's WebKit answers 13px), and the whole file passes at each size (`APP_TEXT_SIZE=23 npm run test:app`). **Second step, tools:** the sandbox would need the app to pass the phone's size to each tool (an existing message's field, ignored by old sandboxes), the SDK's styles in rem or a scale variable, and the templates' own px sizes moved onto it, template by template, with the same three-size check. **Android:** its web view doesn't know `-apple-system-body`, so these rules don't apply and the app keeps today's sizes from them; whether Android's own text zoom follows the phone's font size, uncapped, is not checked (Capacitor leaves it at the web view's default). Nothing built for it. Bryan's look: [iphone-text-size-check.md](iphone-text-size-check.md) ([C13](../human-tasks.md#c13)).                                                                                                                                                                                        | The app-build test passes at scaled root sizes; Bryan looks once at his own setting and at the largest. | M             |
| M9  | **Taps you can feel**, for the app's own controls only, as [first planned](capacitor-app.md#native-features): switches, a routine step done, a destructive confirm, a failed action. Never on every button. A beat you can feel belongs to the frame wave's pulse ([task 2.1](professional-tool.md#phase-2-finish-and-speed)); when that task is built, its vibration goes through this same path. **Built 12 December** on `worktree-agent-a312b9f049856e83a`, waiting for review. One helper, `feel(kind)` in `apps/web/src/services/haptics.ts`: the app's shell installs the native side (`native/haptics.ts`, `@capacitor/haptics`, already in the app); on the website it does nothing, and a check in `build-prod.mjs` (`scripts/website-bundle.mjs`) stops a website build that carries the plugin. Used in: Settings' switches (a selection tick), the routine player's Done (a success tap; Skip gives none), the confirm dialog's destructive action (a warning tap), any error alert that appears within 3 s of a tap (an error tap, once per action), and the tab bar's light tap, which now goes through it too. Never inside a tool's frame. iOS gives the web view no "reduce haptics" setting; its own System Haptics switch (Settings › Sounds & Haptics) already silences all of these. The frame wave's pulse hooks in at the same helper (noted there).                                                                                                                                                                                                                     | One helper, used in the places listed; nothing fires on the website.                                    | S             |
| M10 | **Small finish**, each checked on the phone first and dropped if it is already fine: the whole page rubber-banding under the fixed bars; the top bar's strip beside the Dynamic Island in landscape; the launch screen's white behind the dark splash in dark mode; a short cross-fade between pages where the web view supports it and reduced motion is off (keep it only if it is smooth on Bryan's phone; a bad animation is worse than none). **Done 12 December** on `worktree-agent-a312b9f049856e83a`, waiting for review, each item checked in the code (no phone to hand): ~~rubber-banding~~ already fine: Capacitor turns the web view's bounce off (`scrollView.bounces = false`) and nothing turns it back on; `apps/mobile/ios-project.test.ts` now fails if a Capacitor update drops that. **The strip beside the Dynamic Island: fixed.** The top bar sat inside the page's safe inset, so held sideways it stopped about 59 pt short of each edge; it now runs edge to edge like the tab bar, with its content clear (`--safe-left/right` in `global.css`, `Sidebar.module.css`); the app-build test sets the insets and checks both bars and the page. **Dark launch: fixed where the code showed a cause.** The launch screen and splash are dark in both modes, but the web view's own background, shown before the page draws, was the light page colour from `capacitor.config.ts`; it now follows the phone's mode with the page's backgrounds (`CapacitorView.swift`, checked in `ios-project.test.ts`). Whether a flash remains needs a look on the phone ([the check](iphone-small-finish-check.md), step 1). ~~Cross-fade~~ dropped: the app uses React Router's `BrowserRouter`, and React Router's view transitions run only under its data router (and are deprecated in v8 for React's own `<ViewTransition>`), so every link, tab and Back would need wrapping by hand; and the left-edge swipe already slides the page natively, so a fade on the same navigation would look doubled. Not a small change, and a bad animation is worse than none.                                                                                                                                                                     | Each item fixed or struck out with the reason.                                                          | S             |
| M11 | **The icon in dark and tinted** (iOS 18's home-screen styles). Needs artwork Bryan approves; today there is one image.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The three variants are in the asset catalogue.                                                          | S, plus Bryan |

### Wave 3: what only an app can do

After App Review has approved the app, so a first review is not complicated by new capabilities.

| #   | Task                                                                                                                                                                                                                                                                                                                                                                   | Where it stands                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M12 | **Sound with the screen locked**, with lock-screen controls.                                                                                                                                                                                                                                                                                                           | **Built 15 December** on `worktree-agent-a78b54239727ab11b`, waiting for review; it merges only after Apple's verdict on 1.0 (29). Also [task 3.5](professional-tool.md#phase-3-yours) of the professional tool plan. **Measured first** (iOS Simulator 27.2, a throwaway silent build): with `UIBackgroundModes` `audio` alone the tool frame's Web Audio froze at the lock ("interrupted"), because WebKit ignores a frame's `navigator.audioSession` unless its microphone policy allows it; with `allow="microphone *"` on the frame the SDK's "playback" sticks and a metronome's clock ran on while locked (2 beats a second for 20 s and more), and WebKit's own player showed it on the lock screen. So no native audio engine. **Built:** the audio background mode in Info.plist; in the app only, the frame's microphone policy (the frame still can't open a microphone: `MainFrameGuard`) and a new optional `lockScreen` init field, with which the SDK names the tool on the lock screen (`navigator.mediaSession`) and takes WebKit's lock-screen Pause (a suspend while hidden) as the tool's Stop (`packages/sdk/src/lock-screen.ts`); a new `route-lost` input so headphones going away still play on from the speaker; the web view's microphone muted in the background (`AudioSessionPlugin.swift`); a tool that listens while it plays, or a take, stops when the app leaves the screen, with its own note. Keep-awake (M2) unchanged. Old sandboxes and 1.0 (29) ignore all of it; the website is unchanged. Details: [capacitor-app.md](capacitor-app.md#background-audio-metronome-and-backing-tracks). **Not checked:** a real iPhone (that the process keeps running, Music beside it, the lock screen): [iphone-lock-screen-check.md](iphone-lock-screen-check.md) ([C17](../human-tasks.md#c17)). Needs a TestFlight build for the Swift and Info.plist. |
| M13 | **Home-screen shortcuts**: long-press the icon for Metronome, Tuner, and the last tool. Cheap, and it is how a musician gets to a click in two seconds. | **Built 12 December** on `worktree-agent-a78b54239727ab11b`, waiting for review. Metronome opens `/practice/online-metronome` and Tuner `/practice/chromatic-tuner`: each template's own practice page, the quickest way to a working click or tuner (the tuner dialog, "Open tuner" in a tool's bar, has no address of its own, and the Chromatic Tuner page is the same tool full size). Both are fixed items in `Info.plist` (`UIApplicationShortcutItems`, SF Symbols `metronome` and `tuningfork`, the page in the item's `path`). The last tool is the one dynamic item: `rememberOpened` (`services/recent.ts`, what the Library's Continue already hears) tells `native/shortcuts.ts`, which sends its page and title to a new `HomeShortcutsPlugin.swift` (`setLastTool`). Metronome and Tuner never take its place. Signing out or deleting the account clears it (`clearLastTool`). Choosing a shortcut reuses the universal-link path: `SceneDelegate.swift` (cold start: the scene's connection options; running: `performActionFor`) hands `https://practicelabmusic.com<path>` to Capacitor as a web link, and `native/shell.ts`'s `getLaunchUrl()` and `appUrlOpen` send the path to React Router; a reload of the page doesn't follow the same launch link again (sessionStorage). No new host↔sandbox message; the website loads none of it. Checked: unit tests, the app-build test (a cold-start and a running shortcut land on the right page), Swift typecheck. Not checked: a real phone. Bryan's two minutes: [iphone-shortcuts-check.md](iphone-shortcuts-check.md) ([C15](../human-tasks.md#c15)). Needs a TestFlight build for the Swift. |
| M14 | **Errors we can see.** Apple's own crash reports cover the native side for free (Xcode Organizer, once the app is public). What the web view hits is invisible today. The counters of [task 0.8](professional-tool.md#phase-0-agree-and-build-the-instruments) are the answer and should count the app as its own platform; they wait on [E23](../human-tasks.md#e23). | Waits for Bryan.                                                                                                                                                                          |
| M15 | **iPad as a first-class screen**: a layout pass on an iPad Simulator in both orientations, and the keyboard shortcuts list from task 2.1 working with a hardware keyboard. | **Layout pass done 12 December** on `worktree-agent-a78b54239727ab11b`, waiting for review. Done with the app's own build in headless WebKit (the app-build test), not the Simulator, at iPad mini 744×1133, iPad Air 11-inch 820×1180 and iPad Pro 13-inch 1032×1376 in both orientations, and Split View and Slide Over widths 320, 375, 507 and 678. **How it decides:** by width, as the website does: up to 960px it is the phone layout with the tab bar (an iPad mini or Air upright, every split), wider the sidebar (any iPad sideways, a 13-inch Pro upright). It is CSS only, so turning the iPad or resizing a split switches cleanly; the test crosses 960 both ways and finds one navigation at a time, nothing off the sides, and the tab bar's room kept only while it shows. Pages looked at: Library, Community, Templates, Settings, Standard Metronome, Video Loop Practice, the routine player, About this tool, a confirm dialog and the update screen. Cards, the tool frame's size and the dialogs (centred) were fine. **Fixed, app only:** with the sidebar nothing covered the status bar, so the page scrolled under the clock and its ← sat under it, and Share and ? landed on a tool's Full screen button; the page area now starts below the status bar, under a strip of the page's colour (`global.css`, `App.module.css`). The sidebar's Sign in now clears the home indicator (`Sidebar.module.css`; 0 on the website). Lines of text in the app stop at 75ch when the sidebar shows (Settings and Library ran to about 100). A keyboard that takes no room (an iPad's hardware keyboard bar, which Capacitor reports as height 0) no longer hides the tab bar (`native/shell.ts`, `keyboardTakesSpace`). **Not checked:** a real iPad or Simulator (status bar, home indicator, the floating keyboard, Stage Manager); a step for Bryan if he has an iPad, or else for the next TestFlight builder in a silenced Simulator: [ipad-check.md](ipad-check.md) ([C16](../human-tasks.md#c16)). **Hardware-keyboard shortcuts wait for task 2.1** of the professional tool plan (not built); nothing done for them here. |
| M16 | **After approval, on the website:** the Smart App Banner and "Get the app", already listed in [what's left](capacitor-app.md#whats-left).                                                                                                                                                                                                                              | Not started. S.                                                                                                                                                                           |
| —   | A daily reminder, MIDI keyboards, a rating prompt, a widget.                                                                                                                                                                                                                                                                                                           | Not chosen on 11 December, or "later, only if people ask". Unchanged.                                                                                                                     |

### Android

No change of plan: [it has a project and has not been released](capacitor-app.md#whats-left). For when Bryan
wants it, the inventory found what it lacks beside iOS: sign-in (Credential Manager), the save-file,
open-link and audio plugins, the keyboard plugin in its Gradle settings, the camera permission, and any run
on a real phone. M1, M3, M5, M6, M8 and M9 are web code and reach Android for free; M2 and M7 need an
Android half. That is a plan of its own, after the iPhone app is public.

## The website and the repository

The first inventory looked for the usual gaps of a young project and found few. Typecheck, lint and the doc
link check pass; there are no known vulnerabilities in what ships; terms, privacy, contact, `security.txt`,
a 404 page, the security headers and a page error boundary exist. The product-side work for the website is
the [professional tool plan](professional-tool.md), and its unassigned small tasks (the golden-path check
0.6, one vocabulary 2.3, the phone sweep 2.4, accessibility as a test 2.8, hide the unfinished 2.9) are the
best next website tasks for any free session. What that plan doesn't list:

| #   | Item                                                                                                                                                                                                 | Note                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | **`npm run format:check` fails on 247 files.** Find out whether that is drift from the pinned Prettier or files that were never formatted, then fix it in one commit that changes nothing else.      | It touches files on every open branch, so do it when few branches are open, and tell the orchestrator first. Afterwards add the check to [the list before committing](../rules.md#committing). |
| W2  | **Nothing checks a commit but the session that made it.** A GitHub Actions run of typecheck, lint, format and the unit tests on every push would catch a broken `main` from any account or computer. | **Built, 12 December:** `.github/workflows/checks.yml` runs typecheck, lint, the unit tests and the Worker tests on every push and pull request ([testing](../code-architecture/10-testing.md#on-github)). Bryan said yes, unit-level checks only ([decision 4](#decisions-for-bryan)); the repository is public, so it costs nothing. Pushes happen only when Bryan asks, so its first run follows his next push. Add the format check once W1 is done. |
| W3  | **The content security policy only reports**, and reports to nowhere.                                                                                                                                | Already tracked in [security work still open](../security/remaining.md); not repeated here.                                                                                                    |
| W4  | **Browser errors are invisible**, on the website as in the app.                                                                                                                                      | Task 0.8, waiting on [E23](../human-tasks.md#e23).                                                                                                                                             |
| W5  | **The handoff's Work in progress table lists several branches twice**, and Template reduction Task 11 twice in Open tasks.                                                                           | A tidy-up for the orchestrator, who knows which wording is current.                                                                                                                            |

## Decisions for Bryan

Answered by Bryan on 11 December, in a form. Each line gives the question, what was recommended, and his answer.

1. **Submit build 28 as it is, or a build 29 with wave 1 first?** ([A24](../human-tasks.md#a24) says submit by
   about 17 December.) Recommended: build 29, with M1 and M2, only if they are merged and checked on his phone
   by 15 December; otherwise submit 28, and wave 1 ships as 1.0.1 straight after approval. **As recommended.**
2. **Headphones pulled out: stop the sound?** (M7) Recommended: yes, as iOS apps do. **No: the sound keeps
   playing**, moved to the phone's speaker. M7 still stops the tool for a call, Siri or an alarm.
3. **Follow the phone's text size?** (M8) It changes how the app looks for anyone with a non-default setting,
   smaller text included. Recommended: yes, with a cap on the largest sizes for the tab bar and tool controls.
   **As recommended.**
4. **A check on every push to GitHub?** (W2) Recommended: yes, unit-level checks only, no browser tests.
   **As recommended.** The repository is public (checked 11 December), so GitHub's standard runners cost
   nothing.

## What it needs from Bryan

- The four answers above (given 11 December).
- **About 20 minutes on the iPhone per wave**, from a written script: wave 1 (screen stays on; the update
  screen from a test file), wave 2 (the interruptions script, the text-size look, the small-finish items).
- **An old iPhone, if there is one** (iOS 16 or 17), for M2. The Simulator can stand in.
- **Icon artwork approved** for M11.
- A new TestFlight upload for each wave that changes Swift (M1 does not; M2, M7 and the home-screen
  shortcuts do).

## Risks

- **A late build before review.** Wave 1 touches the app a week before submission. M1 is web code that does
  nothing while the file says 1.0, and M2 is one property; both are behind the app-build test. If either is
  not checked on the phone in time, it waits.
- **The update screen locks people out by mistake.** A wrong `minimum` blocks every phone. The file changes
  only with a Hosting deploy and a rollback row, a test refuses a `minimum` above `latest`, and the app
  treats anything it can't parse as "no news".
- **The Simulator is not a phone.** Audio sessions, interruptions and the idle timer behave differently
  there; the scripts for Bryan's phone are part of each task, not an afterthought.
- **Text size breaks tools.** Tools are laid out in pixels by the model or by hand. That is why M8 does the
  app's own pages first and treats tools as a second step.
- **App-only code leaks into the website's bundle.** Each task's review checks the website's bundle for the
  new plugin names, as `ios-project.test.ts` and the build already do for AI in the app.

## Scoreboard

Updated by whoever finishes a task.

|                            | Today (11 December)                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------- |
| It never sleeps on you     | Native in the app from 1.0 (30), on every iOS version; the website keeps the web feature. Not checked on a phone yet. |
| An old app can be reached  | No. Designed, not built.                                                                                 |
| It survives the phone      | The audio session recovers; what the player sees is undecided and unchecked.                             |
| It reads at your text size | Ignores the setting; zoom is off.                                                                        |
| It behaves like an app     | Tab bar, back swipe and safe areas yes; lit-tab tap built (M5, in review); tool placeholder and haptics beyond the tab bar no. |
| The app's build is tested  | Unit tests of the native helpers and the project files; no browser test of the app's build.              |
| We know which build        | No.                                                                                                      |
