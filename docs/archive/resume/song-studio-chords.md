---
status: active
updated: 2026-12-19T18:05:00Z
session: Bryan / Mac, T3 Code (Claude Fable, Song Studio chords and one-instrument scores)
branch: claude/chord-names
worktree: .claude/worktrees/song-lab-audit
---

# Song Studio: chord names, then one instrument's score

## Goal

Bryan, 19 December, on his own take ("Brit and Clean #07", one clean electric guitar, 120 BPM):

1. "The chords it is transcribing are not correct… starts with a Gmin6 but it's getting transcribed as Gmin."
2. The full score "picked up random notes from the chords. It was just one guitar track with mostly sustained
   chords and some notes played in the transitions."
3. In Instruments "guitar is missing but in this audio sample there was only guitar."
4. On the Lead sheet (the jazz chart) Play should play through the chart, not the original recording; "the
   audio that gets played for the jazz chart and the score itself should be roughly equivalent."
5. "The UI for the settings should look cleaner."
6. Test it by round trip: a score you have, its audio, and the same score back out. Research how open source
   work approaches the problem; rework the engine only if that is necessary.

## Done

- **1, release A** (this branch's first commit): sixths, ninths, added ninths, dim7, 7sus4 and aug named from
  the new `analysis.middle`; roots spelled by key; the tempo settled over two bars. See
  [the feature note](../../features/tools/song-studio.md#how-chords-are-named).

## Next

- Ship release A: `npm run checks -- release`, merge, rollback row, `node scripts/deploy.mjs release sandbox,app`.
- Release B: 2 to 6 above, in a fresh branch from main.

## Tried

- Tapering the treble chroma above G4: fixed the solo recordings' false ninths and cost the band songs four
  points of major/minor. The middle chroma is separate for that reason.
- Naming any tone that rang through half a chord's beats: one plain chord in three got a ninth on the band
  songs (the tune). Hence three beats in four and "nothing else beside the chord".

## Leave alone

- `tests/fixtures/chords/01` to `12`: their renders are unchanged (the new guitar voicing only acts when a
  chord tone would otherwise be missing).

## Needs a person

- Whether the separation service should move to a model with its own guitar and piano parts (item 3): it
  changes a paid service.

## Verify

`npx vitest run packages/sdk/src/chord-beats.test.ts apps/web/src/sandbox/chord-features.test.ts`;
`npx tsx scripts/chord-accuracy.ts --engine features`; `npx tsx tests/bench/song/report.ts`;
`E2E_FREE_API=https://free.test npm run test:e2e -- song-studio.spec.ts`.
