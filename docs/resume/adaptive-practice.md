---
status: active
updated: 2026-12-19T12:00:00Z
session: adaptive-practice
branch: claude/adaptive-practice
worktree: .claude/worktrees/looper-countin-mic-bd8ae1
---

# Adaptive practice in Play It as Written (plan rank 2)

## Goal

After a scored Tunes take, offer to loop the weakest bars slower; raise the speed after clean repeats,
then go back to the whole piece. Score Player and Tab Riff Trainer come after this works.

## Next

Write the drill helpers (`drill-math` block) in `templates/sight-reading-listen.html` and wire them into `finish()`.

## Done

- none

## Tried

- none

## Files

- templates/sight-reading-listen.html, templates/sight-reading-listen.test.ts, tests/e2e/adaptive-practice.spec.ts

## Leave alone

- packages/sdk/src/input/analysis.ts (Codex, rhythm input)

## Needs a person

- none

## Verify

- `npx vitest run templates/sight-reading-listen.test.ts`; `npx playwright test tests/e2e/adaptive-practice.spec.ts`
