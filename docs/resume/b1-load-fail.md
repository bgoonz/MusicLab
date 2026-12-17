---
status: active
updated: 2026-12-17T15:00:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, B1 load-fail-act)
branch: claude/b1-load-fail-act-f1ab2d
worktree: .claude/worktrees/b1-load-fail-act-f1ab2d
---

# B1: one way to load, fail and act

## Goal

Pass 3 package B1 (docs/plans/professionalization-pass-3.md, E-1 to E-9, E-14, E-15, W-7): no empty `<main>`,
every failed load says why with Retry, every sign-in failure shown, one Not-found page, a forced-fail test per page.

## Next

Build `apps/web/src/app/load.tsx` (useLoad, useAction, PageLoading, PageLoadFailed, NotFoundPage), then apply page by page.

## Done

- none

## Tried

- none

## Files

- apps/web/src/app/load.tsx and the pages it is applied to (see claims)

## Leave alone

- Guides pages' copy (the localization task wraps them later)

## Needs a person

- none

## Verify

- `pnpm exec vitest run apps/web/src/app/load.test.tsx`, the B1 Playwright spec
