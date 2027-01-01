---
status: done
updated: 2026-12-17T01:35:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, pnpm switch)
branch: claude/pnpm-switch
worktree: .claude/worktrees/apple-store-deploy-d60dc5
---

# Switch the repo from npm to pnpm

## Goal

pnpm installs and runs everything; `npm run <script>` keeps working; merged and deployed with the new
deploy-worktree procedure.

## Done

- Merged `02b891a7`; deployed sandbox, Worker and app at `76015fed` (golden path 21/21 after sandbox and app).
- [Log](../../../../log/ways-of-working/2026-12-17-pnpm-switch.md).

## Verify

- `pnpm install --frozen-lockfile --offline` in a worktree outside the repo; `pnpm run checks`; `npm run status`.
- Human task A31 (deny-rule twins): done by Bryan, `24f77b60`.
