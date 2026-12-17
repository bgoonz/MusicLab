---
status: active
updated: 2026-12-17T15:00:00Z
session: faster-checks
branch: claude/faster-checks-f49799
worktree: .claude/worktrees/faster-checks-f49799
---

# Faster checks and deploys

## Goal

Carry out docs/plans/faster-checks.md: parallel/skipping checks, faster lint, changed-only e2e, one golden path per release, each measured before and after.

## Next

Measure the baseline: `time node scripts/checks.mjs --force` in this worktree.

## Done

- none

## Tried

- none

## Files

- scripts/checks.mjs, scripts/deploy.mjs, package.json, eslint.config.mjs, playwright.config.ts, docs/rules.md, AGENTS.md

## Leave alone

- none

## Needs a person

- none

## Verify

- `npm run checks` passes on the merged main; timings in docs/log/2026-12-17-faster-checks.md
