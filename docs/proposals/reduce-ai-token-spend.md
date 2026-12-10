# Reduce AI token spend while preserving tool quality

**Status** · Stages 1 and 2 built 10 December (behind a variant setting that defaults to today's prompt). The paid pilot ran on 10 December on Sonnet 5.5 and Haiku 5.5 for $8.22 of a $15 cap. In Bryan's blind rating the smaller prompt wasn't worse (5 better, 6 worse, 13 the same) at about half the cost ([results](#pilot-results-10-december)). **Rolled out 10 December** (Bryan: "Let's just do the smaller prompt"): `curated-v1` is the default for every host; `full` stays as the rollback (set `DEFAULT_PROMPT_VARIANT` back and deploy the Worker and the app). Every hosted build's calls are now recorded without user data (D1 `build_calls`) and summed on **Admin → System → Build usage**: cost per build, cache reads and writes, and the gaps between builds. Watch it for a week before the next experiment. This proposal covers Practice Lab's AI tool builder, including create, refine and repair. The [investigation](../investigations/07-token-spend.md) covers the evidence and adjacent AI paths.

## Decision

Instrument spend and quality per build, then test a smaller example set with the current model and full SDK reference. Compare that with the existing prompt before introducing retrieval, model changes or tighter output limits. Keep the current prompt available as the control and immediate rollback.

The investigation reproduced a 1,604,066-unit system prompt on `c05c0148`, measured in JavaScript UTF-16 units. Its 52 whole template examples account for 87.0% of the payload. The [prior prompt audit](../plans/builder-prompt-capabilities.md) measured about 1.54 million characters on an earlier snapshot. Neither measurement establishes actual provider tokens or cost. The current [prompt assembly](../../packages/generator/src/prompt.ts) still places the SDK reference, authoring conventions and all supplied examples in a stable system message. That yields a useful experiment with one variable. The SDK reference, capability combinations, permissions, manifest and user input can all stay intact while duplicate examples are reduced.

## Define success by what players receive

- **Primary economic metric** · Total upstream dollars divided by builds that deliver a playable tool and pass their task-specific checks. Include selection, retries, fallbacks, failed and cancelled attempts with known cost, and repair within the evaluation workflow. Report missing spend separately. Report total input, cached read, cache write, completion and reasoning counts separately where the provider exposes them.
- **Primary quality metrics** · First-response playability and end-to-end playability after the usual repair allowance. A playable tool validates, opens in the normal sandbox, starts successfully, and performs the requested musical task. On refinements and repairs, it also preserves unrelated behavior and saved settings.
- **Critical gates** · Zero new critical failures in the evaluation corpus, including incorrect musical scoring, broken audio start or stop, permission escalation, loss of saved data, unusable controls on phones, and an ignored explicit requirement.
- **Proposed promotion thresholds** · At least 25% lower cost per passing build under the observed cache mix and no material drop in first-pass or end-to-end playability. For a powered confirmation, require the one-sided 95% lower bound on candidate-minus-control quality to exceed −3 percentage points for overall end-to-end playability. Inspect first-pass results and complex, rare and each mode separately. A small pilot can expose regressions and size the confirmation study. It cannot establish equivalence.
- **Operating guardrails** · Track median and p90 time to playable tool, retries, truncations, fallback use, charge and settlement behavior, and performance by payer and provider. Pause on a critical failure, a worsening of retry/repair rates or a p90 regression over 10% during a comparable canary window. Predeclare denominators and minimum sample counts, and publish counts when sample sizes are small.

These thresholds are proposed decision criteria. Capture the baseline before finalizing a sample size or committing to a rollout.

## Stage 1 · Measure the existing path

1. Assign a version to the assembled prompt. Capture static characters, UTF-8 bytes, selected section and example IDs, and token estimates by model. Keep actual provider counts separate. Add a per-attempt observation at the completion boundary with phase, mode, resolved model/provider when returned, effort, finish reason, timings, usage and cost. Identify cache writes and reads separately. Use opaque run IDs and version identifiers. Keep user text, images, transcripts, and generated tools out of analytics.
2. Join selection and completion attempts to finalization, delivery and sandbox start. `build_done` fires ahead of delivery, and usage aggregation currently keeps the latest model label across attempts. Use provider activity totals or authorized aggregate reports to identify costs missing from dropped streams. For user-supplied keys, keep billing details local to the user unless a separately reviewed measurement design covers that path. [Generation loop](../../packages/generator/src/generate.ts) · [OpenRouter transport](../../packages/generator/src/openrouter.ts) · [Workshop](../../apps/web/src/workshop/useGeneration.ts)
3. Run offline checks for distinct phases, cancellation, missing usage, preserved settings, streaming disconnect/recovery and credits settlement. Use the same normalization and availability rules for the hosted Worker, browser own-key flow and local server. Produce a dry-run report with the exact commit, prompt sizes, prompt-family coverage, projected call matrix and cost ceiling.
4. Compare cache hit and write shares by model and endpoint, first request versus follow-up, time since previous matching request, and prompts before and after a release. OpenRouter documents endpoint affinity and cache read/write usage fields. Test the economics of the existing one-hour prefix versus a shorter TTL with a controlled comparison. The direct provider's listed multipliers are sensitivity inputs until the actual routed endpoint reports its usage and price. [OpenRouter prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching) · [Claude prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

## Stage 2 · Test one smaller prompt at the same model and effort

| Arm | Contents | Decision it informs |
|---|---|---|
| Control | Current complete static system prompt | Establish quality and cache economics on the same fixtures |
| B | Same reference, conventions and requirements, with a curated stable set of examples | Test the largest removable component while preserving one shared prefix |
| C, conditional | Same reference and contract plus deterministic, literal examples selected by requested capabilities and APIs in the base tool | Test if targeted examples recover specific quality gaps or improve economics further |

Start with roughly 10–12 examples and select them by demonstrated behavior, including event lifecycle, controls that fit on phones, audio clock, scoring, persistence, microphone and MIDI, notation, media and lesson/routine reporting. Use the SDK capability table to protect uncommon and new interfaces. Validate example references against the existing SDK drift check. Keep representative examples intact where timing, permission or lifecycle setup spans HTML and JavaScript. A candidate with low selection confidence can choose the wider set **before** making its first request. Any replay using the full prompt after a candidate failure must be bounded and counted.

A local dry assembly with 12 examples produced 584,495 UTF-16 units, a 63.6% reduction from 1,604,066. This is a sizing candidate, with no output-quality result. It kept Gap Click Ramp, Chord Play-Along, Interval Ear Trainer, Sing-Back, Play It as Written, Tab Riff Trainer, Score Player, Looper, Transcribe Helper, Video Loop Practice, Roman Numeral Decoder and Spaced Repetition Quiz. Before freezing arm B, audit examples for missing capabilities and remove examples that duplicate the same behavior. The full SDK reference remains in both arms.

**Re-audit, 10 December (main `4b759f8c`, 50 templates after the dedupe).** The 12 above left out every example of `lab.tuning`, `lab.analysis` and `<lab-tuner>`, of `lab.export`, `lab.render` and `<lab-pads>`, of `lab.notation`, `lab.voicings` and `<lab-staff-input>`. Score Player, Roman Numeral Decoder and Interval Ear Trainer duplicated behavior other picks show. Arm B is now **`curated-v1`, 13 examples**: Chord Play-Along, Functional Ear (replaces Interval Ear and adds `lab.voicings`), Gap Click Ramp, Groove Pads (export, render, notation), Intonation Drone (tuning, analysis, tuner), Key Signature Writer (staff input), Looper, Play It as Written, Sing-Back, Spaced Repetition Quiz, Tab Riff Trainer, Transcribe Helper and Video Loop Practice. Between them they use every lab namespace, `<lab-*>` element and permission any template uses except three that one template each uses: `lab.randomizer`, `<lab-sheet>` and `lab.pdf` (the reference documents all three). Size: **623,474 UTF-16 units, 61.1% less than the full 1,601,630.** A test fails if a listed template disappears or a template gains a capability no curated example shows ([list and reasons](../../packages/generator/src/prompt-variants.ts)).

If pursuing C, cache a single stable core before adding variable examples. Select SDK sections and examples via checked-in capability mappings and API inspection first. Avoid an additional model call for retrieval until the deterministic baseline reaches its limit and the full end-to-end cost justifies it. When a source cannot be mapped reliably, select wider context. Measure image-only requests and cross-capability requests separately.

## Stage 3 · Evaluate the outputs and the invoice

Build a reproducible corpus of about 60 synthetic or project-authored tasks, with 30 create, 15 refine and 15 repair. Overlap tags for timing, pitch, chords, notation, microphone, MIDI, saved settings, imported media, accessibility and rare SDK combinations. Include vague requests, image references, clean and messy lesson notes, long older tools and precise edits that must preserve the rest of a file. Reserve a held-out set before choosing examples. The initial 12-fixture pilot is a subset of the development set, with create/refine/repair and at least four combinations. Two arms mean 24 primary evaluations **before** retries. Keep real lesson and customer files out of the fixture set.

- Freeze the prompt version, model, effort, runtime, test input and evaluator before comparing arms. Use matched fixtures and blind review of musical correctness and usability. Record actual endpoint and cache readings. Counterbalance order and run cold-start and warm-cache observations separately. A short sequential benchmark artificially warms one prefix and can misrepresent intermittent traffic.
- Extend the [existing harness](../../scripts/benchmark.ts) for variant, refine and repair fixtures and independent grader outputs. Its `--dry` mode checks plumbing with fabricated usage. Run existing validators and sandbox checks on generated tools, then verify musical intent with fixture-specific assertions and manual listening where necessary. Include the time and cost of developer or user intervention in the secondary results.
- Show paired outcomes, discordant cases, absolute pass-rate differences and confidence bounds. Repeat stochastic or borderline cases, and leave held-out failures in the reported denominators. Use the pilot's disagreement rate and budget to size the powered study. Compare costs using total spend divided by passing tools, weighted to representative usage where authorized.
- Set the paid test ceiling before any calls. Use the endpoint's verified input, cache-write, output and reasoning pricing, eligible request size, and a bounded upstream call count per fixture. Preflight every fixture and stop before the next call when worst-case remaining cost would exceed the approved cap. A cold-write worst case is safer for authorization than a warm-cache estimate.

### Cost sensitivity to cache and retries

For each routed endpoint, partition input into uncached, cache-write and cache-read units. Multiply each bucket by its own rate, then add billable output and selector cost. Count reasoning within output when the provider already bills it there. For costs reported by OpenRouter, use the reported total and reconcile unknowns separately. Cache-warmed traffic can pay little for a large prefix while still submitting the same context length.

An illustrative prefix comparison uses 100k input tokens purely as a unit of calculation. At $4 per million uncached, $0.20 per million read, $5 per million five-minute write and $8 per million one-hour write, the same prefix costs $0.40 uncached, $0.02 on a read, $0.50 on a five-minute write and $0.80 on a one-hour write. In a window of four equal requests, one one-hour write plus three reads costs $0.86, versus $1.60 with no cache. For a prefix that receives one request in the window, the write costs twice the uncached price. Compare TTLs against actual request spacing. These examples use reference Opus 5.5 rates and exclude the variable suffix, output and retries. They are scenarios, not the cost of a Practice Lab run. [OpenRouter Opus 5.5](https://openrouter.ai/anthropic/claude-opus-5.5) · [OpenRouter prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching)

Also calculate the retry break-even point. If the baseline costs $1.00 per passing task and a candidate initially spends $0.60, a full $1.00 fallback in more than 40% of otherwise successful cases erases the initial savings, before counting missed tasks or longer waits. Use measured per-attempt outcomes in the real comparison.

## Priced pilot plan (as first proposed; run instead with a $15 cap and lighter models, see [results](#pilot-results-10-december))

Built on 10 December; everything up to the paid call is in place and tested with a fake model. Reproduce the numbers with `npm run bench -- --dry` (no network, no spend).

| | |
| --- | --- |
| Arms | `full` (today's prompt, 1,601,630 units, prefix `8e4dba6e…`) and `curated-v1` (623,474 units, prefix `20ee4fc1…`) |
| Fixtures | The 12 pilot fixtures in [`scripts/bench-fixtures.ts`](../../scripts/bench-fixtures.ts): 7 create (incl. lesson notes and one rare feature arm B has no example of), 3 refine, 2 repair. 6 more are held out. |
| Fixed | Claude Opus 5.5, medium effort, Auto off, no fallback model, 2 validation attempts, 1 transient retry, output ≤ 32,000 tokens (the hosted paid ceiling), one evaluation at a time, arm order alternated per fixture |
| Calls | 24 evaluations; about 30 calls expected, 96 at most |
| Estimate | **about $14** at the reference Opus 5.5 rates ($4 in, $20 out, $0.20 read, $8 one-hour write per M): one cold write per arm, then reads, ~12k output tokens, a quarter needing a correction |
| Worst-case ceiling | $361 if every one of the 96 calls were a cold one-hour write of its whole input at 3 characters per token with the full output ceiling. Not a forecast, but why the run needs a cap. |
| Cap | **Proposed: `--cap-usd 40`.** The runner stops before any call whose worst case would pass the cap, counts a call with no reported cost at its worst case, and writes every result as it goes. |

**What Bryan decides:**
1. Whether to run it, with which cap (proposed $40) and on which OpenRouter key. The script reads `OPENROUTER_API_KEY` from the local `.env`; it should be the paid key (**$300 in total, expires 31 May 2027**), never the free key (**$15 a month**). $40 is about 13% of the paid key.
2. Check the routed endpoint's prices on OpenRouter's Opus 5.5 provider page the day of the run; if they differ from the reference rates, the estimate changes, the cap guard does not.
3. Blind review afterwards (about 45 minutes): the 24 tools in shuffled, unlabelled pairs, rated on the fixture's checks, with Investigation 03's browser probes run first where they exist.

**How to read it:** per result, `attempts` gives every call's role, cache reads and writes, reasoning and cost, and `prompt` the prefix hash. Compare cost per passing tool, first-pass and final pass rates, and cache write vs read tokens per arm. Twelve pairs can only catch a large regression or show the curated arm is not worse on the fixtures it covers; they can't prove equivalence (zero failures in 12 still allows a ~22% failure rate). If arm B is no worse and cheaper, the next step is the 60-fixture powered comparison or an internal canary behind the variant setting, not a rollout.

**Command, once approved:** `npm run bench -- --cap-usd 40` (results in `bench/results/prompt/`).

## Pilot results, 10 December

Bryan approved the pilot with a **$15 cap and lighter models** instead of Opus at $40, and asked for the comparison in the admin panel with a way to publish tools he likes. Models: **Sonnet 5.5** (the hosted default build model) and **Haiku 5.5**, both at medium effort, both arms on the same model. Prices read from OpenRouter's model list that day: Sonnet $2 in / $10 out / $0.10 cache read / $4 one-hour write per million tokens. Haiku charges prompts from 100k tokens $0.50 / $2.50 / $0.05 / $1, and both arms are that long. Both have a 1M-token context, so the full arm (about 409k–546k tokens) fits and neither model was dropped. Opus wasn't run.

The run used a separate OpenRouter key with a $15 total limit; the runner checks the key with OpenRouter first and refuses one whose limit resets (the free key). Sonnet ran with `--cap-usd 12`, then Haiku with what was left (`--cap-usd 8.5`). **Actual spend: $8.22** by OpenRouter's count of the key's usage ($6.01 Sonnet, $1.94 Haiku), $8.30 by the reported call costs. Neither run reached its cap.

| Model (medium effort) | Prompt | Built | First try | Calls | Cost | First call (cache write) | Later builds, each | Cache written / read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sonnet 5.5 | full | 12/12 | 12 | 12 | $4.18 | $2.69 | ~$0.13 | 665k / 7.31M |
| Sonnet 5.5 | curated-v1 | 12/12 | 12 | 12 | $2.10 | $1.05 | ~$0.09 | 250k / 2.75M |
| Haiku 5.5 | full | 12/12 | 11 | 13 | $1.29 | | | 665k / 7.98M |
| Haiku 5.5 | curated-v1 | 12/12 | 12 | 12 | $0.74 | | | 250k / 2.75M |

**What it shows so far.** On both models every tool built, and all but one on the first try (Haiku, full arm, one correction call). The smaller prompt **halved the cost** on both models: on Sonnet, $2.10 against $4.18. Most of the gap is the first call's cache write ($1.05 against $2.69); once the cache is warm, each build costs about a third less ($0.09 against $0.13). Each arm wrote its cache about once and read it after, as planned. Sonnet built in about 35 seconds a tool with either prompt. On Haiku the curated arm wrote more output (133k against 83k tokens) and took longer (42 s against 25 s). The tools were about the same size (11–12k characters).

**Bryan's blind rating (10 December, all 24 pairs).** He played each pair in the admin comparison with the arms hidden. Arm order was shuffled per pair.

| | Smaller prompt better | Full better | About the same |
| --- | --- | --- | --- |
| Sonnet 5.5 | 1 (silent bars) | 3 (MIDI sight-reading, ii–V–I lesson, randomizer) | 8 |
| Haiku 5.5 | 4 (silent bars, groove builder, ii–V–I lesson, randomizer) | 3 (MIDI sight-reading, loop file, drone) | 5 |
| **Both** | **5** | **6** | **13** |

- **Edits and repairs (10 pairs): no difference.** All were rated the same; four came back identical character for character. Here the smaller prompt is about 20–40% cheaper per call for the same result.
- **New tools (14 pairs): a split, no clear winner.** 5 to 6, with 3 the same. The model changed the verdict on the same request (the ii–V–I lesson and the randomizer went one way on Sonnet and the other on Haiku), which looks like noise rather than a prompt effect.
- **One consistent loss: MIDI sight-reading.** The full prompt won on both models. On Haiku, Bryan noted the smaller prompt's tool didn't show which computer keys to play. That's worth checking against the curated examples (`<lab-score>` plus MIDI input) before a canary.
- **The randomizer** is the one fixture whose capability (`lab.randomizer`) no curated example shows. It went to the full prompt on Sonnet and the smaller one on Haiku, so there's no evidence yet that the missing example hurts.
- Bryan's notes also flagged errors in some tools on both arms (Haiku groove builder; a Haiku MIDI tool that didn't work). Those count against the model, not the prompt.

**Reading.** On these 24 pairs the smaller prompt is **not worse** and costs **about half**. With 24 pairs that's not proof of equivalence: zero net difference still allows a real loss of a few pairs in 20. As planned, the next step is not a rollout but either the larger comparison (60 fixtures, roughly $15–20 on Sonnet at these prices) or an internal canary behind the variant setting, after a look at the MIDI sight-reading gap. The run files are in `bench/results/prompt/` of the branch's worktree (git-ignored); import them on the live admin page with **Import a run file**.

## Stage 4 · Roll out or keep the baseline

**10 December, evening: per-request picks (`curated-v1-picked`, now the default).** Bryan asked for "the best compromise between quality, speed and cost". The 13 curated examples stay the cached core, byte-identical to `curated-v1`, so they share one cache. For a **new tool** only, up to two more templates whose file name or title share rare words with the request go in a second block after the core, with a 5-minute cache breakpoint for the build's own correction call (`packages/generator/src/example-picker.ts`; word overlap weighted by rarity, no AI call). Vague requests, refines and repairs get nothing extra and cost exactly what `curated-v1` does. Paid check on Sonnet 5.5, the four pilot requests where picks happen (silent bars, MIDI sight-reading, drone, randomizer): all 8 tools built first try; picks added about $0.03–0.05 to a warm build ($0.11–0.13 vs $0.08) and no time (26–47 s either way); OpenRouter counted $1.30. A cold build still costs about $1.05 for the core write against $2.69 for the full prompt, so with builds far apart the picks are about 4% extra. Quality wasn't rated: the four pairs are on Admin → System → Prompt comparison for Bryan. Rollback: `DEFAULT_PROMPT_VARIANT = "curated-v1"` (or `"full"`), deploy the Worker and the app. Build usage shows `curated-v1-picked` as its own row.

**10 December:** Bryan chose to roll out `curated-v1` to every host directly, without the canary below: a weaker build can be refined, at about half the cost and with less waiting on Haiku-class models. The stop switch is `DEFAULT_PROMPT_VARIANT` in `packages/generator/src/prompt-variants.ts`. What to watch on Admin → System → Build usage: cost per build, calls per build (more corrections would show here first), and whether the 1-hour cache still pays for itself (`Caching paid N% of the uncached price`; over 100% means builds are too far apart and a 5-minute or no cache would be cheaper). The MIDI sight-reading gap from the blind rating is still open.

After quality and cost evidence support a candidate, deploy behind a server-side variant setting. Start with an isolated internal run, then a small cohort of eligible hosted traffic with stable assignment for the build and its follow-up attempts. Analyze free and paid separately. Leave the own-key default at the baseline until that path is evaluated across representative selected models. Keep routing, user permissions, content validation, charge calculation, repair limits and public UX constant during the prompt experiment. Use a stop switch that restores the baseline without altering saved tools, existing credits or in-progress runs.

If spend falls and the quality result is inconclusive, increase the sample only after pricing the next step. If quality drops on a well-defined family, route that family to the wider context and reevaluate the combined policy. If total cost per passing build rises through retries or cache fragmentation, keep the baseline even if the initial prompt is shorter.

## Follow-on experiments

Test these singly after the prompt comparison. Each adds a different failure mode.

- **Avoid generation where a template already does the job.** Show the exact preconfigured tool as an option with a user override. Count unnecessary builds prevented, relevance errors, and actual task success. A similar title alone is insufficient.
- **Reduce repair and refinement output.** Try bounded edits with an expected base hash and validated application to the complete file. Re-run the same sanitizer and sandbox validation and fall back to full-file generation for ambiguous or broad edits. Compare data preservation and upstream output tokens. Avoid lowering the output limit indiscriminately because truncation can trigger a second full call.
- **Tune reasoning and routing.** Compare fixed model and effort against a conservative per-mode policy. Include selector cost and mistaken downgrades, and preserve explicit model choices. Use actual cached and uncached costs when evaluating this policy.
- **Trim other flows after attribution.** Measure lesson cleanup, planning, page help and admin chat independently. For large recurring prompts, preserve stable instructions and select approved context locally. Avoid cross-user caching of complete answers, including personalized tools or lesson output.

## Approval requested

Approve implementation of the local measurement, fixture and comparison scaffolding as a follow-up. Then review the priced benchmark plan before authorizing paid calls. This proposal and its research used repository inspection and public sources. No paid benchmarks or production measurements were run. The local scaffolding was built on 10 December (see the [investigation's update](../investigations/07-token-spend.md#update-10-december-what-was-built)); the remaining approval is the [priced pilot](#priced-pilot-plan-for-bryans-decision-not-run).
