---
status: paused
updated: 2026-12-17T16:31:22Z
session: Codex Android
branch: codex/android-start
worktree: /Users/bryan/Developer/pl-android
---

# Android guest preview

## Goal

Bring Practice Lab to Android. The first milestone is practice without an account.

## Next

Rerun npm run checks with a quiet Mac before merging. Then confirm Firebase Android registration (F6) for Credential Manager.
Remove the guest-only condition and show only supported providers once the native path is tested.

## Done

- Built debug and unsigned release APKs. Local debug copy in Downloads.
- Enabled the keyboard, screen hold, My files and share sheet. Restricted capture and the native bridge.
- Android runs as a local guest. iOS and website account paths remain available.
- Tested on a muted API 37 emulator including Timing Trainer with airplane mode on.

## Tried

- Android lint's SARIF report crashed until shrinking resources alongside code in release builds.
- Default checks at 2a16e80e timed out in the tuner and looper tests. All 3,341 active tests passed with --testTimeout=30000.
- The offline Community Playwright test timed out under load, then passed twice alone.

## Files

- apps/mobile/android, apps/mobile/README.md, apps/web/src/app/services.tsx and library/BuildOnWebsite.tsx
- apps/web/src/native, apps/web/src/files and docs/plans/professional-phone-app.md

## Leave alone

- iOS signing, live services, credentials and Play publication.

## Needs a person

- F6

## Verify

- Follow the Android guest build section in apps/mobile/README.md. Run npm run checks and npm run e2e:changed.
- Test native sign-in and sign-out on a configured device including guest migration. Check real sound,
  camera, microphone, sharing to another app, interruptions, long takes, Bluetooth and MIDI.
