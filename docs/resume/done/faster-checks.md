---
status: done
updated: 2026-12-17T15:45:00Z
session: faster-checks
branch: claude/faster-checks-f49799
worktree: .claude/worktrees/faster-checks-f49799
---

# Faster checks and deploys

## Goal

Carry out docs/plans/faster-checks.md: parallel/skipping checks, faster lint, changed-only e2e, one golden path per release, each measured before and after.

## Next

None. Merged into main (daa9642c); `npm run checks` passed on it. Nothing to deploy (scripts and docs only); the docs reach Admin → Docs with the next Worker deploy.

## Done

- checks side by side in one heavy.sh lock: 51.8 s → 39.8 s
- ESLint cache: lint 2.3 s → 0.27 s warm; oxlint dropped (no gain beside the unit run)
- `npm run e2e:changed`: typical change 21 s vs full suite ~26 min
- `deploy.mjs release sandbox,app`: one golden path (129.5 s saved)
- rules.md, AGENTS.md, plan, status, log written

## Tried

- per-package content-hash skip: unit and Worker tests read docs/, so no key narrower than the tree is safe

## Files

- scripts/checks.mjs, scripts/deploy.mjs, package.json, eslint.config.mjs, playwright.config.ts, docs/rules.md, AGENTS.md

## Leave alone

- none

## Needs a person

- none

## Verify

- `npm run checks` passes on the merged main; timings in docs/log/2026-12-17-faster-checks.md
