# Practice Lab Music: iOS and Android apps

The Capacitor 9 wrapper around the website's own bundle. The plan, the scope and every open decision are in
[docs/plans/capacitor-app.md](../../docs/plans/capacitor-app.md). Read it first.

## What's here so far

- `capacitor.config.ts`: app id `com.practicelabmusic.app`, name "Practice Lab Music", web assets from
  `apps/web/dist-native`, origins `capacitor://localhost` (iOS) and `https://localhost` (Android).
- The Capacitor packages (`@capacitor/core`, `cli`, `ios`, `android`).

- `ios/` and `android/`: the native projects, made with `npx cap add ios` and `npx cap add android`
  (Capacitor 9.1, Swift Package Manager on iOS). They're committed because they'll hold hand edits (Info.plist,
  the bridge and permission patches, the audio session plugin). Their own `.gitignore` files keep out the
  copied web bundle, build output and `local.properties`. Signing files and keystores are never committed.

## Running it

Both build as they are (6 December: Xcode 27.2, Android Studio 2026.2, compile SDK 37):

```bash
npm run build -w @practice-lab/mobile && npx cap sync    # from apps/mobile
JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" android/gradlew -p android assembleDebug
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build
```

Or open them in the IDEs with `npm run ios` / `npm run android`. `DEVELOPER_DIR` is only needed while
`xcode-select` still points at the Command Line Tools.

## The app's web bundle

```bash
npm run build -w @practice-lab/mobile     # = node scripts/build-prod.mjs native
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

It needs the Firebase web config, like the website build (`apps/web/.env.local`; sessions never open it).
Then `npx cap sync` copies the bundle into the native projects.

The bundle includes `offline-sandbox/`, a copy of the sandbox and its samples (about 21 MB) that the native
code serves when there's no network: `plsandbox://sandbox` on iOS (`CapacitorView.swift`), and
`https://offline-sandbox.practicelabmusic.com` on Android (`OfflineSandboxWebViewClient.java`). See
[the offline plan](../../docs/plans/mobile-offline.md).

## Not working yet

The plan's spike comes before any of this works on a phone:

- **Allowlists.** The sandbox and the Worker refuse the app's origins until `deploy.json` `appOrigins` and
  the Worker's `APP_ORIGINS` include them.
- **Sign-in** still uses the web popup, which can't work in a web view.
- **App Check** still uses reCAPTCHA.
