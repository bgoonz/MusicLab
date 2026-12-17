---
status: blocked
updated: 2026-12-18T00:15:00Z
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

Wait for Bryan's look at [the log](../log/2026-12-17-u4-home.md). On his OK: merge main, `npm run checks`, the full
Playwright suite, rollback row, `node scripts/deploy.mjs app`. His answer on routines in the iPhone app is one
condition in `LibraryPage.tsx` (`!IS_NATIVE || calendarShown`).

## Done

- Built the five sections, the step picker (home and routine page), title and guide move; merged main (U2).
- 43 strings in five languages; U4 spec (6), Continue unit test, app Library test, two layout-shift cases.
- Old home specs updated; checks and e2e:changed run (see the log for what was flaky).
- Screenshots: WebP in `docs/archive/u4-home-shots/`, PNGs in the orchestrator's notes folder.

## Tried

- PNG screenshots in docs: over the Worker's 2 MB docs-picture cap; use small WebP.

## Files

- `apps/web/src/library/LibraryPage.tsx`, `library/home/`, `practice/RoutinePage.tsx`, `library/site-meta.ts`
- `tests/e2e/u4-home.spec.ts`, `practice/StepPicker.tsx`, the five locales

## Leave alone

- `library/ToolCard.tsx`, `library/PracticePage.tsx` (U2), `library/search-details.ts` (Song Studio 2)

## Needs a person

- Bryan looks at the branch's screenshots before merge.

## Verify

- `npm run checks`, `npm run e2e:changed`
