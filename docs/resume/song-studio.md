---
status: paused
updated: 2026-12-17T15:35:00Z
session: Bryan / Mac, desktop app (Claude Fable 5.2, Song Studio 2)
branch: claude/song-studio-2
worktree: .claude/worktrees/song-studio-2
---

# Song Studio 2: open in one press, transcribe anything, print a real chart

**Paused 17 December 2026 to save usage.** All work is committed on `claude/song-studio-2` (local, not pushed, not
merged, not deployed). The live site still runs the first release. No subagents or jobs are running.

## Goal

Bryan tested the first release and found it lacking (17 Dec). What he asked for:

1. Recording must lead to a transcription, plainly.
2. Open saved recordings (a Looper loop, a take, My files) in Song Studio.
3. A YouTube link gives a transcription.
4. Finish AI track separation; a new chat on Opus 5.5 guides him through the human setup (E27).
5. "Open a song" opens the file chooser at once, in other templates too.
6. "Write a score" must be good, tested by score → audio → transcription → same score?
7. "Save the chord chart" gives a PDF like a jazz real-book page, not a text file.
8. Frictionless UI, fast code, commercial quality. Cheaper subagents (Opus 5.5) for mechanical work; human tasks last.

Contracts and design: `docs/plans/song-studio-2.md` (on the branch).

## Done (on the branch)

- **Opening (2, 5; the app side of 1 and 3).** `lab.media.offer({ open: "file" | "record" | "saved" | "link", link })`,
  `canOpen`, `canOpenLink`, `stopRecording()`, `state.recording`, `state.source`. Saved recordings dialog, recording
  card, YouTube link capture (desktop Chrome/Edge, sound held in memory only, behind the `videoLink` feature, off).
  Loop a Passage uses it (version 10). Its agent reported 48 of 48 Playwright tests passing; unit tests 357 pass.
- **Jazz chart PDF (7).** `packages/sdk/src/song/chart.ts`, `songChart(score, { view: "chart" | "lead" })` →
  `svg(page)`, `pdf()`. 33 tests pass. Not yet reachable from a tool.
- **Hearing.** `note-lines.ts` decodes a whole song and single lines; repeated notes are now split by the rise in the
  sound. Right notes on single lines: 96 % on the pieces it was tuned on, 96 % on held-out ones.
- **Score writer (6).** `rhythm.ts` weighs every pulse, meter and bar line by evidence learned from written tunes.
- **Round-trip bench.** `tests/bench/roundtrip/`: `report.ts` (audio, 18 pieces), `learn.ts` (83 written tunes, fits
  `WEIGHTS`), `lines.ts` (single-line hearing), `tunes.ts`. Same-score F, new writer's first run → now:
  exact 30 → 58, human 40 → 54. Held-out written tunes: 69. The old writer's full baseline was never finished.

## Next

1. Finish the writer. `rhythm.test.ts` has **2 failing tests** (a plain tune gets double tempo; triplets). Known
   misses: half or double tempo (Für Elise, the ballad), 4/4 against 2/4, bar lines two beats off. `report.ts` takes
   27 s where it took 2 s, so time `readings()` on a long song and speed it up.
2. Wire it through: `lines` and progress from `controller.ts` and the SDK's `media.transcribe` (with a flag for old
   hosts); `lab.notation.songChart`, loaded lazily (75 KB); `REFERENCE.md` (also `pdf.defineShape`, `pdf.useShape`,
   which fail the `reference-coverage` test); `tests/bench/song/score.ts` still counts in sixteenths.
3. **Rewrite `templates/song-studio.html`** (not started): Open / Record / Saved / Link, listens and writes by itself,
   Lead sheet / Chart / Score views, Save as PDF first. Let the musician fix tempo (half, double), meter and where
   the bar starts, since some tunes are truly ambiguous. Never a dead end when no chords are found.
4. `song-studio.spec.ts` breaks on the new opening: add the `filechooser` line the other media specs have.
5. Merge main, `npm run checks`, `npm run e2e:changed`, full suite, rollback row, deploy, check live, docs.
6. Separation: start the Opus 5.5 chat for E27 (`services/stems/app.py` has never been run). It also needs the CSP
   `connect-src` entry and `hosting-csp.test.ts`.

## Tried

- Searching the weights one at a time on the 12 bench pieces: overfits (tuned 56 → 68, held out 56 → 43).
  `learn.ts` replaced it.
- The model's note starts alone can't tell a repeated note from vibrato.
- Chord-chart bars as a hint for one unaccompanied line: they mislead; used only where there is harmony.
- Copying `.env` into the worktree: refused by the permission rules, so it is done without.
- Not usable (licence): madmom's models, MuScriptor, ADTOF, Sheet Sage. Downloading from YouTube: ruled out.

## Files

- packages/sdk/src/song/, packages/sdk/src/{media,pdf,index}.ts, apps/web/src/sandbox/, packages/protocol/src/,
  templates/song-studio.html, templates/video-loop-practice.html, tests/bench/roundtrip/, services/stems/

## Leave alone

- `apps/web/src/i18n/locales/` (B1 load-fail session's claim)

## Needs a person

- E27: GPU host account, spend limit and secrets.
- Whether YouTube links open to everyone (YouTube's developer policies are a risk; off by default).

## Verify

- `npx vitest run packages/sdk/src/song apps/web/src/sandbox`; `npx tsc --noEmit`
- `npx tsx tests/bench/roundtrip/report.ts` (seconds when cached, about 9 min the first time; silent)
- Not run yet on this branch: `npm run checks`, the full Playwright suite, anything in real Chrome or Safari.
