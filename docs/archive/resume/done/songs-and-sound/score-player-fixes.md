---
status: done
updated: 2026-12-19T20:40:00Z
session: score-player-fixes
branch: claude/score-player-fixes
worktree: .claude/worktrees/score-player-fixes
---

# Score Player: stray lines, skipping cursor, coloured playing note

## Goal

Bryan's iPhone report (19 Dec): long vertical lines over the score (one stave shown), the cursor skips notes, and he wants the playing note coloured instead of a box.

## Next

Nothing here: the orchestrator deploys `f4726369` and builds TestFlight 42.

## Done

- Fixes and spec committed on the branch (log: docs/log/2026-12-19-score-player-notes.md); `npm run checks` passed.

## Tried

- Headless WebKit draws no frames in an off-screen tool frame: the first cursor recordings looked like a stall until the score was scrolled into view.

## Files

- packages/sdk/src/sheet.ts, sheet-timing.ts, tests/e2e/score-player-cursor.spec.ts

## Leave alone

- templates/score-player.html is claimed by adaptive-practice.

## Needs a person

- A TestFlight build for the phone to pick it up.

## Verify

- npx playwright test tests/e2e/score-player-cursor.spec.ts --project=webkit
