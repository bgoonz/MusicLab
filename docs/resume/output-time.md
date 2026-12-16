---
status: paused
updated: 2026-12-16T21:20:00Z
session: Bryan / Mac, T3 (Grok 4.7, output time)
branch: cursor/output-time
worktree: output-time
---

# One audio-time conversion

## Goal

The tool clock and the latency measurement share one function that turns an audio time into wall-clock milliseconds, with no Tone import in that function.

## Next

Rebase onto current `main` (this branch is `42c45b76`), review `git diff`, and commit only this worktree's files by name. Do not deploy. `docs/status.md` on this branch and on `cursor/keystroke-numbers` both add a Work in progress row; keep both rows when the branches meet.

## Done

- `outputTimeToWallClock` is the one formula. The tool clock and `heardAt` both call it.
- Unit tests passed (32), including the new timestamp and fallback cases. Typecheck passed.

## Tried

- none

## Files

- `packages/sdk/src/input/output-time.ts`
- `packages/sdk/src/input/time.ts`
- `apps/web/src/sandbox/calibration.ts`

## Leave alone

- `apps/web/src/sandbox/controller.ts` (Looper session)
- `packages/sdk/src/reading/musicxml.ts` (bug-hunt session)

## Needs a person

- none

## Verify

- The timestamp path and the currentTime fallback match the old arithmetic
- Existing calibration tests still pass
