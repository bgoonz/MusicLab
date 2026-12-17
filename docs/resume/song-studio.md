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

1. **Blocked, waiting:** the branch's only failing check is `apps/web/src/i18n/catalogs.test.ts` (six new public-page
   texts). `apps/web/src/i18n/locales/` is claimed by the My files session; the orchestrator said to wait until My
   files is on main and it messages this session. Then: merge main into the branch,
   `npx tsx scripts/i18n.ts apply <file>` with the six texts (the translations are in the session scratchpad as
   `song-studio-i18n.json`; if it is gone, `npx tsx scripts/i18n.ts todo` lists them to translate again), commit.
2. `npm run checks` (was green except the catalogue test: typecheck, lint, worker; 136 e2e passed on spare ports).
   Rerun `tests/e2e/song-studio.spec.ts` after the note-joining change (commit 25a719c9), not rerun yet.
3. Review `git diff main...HEAD`, merge into main, rollback row, deploy sandbox, worker (applies migration 0021),
   app; golden path; log file; status.md lines.
4. After shipping: stems app side (upload with the ticket, keep stems on the device, mixer, `{ stem }` for analyze
   and transcribe), once Bryan has done E27 and the service has run once. Drum part in the score from the drum stem.
   Bass an octave up and fast repeated bass notes; melody from a full mix (22 to 76%).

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
