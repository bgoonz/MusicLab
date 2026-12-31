---
status: done
updated: 2026-12-18T19:00:00Z
session: Bryan / Mac, T3 Code (Claude Opus, audio skills)
branch: claude/press-sound-now
worktree: .claude/worktrees/press-sound-now
---

# Keys and frets sound at the press

## Goal

`<lab-keyboard sound>`, `<lab-fretboard sound>` and `lab.sound.hold` start their note at the press
(`lab.sound.pressTime()`, the audio clock + 10 ms), not at `Tone.now()` (+ Tone's 0.1 s look-ahead).

## Done

- `fc4a8bd0` the fix, a unit test and `tests/e2e/press-sound.spec.ts` (fails at 0.1 s on the old code).
- `b6716392` gotcha in `docs/gotchas/app-sdk-tools.md`.
- Merged into `main` as `a2e16ec1`. Full Playwright on the branch: 1098 passed, 2 failed that pass alone.
- Not deployed by this session: it goes out with the next sandbox deploy.

## Verify

`npm run test:e2e -- tests/e2e/press-sound.spec.ts`; on the live site, a key on Practice Randomizer's
keyboard sounds with no lag.
