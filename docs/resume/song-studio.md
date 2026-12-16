---
status: active
updated: 2026-12-17T00:40:00Z
session: Bryan / Mac, desktop app (Claude Fable 5.2, Song Studio)
branch: claude/dazzling-lumiere-f06a38
worktree: .claude/worktrees/nice-chaum-292510
---

# Song Studio: a transcription tool (import, analysis, stems, score)

## Goal

Bryan, 16 Dec: "a fully featured very accurate transcription tool": import a song many ways, isolate tracks,
find the chord progression, tempo, key and sections, and produce a score. Plan: [song-studio.md](../plans/song-studio.md).
Phases ship one at a time: player and import, analysis, score, then stems once Bryan picks a route.

## Next

Run `scripts/heavy.sh npx tsx tests/bench/song/report.ts --notes` to get the first melody and bass note figures
(mix against stem), then add drum-rhythm transcription and write `templates/song-studio.html`.

## Done

- Stem routes researched; Bryan chose server Demucs (E27 is his sign-up and key).
- Song bench: 8 synthetic songs, `tests/bench/song/` (`report.ts` prints the table).
- `lab.theory.songMap` (sections, loops, numerals) and `lab.notation.songScore` / `toMusicXML` / `toMidiTracks`.
- Tempo 8/8, key 8/8, chord root 98.7 %, section bounds 96.9 % (plan, "Findings: analysis").

## Tried

- none

## Files

- templates/song-studio.html, packages/sdk/src/song/, tests/bench/song/, docs/plans/song-studio.md,
  docs/features/song-studio.md

## Leave alone

- none

## Needs a person

- E27. Stems: GPU host account and key

## Verify

- `npx vitest run packages/sdk/src/song tests/bench/song.test.ts`; `npx tsx tests/bench/song/report.ts`
