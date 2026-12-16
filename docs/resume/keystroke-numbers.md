---
status: paused
updated: 2026-12-16T21:20:00Z
session: Bryan / Mac, T3 (Grok 4.7, keystroke numbers)
branch: cursor/keystroke-numbers
worktree: keystroke-numbers
---

# Number fields that clamp while typing

## Goal

Settings' default tempo and a routine drill's minutes keep each digit as it is typed, and clamp only when the field is left. Typing 120 in the tempo box stays 120.

## Next

Rebase onto current `main` (this branch is `42c45b76`), review `git diff`, and commit only this worktree's files by name. Do not deploy.

## Done

- The tempo box and the minutes box keep each typed digit and clamp when left.
- Unit tests passed (4). Playwright: typing 120 stays 120 after reload; typing 200 minutes shows 200, then 120 on blur.

## Tried

- none

## Files

- `apps/web/src/ui/bounded-number.ts`
- `apps/web/src/ui/BoundedNumber.tsx`
- `apps/web/src/app/SettingsPage.tsx`
- `apps/web/src/practice/RoutinePage.tsx`

## Leave alone

- Looper, i18n and the files those sessions claim
- The rest of pass 3 package C2

## Needs a person

- none

## Verify

- Unit: typing 1, then 12, does not store a tempo; 120 does; 200 minutes becomes 120 on commit
- Browser: Settings tempo typed as 120 reloads as 120; a drill's minutes can show 200 and become 120 on blur
