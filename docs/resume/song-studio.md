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

Live (17 Dec): the first release, then stems in the app (hidden until the service is set up).
[Log](../log/2026-12-17-song-studio.md)

1. **Stems service, waits for Bryan ([E27](../human-tasks.md#e27)).** When he has deployed `services/stems/app.py`
   to Modal: fix whatever the first deploy shows (lines marked UNSURE), post a real song with a Worker ticket, add
   the service's address to `connect-src` in `firebase.json` (and `apps/web/hosting-csp.test.ts`), have Bryan put
   the two Worker secrets, deploy the app, then separate a song on the live site. Check the stems line up with the
   song (AAC lead-in; `mixStems` has no lag correction) and note how real stems score.
2. Score accuracy: bass heard an octave up, fast repeated bass notes, melody from a full mix. Notes are cached per
   song in `.cache/listening-bench/song/<id>/*.notes.json` (`npx tsx tests/bench/song/report.ts --notes`).
3. Section names when verse and chorus share chords (soul-fsm-88, jazzy-dm-132).
4. Import by link (needs the other site to allow it, so it will often fail: decide whether it is worth it) and
   from the iPhone share sheet (native work, a new build). A better share picture.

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
