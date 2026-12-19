# Practice Lab Music: iOS and Android apps

The Capacitor 9 wrapper around the website's own bundle. The plan, the scope and every open decision are in
[docs/plans/capacitor-app.md](../../docs/plans/capacitor-app.md). Read it first.

## Android guest preview

The 17 December preview is on the local branch `codex/android-start` in `~/Developer/pl-android`.
It has not been merged into `main` or published to Google Play. On the build Mac, the installable
debug APK is `~/Downloads/Practice-Lab-Android-1.0-preview.apk`.

Start in Library as a guest. Timing Trainer works offline, the screen stays awake during practice,
and My files can save and share recordings. Share anything you want to keep before uninstalling.
Google sign-in and physical phone testing are still pending.

From `main` on the build Mac, read the handoff and build instructions without switching branches.

```sh
git show codex/android-start:docs/resume/android.md
git show codex/android-start:apps/mobile/README.md
```

Run `npm run checks` in the Android worktree before merging. The tuner and looper tests timed out
at five seconds. All active unit tests passed with a 30-second timeout.

## What's here

- `capacitor.config.ts`: app id `com.practicelabmusic.app`, name "Practice Lab Music", web assets from
  `apps/web/dist-native`, origins `capacitor://localhost` (iOS) and `https://localhost` (Android).
- The Capacitor packages (`@capacitor/core`, `cli`, `ios`, `android` and the plugins in `package.json`).
- `ios/` and `android/`: the native projects, made with `cap add ios` and `cap add android`
  (Capacitor 9.1, Swift Package Manager on iOS). They're committed because they'll hold hand edits (Info.plist,
  the bridge and permission patches, the audio session plugin). Their own `.gitignore` files keep out the
  copied web bundle, build output and `local.properties`. Signing files and keystores are never committed.

## Running it

Both build as they are (6 December: Xcode 27.2, Android Studio 2026.2, compile SDK 37):

```bash
pnpm --filter @practice-lab/mobile run build && pnpm exec cap sync    # from apps/mobile
JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" android/gradlew -p android assembleDebug
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build
```

Or open them in the IDEs with `pnpm run ios` / `pnpm run android`. `DEVELOPER_DIR` is only needed while
`xcode-select` still points at the Command Line Tools.

## Android guest build (17 December)

From the repository root after pnpm install, with the Firebase web configuration in place on this Mac:

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
scripts/heavy.sh pnpm --filter @practice-lab/mobile run build
(cd apps/mobile && pnpm exec cap sync android)
scripts/heavy.sh apps/mobile/android/gradlew -p apps/mobile/android --max-workers=2 \
  :app:assembleDebug :app:testDebugUnitTest :app:lintDebug :app:assembleRelease
```

The installable preview is `android/app/build/outputs/apk/debug/app-debug.apk` under this folder.
The release APK is unsigned. No Play account or release key is needed for local work. With only a
disposable emulator connected, run the bridge tests with
`scripts/heavy.sh apps/mobile/android/gradlew -p apps/mobile/android :app:connectedDebugAndroidTest`.
Use a muted emulator (`-no-audio`). Check Timing Trainer in airplane mode. During Play,
`adb shell dumpsys window` should show Practice Lab holding the screen on, then release it after Stop.

Android starts in guest mode. Practice data and My files stay on this installation. Share important
files before uninstalling or clearing data. FileLibraryPlugin uses private storage and shares a single
read-only URI through FileProvider. ScreenAwakePlugin follows the same playback and listening signals
as iOS. PracticeWebView refuses legacy JavaScript interfaces because tools run in embedded frames.

## The app's web bundle

```bash
pnpm --filter @practice-lab/mobile run build     # = node scripts/build-prod.mjs native
```

This is the website built with `VITE_TARGET=native` (`apps/web/src/platform.ts`). The difference from the
website:

- **Left out at build time:** the Workshop (building and editing tools), Admin, every AI feature (`useAiOff()`
  is always true), and Plan & billing.
- **Unfinished feature flags stay off.** The admin page can't switch a feature on in the app after review.
- **No reload banner, pre-rendered pages or analytics.**
- **Phone layout:** tabs along the bottom and no menu button, a tool's page is the tool plus an **About this
  tool** sheet, and Share opens the phone's share sheet. See
  [the plan](../../docs/plans/capacitor-app.md#the-phone-layout-10-december).
- **Shared links** (live-lesson invites, shared routines) use `https://practicelabmusic.com`, not the app's
  own origin.
- **Which build:** Settings → About shows the installed version and build ("Practice Lab Music", then the
  version and the build in brackets, from `App.getInfo()`). A message from Send feedback carries the same
  line in its email (not in the public GitHub issue).
- **A version check** (`NativeVersionGate`) reads the live `app-versions.json` and can ask an old app to
  update. See [the plan](../../docs/plans/capacitor-app.md#the-reload-banner-becomes-a-version-check).

It needs the Firebase web config, like the website build (`apps/web/.env.local`; sessions never open it).
Then `pnpm exec cap sync` (in `apps/mobile`) copies the bundle into the native projects.

The bundle includes `offline-sandbox/`, a copy of the sandbox and its samples (about 21 MB) that the native
code serves when there's no network: `plsandbox://sandbox` on iOS (`CapacitorView.swift`), and
`https://offline-sandbox.practicelabmusic.com` on Android (`OfflineSandboxWebViewClient.java`). See
[the offline plan](../../docs/plans/mobile-offline.md).

## Testing the app's build in a browser

```bash
scripts/heavy.sh pnpm run test:app     # playwright.app.config.ts, tests/app/
```

This builds the app's web bundle (as above, but into `apps/web/dist-e2e-app` with a stand-in Firebase
config) and the sandbox, serves them on spare ports (5487 and 5488; `E2E_APP_BUILD_PORT` and
`E2E_APP_BUILD_SANDBOX_PORT` change them), and opens them in WebKit at iPhone size with touch, muted. A small
fake of the native side (`tests/app/fake-capacitor.ts`) says it is iOS and answers every plugin call. It
checks the tab bar, that pages end above it, that there's no way into the AI builder, the version line in
Settings and the version check. It is not a phone: sound, the audio session, safe areas (zero in a desktop
browser) and the real plugins are only checked on a phone.

## Not working yet

- **Android sign-in.** Native Apple and Google sign-in is iOS only (`NativeSignInPlugin.swift`); Android has no
  equivalent plugin yet.
- **Real devices.** iOS builds go out through TestFlight; what only a real iPhone can check is in the
  [mic and sound checklist](../../docs/plans/iphone-mic-audio-checklist.md) and
  [App Review risks](../../docs/plans/app-review-risks.md). Android hasn't been tried on a phone.
