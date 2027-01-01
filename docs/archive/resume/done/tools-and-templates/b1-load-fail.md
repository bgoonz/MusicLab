---
status: done
updated: 2026-12-17T15:40:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, B1 load-fail-act)
branch: claude/b1-load-fail-act-f1ab2d
---

# B1: one way to load, fail and act

## Goal

Pass 3 package B1 (E-1 to E-9, E-14, E-15, W-7): no empty `<main>`, every failed load says why with Retry,
every sign-in failure shown, one Not-found page, a forced-fail test per page.

## Done

- Shared pieces `app/load.tsx`, `app/action.tsx`, `app/load-state.ts`; applied to every page that reads.
- `tests/e2e/b1-load-fail.spec.ts` (18 tests); review fixes in d64cd3ab.
- Merged into main as 0a1d433e; app live from edbdceb4 (with I1's headers), golden path 21/21.
  Log: [2026-12-17-b1-load-fail](../../../../log/tools/2026-12-17-b1-load-fail.md).

## Verify

- `pnpm exec vitest run apps/web/src/app/load-state.test.ts`
- `pnpm exec playwright test tests/e2e/b1-load-fail.spec.ts`
