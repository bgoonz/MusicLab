---
status: active
updated: 2026-12-17T15:23:00Z
session: Bryan / Mac, T3 (Codex, TestFlight 39)
branch: codex/ios-39
worktree: ../pl-ios-39
---

# TestFlight 1.0.2 (39)

## Goal

Upload the latest merged app including My files for internal testing.

## Next

Verify the app rerun, merge the release commit, then archive and upload after the full browser run passes. Logs in /tmp/pl-ios39-release/.

## Done

- All four standard checks passed. Native My files and reward checks passed. Rerunning after a split iPad navigation conflict.
- Verified all four My files patches are in main and the live website.

## Tried

- Inspected the known native test failure. The locale dictionaries retain website-only credit offers.

## Files

- apps/mobile/ios/App/App.xcodeproj/project.pbxproj
- apps/web/vite.config.ts

## Leave alone

- App Store submission, other sessions' web releases and unmerged branches.

## Needs a person

- C22 after processing.

## Verify

- npm run checks, Playwright, native app tests, archive metadata, Xcode upload status.
