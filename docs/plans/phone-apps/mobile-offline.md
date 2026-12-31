# The phone apps offline

**17 December 2026 · High priority.** The offline implementation shipped and automated coverage passed.
Run the [physical device checks](#physical-device-checks) with the next iPhone test build and on Android
as the preview supports them ([C24](../../human-tasks.md#c24)).

Bryan asked for an app that is useful with no signal (practice rooms, basements, flights), and App Review
tests offline behaviour (guideline 4.2, [capacitor-app.md](capacitor-app.md#offline-and-caching)). This is
option 2 from that plan: a copy of the sandbox ships inside the app, on an origin of its own.

## What works offline

| What                             | Offline        | How                                                                                              |
| -------------------------------- | -------------- | ------------------------------------------------------------------------------------------------ |
| App shell, every page's code     | Yes            | Already bundled (`apps/web/dist-native`)                                                         |
| Templates                        | Yes            | Template code is in the bundle; the sandbox that runs it is now bundled too                      |
| Sounds and samples               | Yes            | The `ms-basic` sample library ships, without `sets/` (sounds to choose in Settings, online only) |
| Your saved tools (guest)         | Yes            | IndexedDB on the phone, as before                                                                |
| Your saved tools (signed in)     | Yes, once seen | Firestore's persistent cache (`services/firebase.ts`), as before                                 |
| Practice progress (`lab.save`)   | Yes            | Signed in: saved on the phone at once, sent to Firestore when the connection is back (below)     |
| Community, sign-in, Live lessons | No             | The page says "needs a connection" instead of an error                                           |

## The bundled sandbox

- **What:** `run.html`, `score.html`, the SDK's `assets/` (no source maps, no player pages: YouTube and the
  other players are online-only) and `sounds/` (not `sounds/ms-basic/sets/`, the other sounds a musician can choose: offline an instrument
  plays its default). Built by `node scripts/build-prod.mjs native` into
  `apps/web/dist-native/offline-sandbox/`, which `npx cap sync` copies into both apps.
- **How big:** about **21 MB** (3.2 MB of code and fonts, 18.2 MB of samples, 502 files), well under the
  100 MB limit. The build prints the exact size every time.
- **Where it is served from** (an origin of its own, never the app's, so the sandbox stays a sandbox):
  - **iOS:** `plsandbox://sandbox`, a `WKURLSchemeHandler` (`OfflineSandboxSchemeHandler.swift`) registered
    in `PracticeLabViewController`.
  - **Android:** `https://offline-sandbox.practicelabmusic.com`, answered by `OfflineSandboxWebViewClient`
    from the app's assets. The name never goes to the network (no such DNS record).
  - Both send the same CSP, `Permissions-Policy` and CORS headers as the live sandbox, from
    `headers-ios.json` / `headers-android.json` that the build writes with `apps/sandbox/headers.mjs`.
    The iframe keeps `sandbox="allow-scripts"` (opaque origin), and `MainFrameGuard` still keeps tool frames
    away from native code.
- **When it is used** (`apps/web/src/sandbox/offline-sandbox.ts`, `chooseSandboxOrigin`):
  - Online: the live sandbox, which is newer.
  - Offline (`navigator.onLine` false): the bundled one.
  - Online but the live sandbox does not start within 8 seconds (Wi-Fi with no internet, where iOS still
    says "online"): the tool restarts on the bundled one. The app remembers the failure for the session until connectivity returns.
  - The website has no bundled sandbox and is unchanged.
- **How it updates:** with each app release (the bundle is the web build at that commit). A Community tool
  that needs a newer SDK than the app's copy shows the sandbox's normal error when offline, as planned in
  [old app versions](capacitor-app.md#old-app-versions-in-the-wild). Nothing is downloaded at run time.

## Practice progress offline

`services/tools/offline-progress.ts` wraps the signed-in `FirestoreProgressRepository`:

- **Save** writes to the phone (localStorage, per account) and returns at once, then sends it to Firestore.
  Firestore's own `setDoc` waits for the server, which offline meant a tool's save never finished.
- **Pending saves** are sent again when the connection comes back (`online`) and at start-up. A save is
  marked done only if nothing newer was saved meanwhile.
- **Two devices:** a save that waited over 10 seconds is compared with the account first. If another device saved, what each changed
  since their common copy is kept, and where both changed one setting, the newer (`bestOfBoth` in `services/account/move.ts`). So is a save from a tool that opened
  on Firestore's own cached copy; a clear that waited then does nothing. Left: on a
  connection that says it is there and isn't, Firestore queues the write itself and sends it as it is.
- **Load** prefers a pending (newer) copy on the phone, then Firestore with a 4-second limit, then the last
  copy the phone saw.
- Guests' progress was already only on the phone.

## The offline note

`app/banners/OfflineNote.tsx` listens to `online`/`offline`. Offline, a small note under the banners says
"Offline. Templates and your saved tools still work." On Community, Discover, profiles, posts and Live
lessons the page is replaced by a calm "needs a connection" panel, and the sign-in chooser says signing in
needs a connection. Back online, the page comes back by itself. This also runs on the website.

## Tests

- **vitest:** `chooseSandboxOrigin` (online/offline/platform/fallback), the offline progress queue
  (save offline, flush on reconnect, newer save wins, load fallbacks), `offlineNotice` (which wording on
  which page), and the offline sandbox headers.
- **Playwright** (`tests/e2e/offline/offline.spec.ts`), with the browser set offline: a template opens and runs
  from a stand-in for the bundled sandbox (routes answer it from the built sandbox with the same headers the
  native code sends), samples load from it, a saved tool runs, the offline note shows, and Community says
  it needs a connection; and, online with the live sandbox unreachable, a tool moves to the copy with no
  failure shown.

## Physical device checks

Use [04’s matrix](../../investigations/04-device-audio-offline.md#execution-matrix) for expected results.
Record build, phone, OS, app or browser, audio route, connection, first failed step and recovery.
Mark unsupported features separately. Android guest testing cannot verify signed-in sync.

1. **Audio.** Compare Safari and Chrome with the installed apps. Start Silent bars on speaker,
   hear the return and stop. Tap mode should never ask for a mic. Select mic, deny it, recover
   with taps, grant it and retry. Switch headphones, check calibration and interrupt playback.
   Reuse the [iPhone audio](iphone-mic-audio-checklist.md) and [interruption](../../archive/plans/phone-apps/iphone-interruptions-check.md)
   checks for those steps.
2. **Cold launch.** Load a saved tool online where available. Kill the app, enable Airplane Mode
   with Wi-Fi off and reopen. Check a timing drill, sampled playback, a bundled score, the cached
   tool and an online-only screen. On iOS verify that WebKit loads modules and samples from
   `plsandbox://`. Repeat as a guest. Record installed size and bundle change after sync.
3. **Failed connection.** On Wi-Fi without internet, time the first fallback to the bundled copy
   (eight-second timeout). A second tool should open without another timeout. Reconnect and check
   live playback. Test an older bundle with a compatible tool and a tool requiring a newer SDK.
4. **Progress.** In a test environment with a disposable account, save A then B offline, kill
   and relaunch. Confirm B, reconnect during save C and check that a second device ends on C.
   Keep live account writes outside this check unless separately approved.

Record a pass, failure or untested result for each applicable case. Treat lost progress, repeated
fallback or a core tool that cannot play offline as a blocker for that platform’s offline claim.
Reproduce on the same build and retest the failing sequence after a fix.
