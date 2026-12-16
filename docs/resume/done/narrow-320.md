---
status: done
updated: 2026-12-16T22:00:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, narrow 320; took over from Grok 4.7 in T3)
branch: cursor/narrow-320
---

# 320 px overflow in three tools

## Goal

Practice Randomizer, Theory Calculator and Tab Riff Trainer fit a 320 px wide frame with no sideways overflow. Staff Paper and Staff Writer do not log a ResizeObserver loop error.

## Done

- Practice Randomizer v7: `.shot` is one `minmax(0, 1fr)` column; the chord's job word breaks inside its tile.
- Theory Calculator v2: the three actions wrap when they don't fit (Clear takes the next row at 320 px).
- Tab Riff Trainer v9: the slider and Tap tempo take the next row when they'd have under 130 px (one row still at 375 px).
- Staff Paper and Staff Writer: no ResizeObserver error in Chromium or WebKit; nothing to fix. Looper's 1 px left to its owner.

## Verify

- `E2E_APP_PORT=5367 E2E_SANDBOX_PORT=5368 npx playwright test tests/e2e/narrow-320.spec.ts --workers=1` (five tools, Chromium and WebKit)
