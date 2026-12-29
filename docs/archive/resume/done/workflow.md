---
status: done
updated: 2026-12-17T21:40:30Z
session: Grok workflow
branch: main
worktree: .
---

# Multi-agent workflow

## Goal

Cut repeated verification and context reads while preserving coverage and security.

## Done

- Merged as `2faa86b6` (implementation `81bfe96a`). Clean commits reuse a matching check. Each browser run has its own servers. `npm run status` has a short view.
- All 1,017 browser tests on `81bfe96a`. Four audio specs failed under load and passed alone in 35 seconds. The other 472 passed in 16.1 minutes. `media-open.spec.ts` passed on the merge (10 tests).
- `npm run checks` on `2faa86b6`: typecheck, lint, 3,480 unit tests (45 skipped), 307 Worker tests.
- Not deployed. The live site is unchanged. Pacing stays opt-in.

## Verify

- `node scripts/checks.mjs list 2faa86b6` shows the four standard passes. `npm run status -- --brief` is the short view.

## Needs a person

- none
