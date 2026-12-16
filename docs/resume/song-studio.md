---
status: active
updated: 2026-12-16T23:55:00Z
session: Bryan / Mac, desktop app (Claude Opus 5.5, Song Studio)
branch: claude/dazzling-lumiere-f06a38
worktree: .claude/worktrees/nice-chaum-292510
---

# Song Studio: a transcription tool (import, analysis, stems, score)

## Goal

Bryan, 16 Dec: "a fully featured very accurate transcription tool": import a song many ways, isolate tracks,
find the chord progression, tempo, key and sections, and produce a score. Plan: [song-studio.md](../plans/song-studio.md).
Phases ship one at a time: player and import, analysis, score, then stems once Bryan picks a route.

## Next

Build the synthetic song bench (`tests/bench/song/`): multi-track songs at known tempo, key and chords, scored
for tempo, key, chords and notes.

## Done

- Read the plan, the existing analysis (`chord-features.ts`, `chord-beats.ts`, `chord-timeline.ts`) and APIs.

## Tried

- none

## Files

- templates/song-studio.html, packages/sdk/src/song/, tests/bench/song/, docs/plans/song-studio.md,
  docs/features/song-studio.md

## Leave alone

- none

## Needs a person

- none

## Verify

- none
