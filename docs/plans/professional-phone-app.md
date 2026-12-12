# Professional phone app plan (11 December 2026)

Status: **wave 1 in progress.** Bryan submitted 1.0 (29) to App Review on 11 December **without** wave 1 ([decision 1](#decisions-for-bryan) answered: submit, then update), so 1.0 is the app that can never be told to update, as M1 below warns. Wave 1 ships as the first update after approval, 1.0 (30) or later. M2 is on `claude/phone-m2-keep-awake` (a T3 session); M1, M3 and M4 on an Opus 5.5 agent's branch; nothing is merged. Decisions 2 to 4 wait ([E24](../human-tasks.md#e24)). Each task goes to an **Opus 5.5** session (Bryan, 11 December), one at a time, and the session that wrote this plan reviews the committed diff before it merges.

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
| It survives the phone      | A call, Siri, an alarm or unplugged headphones leaves the tool visibly stopped, with one press to resume and no stuck sound or dead Play. | Bryan's phone, from a script                          |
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

Only if Bryan chooses a build 29 before submitting ([decision 1](#decisions-for-bryan)). If he submits build
28, the same four tasks become 1.0.1 and M1's note about 1.0 applies.

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Done when                                                                                                                                                       | Effort |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| M1  | **The version check**, as [designed](capacitor-app.md#the-reload-banner-becomes-a-version-check): `app-versions.json` on Hosting (`minimum` and `latest` for iOS and Android), fetched at start and on return to the foreground. Below `minimum`: a full-screen "Update Practice Lab" with the store link. Below `latest`: a note that can be dismissed and stays dismissed for that version. Offline, a bad file or a slow answer: nothing. The first file says 1.0 for both, so nobody sees anything. Add the [old-versions rule](capacitor-app.md#old-app-versions-in-the-wild) to [rules.md](../rules.md#deploying), and a protocol test that replays the messages a 1.0 app sends. | Unit tests for the comparison and each failure; the app-build test (M4) shows both screens from a stubbed file; the file is live and the app ignores it at 1.0. | S      |
| M2  | **Keep the screen on, natively.** A small plugin sets `UIApplication.shared.isIdleTimerDisabled`; `createScreenAwake` uses it in the app (and still uses the web feature on the website). It turns off when the tool stops, when the page is left, and when the app goes to the background.                                                                                                                                                                                                                                                                                                                                                                                             | On an iOS 16 or 17 Simulator a sounding tool keeps the screen on past the auto-lock time and lets it sleep after Stop. Bryan's phone confirms once.             | S      |
| M3  | **Version and build in Settings**, in the app only ("Practice Lab Music 1.0 (30)"), and sent with a feedback message from the app, so a report says which build it came from.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | e2e in the app-build test; the feedback record has the field.                                                                                                   | S      |
| M4  | **A test of the app's own build.** A Playwright project that builds with the app's target, serves it, and opens it in WebKit at phone size with touch: the tab bar is the navigation and lights the right tab, the body keeps clear of the bars, no AI entry point is reachable, the offline note shows, a template plays. Native plugins are stubbed by a small fake `Capacitor` object, so M1 to M3 and every wave 2 task can be tested here. It runs with the browser tests, muted.                                                                                                                                                                                                  | The test fails when the tab bar is removed, when a page slides under it, or when a link to the builder appears.                                                 | S–M    |

### Wave 2: the habits of an iPhone app (1.0.1)

Ordered by what a musician would notice first. M5 to M8 need no decision.

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Done when                                                                                               | Effort        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------- |
| M5  | **The lit tab does something.** Tapping the tab you are in goes back to that tab's first page; tapping it there scrolls to the top. Each tab remembers the page it was on when you come back to it from another tab, as other apps do (check this against the back swipe before building it; drop it if the two fight).                                                                                                                                                                                                                                                                                                | App-build test.                                                                                         | S             |
| M6  | **A tool never starts as a white box.** While the sandbox starts, the tool area shows the tool's title and a quiet placeholder in the page's colours, in both themes. This is the website's gain too ([left for later](app-review-risks.md#left-for-later)). Lazy pages get the same treatment in place of an empty screen.                                                                                                                                                                                                                                                                                            | No blank frame in a slowed-network run, on the website and in the app.                                  | S             |
| M7  | **The phone interrupts, and the app copes.** Decide each case on purpose and show it: a phone call, Siri or an alarm stops the tool and says "Stopped by a call" (or similar) with Play ready; headphones or Bluetooth going away stops the sound, as iOS apps are expected to do, so a metronome never blares from the speaker in a practice room; coming back from the background leaves no stuck sound and no dead Play. `AudioSessionPlugin.swift` already hears these events; it needs to tell the page, and the page needs a way to stop the running tool (find the existing stop path before adding a message). | A script Bryan runs on his phone in ten minutes passes; the web half has unit tests.                    | M             |
| M8  | **Your text size.** Zoom is off in the app, so the phone's text-size setting is the only help a low-vision player has, and the app ignores it today. Tie the app's base size to it (`font: -apple-system-body` on the root, so every `rem` follows), cap how far the tab bar and tool controls grow, and fix what breaks at the three largest sizes. Tools in the sandbox follow in a second step only if the first reads well.                                                                                                                                                                                        | The app-build test passes at scaled root sizes; Bryan looks once at his own setting and at the largest. | M             |
| M9  | **Taps you can feel**, for the app's own controls only, as [first planned](capacitor-app.md#native-features): switches, a routine step done, a destructive confirm, a failed action. Never on every button. A beat you can feel belongs to the frame wave's pulse ([task 2.1](professional-tool.md#phase-2-finish-and-speed)); when that task is built, its vibration goes through this same path.                                                                                                                                                                                                                     | One helper, used in the places listed; nothing fires on the website.                                    | S             |
| M10 | **Small finish**, each checked on the phone first and dropped if it is already fine: the whole page rubber-banding under the fixed bars; the top bar's strip beside the Dynamic Island in landscape; the launch screen's white behind the dark splash in dark mode; a short cross-fade between pages where the web view supports it and reduced motion is off (keep it only if it is smooth on Bryan's phone; a bad animation is worse than none).                                                                                                                                                                     | Each item fixed or struck out with the reason.                                                          | S             |
| M11 | **The icon in dark and tinted** (iOS 18's home-screen styles). Needs artwork Bryan approves; today there is one image.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The three variants are in the asset catalogue.                                                          | S, plus Bryan |

### Wave 3: what only an app can do

After App Review has approved the app, so a first review is not complicated by new capabilities.

| #   | Task                                                                                                                                                                                                                                                                                                                                                                   | Where it stands                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M12 | **Sound with the screen locked**, with lock-screen controls.                                                                                                                                                                                                                                                                                                           | Already [task 3.5](professional-tool.md#phase-3-yours) of the professional tool plan, decided 11 December. It turns M2 around: the screen may sleep because the sound no longer needs it. |
| M13 | **Home-screen shortcuts**: long-press the icon for Metronome, Tuner, and the last tool. Cheap, and it is how a musician gets to a click in two seconds.                                                                                                                                                                                                                | New here. S.                                                                                                                                                                              |
| M14 | **Errors we can see.** Apple's own crash reports cover the native side for free (Xcode Organizer, once the app is public). What the web view hits is invisible today. The counters of [task 0.8](professional-tool.md#phase-0-agree-and-build-the-instruments) are the answer and should count the app as its own platform; they wait on [E23](../human-tasks.md#e23). | Waits for Bryan.                                                                                                                                                                          |
| M15 | **iPad as a first-class screen**: a layout pass on an iPad Simulator in both orientations, and the keyboard shortcuts list from task 2.1 working with a hardware keyboard.                                                                                                                                                                                             | New here. S–M. Not checked at all today.                                                                                                                                                  |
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
| W2  | **Nothing checks a commit but the session that made it.** A GitHub Actions run of typecheck, lint, format and the unit tests on every push would catch a broken `main` from any account or computer. | Pushes happen only when Bryan asks, so it would run then. [Decision 4](#decisions-for-bryan).                                                                                                  |
| W3  | **The content security policy only reports**, and reports to nowhere.                                                                                                                                | Already tracked in [security work still open](../security/remaining.md); not repeated here.                                                                                                    |
| W4  | **Browser errors are invisible**, on the website as in the app.                                                                                                                                      | Task 0.8, waiting on [E23](../human-tasks.md#e23).                                                                                                                                             |
| W5  | **The handoff's Work in progress table lists several branches twice**, and Template reduction Task 11 twice in Open tasks.                                                                           | A tidy-up for the orchestrator, who knows which wording is current.                                                                                                                            |

## Decisions for Bryan

| #   | Decision                                                                                                                                                                 | Recommendation                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Submit build 28 as it is, or a build 29 with wave 1 first?** [A24](../human-tasks.md#a24) says submit by about 17 December.                                            | **Build 29, with M1 and M2 only if they are merged and you have checked them on your phone by 15 December; otherwise submit 28.** M1 is the only way ever to reach a 1.0 phone, and M2 is a fault a player on an older iPhone meets in the first session. Both are small. Missing the review window costs a week or more; a missing version check costs care in every deploy until 1.0 is gone from phones. If 28 goes out, wave 1 ships as 1.0.1 straight after approval. |
| 2   | **Headphones pulled out: stop the sound?** (M7)                                                                                                                          | **Yes.** It is what iOS apps do, and it saves a player from a click at full speaker volume in a quiet room.                                                                                                                                                                                                                                                                                                                                                                |
| 3   | **Follow the phone's text size?** (M8) It changes how the app looks for anyone with a non-default setting, including smaller text.                                       | **Yes, with a cap on the largest sizes for the tab bar and tool controls.**                                                                                                                                                                                                                                                                                                                                                                                                |
| 4   | **A check on every push to GitHub?** (W2) Free for a public repository; a private one has a monthly allowance of free minutes, and these checks take a few minutes each. | **Yes, unit-level checks only, no browser tests.** Say whether the repository is private so the cost is known first.                                                                                                                                                                                                                                                                                                                                                       |

## What it needs from Bryan

- The four answers above.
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
| It never sleeps on you     | Web feature only; nothing on iOS 16.0 to 18.3. Not checked on a phone.                                   |
| An old app can be reached  | No. Designed, not built.                                                                                 |
| It survives the phone      | The audio session recovers; what the player sees is undecided and unchecked.                             |
| It reads at your text size | Ignores the setting; zoom is off.                                                                        |
| It behaves like an app     | Tab bar, back swipe and safe areas yes; lit-tab tap, tool placeholder and haptics beyond the tab bar no. |
| The app's build is tested  | Unit tests of the native helpers and the project files; no browser test of the app's build.              |
| We know which build        | No.                                                                                                      |
