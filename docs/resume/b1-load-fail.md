---
status: active
updated: 2026-12-17T17:30:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, B1 load-fail-act)
branch: claude/b1-load-fail-act-f1ab2d
worktree: .claude/worktrees/b1-load-fail-act-f1ab2d
---

# B1: one way to load, fail and act

## Goal

Pass 3 package B1 (docs/plans/professionalization-pass-3.md, E-1 to E-9, E-14, E-15, W-7): no empty `<main>`,
every failed load says why with Retry, every sign-in failure shown, one Not-found page, a forced-fail test per page.

## Next

Fix what the independent review finds, then merge into main, `npm run checks`, rollback row, `deploy.mjs app`, golden path.

## Done

- Shared pieces: `app/load.tsx`, `app/action.tsx`, `app/load-state.ts` (commit 1da277ad)
- Applied to every page that reads; 11 sign-ins and 3 sign-outs show failures; one Not-found page
- `tests/e2e/b1-load-fail.spec.ts` (18 tests, forced-fail switch) and older specs' wording (859456e0)
- 49 new strings in all five languages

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
