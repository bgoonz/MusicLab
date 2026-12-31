---
status: blocked
updated: 2026-12-19T17:55:00Z
session: named-setups
branch: main
worktree: .claude/worktrees/angry-wright-67f824
---

# Named setups (practice improvements rank 3)

## Goal

Save named snapshots of one tool's settings and state, reopen each from the Library, edits kept apart.
Private, media local, no sharing yet. Feature doc: [setups.md](../../features/tools/setups.md).

## Next

Merged into main (`b2785887`); checks, rules tests (38) and 59 reachable browser tests pass there. Waiting for
the orchestrator to deploy `rules` then `app` (`node scripts/deploy.mjs release rules,app` after the rollback
row), then a live check: Save setup on /practice/online-metronome, the card on the Library opens it.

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
