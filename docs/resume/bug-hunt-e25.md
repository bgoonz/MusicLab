---
status: active
updated: 2026-12-16T22:30:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, bug-hunt E25 fixes)
branch: claude/confident-mahavira-53e2a7
worktree: .claude/worktrees/apple-store-deploy-d60dc5
---

# Bug hunt E25: Bryan's eleven decisions of 16 December

## Goal

Build the eleven fixes Bryan decided in [E25](../human-tasks.md#e25) (findings in
[bug-hunt-2026-12-15.md](../plans/bug-hunt-2026-12-15.md)), with tests, in three batches, each merged and
deployed by this session. A-2 is not part of it. iOS 1.0 (29) and 1.0.1 (37) stay compatible.

## Next

1. Batch 1 (app only) is merged into `main` (`978a415f`) and goes out in the combined sandbox and app
   release of row `dcf75849` (sandbox live at `dcf75849`); check the app marker, then the batch live.
2. Batch 2 (rules, then app): B-2/B-3 and F-4, committed; the rules suite passes (33), and the five new
   tests fail on the old rules. Merge, checks, then deploy rules, then the app. What changed: `firestore.rules`
   (reserved names, `usernameStamps/{uid}`, a rename gives the old name back in the same batch, type
   checks, no future times, a post's author may delete its comments and likes, a comment's author its
   replies) and `services/public-profiles.ts` (the stamp in `saveProfile`, `deletePost` and
   `deleteComment` delete what hangs off them in batches of 450). Tests: `firestore-rules.test.ts`
   (emulator: `PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH npm run test:rules`) and
   `public-profiles.test.ts`.
3. Batch 3 (sandbox, Worker, app): I-2 `chromatic-tuner` (one A4 beside the modes' slots), I-4
   `interval-ear` (" chord" / " scale" / " progression" items, bare names still read), I-9/J-7
   `chord-play-along`, `sing-back`, `video-loop-practice` (`lab.carried()` start values), G-4
   (`ExcerptSchema.transpose`, both MusicXML readers, Sight Reading's "reads" set from it). New e2e:
   `ear-review.spec.ts`, `retired-carried.spec.ts`, one test each in `merge-chromatic-tuner.spec.ts` and
   `excerpts.spec.ts` (with a made-up `clarinet.musicxml` fixture; the real sample is copyrighted).

## Done

- C-1 `d003df15`, C-5 `a616b466`, K-2 `fc6727d0`, E-2 `930ee3a3` + `65fcc4df`, F-5 `6b526e40`; merged.
- G-4 confirmed on a published orchestral sample before fixing: the B♭ clarinets read a whole step above
  the flutes and violins at every shared moment.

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
