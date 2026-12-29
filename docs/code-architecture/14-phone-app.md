# 14. Phone app

The iOS and Android apps are the website's React code inside a Capacitor shell, plus a copy of the sandbox for offline practice. How to compile and run them is [apps/mobile/README.md](../../apps/mobile/README.md). The product plan is [capacitor-app.md](../plans/capacitor-app.md). This chapter is how the shell fits the rest of the architecture.

What is live on the App Store, and which TestFlight build is current, is in [status.md](../archive/records/status-2026-12-19.md). Version numbers in the native projects move with each upload. This chapter does not track them.

## One web app, two bundles

`scripts/build-prod.mjs native` builds `apps/web` with `VITE_TARGET=native` into `apps/web/dist-native`, then `pnpm exec cap sync` (from `apps/mobile`) copies that folder into the native projects. `capacitor.config.ts` sets the app id `com.practicelabmusic.app`, the display name Practice Lab Music, and `webDir: "../web/dist-native"`.

`IS_NATIVE` in `apps/web/src/platform.ts` is that env flag. Vite drops the other branch, so:

| | Website bundle | Phone bundle |
|---|---|---|
| Workshop, Admin, pricing, live lessons | Included | Left out. Those routes render a short page that points at the website |
| `apps/web/src/native/*` | Left out | Included |
| Pre-rendered HTML, `deploy-meta.json` | Written | Not written |
| Analytics beacons | Included | Cleared |
| Unfinished feature flags | Admin can turn them on | Forced off |

Shared links (a routine, a lesson invite) use `siteUrl()` → the live `VITE_SITE_URL`. The webview's own origin is `capacitor://localhost` on iOS and `https://localhost` on Android, which does not open on another device. Those origins are in `deploy.json` `appOrigins`, so the live sandbox will be iframed by them.

## What the person sees

The phone draws a tab bar (`app/TabBar.tsx`) instead of the website's sidebar and footer. A tool's page is the tool plus an About sheet. Share uses the system sheet. Settings → About shows the installed version from `App.getInfo()`, and the commit the bundle was built from (`VITE_APP_BUILD`).

`NativeVersionGate` fetches `https://practicelabmusic.com/app-versions.json` (the live file, not the copy inside the bundle). Below `minimum`, it asks for an update and blocks the app. Below `latest`, it shows a note the musician can dismiss. `minimum` must stay at or under `latest`. Build 1.0 on the store can never be told to update by a mechanism that did not ship in 1.0, so message shapes and rules that 1.0 depends on stay compatible ([conventions](11-conventions-and-invariants.md)).

Sign-in on iOS is Apple or Google (`SignInChooser`, `NativeSignInPlugin.swift`). The website can be opened already signed in, through the handoff code ([authentication](12-authentication-and-authorization.md)). Android sign-in is not built.

Billing, the Workshop and live lessons are website features. The phone practises. It does not buy credits and it does not build tools.

## The offline sandbox

With a network, the phone loads `run.html` from the live sandbox, the same as the website.

Without a network, `apps/web/src/sandbox/offline-sandbox.ts` points the iframe at the packed copy:

| Platform | Origin | Who answers it |
|---|---|---|
| iOS | `plsandbox://sandbox` | `CapacitorView.swift` |
| Android | `https://offline-sandbox.practicelabmusic.com` | `OfflineSandboxWebViewClient.java` |

Those hosts never reach the network. The bytes are `dist-native/offline-sandbox`, produced from `apps/sandbox/dist-offline`. `shipsOffline()` in `headers.mjs` decides the file list: `run.html`, `score.html`, `sounds/`, `scores/`, and the SDK assets, and not the player pages or source maps. The native code sends `offlineSandboxHeaders()`, the same CSP as the live sandbox.

The build script stops if that copy grows past its ceiling. Samples are the bulk of it.

A tool that needs YouTube or another player still needs the network. The offline copy does not include those pages. The tool's own clock, samples and score library work offline.

## Native plugins

Capacitor plugins from npm: App, App Launcher, Browser, Haptics, Keyboard, Splash Screen.

iOS-only plugins in `apps/mobile/ios/App/App/`, called from `apps/web/src/native/`:

| Plugin | Web side | What it does |
|---|---|---|
| `NativeSignInPlugin` | `services/native-sign-in.ts` | Apple and Google credentials for Firebase |
| `AudioSessionPlugin` | `native/audio-session.ts` | The AVAudioSession, so practice audio and the microphone behave through interruptions |
| `SaveFilePlugin` | `native/save-file.ts` | The share sheet. A `blob:` download does nothing in the webview, so files are sent in pieces |
| `ScreenAwakePlugin` | `native/screen-awake.ts` | Keep the screen on while a tool is running |
| `OpenLinkPlugin` | `native/video-link.ts` | Open a video in the site's own app |
| `HomeShortcutsPlugin` | `native/shortcuts.ts` | Home-screen shortcuts (the tuner is one) |

Android falls back where a plugin is missing. Saving a file falls back to the download link, which is the path that does not work reliably. Treat an Android gap as unfinished, not as the iOS behavior.

`native/shell.ts` is the boot hook: theme into the system bars, external links into the in-app browser, the hardware back button on Android, haptics on the tab bar, and hiding the splash after the first paint.

## Testing the phone bundle

`npm run test:app` builds the native web bundle (into a spare directory, with a stand-in Firebase config) and opens it in WebKit at iPhone size. `tests/app/fake-capacitor.ts` answers every plugin call and claims to be iOS. The suite checks the tab bar, that the builder is unreachable, and the version gate.

It is not a phone. The audio session, safe areas, the real share sheet and a real interruption are checked on a device. Those checklists live in the iPhone plans linked from [status.md](../archive/records/status-2026-12-19.md).

## What not to break

- Do not add `allow-same-origin` to the tool iframe to "make offline easier". The packed sandbox is already a different origin. The isolation in [chapter 4](04-sandbox-and-protocol.md) still applies.
- Do not point shared links at `capacitor://localhost`.
- Do not raise `app-versions.json` `minimum` above a build that is still the one on the store, and do not raise it above `latest`.
- A change to host ↔ sandbox messages has to keep working in the store build that cannot update. Additive fields are the safe kind.
