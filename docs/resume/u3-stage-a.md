---
status: active
updated: 2026-12-17T16:12:26Z
session: U3 stage A (shared tool parts)
branch: claude/angry-wright-67f824
worktree: .claude/worktrees/angry-wright-67f824
---

# U3 stage A: shared tool parts in the SDK

## Goal

Add the shared SDK parts of [intuitive-app U3](../plans/intuitive-app.md) stage A (Settings section, mode switch,
progress row, Start with words, answer words, Enter/Escape), additive only, then ship sandbox + Worker.

## Next

Review `git diff main...claude/angry-wright-67f824`, merge into main, `npm run checks`, `npm run e2e:changed`,
rollback row, deploy `sandbox,worker` from a clean worktree.

## Done

- Parts in `packages/sdk/src/ui/parts/`: `<lab-settings-section>`, `<lab-mode-switch>`, `<lab-progress-row>`, `lab.answer`.
- `<lab-play-button kind="play|start|record" words escape-stops>`; Enter presses `button.lab-next` (ui/keys.ts).
- REFERENCE.md "How a tool behaves" and a parts table; sdk-names regenerated.
- Unit tests `ui/parts/parts.test.ts`; browser proof `tests/e2e/shared-parts.spec.ts` (passes).

## Tried

- none

## Files

- packages/sdk/src/ui/parts/, ui/keys.ts, ui/keys-overlay.ts, ui/elements/play-button.ts, ui/components.ts, index.ts (one block), REFERENCE.md

## Leave alone

- Templates: converting them is stage B.

## Needs a person

- none

## Verify

- `npx vitest run packages/sdk templates`; `npx playwright test tests/e2e/shared-parts.spec.ts` on spare ports.
