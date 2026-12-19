---
status: active
updated: 2026-12-19T17:45:00Z
session: adaptive-practice
branch: claude/adaptive-practice
worktree: .claude/worktrees/looper-countin-mic-bd8ae1
---

# Adaptive practice in Play It as Written (plan rank 2)

## Goal

After a scored Tunes take, offer to loop the weakest bars slower; raise the speed after clean repeats,
then go back to the whole piece. Score Player and Tab Riff Trainer come after this works.

## Next

Once `npm run checks` and the full Playwright suite pass on main, message the orchestrator
(`local_63390522-162f-4785-a339-70f94668dd18`) to deploy sandbox and app; then extend to Score Player.

## Done

- Play It as Written loop: `drill-math` helpers + wiring in `finish()`, template version 11 (`c5262628`).
- Unit test with a scripted miss / clean / retry session; e2e `tests/e2e/adaptive-practice.spec.ts` passes.
- Existing Play It as Written, score-library and excerpt specs pass (26).
- Merged into main at `18cd030e`; log and status line written.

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
