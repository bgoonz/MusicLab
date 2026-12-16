---
status: active
updated: 2026-12-16T21:45:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, narrow 320; took over from Grok 4.7 in T3)
branch: cursor/narrow-320
worktree: narrow-320
---

# 320 px overflow in three tools

## Goal

Practice Randomizer, Theory Calculator and Tab Riff Trainer fit a 320 px wide frame with no sideways overflow. Staff Paper and Staff Writer do not log a ResizeObserver loop error.

## Next

Rebase onto main, `npm run checks`, the changed templates' e2e specs, then merge, rollback row, deploy sandbox + Worker + app from a clean worktree of main, golden path, log, status line, claims cleared.

## Done

- Fixed: Randomizer's `.shot` is one `minmax(0, 1fr)` column and the chord's job word breaks (v7); Theory Calculator's actions wrap (v2); Tab Riff's slider and Tap tempo take the next row under 130 px (v9).
- `tests/e2e/narrow-320.spec.ts` checks all five tools at 320 px in Chromium and WebKit: 10 pass.
- Staff Paper and Staff Writer: no ResizeObserver error in Chromium or WebKit; nothing to fix.

## Tried

- A `max-width: 360px` query: the frame's media width is ~34 px under the phone's, so it guessed wrong; the fixes wrap only when needed instead.

## Files

- `templates/practice-randomizer.html`, `templates/theory-calculator.html`, `templates/tab-riff-trainer.html`
- `tests/e2e/narrow-320.spec.ts`, `docs/plans/template-quality.md`

## Leave alone

- `templates/looper.html` (the 1 px overflow; a session just shipped the Looper)
- i18n, bug-hunt E25

## Needs a person

- none

## Verify

- `E2E_APP_PORT=5367 E2E_SANDBOX_PORT=5368 npx playwright test tests/e2e/narrow-320.spec.ts --workers=1`
