# AI build reliability and quality

**17 December 2026 · High priority.** The guards shipped on 7 December and delivery tracking on 10 December.
Next, compare outcomes using [A25](../human-tasks.md#a25). Bryan approved the scoped read on
[12 December](../history/completed-owner-tasks-2026-12-16.md#a11). The results still need recording.

## Find where builds stop

1. Use the [aggregate queries and event breakdowns](../investigations/03-build-quality.md#3-what-i-need-from-bryan-aggregates-only-nothing-here-has-been-read).
   Record the reporting timezone, dates, missing dimensions and sample sizes. Compare full days after
   the 7 December release with the [baseline](../archive/archive-build-reliability.md) of 14 failures
   and 8 unresolved starts in 48 browser starts, plus 7 stranded runs in 37 server runs. Below 5%
   browser failures was an estimate. Keep the browser and server denominators separate.
2. For full days after delivery tracking shipped, report starts, model completions, saved previews
   running for two seconds, and terminal delivery failures. Separate first pass, automatic repair,
   manual fixes and reconnects where visible. A save failure can appear in both failure events.
   Use terminal counters for totals and GA4 for breakdowns. Flag missing outcomes and small samples.
3. Prioritize the largest reproducible loss. For stranded runs, unsettled holds or missing paid costs,
   trace [accounting](../features/credits.md#paid-hold-decisions-7-december-2026). For save, timeout
   or preview errors, reproduce the failing delivery path. If tools run but miss the musical task,
   isolate the requirement with a fixture before changing prompts. Record a regression test and
   repeat the comparison over the same number of full days.

## Test musical usefulness

- Run the [acceptance corpus](../../tests/acceptance/README.md) against known good and broken tools.
  Include its six case IDs in a benchmark set and verify that the grader actually matched each case
  before comparing runs. Use dry runs and fixtures first. Paid evaluations need separate approval and a cap.
- Add a pasted-image case, phone-width and WebKit coverage, and a stubbed microphone path.
  Use the reviewer key for musical correctness. Track first-pass and repaired results separately.
- Report counts, missing coverage, cost per passing tool when known, and the next fix or an inconclusive
  result. Use the same gates for [cost and speed experiments](ai-build-cost-and-speed.md).
