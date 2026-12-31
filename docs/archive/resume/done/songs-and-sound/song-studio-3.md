---
status: done
updated: 2026-12-18T20:15:00Z
session: Bryan / Mac, desktop app (Claude Fable, then Claude Opus 5.5, Song Studio 3)
branch: claude/song-studio-3
worktree: .claude/worktrees/song-studio-3
---

# Song Studio 3 (search term: SONG-STUDIO-3-HANDOFF)

## Goal

One thing on screen at a time, and a benchmark Bryan asked for: a full score with drums, played to audio,
heard by Song Studio and graded against the score. His last word: "Isn't 55% not good enough?" The score must
keep going up by real improvement, never by loosening the grade.

## Done

- Live from `e177b24c` (sandbox, Worker, app, 18 December; merge `7ef49506`): Song Studio version 4, the
  full-score benchmark, drums set the bars, notes fitted to a lone instrument's sound, drum hits on the nearest
  sixteenth, a hi-hat counted by its climb (`3658c2b7`), fixes from a Fable 5.2 review (`19f6879e`).
- Separated band score 32 → 55 → **66 %**; unseparated 18 %, 32 % after Fix timing. Held out
  (`tests/bench/song/drums-check.ts`): kick 92, snare 96, hat 96 F; bars right on seven of seven.
- [Log](../../../../log/songs-and-sound/2026-12-18-song-studio-3.md) · [plan and what comes next](../../../plans/songs-and-scores/song-studio-3.md#accuracy-what-was-done-and-what-comes-next)

## Verify

`scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts` (separated 66, mix 18 / 32);
`npx tsx tests/bench/song/drums-check.ts`; `tests/e2e/song-studio.spec.ts`.

## Needs a person

- [E30](../../../../human-tasks.md#e30): run the benchmark through the real separation service; whether to try Beat This!.
- [C26](../../../../human-tasks.md#c26): press Song Studio's Play on a real iPhone (Safari and the app).
