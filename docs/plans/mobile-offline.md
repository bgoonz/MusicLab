# The phone apps offline

**Status (9 December 2026):** built on `claude/mobile-offline-499544`, not merged. Checked in vitest and in
Playwright with the browser offline; **not yet checked on a real iPhone or Android phone** (see the end).

Bryan asked for an app that is useful with no signal (practice rooms, basements, flights), and App Review
tests offline behaviour (guideline 4.2, [capacitor-app.md](capacitor-app.md#offline-and-caching)). This is
option 2 from that plan: a copy of the sandbox ships inside the app, on an origin of its own.

## What works offline

| What                             | Offline        | How                                                                                          |
| -------------------------------- | -------------- | -------------------------------------------------------------------------------------------- |
| App shell, every page's code     | Yes            | Already bundled (`apps/web/dist-native`)                                                     |
| Templates                        | Yes            | Template code is in the bundle; the sandbox that runs it is now bundled too                  |
| Sounds and samples               | Yes            | The whole `ms-basic` sample library ships in the bundled sandbox                             |
| Your saved tools (guest)         | Yes            | IndexedDB on the phone, as before                                                            |
| Your saved tools (signed in)     | Yes, once seen | Firestore's persistent cache (`services/firebase.ts`), as before                             |
| Practice progress (`lab.save`)   | Yes            | Signed in: saved on the phone at once, sent to Firestore when the connection is back (below) |
| Community, sign-in, Live lessons | No             | The page says "needs a connection" instead of an error                                       |

## The bundled sandbox

- **What:** `run.html`, `score.html`, the SDK's `assets/` (no source maps, no player pages: YouTube and the
  other players are online-only) and `sounds/`. Built by `node scripts/build-prod.mjs native` into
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
    says "online"): the tool restarts once on the bundled one.
  - The website has no bundled sandbox and is unchanged.
- **How it updates:** with each app release (the bundle is the web build at that commit). A Community tool
  that needs a newer SDK than the app's copy shows the sandbox's normal error when offline, as planned in
  [old app versions](capacitor-app.md#old-app-versions-in-the-wild). Nothing is downloaded at run time.

## Practice progress offline

`services/offline-progress.ts` wraps the signed-in `FirestoreProgressRepository`:

- **Save** writes to the phone (localStorage, per account) and returns at once, then sends it to Firestore.
  Firestore's own `setDoc` waits for the server, which offline meant a tool's save never finished.
- **Pending saves** are sent again when the connection comes back (`online`) and at start-up. A save is
  marked done only if nothing newer was saved meanwhile.
- **Load** prefers a pending (newer) copy on the phone, then Firestore with a 4-second limit, then the last
  copy the phone saw.
- Guests' progress was already only on the phone.

## The offline note

`app/OfflineNote.tsx` listens to `online`/`offline`. Offline, a small note under the banners says
"Offline. Templates and your saved tools still work." On Community, Discover, profiles, posts and Live
lessons the page is replaced by a calm "needs a connection" panel, and the sign-in chooser says signing in
needs a connection. Back online, the page comes back by itself. This also runs on the website.

## Tests

- **vitest:** `chooseSandboxOrigin` (online/offline/platform/fallback), the offline progress queue
  (save offline, flush on reconnect, newer save wins, load fallbacks), `offlineNotice` (which wording on
  which page), and the offline sandbox headers.
- **Playwright** (`tests/e2e/offline.spec.ts`), with the browser set offline: a template opens and runs
  from a stand-in for the bundled sandbox (routes answer it from the built sandbox with the same headers the
  native code sends), samples load from it, a saved tool runs, the offline note shows, and Community says
  it needs a connection; and, online with the live sandbox unreachable, a tool moves to the copy with no
  failure shown.

## Not checked yet (needs a phone)

- A template running in Airplane Mode with sound, on iPhone and on Android (spike question 9 in
  [capacitor-app.md](capacitor-app.md)).
- That WebKit accepts the module scripts and `fetch` of samples from `plsandbox://` in an opaque-origin
  frame with the CORS headers the handler sends.
- The 8-second fallback on Wi-Fi without internet.
- App size after `cap sync` (expected about +21 MB).
