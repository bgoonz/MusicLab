---
status: active
updated: 2026-12-18T18:15:00Z
session: Bryan / Mac, T3 Code (Claude Opus, audio skills)
branch: claude/press-sound-now
worktree: .claude/worktrees/press-sound-now
---

# Keys and frets sound at the press

## Goal

`<lab-keyboard sound>`, `<lab-fretboard sound>` and `lab.sound.hold` start their note at the press
(`lab.sound.pressTime()`, the audio clock + 10 ms), not at `Tone.now()` (+ Tone's 0.1 s look-ahead).

## Next

Read the full Playwright run (`npm run test:e2e` in the worktree). Green: review
`git diff main...claude/press-sound-now`, merge into `main`, rollback row, `node scripts/deploy.mjs sandbox`
(main also carries six-moves' template commits not yet on the live sandbox: say so in the row, or ask
that session first).

## Done

- `fc4a8bd0` the fix, a unit test and `tests/e2e/press-sound.spec.ts` (fails at 0.1 s on the old code).
- `b6716392` gotcha in `docs/gotchas/app-sdk-tools.md`.
- `npm run checks` passed on `fc4a8bd0`.

## Tried

- Moving the no-time default of `lab.sound.note` to now: rejected, tools that play inside a clock
  callback without `time` would sound 0.1 s early.

## Files

- packages/sdk/src/sound.ts, packages/sdk/src/ui/elements/keyboard.ts, fretboard.ts, keyboard.test.ts
- packages/sdk/src/reference-coverage.test.ts, packages/generator/src/sdk-names.ts
- tests/e2e/press-sound.spec.ts, docs/gotchas/app-sdk-tools.md

## Leave alone

- none

## Needs a person

- none

## Verify

`npm run test:e2e -- tests/e2e/press-sound.spec.ts`; on the live site, a key on Practice Randomizer's
keyboard sounds with no lag.
