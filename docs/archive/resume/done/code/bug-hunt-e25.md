---
status: done
updated: 2026-12-16T23:05:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, bug-hunt E25 fixes)
branch: claude/confident-mahavira-53e2a7
worktree: .claude/worktrees/apple-store-deploy-d60dc5
---

# Bug hunt E25: Bryan's eleven decisions of 16 December

## Goal

Build the eleven fixes Bryan decided in [E25](../../../../human-tasks.md#e25) (findings in
[bug-hunt-2026-12-15.md](../../../../plans/code/bug-hunt-2026-12-15.md)), with tests, in three batches, each merged and
deployed by this session. A-2 is not part of it. iOS 1.0 (29) and 1.0.1 (37) stay compatible.

## Next

- Nothing: all eleven are live at `c42597d4`. See the [log](../../../../log/website/2026-12-16-bug-hunt-e25.md).

## Done

- Batch 1 (app): C-1 `d003df15`, C-5 `a616b466`, K-2 `fc6727d0`, E-2 `930ee3a3` + `65fcc4df`, F-5 `6b526e40`;
  live in the combined release `dcf75849`.
- Batch 2: B-2/B-3 and F-4 `5e0931c5` + `585c205e` (iOS 1.0 and 1.0.1 deletion order kept); rules live
  `5da22a9e`, app part with batch 3.
- Batch 3: I-2 `b9f8e8dd`, I-4 `3a8f8aa0`, I-9/J-7 `07c0668c`, G-4 `26d90c33`, generator tests `8b7ad1ab`;
  sandbox, Worker and app live `c42597d4`, golden path 21/21.

## Tried

- `community.spec.ts:308` failed now and then on the branch (the copy isn't found after going back);
  nothing in the batch touches tool records or that lookup. Measured side by side before shipping.

## Files

- See the claims (`node scripts/claim.mjs`).

## Leave alone

- `apps/web/src/tool/`, `library/`, `i18n/` (website localization); `sandbox/controller.ts` (Looper);
  `packages/sdk/src/input/output-time*`, `time.ts` (output-time).

## Needs a person

- none

## Verify

- `npm run checks`; rules suite; the e2e specs each item touches; golden path after deploy.
