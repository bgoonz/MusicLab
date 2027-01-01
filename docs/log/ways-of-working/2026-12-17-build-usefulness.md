# Build reliability: musical usefulness (dry) and the server-side comparison

17 December 2026 · Claude Opus 5.5 · branch `claude/angry-herschel-91c0a9` · [plan](../../plans/ai-and-money/build-reliability.md)

## What changed

- **Acceptance corpus v2** ([README](../../../tests/acceptance/README.md)): new cases `pasted-image` (a synthetic
  chord chart only in the picture) and `mic-pitch` (a stubbed microphone hearing F3), a WebKit phone project
  (393 px) with a `fits` check, chord symbols read by the key check, and the Gap Click Ramp fixture seeded with
  80 BPM (its default became 70). New fixtures: image good/ignored, mic good/fixed/no-stop, Chromatic Tuner,
  `countin-wide` (phone only), `numerals-wrong` (passes the probes, fails the review).
- **`scripts/acceptance-bench.ts`**: the corpus as a benchmark set through the real generator with a fake
  model (`--dry`, `--dry-repair`), a runtime-repair pass (`--repair-from`), and a paid run's cost estimate
  (`--plan`). Paid runs are not wired. Graded mode now fails if any case of a run went ungraded.
- **`scripts/acceptance-review.ts`**: blind review packets, scoring and disputes; fixture answers in
  `tests/acceptance/fixtures/reviews.json`. **`scripts/acceptance-report.ts`**: counts, matching and coverage.
- **`scripts/a25-compare.ts`**: the A25 before/after comparison (browser and server kept apart, missing days,
  "<5" cells and small samples flagged); tested on made-up data and on the real queries against the Worker's
  schema in local SQLite.
- **Regression test** (`apps/worker/src/app.test.ts`): a run the Worker never finished reads as failed after
  the deadline, and the next build isn't refused as busy.

## Results

- Fixtures: 26/26 Chromium, 27/27 WebKit phone. Dry benchmark: 40 builds, 80 graded results, every case
  matched in both browsers, steps kept apart; the musical result is inconclusive by design (dry).
- **Live D1 read (once each, SELECT only, aggregates only)**: the three A25 queries, under Bryan's "Yes,
  read-only" (17 December, relayed by the orchestrator). Window: from 2026-12-08 00:00 UTC to the read at
  2026-12-17 20:37 UTC. 0 rows changed. 19 server runs, 1 never settled (5.3%, baseline 18.9%); 0 of 7 free
  runs failed; 4 of 12 paid holds failed, none with a recorded reason. Table in the plan.
- Paid-run proposal: pilot 16 builds, $15 cap (typical about $7); full 48 builds, $40 cap. Not run ([A32](../../human-tasks.md#a32)).

## Deployed

Nothing: tests, scripts and docs only.

## Left

- A25 (Bryan): the Admin → Growth grid and GA4 tables, then run `a25-compare.ts`.
- A32 (Bryan): yes or no to the paid pilot; then a session wires the paid mode with `capChat`.
- Next fix: record a coarse `failure_reason` on every failed paid hold (validation, cancel, deadline, relay).
- Gotcha for `docs/gotchas/testing.md` (held by another session when this was written): a WebKit phone
  acceptance run needs the display awake, like the e2e suite.

## Later: A25 after the ads pause

Bryan said on 17 December that the Google Ads campaign stays paused for the foreseeable future. The visits after
the delivery fixes are then mostly his own, so a GA4 before/after table would be too small to read. A25 now asks
only for the four GA4 custom dimensions (~5 min); the Growth grid and GA4 tables wait until ads restart or about
30 builds come from other people. Build quality meanwhile rests on the server numbers and the paid test (A32).
