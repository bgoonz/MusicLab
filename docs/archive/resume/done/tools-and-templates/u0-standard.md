---
status: done
updated: 2026-12-17T15:40:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, U0 interaction standard)
branch: claude/hopeful-bohr-8febe1 (merged as e0974ded)
worktree: .claude/worktrees/faster-checks-f49799
---

# U0: the interaction standard and its test

## Goal

U0 of [the intuitive app plan](../../../plans/tools-and-templates/intuitive-app.md): `docs/interaction-standard.md`, linked from the
design system, `docs/README.md` and the SDK reference, and a template test with today's offenders as exceptions.

## Done

- [The standard](../../../../interaction-standard.md); links from the design system, the docs index, the plan and the
  friction review; its short form in `templates/README.md`, which the AI builder's prompt includes.
- `templates/interaction-standard.test.ts`: 21 templates as exceptions. The prompt names the section "Settings".
- Merged as `e0974ded`; Worker live at `a6b3cd47` (17 December).
- "How a tool behaves" in `packages/sdk/REFERENCE.md`, in the lean prompt's core; second Worker deploy.

## Verify

- `pnpm exec vitest run templates/interaction-standard.test.ts` passes; adding
  `<details id="advanced"><summary>Advanced</summary></details>` to `standard-metronome.html` fails it.
