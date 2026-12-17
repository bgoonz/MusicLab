---
status: active
updated: 2026-12-17T20:15:00Z
session: Bryan / Mac, desktop app (Claude Fable 5.2, Song Studio 2)
branch: claude/song-studio-2
worktree: .claude/worktrees/song-studio-2
---

# Song Studio 2: open in one press, transcribe anything, print a real chart

*## Goal

One press in, one page out: open, record or pick a saved recording and get a lead sheet, chord chart and score,
saved as PDF. Design and contracts: `docs/plans/song-studio-2.md`; what it does: `docs/features/song-studio.md`.

## Next

Review findings and the full Playwright suite (running 17 Dec, spare ports 5283/5284), fix what they show, then
merge into main, `npm run checks`, rollback row, `node scripts/deploy.mjs release sandbox,worker,app`, check live.

## Done

- Main merged in (U3, i18n group 2). Writer: tempo, meter and bar line chosen by all readings together; 5 of 5 tests.
- Wired: `transcribe({ lines, onProgress })`, `lab.notation.songChart`, `songScore` `lines`/`shift`, chords-only scores.
- Template rewritten (version 3); Loop a Passage on the shared Settings and Play, off the exceptions list.
- `song-studio.spec.ts` rewritten: 3 of 3 pass. Screens and all three PDFs looked at, desktop and phone.
- Fixed on the way: `lab.media.analyze` timed out after 10 s in the tool while the app was still listening.

## Tried

- Other rhythm evidence and priors (4/4 favoured, weaker smoothing): no gain on held-out tunes; the rest is ambiguous.
- Copying `.env` into the worktree: refused by the permission rules.
- Not usable (licence): madmom's models, MuScriptor, ADTOF, Sheet Sage. Downloading from YouTube: ruled out.

## Leave alone

- `apps/web/src/tool`, `PracticePage.tsx` (U2) and `apps/web/src/i18n/locales/` (i18n).

## Needs a person

- E27: separation service (stems stay hidden until then). Whether YouTube links open to everyone (off by default).

## Verify

- `npx vitest run packages/sdk templates`, `npx playwright test tests/e2e/song-studio.spec.ts tests/e2e/media-open.spec.ts`
- `npx tsx tests/bench/roundtrip/report.ts` (seconds when cached; silent)
