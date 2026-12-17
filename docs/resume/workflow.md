---
status: active
updated: 2026-12-17T20:53:56Z
session: Codex workflow
branch: codex/workflow
worktree: /Users/bryan/Developer/pl-workflow
---

# Multi-agent workflow

## Goal

Cut repeated verification and context reads while preserving coverage and security. Bryan wants staged notes on main and one final implementation merge.

## Next

In /Users/bryan/Developer/pl-workflow inspect git status, then verify the cache and browser isolation edits. Finish selection, metrics and compact status before one merge.

## Done

- Audited at 5b03f5b7. A simulated dirty checkout skipped all checks. Full browser runs take about 26 minutes. Documentation appeared in 14 of 15 claim refusals.
- Branch created. This file on main is the checkpoint. Inspect git status and git log on the worktree before continuing.

- Implemented commit and command checks, atomic results and macOS deduplication. Focused checks and coordination tests passed 18/18.
- Added per-run browser identifiers, ports and traces. Community navigation and stave assertions are under test. Implementation is still in the worktree.

## Tried

- Both main checks timed out on tuner and looper-echo. Both files passed 14/14 with one worker and unchanged timeouts. Recheck before merging.
- No heavy concurrency increase. Timeouts under load need measurements first.

## Files

- scripts/checks.mjs, scripts/heavy.sh, scripts/status.mjs, scripts/e2e-changed.mjs, playwright.config.ts, tests/e2e

## Leave alone

- Live services, app code, secrets, hooks awaiting E26, other sessions' work.

## Needs a person

- none

## Verify

- Check dirty, changed commands and concurrent callers. Run isolated browser specs, compare status size and run npm run checks before commits and after merge. Review git diff main...codex/workflow.
