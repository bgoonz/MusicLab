# AI build failures: diagnosis and guards (7 December 2026)

[Remaining work](../../../plans/ai-and-money/build-reliability.md)

## What was measured

All numbers below are read-only reads of live data, taken on 7 December.

**Admin → Growth analytics, last 30 days** (Firestore `analytics/{day}` counters, written by the browser):

|                                                     | Count | Share   |
| --------------------------------------------------- | ----- | ------- |
| Builds started (`gen_started`, auto-fixes included) | 48    |         |
| Finished (`gen_completed`)                          | 26    | 54%     |
| Failed (`gen_failed`)                               | 14    | **29%** |
| Neither (cancelled, or the tab closed first)        | 8     | 17%     |

By day, 4 December stands out: 18 started, 7 built, **10 failed**. 6 December: 4 started, 0 built, 2 failed.

**D1 (`practice-lab-free`), every run since launch:**

- `free_runs`: 20 runs. 17 ended well. 2 builds were "Timed out" after 1,591 and 1,719 seconds; that is the
  reclaimer closing a run nobody settled, not the 12-minute deadline. 1 visitor build from 6 December 18:27 is
  **still open**.
- `credit_holds` (paid runs): 17 holds. 12 ok, 1 failed, and **4 "expired"**: never settled, released 30
  minutes to 17 hours later by the next request.

So **7 of the 37 server runs (19%) were stranded**: the Worker never reached its `finally`, so the run was never
settled. Every one of them belongs to a day with a run of client failures.

Not available: `wrangler tail` history (it is live only), and the GA4 `build_failed` reasons (they only went
live today, 15:55 UTC). The paid runs are almost all one account, so the sample is small, and much of it is
probably testing.

## Why builds fail

In order of how much they explain:

