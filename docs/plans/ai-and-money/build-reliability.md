# AI build reliability and quality

**17 December 2026 · High priority.** The guards shipped on 7 December and delivery tracking on 10 December.
The server side is measured ([results](#server-results-17-december-2026): 1 of 19 hosted runs never settled,
a small sample). The browser side waits for traffic: the Google Ads campaign is paused for the foreseeable
future, so the Admin → Growth grid and GA4 tables ([A25](../../human-tasks.md#a25)) are deferred until ads restart
or about 30 builds come from other people; `scripts/bench/a25-compare.ts` turns them into the comparison. Musical usefulness:
the dry half is done ([results](#dry-run-results-17-december-2026)); a capped paid run waits for Bryan
([A32](../../human-tasks.md#a32), [proposal](#proposal-a-capped-paid-run)).

## Find where builds stop

1. Use the [aggregate queries and event breakdowns](../../investigations/03-build-quality.md#3-what-i-need-from-bryan-aggregates-only-nothing-here-has-been-read).
   Record the reporting timezone, dates, missing dimensions and sample sizes. Compare full days after
   the 7 December release with the [baseline](../../archive/plans/ai-builds/build-reliability.md) of 14 failures
   and 8 unresolved starts in 48 browser starts, plus 7 stranded runs in 37 server runs. Below 5%
   browser failures was an estimate. Keep the browser and server denominators separate.
2. For full days after delivery tracking shipped, report starts, model completions, saved previews
   running for two seconds, and terminal delivery failures. Separate first pass, automatic repair,
   manual fixes and reconnects where visible. A save failure can appear in both failure events.
   Use terminal counters for totals and GA4 for breakdowns. Flag missing outcomes and small samples.
3. Prioritize the largest reproducible loss. For stranded runs, unsettled holds or missing paid costs,
   trace [accounting](../../features/app/credits.md#paid-hold-decisions-7-december-2026). For save, timeout
   or preview errors, reproduce the failing delivery path. If tools run but miss the musical task,
   isolate the requirement with a fixture before changing prompts. Record a regression test and
   repeat the comparison over the same number of full days.

### Server results, 17 December 2026

The three read-only D1 queries of [Investigation 03](../../investigations/03-build-quality.md#3-what-i-need-from-bryan-aggregates-only-nothing-here-has-been-read),
run once each on 17 December at 20:37 UTC under Bryan's "Yes, read-only" (17 December, through the
orchestrator). Window: `started_at`/`created_at` from 8 December 00:00 UTC (the first full day after the
release) to the read, so the partial 17th is in. SELECT only, 0 rows changed, aggregates only.

|                                      | Baseline (every run to 7 Dec) | 8–17 Dec                       |
| ------------------------------------ | ----------------------------- | ------------------------------ |
| Server runs (free runs + paid holds) | 37                            | 19                             |
| Stranded or never settled            | 7 (18.9%)                     | 1 of 19 = 5.3% (95% 0.9–24.6%) |
| Free runs that failed                | 2 of 20 (both timed out)      | 0 of 7 (5 builds, 2 assists)   |
| Paid holds failed (charged nothing)  | 1 of 17                       | 4 of 12                        |
| Paid holds expired / unsettled       | 4 / –                         | 1 / 0                          |
| Reconnect store (`run_results`)      | –                             | 3 done, 0 unresolved           |

- Small sample (19 server runs, most likely Bryan's own testing): the stranded rate fell from 19% to 5%,
  but the interval reaches 25%. Holds include live-lesson relay holds, not only builds.
- **4 of 12 paid holds failed, and none has a `failure_reason`.** Only upstream (OpenRouter) errors record
  one, so a validation failure, a cancel, the deadline or a relay that didn't answer all look the same.
  Next fix: record a coarse reason on every failed hold, then repeat the comparison.
- Browser denominators (counters, GA4) aren't in yet: A25, deferred while ads are paused (Bryan, 17 December). Paste them into a JSON file and run
  `npx tsx scripts/bench/a25-compare.ts --input <file>` (format at the top of the script).

Step 3, reproduced locally (Worker tests on Node's SQLite with every migration, the same SQL as D1; no
`wrangler dev` needed): save failure, preview errors and timeout (`apps/web/src/workshop/build/delivery.test.ts`),
stranded runs and the reclaimer, expired or unsettled holds and the deadline (`apps/worker/src/ai/app-builds.test.ts`)
all already had regression tests and pass. One path had none and now does: a run the Worker never finished
is reported to the app as failed after the deadline, and the next build isn't refused as busy. No new bug
was found.

## Test musical usefulness

- Run the [acceptance corpus](../../../tests/acceptance/README.md) against known good and broken tools.
  Include its six case IDs in a benchmark set and verify that the grader actually matched each case
  before comparing runs. Use dry runs and fixtures first. Paid evaluations need separate approval and a cap.
- Add a pasted-image case, phone-width and WebKit coverage, and a stubbed microphone path.
  Use the reviewer key for musical correctness. Track first-pass and repaired results separately.
- Report counts, missing coverage, cost per passing tool when known, and the next fix or an inconclusive
  result. Use the same gates for [cost and speed experiments](ai-build-cost-and-speed.md).

### Dry-run results, 17 December 2026

Free: fake model, fixtures and the stubbed microphone only. Every result is corpus v2.

**Probe validation** (27 fixtures, `npx tsx scripts/bench/acceptance-report.ts`): 26 of 26 graded as expected
in desktop Chromium, 27 of 27 in WebKit at phone width (393 px). Before the fixes, v1 gave 15 of 17 in
Chromium: Gap Click Ramp's default had become 70 BPM (the "known good" template failed `tempo`), and the
key check skipped chords played as symbols, so `countin-none` no longer failed `key`. Both are fixed.

**The benchmark set** (`scripts/bench/acceptance-bench.ts --dry`): all 8 cases (the original six plus
`pasted-image` and `mic-pitch`), 3 runs, 40 builds, graded in both browsers (80 results):

| Step                                          | Arms                               | Builds | Graded (2 browsers) | Grader matched its case | Probes passed                 |
| --------------------------------------------- | ---------------------------------- | ------ | ------------------- | ----------------------- | ----------------------------- |
| First pass                                    | Opus 5.5 medium, Sonnet 5.5 medium | 16     | 32                  | 32                      | 0 (the placeholder must fail) |
| Validation repair (first answer unusable)     | Opus 5.5 low                       | 8      | 16                  | 16                      | 0                             |
| Runtime repair (fixing what the probes found) | Opus, Sonnet medium                | 16     | 32                  | 32                      | 0                             |

Each case's own input reached the model (picture, lesson notes, tool to repair: checked in the messages).
Every placeholder failed where it must (`start`; also `context`, `memory` or `preserved` by case). So the
plumbing, the case matching and the step split work. **The musical result is inconclusive by design:** a
dry run has no real tool to judge. Cost per working tool: unknown until a paid run.

**Musical review** (`scripts/bench/acceptance-review.ts`): blind packets, scoring against each case's reviewer
list, disputes left unjudged. The fixture answers score as expected, including `numerals-wrong.html`,
which passes every probe but spells G major with F natural: only the review catches it.

**Missing coverage:** musical correctness of real builds (needs people and a paid run); the microphone on
a real device (only a stubbed tone here); the probes still can't judge clef placement or numeral spelling
(the reviewer does); the brief call's cost in a real run.

### Proposal: a capped paid run

Not run. Needs Bryan's OK and a cap ([A32](../../human-tasks.md#a32)), and a session to wire a paid mode into
`scripts/bench/acceptance-bench.ts` first (the paid key through `scripts/add-paid-key.sh`, `capChat` from
`bench-plan.ts` so no call can pass the cap, live prices read before the first call).

|                                                | Pilot (suggested first)                                        | Full                    |
| ---------------------------------------------- | -------------------------------------------------------------- | ----------------------- |
| Builds                                         | 8 cases × 2 arms (Opus 5.5 medium, Sonnet 5.5 medium) × 1 = 16 | × 3 repetitions = 48    |
| Build cost, typical / worst                    | $6.78 / $43.63                                                 | $20.34 / $130.90        |
| Runtime repairs (one per tool the probes fail) | up to 16, about $0.20–0.35 each typical                        | up to 48                |
| Suggested cap                                  | **$15**                                                        | **$40**                 |
| Musician review                                | 16 tools, about 45 minutes, blind                              | 48 tools, about 2 hours |

Typical: one build call at 12,000 output tokens, a correction at the pilot's 25% rate, the brief on
Sonnet, prompt sizes measured from the real dry-run prompts (`--plan`), plan-table prices from 10
December, no cache discount (so typical is high). Worst: every attempt and retry at the 32,000-token
ceiling; the cap stops the run long before that. No model reviewer is proposed: people review.

What it answers: per arm and case, the first-pass probe pass rate, how many more pass after a runtime
repair, how many a musician judges right, and the cost per working tool. That is the first measurement
of "works as requested" for real builds, and it shows which case family loses the most (the next fix).
What it can't answer: whether Sonnet is as good as Opus. With 8 or 24 builds per arm a pass rate's 95%
interval is about ±20 to ±35 points, so only a large gap shows; an equivalence claim needs a larger,
agreed sample (Investigation 03).
