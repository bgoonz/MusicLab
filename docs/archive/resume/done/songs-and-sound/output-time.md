---
status: done
updated: 2026-12-16T22:00:00Z
session: Claude Opus 5.5 (output time, finished Grok 4.7's work)
branch: cursor/output-time
worktree: output-time
---

# One audio-time conversion

## Goal

The tool clock and the latency measurement share one function that turns an audio time into wall-clock milliseconds, with no Tone import in that function.

## Next

none: merged and deployed 16 December ([log](../../../../log/songs-and-sound/2026-12-16-output-time.md)).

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