1. **Runs stranded when the browser goes away (most of it).** `respond()` in `apps/worker/src/app.ts` ran the
   whole model call inside Hono's `stream()` and only handed the _settling_ to `waitUntil`, at the very end.
   When the browser disconnects (a closed tab, a reload, a phone locking, navigating away), Cloudflare cancels
   the request's unfinished promises. The `finally` that settles never runs. Then:
   - a free run keeps the user's slot (`busy_until`) for 15 minutes, so **every build they try next is refused
     as "busy"** and counted as failed in the browser. That is the 4 December pattern: 18 started, 10 failed,
     with only 2 failed runs in D1, so about 8 failures were refusals that never reached a model;
   - a paid run keeps its $1 hold, and the next paid request is refused ("Another paid request of yours is
     still running");
   - when the reclaimer closes a stranded run, it counts as a **failure**. Visitors get `failures: 1`, so one
     stranded trial ends that network's trial with "This network's visitor trial has been used".
     A Worker deploy during a run strands it the same way. There were several deploys on 4–6 December.
2. **No retry on provider errors.** An OpenRouter 429/5xx, an `error` chunk mid-stream, a network failure or a
   garbled chunk failed the build at once. A stream that dropped part-way was reported as "The model ran out of
   output space", which was wrong and told the user to lower the effort.
3. **A visitor's broken trial tool could not be fixed.** The Workshop runs a new tool and, if it throws in its
   first 2 seconds, asks for an automatic fix. For a signed-out visitor the Worker refused every fix with
   `signed_out`. A visitor's first impression ended on a broken tool and "Sign in to change or fix a tool".
4. **A real cut-off at the output limit ended the build** without a second try (`finishReason: "length"`).
5. **Truncated scripts got through validation.** `finalizeTool` checked the manifest and lint patterns, not
   whether the script was whole. A file cut off inside `<script>`, or with unbalanced braces, was saved and shown,
   and only failed when it ran.
6. **Runtime errors after two automatic fixes weren't counted.** The Workshop gave up with a message, but neither
   `gen_failed` nor GA4 heard about it, so the admin numbers under-report broken tools.

### Paid hold findings and decisions

- **Paid builds can't retry once they've spent half the hold.** `metered()` stops new calls at `PAID_HOLD_USD / 2`
  ($0.50). An Opus 5.5 high build costs $0.60–0.85 (D1 `cost_micro`). So a paid Opus build whose first file
  fails validation can never get its second attempt, and fails. The same happens after any call whose cost
  wasn't reported. Options: raise `PAID_HOLD_USD` for builds to about $2, or stop at 90% of the hold. Both
  change what a build can cost on the paid key ($276 of $300 left, expires 31 May 2027).
- **6 of the 12 successful paid runs were charged the full $1.00 hold.** That happens when a call's cost is
  unknown (`totals.unknown`). Either OpenRouter didn't report `usage.cost`, or a call failed part-way. It
  overcharges customers and needs a look at what OpenRouter returns on the paid key (a Worker log of one paid
  build would settle it).
- A visitor's automatic fixes count toward `VISITOR_DAILY_BUILDS` (10 a day, all visitors). That keeps the
  free budget safe ($15/month, $7.82 used this month), but a busy day could refuse a visitor's fix.

**Decided 7 December** (Bryan, through the orchestrator's decisions form). Built on branch `claude/paid-hold`:
a paid build holds about $2 (`PAID_BUILD_HOLD_USD`); a paid build retries after a dropped connection,
within the hold; only the known cost is charged; visitor fixes don't count toward the daily visitor limit.
Details: [credits.md](../../../features/app/credits.md#paid-hold-decisions-7-december-2026).

## The guards (branch `claude/build-reliability`)

| Failure class                                                                         | Guard                                                                                                                                                                                                                                                           | Where                                                 | Tests                                                                                                                                        |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Stranded runs (browser gone, deploy)                                                  | The whole run is handed to `waitUntil` from its start. A disconnect aborts the model call, and the run settles at once as failed, freeing the slot or hold.                                                                                                     | `apps/worker/src/app.ts` `respond()`                  | `app.test.ts` "keeps the whole run alive with waitUntil…" (the next build isn't refused as busy)                                             |
| Provider errors: 408/425/429/5xx, error chunk, network, garbled chunk, dropped stream | `OpenRouterError.transient`. `completeWithRetry` retries twice (1.5 s, 4 s), then tries the fallback model once. Bad keys, no credit, 4xx and cancelling are not retried.                                                                                       | `packages/generator/src/openrouter.ts`, `generate.ts` | `generator.test.ts` "build guards" ×4, "marks network failures…"; `app.test.ts` "retries a provider error, then builds on the backup model…" |
| Fallback model                                                                        | `BUILD_FALLBACK_MODEL` (default `anthropic/claude-sonnet-5.5`, `none` turns it off). It is only used after three failures in a row of the chosen model.                                                                                                         | `apps/worker/src/config.ts`                           | `app.test.ts` "uses no backup model when…"                                                                                                   |
| Paid retry after a refusal that cost nothing                                          | `metered()` no longer counts an HTTP refusal (nothing streamed) as unknown cost, so the retry may run.                                                                                                                                                          | `app.ts` `metered()`                                  | `app.test.ts` "lets a paid build retry a provider refusal that cost nothing"                                                                 |
| Visitor's broken trial                                                                | A visitor may ask for a fix of a tool the free AI built for that visitor (output hash matches). Changing a tool, or fixing anything else, still needs an account.                                                                                               | `app.ts` `/free/generate`                             | `app.test.ts` "lets a visitor's trial tool be fixed automatically, but nothing else"                                                         |
| Cut off at the output limit                                                           | It asks again for a compact file, without sending the cut-off reply back. It gives up only on the last attempt.                                                                                                                                                 | `generate.ts`                                         | `generator.test.ts` "asks again, more compactly…", "still gives up…"                                                                         |
| Truncated or unbalanced script                                                        | `structureProblems()`: an unclosed `<script>`, brackets that don't match, and unterminated strings, template literals, comments or regexes. The exact problem goes back to the model in the existing validation loop. No dependency, and it runs in the Worker. | `packages/generator/src/structure.ts`, `extract.ts`   | `structure.test.ts`: no false alarm on any of the 43 templates; catches templates cut at 30/50/70%                                           |
| Broken after two auto-fixes                                                           | Counted as `gen_failed` and GA4 `build_failed` (`reason: runtime_errors`).                                                                                                                                                                                      | `apps/web/src/workshop/useGeneration.ts`              | (counter only)                                                                                                                               |
| End to end                                                                            | Own-key build: a 503, then a cut-off script, then a whole file. The working tool is shown.                                                                                                                                                                      |                                                       | `tests/e2e/generate.spec.ts` "a build survives a provider error and a cut-off script…"                                                       |

Already in place before this branch and kept: the manifest/lint validation loop (two attempts with the exact
problems), the 12-minute deadline, and the Workshop's two automatic runtime fixes.

**Capability is unchanged.** Nothing narrows what a tool may do. The new check only rejects scripts that can't
parse, and it is proven quiet on every template. **Cost:** a retry happens only after a failure. The fallback
(Sonnet) costs less than Opus. The compact-file retry replaces what used to be a failed, but still billed, build.

## Before and after

- **Before:** 29% of browser-counted builds failed (14 of 48, 30 days). Another 17% ended with neither result,
  and 19% of server runs were stranded.
- **After (estimate):** the stranded runs and the "busy" refusals behind them should go to zero. That is most
  of the 14 failures: 10 were on the day with two stranded runs, and 2 on a day with a stranded visitor run and
  an expired hold. Provider hiccups and truncation now recover instead of failing. What can still fail: paid
  builds over half the hold (above), tools still broken after two fixes (now counted), and a run cut by a
  deploy that takes longer than Cloudflare's grace period. **Expected: under 5%.** It can only be confirmed on
  live data after a deploy. Check Admin → Growth "Failed" and the GA4 `build_failed` reasons a week after.

## Checks run on the branch

typecheck; root vitest 1,153 passed (16 new generator and structure tests); Worker vitest 190 (5 new); e2e `generate.spec.ts` 9 passed. The tall
Workshop preview test failed once, the known lost-click flake, and passed alone. Not run: `models.spec.ts`
(it needs `.env.local`), a real build against OpenRouter (that spends money).
