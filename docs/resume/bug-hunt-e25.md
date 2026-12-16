---
status: active
updated: 2026-12-16T21:30:00Z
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

Batch 1 (app only): C-1 `services/move.ts` keeps the best of both scores; C-5 drill-time guards in
`services/drill-timer.ts` + `practice/PlayRoutinePage.tsx`; E-2 retry and keep an unsaved build
(`workshop/useGeneration.ts`, `AiBar.tsx`, new `services/unsaved-build.ts`); F-5 clear Firestore's cache on
sign-out and deletion (`services/firebase.ts`, new `services/account-cache.ts`); K-2 alias map from
`firebase.json` redirects in `app/App.tsx`.
Batch 2 (rules + app): B-2/B-3 and F-4 in `firestore.rules` and `services/public-profiles.ts`.
Batch 3 (sandbox + Worker): I-2 `chromatic-tuner`, I-4 `interval-ear`, I-9/J-7 `chord-play-along`,
`sing-back`, `video-loop-practice`, G-4 both MusicXML readers (a real B♭ part: the MusicXML sample
"Actor Prelude" in Bryan's Downloads, clarinets `<transpose>` −1/−2).

## Done

- Surveyed every item and claimed the files.

## Tried

- none

## Files

- See the claims (`node scripts/claim.mjs`).

## Leave alone

- `apps/web/src/tool/`, `library/`, `i18n/` (website localization holds them); `sandbox/controller.ts`
  (Looper iPhone fixes).

## Needs a person

- none

## Verify

- `npm run checks`; rules suite; the e2e specs each item touches; golden path after deploy.
