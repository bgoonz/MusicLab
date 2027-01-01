---
status: paused
updated: 2026-12-17T23:50:00Z
session: Sonnet 5.5, started by the orchestrator (U7)
branch: claude/amazing-satoshi-90da75
worktree: fervent-sanderson-6df882
---

# U7 Keep it that way

## Goal

Turn the usability measuring script into `tests/e2e/usability.spec.ts` (one bright button per page, Start on the first screen at phone and desktop, nothing moves on Start, tool top edge under its limit). Report to the orchestrator; no merge, no deploy, no push.

## Next

Orchestrator: review `git diff main...claude/amazing-satoshi-90da75`, merge. Then free docs/interaction-standard.md's U7 line (held by stems paywall) and fix the six movers in MOVES_ON_START.

## Done

- `tests/e2e/usability.spec.ts` (64 tests), 3 clean runs, `npm run checks` passed, log written ([log](../../../../log/website/2026-12-17-u7-keep-it-that-way.md)).

## Tried

- none

## Files

- `tests/e2e/usability.spec.ts`, `docs/plans/intuitive-app.md`

## Leave alone

- stems-paywall claims (song-studio, interaction-standard.md lines held by cool-spence)

## Needs a person

- none

## Verify

- spec passes 3 times in a row; `npm run checks`
