---
status: active
updated: 2026-12-19T12:40:00Z
session: named-setups
branch: claude/elated-gauss-0a0247
worktree: .claude/worktrees/angry-wright-67f824
---

# Named setups (practice improvements rank 3)

## Goal

Save named snapshots of one tool's settings and state, reopen each from the Library, edits kept apart.
Private, media local, no sharing yet. Feature doc: [setups.md](../features/setups.md).

## Next

Run `scripts/heavy.sh npx playwright test tests/e2e/setups.spec.ts --workers=1` and fix what fails; then
commit, merge into main, `npm run checks`, `npm run e2e:changed`, and ask the orchestrator to ship (rules + app).

## Done

- `services/setups.ts` (+ test), store wired in `app/services.tsx` and `services/firestore.ts`.
- `firestore.rules` users/{uid}/setups with rules tests (emulator: 38 pass).
- Tool page: ⋯ › Save setup (one press, Undo), `?setup=<id>` opens it, name editable in the notice.
- Library: Your setups section (only when there is one); guest → account move; export/import/delete.
- Share link drops `?setup=`.

## Tried

- none

## Files

- apps/web/src/services/setups.ts, tool/SaveSetup.tsx, library/home/YourSetups.tsx, tool/ToolPage.tsx,
  tool/SettingsLink.tsx, library/LibraryPage.tsx, services/data.ts, firestore.rules, tests/e2e/setups.spec.ts

## Leave alone

- none

## Needs a person

- none

## Verify

- `npx vitest run apps/web/src/services/setups.test.ts`; `PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH npm run test:rules`
