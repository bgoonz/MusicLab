---
status: active
updated: 2026-12-17T10:10:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, U0 interaction standard)
branch: claude/hopeful-bohr-8febe1
worktree: .claude/worktrees/faster-checks-f49799
---

# U0: the interaction standard and its test

## Goal

U0 of [the intuitive app plan](../plans/intuitive-app.md): `docs/interaction-standard.md`, linked from the design
system, `docs/README.md` and the SDK reference, and a template test with today's offenders as exceptions.

## Next

Link the standard from `docs/README.md` and `packages/sdk/REFERENCE.md` (both claimed by other sessions: asked
the orchestrator), then review, merge, checks, rollback row, Worker deploy.

## Done

- Standard, test (`templates/interaction-standard.test.ts`), design-system link, templates/README.md bullet,
  AI prompt names the section "Settings".

## Tried

- none

## Files

- `docs/interaction-standard.md`, `templates/interaction-standard.test.ts`, `templates/README.md`,
  `docs/design-system.md`, `packages/generator/src/prompt.ts`

## Leave alone

- SDK source, Song Studio and Loop a Passage (Song Studio 2).

## Needs a person

- none

## Verify

- `pnpm exec vitest run templates/interaction-standard.test.ts` passes; adding
  `<details id="advanced"><summary>Advanced</summary></details>` to `standard-metronome.html` fails it.
