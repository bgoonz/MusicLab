# Practice Lab Music: iOS and Android apps

The Capacitor 9 wrapper around the website's own bundle. The plan, the scope and every open decision are in
[docs/plans/capacitor-app.md](../../docs/plans/capacitor-app.md). Read it first.

## What's here so far

- `capacitor.config.ts`: app id `com.practicelabmusic.app`, name "Practice Lab Music", web assets from
  `apps/web/dist-native`, origins `capacitor://localhost` (iOS) and `https://localhost` (Android).
- The Capacitor packages (`@capacitor/core`, `cli`, `ios`, `android`).

The `ios/` and `android/` projects don't exist yet. They are generated in the plan's spike, once Xcode 27 and
Android Studio are installed, with `npx cap add ios` and `npx cap add android` from this folder. After that
they're committed, because they hold hand edits (Info.plist, the bridge and permission patches, the audio
session plugin). Signing files and keystores are never committed.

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
- **Shared links** (live-lesson invites, shared routines) use `https://practicelabmusic.com`, not the app's
  own origin.

It needs the Firebase web config, like the website build (`apps/web/.env.local`; sessions never open it).
Then `npx cap sync` copies the bundle into the native projects.

## Not working yet

The plan's spike comes before any of this works on a phone:

- **Allowlists.** The sandbox and the Worker refuse the app's origins until `deploy.json` `appOrigins` and
  the Worker's `APP_ORIGINS` include them.
- **Sign-in** still uses the web popup, which can't work in a web view.
- **App Check** still uses reCAPTCHA.
