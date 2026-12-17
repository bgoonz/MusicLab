---
status: active
updated: 2026-12-17T23:10:00Z
session: u4-home
branch: claude/fervent-sanderson-6df882
worktree: .claude/worktrees/fervent-sanderson-6df882
---

# U4: home that starts practice

## Goal

Build U4 of [the intuitive app plan](../plans/intuitive-app.md#u4-home-that-starts-practice): Continue, Start
practicing (daily five), Your routines with New routine, Your tools, Build your own. Its own branch; Bryan looks
before merge. Do not merge or deploy.

## Next

Build `apps/web/src/library/home/` sections and rewire `LibraryPage.tsx`, then the e2e spec `tests/e2e/u4-home.spec.ts`.

## Done

- Read the plans, claimed files, took notes of the current page.

## Tried

- none

## Files

- `apps/web/src/library/LibraryPage.tsx`, `library/home/`, `practice/RoutinePage.tsx`, `library/site-meta.ts`
- `tests/e2e/u4-home.spec.ts`; locales wait for U2 to release `i18n/locales/`

## Leave alone

- `library/ToolCard.tsx`, `library/PracticePage.tsx` (U2), `library/search-details.ts` (Song Studio 2)

## Needs a person

- Bryan looks at the branch's screenshots before merge.

## Verify

- `npm run checks`, `npm run e2e:changed`
