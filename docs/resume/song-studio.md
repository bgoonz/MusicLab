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

Paused 10 minutes at Bryan's request (17 Dec about 00:15 UTC). Then: in `apps/web/src/sandbox/drum-hits.ts` replace
the two `process.env` thresholds with constants (kick about 0.5, snare 0.5; sweep with the scratch script's logic:
F per drum on mix and stem, ±50 ms), add its test, then rerun
`scripts/heavy.sh npx tsx tests/bench/song/report.ts --notes` (stopped part way, about 30 minutes) for the melody
and bass figures. Then merge, `npm run checks`, deploy sandbox, worker and app.

## Done

- Stem routes researched; Bryan chose server Demucs (E27 is his sign-up and key).
- Song bench: 8 synthetic songs, `tests/bench/song/` (`report.ts` prints the table).
- `lab.theory.songMap` (sections, loops, numerals) and `lab.notation.songScore` / `toMusicXML` / `toMidiTracks`.
- Tempo 8/8, key 8/8, chord root 98.7 %, section bounds 96.9 % (plan, "Findings: analysis").

## Tried

- Snare band at 1.8–5 kHz with a flatness test: the kit's snare lives at 160–1,500 Hz; that band scores 98 % on the stem.

## Files

- templates/song-studio.html, packages/sdk/src/song/, tests/bench/song/, docs/plans/song-studio.md,
  docs/features/song-studio.md

## Leave alone

- none

## Needs a person

- E27. Stems: GPU host account and key

## Verify

- `npx vitest run packages/sdk/src/song tests/bench/song.test.ts`; `npx tsx tests/bench/song/report.ts`
