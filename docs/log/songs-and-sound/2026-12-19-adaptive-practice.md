# Adaptive practice in Play It as Written

19 December 2026, Claude (Opus 5.5), session `adaptive-practice`, branch `claude/adaptive-practice`, merged into
`main` at `18cd030e`. Rank 2 of [practice improvements](../../plans/product/practice-improvements.md), handed out by the
orchestrator.

- **What a musician sees.** After a Tunes take with the beat, **Loop bar 2 at 70%** (or bars 2–3) appears under
  the result. It loops the bar with the most trouble (a missed or wrong note counts 1, another octave or off the
  beat ½), joined by its worse neighbour if that slipped too, at 70% of the chosen speed. Two clean takes in a row
  (at the pass mark) raise it 10 points; two misses lower it 10 (not under 40%); clean twice at the chosen speed
  goes back to the whole piece. **Back to the whole piece** leaves at any time. How it works:
  [sight-reading-listen.md](../../features/tools/play-it-as-written.md#loop-the-weakest-bars-19-december-2026).
- **Code.** `templates/sight-reading-listen.html` only (template version 11): pure helpers in the `drill-math`
  block, wiring in `finish()`. No SDK, protocol or host↔sandbox change; `lab.result` gains an optional
  `loop speed` measurement (an existing free-form field). The microphone detector (Codex's rank 1) was not touched.
- **Tests.** `sight-reading-listen.test.ts`: the weakest-bar choice and a scripted session (two misses slow it,
  clean pairs speed it up, a miss then the retry, back to the whole piece). `tests/e2e/adaptive-practice.spec.ts`:
  the real flow with a faked microphone, silent and headless. The existing Play It as Written, score-library and
  excerpt specs (26) pass. On `18c052e2` (both tools merged): `npm run checks` passed, and the 19 browser specs
  the two templates reach passed (233 tests). The full suite is the orchestrator's run before its app deploy.
- **Score Player** (template version 10, MIDI only, template-only): after a Wait for me run with wrong notes,
  **Loop bar N, waiting for you** loops the weakest bar in Wait for me; two clean passes in a row play it in
  time from 70%, 5% faster each pass, then back to the whole piece. [How it works](../../plans/songs-and-scores/score-player.md#phase-5-practising-against-it-medium).
  Tests: `templates/score-player.test.ts`, `tests/e2e/score-player-loop.spec.ts`; the existing Score Player,
  stave and lesson-score specs (11) pass.
- **Tab Riff Trainer: not done.** It has no microphone or MIDI input, so there is no take to find weak bars
  in; it needs listening for guitar and bass first. The orchestrator agreed to make it its own follow-up after
  Codex's rank 1 lands ([score-player.md](../../plans/songs-and-scores/score-player.md#phase-5-practising-against-it-medium)).
- **Also not done:** misses into `lab.review`; no real instrument check.
