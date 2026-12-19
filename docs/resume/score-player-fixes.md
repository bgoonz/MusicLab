---
status: active
updated: 2026-12-19T18:10:00Z
session: score-player-fixes
branch: claude/score-player-fixes
worktree: .claude/worktrees/score-player-fixes
---

# Score Player: stray lines, skipping cursor, coloured playing note

## Goal

Bryan's iPhone report (19 Dec): long vertical lines over the score (one stave shown), the cursor skips notes, and he wants the playing note coloured instead of a box.

## Next

Reproduce with tests/e2e (headless WebKit, phone viewport) on schumann-im-wunderschonen-monat-mai.mxl.

## Done

- none

## Tried

- none

## Files

- packages/sdk/src/sheet.ts, sheet-timing.ts, tests/e2e/score-player-cursor.spec.ts

## Leave alone

- templates/score-player.html is claimed by adaptive-practice.

## Needs a person

- A TestFlight build for the phone to pick it up.

## Verify

- npx playwright test tests/e2e/score-player-cursor.spec.ts --project=webkit
