---
status: done
updated: 2026-12-16T19:07:23Z
session: Bryan / Mac, T3 (Grok 4.7, archive rehydrate)
branch: main
worktree: .
---

# Rehydrate the archive

## Goal

Bring the archive and finished-plan history in line with work already on main.

## Done

- Finished plans moved to `docs/history/plans/`. Shipped parts of plans that still have a step left moved to `docs/archive/`.
- Pass 3 has a shipped table. The docs index no longer lists the finished plans as in progress.

## Verify

- `npm run plans` shows the finished stubs as done, and the open plans name only what is left.

## Needs a person

- none
