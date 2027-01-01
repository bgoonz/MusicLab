---
status: done
updated: 2026-12-17T16:55:10Z
session: U3 stage A (shared tool parts)
branch: claude/angry-wright-67f824
worktree: .claude/worktrees/angry-wright-67f824
---

# U3 stage A: shared tool parts in the SDK

## Goal

Add the shared SDK parts of [intuitive-app U3](../../../plans/tools-and-templates/intuitive-app.md) stage A (Settings section, mode switch,
progress row, Start with words, answer words, Enter/Escape), additive only, then ship sandbox + Worker.

## Next

None: stage A is live (sandbox and Worker `4a8bd5f2`). Stage B moves the tools ([log](../../../../log/tools/2026-12-17-u3-stage-a.md)).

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
