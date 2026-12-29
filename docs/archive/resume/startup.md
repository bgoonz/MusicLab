---
status: active
updated: 2026-12-19T18:33:40Z
session: Codex startup
branch: codex/startup
worktree: /Users/bryan/Developer/pl-startup
---

# Faster practice startup

## Goal

Reduce the wait for the first action and protect repeat visits. Merge and coordinate release.

## Next

Run the full Playwright suite on merged main. Codex startup is handling the release of rules, sandbox and app including rhythm input. Check other releases before writing the rollback row.

## Done

- Three-run baseline at 078f582b. 5.905–6.196 s cold, 0.819–0.927 s warm. Home 380.9 KiB.
- Guest startup scheduling, selected clicks, one Library query and regression tests. Standard checks passed, 38 rules tests and 5 focused browser cases passed. Home entry 194.5 KiB, overall 351.2 KiB.

## Tried

- Cold first run 4.98 s metronome, down from 5.91 s. Repeating all routes.

## Files

- scripts/measure-ready.ts, scripts/speed-serve.ts, docs/plans/performance-next.md

## Leave alone

- Score Player and chord analysis work in progress.

## Needs a person

- none

## Verify

- npm run speed:ready, npm run speed:home, npm run checks, npm run e2e:changed
