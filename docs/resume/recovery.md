---
status: active
updated: 2026-12-19T12:45:00Z
session: recovery
branch: claude/gifted-hawking-cb93c2
worktree: .claude/worktrees/fervent-sanderson-6df882
---

# Recovery and data safety (practice improvements rank 4)

## Goal

Plan items D-1, D-2, D-3 of `docs/plans/professionalization-pass-3.md#data-that-can-be-lost`: importing a tool file
never silently replaces one of your tools; a failed settings read never lets this device's settings overwrite the
account's; a routine interrupted by a reload picks up where it was. Tested against refresh, quota errors, account
switches, export round trips and late AI edits.

## Next

When the affected specs pass (recovery, library, your-tools, my-files, settings*, today, first-practice, calendar…),
merge `claude/gifted-hawking-cb93c2` into main, run `npm run checks`, then ask the orchestrator to ship (app only).

## Done

- c98fd36c: D-1 import asks, D-2 SettingsSync, D-3 routine progress, unit tests, recovery.spec.ts (4/4 pass).
- Follow-up: same-tool check ignores version; keeping off while another routine loads; docs, log, status.

## Tried

- none

## Files

- see `node scripts/claim.mjs list` (session "recovery")

## Leave alone

- Named setups chat works on the Library's saving code; coordinate before touching `services/tools.ts`.

## Needs a person

- none

## Verify

- `npx vitest run apps/web/src/library apps/web/src/app/settings-sync.test.ts apps/web/src/services/routine-progress.test.ts`
- `npx playwright test tests/e2e/recovery.spec.ts`
