# Does an AI build reach a usable practice tool?

Research investigation · 9 December 2026

## Finding and decision

Measure successful delivery and the first meaningful practice action separately from successful generation. A build that returns HTML can still fail to save, start in the sandbox, or teach the wrong exercise. Use one evaluation that checks all three, then use its results to prioritize reliability, prompt, model, or runtime work. The same acceptance checks should gate token-spend changes.

## Evidence from the code and earlier incidents

- The [historical audit](../archive/archive-build-reliability.md#what-was-measured) counted 48 browser starts, 26 completions, 14 failures and 8 with neither outcome. It also found 7 of 37 server runs stranded. These are different windows and denominators, and the browser starts include automatic fixes. The ratio 14/48 is the historical browser failure rate, not a current estimate of the chance a user gets a playable tool. The [follow-up plan](../plans/build-reliability.md) records the 7 December rollout and the estimated under-5% failure target.
- The Workshop emits `build_done` and `gen_completed` after generation or recovery returns, before `deliver()` saves the tool, links the lesson if relevant, loads the preview, and watches for errors. An exception after the success metric may increment the failure metric for the same attempt. Automatic repair can also add an attempt, and the final repair failure has its own handling. [useGeneration](../../apps/web/src/workshop/useGeneration.ts)
- Reconnecting to a hosted run can recover work that the browser left behind. The browser's outcome, the server run's settlement, and the result the musician can open answer separate questions. Own-key builds need their own cohort because the hosted recovery and ledger evidence does not cover that path. [Run recovery](../../apps/web/src/services/run-recovery.ts) · [Worker endpoints](../../apps/worker/src/app.ts)
- The existing benchmark runs `generateTool`, saves generated tools and usage, and offers a fake-model `--dry` mode. A success there means generation got through the generator's checks. That loop does not execute the same sandbox actions a musician performs. The [builder prompt plan](../plans/builder-prompt-capabilities.md#proposed-not-run-an-ab-on-real-builds) already describes a six-prompt paired trial for combined SDK capabilities. Reuse those cases and add runtime and musical outcomes. [Benchmark CLI](../../scripts/benchmark.ts) · [Generator](../../packages/generator/src/generate.ts)

## First investigation: account for post-release runs

Use a date window tied to the deployed Worker, sandbox and website versions. Start with the current Admin → Growth and GA4 aggregates plus owner-approved aggregate D1 readouts. No real builds are needed for this step. Report raw counts and observation windows for each source. Segment create, change, manual repair, auto-repair, free, credits, and own key wherever the source supports it. Keep removed visitor builds visible in historical figures and exclude them from like-for-like account cohort comparisons. When scope or identifiers differ, present source totals side by side and leave the difference unresolved.

Proposed measurement for a diagnostic follow-up:

| Outcome | Meaning | Denominator |
| --- | --- | --- |
| Reaches provider | A generation job is admitted and a model call actually starts. Busy, limit, auth and moderation outcomes are shown separately where applicable. | User-initiated build intents |
| Validated candidate | Generator returns a candidate accepted by the validation pipeline. | Admitted build intents, with attempts reported separately |
| Delivered | The intended tool is saved and its preview becomes ready, including delivery after reconnect. | User-initiated build intents and separately validated candidates |
| Works as requested | A reviewer completes the primary practice task and sees/hears a musically correct result. In production, use a supported tool's first meaningful activity as a limited proxy and show coverage. | All test cases in the evaluation. In production, all intent counts with coverage stated and a separate eligible denominator. |
| Terminal outcome | First-pass success, success after repair, terminal failure, user cancel, or unresolved at a named follow-up horizon. Track time to resolve and whether allowed usage or credit was settled. | User-initiated build intents. Report a separate server settlement rate over accepted hosted runs. |

If aggregation cannot distinguish those outcomes, propose sanitized stage counters for the next cycle. Use a single logical intent and a distinct attempt in an approved diagnostic store only when necessary. No prompts, tool source, lesson notes, raw errors, user IDs, or unique run IDs in third-party analytics. Use coarse, pre-defined failure buckets and label unknowns. Segment by version and path, and avoid low-count public breakdowns. Include failure codes before provider start so admission issues do not look like model failures.

## Second investigation: evaluate an exercise a musician can use

Create a versioned corpus with fixed synthetic inputs, expected results, action scripts and the exact source snapshot. Include a simple request, multi-component requests, an existing-tool change that must preserve unrelated behavior and saved settings, a repair case, and requests with a pasted picture or long context where supported. Rotate reviewer order and hide the generation variant. Use both automated browser probes and a musical reviewer. Track disagreements and adjudicate before final counting.

| Case | Example acceptance probe |
| --- | --- |
| Gap click settings and start/stop | At a defined tempo the intended audible and silent bars alternate. Stop cancels the loop and a restart begins in the correct phase. |
| Combined notation and input | A defined note shows on the intended clef. Stubbed or real MIDI input at the right pitch advances the drill and the wrong pitch does not. Include a route for devices without MIDI only when requested. |
| Roman numeral practice with memory | Verify known chord/function examples by hand and check that progress survives reload. |
| Count-in and looping playback | Check bar alignment, subdivisions and the requested key with a fixed chart. Playback should stop and clean up. |
| Long lesson context or screenshot | Verify details found only in the supplied context and preserve any explicit constraints. Use synthetic material without participant data. |
| Edit or repair | Fix the named defect or apply the requested change, then replay the existing behaviors and saved settings the change was required to preserve. |

Grade each case on mandatory request fit and musical correctness, safety and permissions, ability to start, and completing the intended interaction. A blocking error or a major musical defect fails the case. Also record first-pass vs repaired success, repair count, latency, total usage and cost across attempts, and time to first useful action. When scoring a lighter model or prompt, compare paired outcomes by case family. A short run can find regressions and estimate variance. Advance to a larger confirmatory sample for a claim of equivalent quality, with the acceptable quality margin and costs agreed in advance. For observed proportions, give counts and intervals, especially in sparse cohorts. [NIST confidence interval guidance](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm)

## Execution and decisions

1. Start with the aggregate comparison and rehearse the tool-run rubric on curated fixtures, known bad examples and the fake-model dry run. Exercise stop, retry, restore and reconnect with stubs. Existing examples include [generation browser tests](../../tests/e2e/generate.spec.ts), [interrupted streams](../../tests/e2e/ai-stream-cut.spec.ts), and [generator tests](../../packages/generator/src/generator.test.ts).
2. If admission or unsettled runs dominate, prioritize recovery and accounting and repeat the release comparison. If candidates are valid but fail runtime, fix the recurring sandbox/delivery gap and keep the regression case. If tools start but miss musical requirements, investigate prompt/reference coverage, model routing or a template solution using the corpus.
3. Run a small, capped paid evaluation only after Bryan approves the spend. Keep models, effort, cache state, routing and runtime snapshot recorded. Where possible isolate one change and use comparable trials. Reject an intervention that shifts failures into automatic repair, breaks a required workflow or reduces musical correctness beyond the agreed margin, even if reported generation prices fall.

This investigation reviewed the repository and earlier evidence. It made no live builds, changes to production data, or claims about the current failure rate.
