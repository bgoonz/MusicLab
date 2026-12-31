# Score Player: no stray lines, every note followed, the playing note coloured

19 December 2026, Claude (Opus 5.5), session `score-player-fixes`, branch `claude/score-player-fixes`. From
Bryan's iPhone report (TestFlight build 41 era) on "Im wunderschönen Monat Mai" (Dichterliebe, Op. 48) with one
stave shown.

- **Stray vertical lines.** OpenSheetMusicDisplay 3.0 draws a beam across the piano's two staves (a run from one
  hand's staff to the other's) after every staff, aimed at both. With the upper staff hidden its stems ran up to
  where that staff would have been: up to 1,100 px lines from above the title. Now `RenderCrossStaffBeams` is off
  while one stave is shown (each staff beams its own notes) and back on with every stave
  (`applyVisibility` in `packages/sdk/src/sheet.ts`).
- **The cursor skipped notes.** With one stave shown, notes that cross from the hidden staff into the shown one
  are drawn there, but OSMD places its cursor by the staff the note belongs to: it stood still for five notes and
  jumped. With every stave shown it already followed every step.
- **No box: the notes playing are coloured.** OSMD's cursor still walks the score but is transparent. Each step's
  notes (heads, stem and flag; a shared beam keeps the ink), ties' later notes too, are coloured in
  `--lab-key-lit` (the keyboard's lit-key blue; `--lab-accent` is the ink's own colour, which is why the box was
  white in the dark theme) and put back when the next step that draws something plays, on Stop and at the end. A
  redraw (resize, zoom, stave shown) colours them again. Wait for me colours the same way. The move event's
  position gains `step`, and its box is the coloured notes' box.
- **Tests.** `tests/e2e/score-player-cursor.spec.ts` (WebKit, iPhone 13 size, silent): no line taller than 2.5
  staves with one stave shown; at 200% over bars 1–4, every step in order, a coloured note at each, every drawn
  note coloured at its turn, in the lit-key colour, the box fully transparent, ink back after Stop; with all
  staves and with one. `npm run checks` passed on the branch and on `main` after the merge (`f4726369`). Full
  Playwright suite: 1125 passed, 8 skipped, 2 failed under load (polyrhythm Speed up when clean, latency bench
  bluetooth-150), both passed alone with one worker.
- **Shipping:** the orchestrator deploys sandbox, Worker and app after Codex's release of `main`, writing the
  rollback row then, and sets up TestFlight build 42 with Bryan (he copies `apps/web/.env.local`).
- **Not changed:** `templates/score-player.html` (its phone scroll still reads the transparent cursor's
  position, which is right for the line). The iPhone app shows this only from the next TestFlight build.
