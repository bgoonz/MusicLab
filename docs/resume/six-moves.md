---
status: active
updated: 2026-12-18T10:00:00Z
session: six-moves (Claude Opus, cool-spence)
branch: claude/upbeat-noyce-4d7859
worktree: .claude/worktrees/cool-spence-28c00c
---

# Six tools that move on Start

## Goal

The six templates in `MOVES_ON_START` (`tests/e2e/usability.spec.ts`) keep still when Start is pressed; the list is empty; shipped.

## Next

Measure with `USABILITY_REPORT=1 node scripts/e2e-run.mjs tests/e2e/usability.spec.ts -g "<id>"`, fix the template, drop its entry.

## Done

- none

## Tried

- none

## Files

- templates/chord-change-minute.html, chromatic-tuner.html, looper.html, sight-reading-listen.html, sing-back.html, gap-click-ramp.html
- tests/e2e/usability.spec.ts

## Leave alone

- Behaviour and sound of each tool.

## Needs a person

- none

## Verify

- usability.spec.ts passes with MOVES_ON_START empty.
