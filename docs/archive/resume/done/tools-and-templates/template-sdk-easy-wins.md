---
status: paused
updated: 2026-12-16T21:36:18Z
session: Bryan / Mac, T3 (Codex, template and SDK easy wins)
branch: codex/template-sdk-easy-wins
worktree: .claude/worktrees/template-sdk-easy-wins
---
# Template and SDK easy wins

## Goal

Review the template and SDK surfaces and run an interactive before-and-after comparison on localhost.

## Next

If this moves beyond local review, rerun `npm run checks` after the shared heavy-run lock clears.

## Done

- Local review uses the unchanged `5cdb8f23` sandbox and the worktree sandbox.
- Groove Pads restores the previous pattern after a preset load.
- Pad highlighting and steady pitch plotting do less rendering work.
- Typecheck, lint, focused unit tests, Worker tests, focused browser tests and the local comparison passed.

## Tried

- The full root unit suite was queued behind another worktree's full browser suite.

## Files

- `templates/groove-pads.html`
- `packages/sdk/src/ui/elements/pads.ts` and `pitch-trace.ts`
- `.cache/launch-template-sdk.sh` and `.cache/write-template-sdk-preview.py` are local preview files.
- [Audit and verification](../../../../log/tools/2026-12-16-template-sdk-easy-wins.md)

## Leave alone

- This branch is a localhost review. Keep production and the baseline checkout separate.

## Needs a person

none

## Verify

- Open [the comparison](http://localhost:5293/.cache/template-sdk-comparison.html?view=groove).
- `npx tsx .cache/verify-template-sdk-preview.mts` checks both sandboxes while the preview runs.
