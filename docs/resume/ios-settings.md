---
status: paused
updated: 2026-12-17T17:45:00Z
session: iOS Settings page (claude/ios-settings)
branch: claude/ios-settings
worktree: .claude/worktrees/ios-settings
---

# The app's page in iOS Settings (Language + built-in settings)

## Goal

Settings › Practice Lab on an iPhone shows Language (real .lproj localizations) and the app's phone-sensible
settings (Settings.bundle), synced both ways with the web app's settings on launch, resume and change.

## Next

Orchestrator: review `git diff main...claude/ios-settings`, merge into main; it ships in the next TestFlight build
(Swift) and the next app deploy (the web half does nothing on the website). Bryan then checks C23.

## Done

- .lproj InfoPlist.strings ×6, Settings.bundle, NativeSettingsPlugin.swift, native/ios-settings.ts, settings.tsx hook.
- Generator `apps/mobile/scripts/ios-settings-bundle.mjs`; tests in ios-settings.test.ts and ios-project.test.ts.
- Simulator: Language row with six languages, all rows; both sync directions checked.
- Docs: features/ios-settings.md, log, status line, human task C23.

## Tried

- `simctl spawn … defaults write <bundle id>` doesn't reach the app's container (see feature gotchas).

## Files

- apps/mobile/ios/App/App/ (lproj, Settings.bundle, NativeSettingsPlugin.swift, CapacitorView.swift), project.pbxproj
- apps/web/src/native/ios-settings.ts (+ test), apps/web/src/app/settings.tsx

## Leave alone

- apps/web/src/native/shell.ts, docs/gotchas/phones.md (Codex Android holds them)

## Needs a person

- C23

## Verify

- `pnpm exec vitest run apps/web/src/native/ios-settings.test.ts apps/mobile/ios-project.test.ts`
