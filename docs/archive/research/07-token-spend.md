# Reduce AI token spend while preserving tool quality

**Archived 17 December 2026.** The pilot and rollout finished on 10 December. See [cost and speed](../../plans/ai-and-money/ai-build-cost-and-speed.md) for subsequent changes and remaining work.

Reviewed 9 December 2026 against local commit `c05c0148`. This investigation covers the Practice Lab tool builder and its adjacent AI calls. It combines a local measurement of the real prompt, source inspection, public provider pricing and documentation, and published research. The separate [proposal](../plans/ai-builds/reduce-ai-token-spend.md) turns these findings into an experiment and rollout plan. The measured values below are payload sizes. Provider token counts, cache behavior on this account, and output quality require empirical comparison. All model-call examples and cost calculations here are hypothetical.

## Update, 10 December: what was built

This section records the instrumentation stage at `4b759f8c`. The later paid pilot and rollout are documented in the [results](../plans/ai-builds/reduce-ai-token-spend.md#pilot-results-10-december). During this stage the Worker, the local server and browser own-key builds still send the full prompt, and the hosted meter and credit settlement read the same `usage` as before.

- **Numbers after the dedupe:** 50 templates; full system prompt 1,601,630 UTF-16 units (1,603,890 bytes), 208,766 without examples, so examples are still 87.0%. The default prompt is byte-identical to main's (checked against `main:prompt.ts`), prefix SHA-256 `8e4dba6e…`.
- **Per-attempt usage** ([generate.ts](../../../packages/generator/src/generate.ts)): `generateTool` records every model call as `picker`, `first`, `repair`, `correction` or `retry` (with a `fallback` flag for the backup model), with configured and resolved model, provider, generation id, prompt, completion, cache-read, cache-write and reasoning tokens, cost, finish reason, outcome (valid, invalid, truncated, transient-error, error, aborted) and duration. A count the provider didn't report is null, not 0; failed calls are recorded too. Hosts get them as `result.attempts` and through `onAttempt`. No request text, pictures or code are in a record.
- **The usage parser** ([openrouter.ts](../../../packages/generator/src/models/openrouter.ts)) now also reads `cache_write_tokens`, `reasoning_tokens`, the provider and the generation id into a separate `detail`; whether OpenRouter fills each field for each provider is still to be seen on a real call.
- **Aggregate label fixed:** summed usage now names every model it paid for (`anthropic/claude-opus-5.5 + moonshotai/kimi-k3` after an Auto pick), not just the last. Only own-key builds show this line, and the lesson page's "Cleaned up with …".
- **Prompt version:** `result.prompt` carries the system prefix's SHA-256, size and example list, hashed from public inputs only, once per prompt change.
- **Arm B** `curated-v1`, behind `promptVariant` (default `full`): 13 examples, 623,474 units (61.1% smaller); the re-audit and the list are in the [proposal](../plans/ai-builds/reduce-ai-token-spend.md#stage-2--test-one-smaller-prompt-at-the-same-model-and-effort). The SDK reference-coverage tests pass unchanged.
- **Benchmark** ([benchmark.ts](../../../scripts/bench/benchmark.ts), [fixtures](../../../scripts/bench/bench-fixtures.ts), [plan](../../../scripts/bench/bench-plan.ts)): 18 synthetic fixtures (10 create, 4 refine, 4 repair; 12 pilot, 6 held out) with capability labels and checks; offline selection coverage (full 100%, curated 97.0%, 11 of 12 pilot fixtures fully covered, the miss is `lab.randomizer`); `npm run bench -- --dry` prints arm sizes, coverage, the call matrix (24 evaluations, ≤96 calls), an estimate (about $14) and a worst-case ceiling ($361); a paid run needs `--cap-usd` and stops before a call that could pass it. The priced pilot plan is in the [proposal](../plans/ai-builds/reduce-ai-token-spend.md#pilot-results-10-december).

**Open at the time of the original report:**
- **For Bryan:** approve (or not) the pilot's cap and key; do the blind review after it; say whether per-attempt records should be stored for hosted builds (where, how long, who can read them) before anyone wires `onAttempt` into the Worker.
- **Code, next session:** a Worker setting (for example `PROMPT_VARIANT`, default `full`) for an internal canary once the pilot supports it; a log line on the local server; grading the pilot's tools with Investigation 03's probes; arm C only if the pilot leaves a gap.

## Findings

1. **Work on the examples first.** The local builder sends 52 complete HTML tools, which account for 87% of the system prompt. Keeping the full SDK reference and conventions, and substituting three plausible examples for one timing request, cut system text from 1.60 million to 251,297 UTF-16 code units. That is an 84.3% size reduction before any instruction or API coverage changes.
2. **The builder already requests a 1-hour prefix cache.** A cache hit can make a very long prompt inexpensive. A cold write can cost more than ordinary input. Log cache reads, writes, model, provider and attempt roles before making a dollar forecast. Compare latency as well as spend.
3. **Measure cost per playable tool, across every attempt.** The provider call that returned a file is only one part of a user action. Auto routing, transient retries, automatic corrections, sandbox repair, and recovery after a disconnect can all affect cost and success. Keep browser own-key results and hosted billing separate.
4. **Use the same model and effort for the first comparison.** Start with one curated, byte-stable example set and the full reference. Test request-specific examples only if that comparison leaves material cost or quality gains to test. SDK slicing, model and effort changes, edit patches and output caps affect different failure modes and need their own controls.
5. **Do not infer quality from schema validity.** A well-formed tool can still schedule audio incorrectly, misunderstand a lesson, or lose a requested behavior on a small screen. A successful benchmark includes browser behavior and blind musical review.

## What the code sends today

| Path | Input and work done | Why it matters |
| --- | --- | --- |
| Create, refine, repair | `buildMessages` puts one cache-marked system text block before the user turn. It contains the SDK reference, template conventions, universal requirements, and every listed full template sorted by filename. Create appends prompt and optional lesson notes, settings about the musician and images. Refine appends the full current tool and the change request. Repair appends the full current tool, errors and optional original request. | Nearly all system text is present even for a minimal adjustment. Refine and repair have much larger uncached tails than most text-only creates. [Prompt implementation](../../../packages/generator/src/prompt/prompt.ts) |
| Source parity | The local server loads statically available templates, the Worker bundles the same source family and applies runtime visibility, and browser own-key generation filters the locally loaded sources through template status. | A source, visibility, or version change can alter the cached prefix. The local count below is for the statically available sources, so live requests can be smaller. Any selection logic should live in shared code and respect all three source paths. [Local server](../../../apps/server/src/sources.ts) · [Worker sources](../../../apps/worker/src/ai/sources.ts) · [Worker runtime](../../../apps/worker/src/index.ts) · [Browser own-key](../../../apps/web/src/services/ai/builds/browser-generation.ts) |
| Auto model selection | When Auto applies, a separate low-effort Opus 5.5 call with a 1,200-token ceiling sees the task and candidate summaries. It gets request text and small task facts instead of entire tool files or pictures. Current cost and speed descriptions combine an old four-tool comparison and estimates. | The picker may save money or prevent a costly repair, but the overhead and model decisions need to be measured against actual repair rates. Request text still goes to a second processing step. [Picker](../../../packages/generator/src/models/pick-model.ts) |
| Main completion and corrections | The shared transport defaults to `max_tokens: 64_000`, requests reasoning effort, and excludes reasoning text from the stream. Hosted paid calls also go through a meter with configured per-call maximum and spend gates. The shared builder defaults to up to two validation attempts and retries some transient errors. A length-truncated reply is deliberately omitted on the second attempt. Other validation retries can resend the complete preceding response with diagnostics. | A cap is a ceiling, and returned length is the relevant observation. An overly tight cap can induce a second full call. Hiding reasoning text does not remove the provider's reasoning work or its bill. Measure before removing recovery or adding a patch mode. [Transport](../../../packages/generator/src/models/openrouter.ts) · [Builder and retries](../../../packages/generator/src/generate.ts) · [Hosted meter](../../../apps/worker/src/app.ts) · [OpenRouter reasoning](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens) |
| Images | The browser encodes up to three allowed pictures as image content parts. Preprocessing starts with a 1,280-pixel long edge and shrinks to fit the data URL limit. | Base64 bytes describe transport size. Provider vision accounting depends on the model and image processing. Put picture-only, notation-photo and multiple-image requests in separate benchmark strata. [Image implementation](../../../apps/web/src/workshop/request/prompt-images.ts) · [Claude vision guide](https://platform.claude.com/docs/en/build-with-claude/vision) |
| Lessons, planner and help | Lesson digest receives transcript and template summaries. The planner uses its own conversation and context. Help and admin chat have narrower prompts and separate budgets. | Their cost drivers differ from tool synthesis. Collect their usage separately and examine conversation compaction or already-linked lesson material only if they emerge as significant. [Lesson](../../../packages/generator/src/assistants/lesson.ts) · [Planner](../../../packages/generator/src/assistants/planner.ts) · [Help](../../../packages/generator/src/assistants/help.ts) · [Admin chat](../../../apps/worker/src/admin/admin-chat.ts) |

The repository's capability audit added truthful API examples and a drift test after finding stale guidance. Those are valuable to keep intact. In particular, the parser's validation contract and the hosted credit settlement should be independent from prompt construction experiments. [Prior capability audit](../plans/ai-builds/builder-prompt-capabilities.md) · [SDK reference coverage](../../../packages/sdk/src/reference-coverage.test.ts) · [Credit decisions](../../features/app/credits.md)

## Local baseline and how to reproduce it

Counts refer to the source order and formatting produced by the checked-in constructor, after its normal trimming and sorting. The three timing examples are a measured illustration, chosen by filename. They were used to estimate payload size and were never sent to a model.

| Component or variant | JS UTF-16 code units | UTF-8 bytes or notes |
| --- | ---: | --- |
| Full system prompt | 1,604,066 | 1,606,314 bytes |
| SDK reference | 149,508 | Entire current human/reference contract |
| Template guide | 51,410 | Full authoring guide |
| System prompt with zero template files | 208,653 | Instructions, reference, guide, wrappers |
| Increment due to all 52 wrapped examples | 1,395,413 | 87.0% of full text |
| Proposal’s 12-example candidate with the full reference and guide | 584,495 | 63.6% less system text, sized separately in the proposal |
| Three timing examples with the full reference and guide | 251,297 | 84.3% less system text than control, one intent illustration |
| Example source size range | 7,295–59,830 | Individual trimmed files, excluding wrappers |
| Serialized `{messages}` for one short synthetic request | — | 1,700,180 bytes, excluding remaining transport fields and headers |

The full prefix SHA-256 for the measured commit is `7fff0a11f48563f592febf4025c3e5b63a69056f15013edd8b188f63dde16aee`.

Run from the repository root with existing dependencies. This reads repository docs and templates and performs no network calls or file writes.

```sh
node --import tsx --input-type=module - <<'JS'
import { createHash } from 'node:crypto';
import { loadSources } from './apps/server/src/sources.ts';
import { buildMessages, buildSystemPrompt } from './packages/generator/src/prompt.ts';

const sources = await loadSources();
const full = buildSystemPrompt(sources);
const noExamples = buildSystemPrompt({ ...sources, templates: [] });
const timing = new Set([
  'gap-click-ramp.html',
  'offbeat-click-ladder.html',
  'metric-modulation-metronome.html',
]);
const threeExamples = buildSystemPrompt({
  ...sources,
  templates: sources.templates.filter(({ file }) => timing.has(file)),
});
const messages = buildMessages(sources, {
  mode: 'create',
  prompt: 'Build a gap click metronome at 80 BPM.',
});
const lengths = sources.templates.map(({ source }) => source.trim().length);
console.log({
  examples: lengths.length,
  minExample: Math.min(...lengths),
  maxExample: Math.max(...lengths),
  reference: sources.reference.trim().length,
  guide: sources.conventions.trim().length,
  full: full.length,
  fullBytes: Buffer.byteLength(full),
  noExamples: noExamples.length,
  exampleContribution: full.length - noExamples.length,
  threeExamples: threeExamples.length,
  messagesBytes: Buffer.byteLength(JSON.stringify({ messages })),
  prefixSha256: createHash('sha256').update(full).digest('hex'),
});
JS
```

Treat characters per token as a rough scenario assumption only. Code, chord symbols, notation, Unicode, images and provider message framing all affect counts. A tokenizer for a different model can help compare local variants consistently, but it cannot give a billing quote. Anthropic describes its authenticated count endpoint as free and estimates tokens for the named model and structured request. A provider-native estimate on public fixtures can refine the budget if an approved account path exists. Use actual OpenRouter final usage and generation metadata for billing and cache behavior. [Claude token counting](https://platform.claude.com/docs/en/build-with-claude/token-counting) · [OpenRouter generation metadata](https://openrouter.ai/docs/api/api-reference/generations/get-generation)

## Caching and a scenario model

OpenRouter documents both implicit and explicit caching, different rules by endpoint, and cache-aware provider routing. Its default sticky key includes the first non-system message as well as the first system message, so a create and a follow-up edit can route differently even with the same stable system prefix. Sticky routing and successful cache reuse are separate observations. An opaque session hint could be tested for one synthetic tool workflow, but the hint must stay separate from identity and lesson data. Avoid forcing provider order as a default. That changes fallback behavior and bypasses the documented cache-aware stickiness. [OpenRouter prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching) · [Provider selection](https://openrouter.ai/docs/guides/routing/provider-selection)

Use a stable block containing only project-owned material. Put request-specific examples after a stable common breakpoint when testing retrieval. If that second block is itself made cacheable per intent, it needs evidence of volume and reuse. A unique set of examples for every request may create a population of short-lived writes. An alternative is a small library of byte-stable intent bundles for common jobs, with supplemental examples after the common breakpoint for unusual combinations. Keep prefix versions stable within an experiment, record a hash of the static prefix, and avoid embedding time, account, provider lease, or request ID in it.

For a single attempt, let `U`, `W5`, `W60`, and `R` be disjoint input buckets for ordinary tokens, writes at each TTL, and cache reads. Let `O` be billable output including reasoning where the provider includes it. Use provider-native, correctly normalized counts and costs. If the provider reports output and reasoning separately, count reasoning exactly once.

```text
estimated call cost =
  (U * input rate + W5 * 5m write rate + W60 * 1h write rate
   + R * read rate + O * output rate) / 1,000,000
  + applicable request or modality charges

cost per playable delivery =
  sum of upstream spend on all assigned workflows / number of playable deliveries
```

Actual upstream spend takes precedence over the formula. Report credit settlement separately from provider-side cost. Include or bracket costs of dropped calls rather than setting them to zero. Use an end-to-end stable workflow identifier for internal attribution and a provider generation ID where returned. Document how abandonment is treated in the denominator.

The following scenarios use illustrative token counts and the published standard Claude Opus 5.5 rates of $4 input, $20 output, $0.20 read, $5 five-minute write, and $8 one-hour write per million tokens. Those rates and TTL support can vary by provider and routing configuration. The input sizes are sensitivity cases with **400k static + 1k uncached** for full and **52k static + 12k uncached** for compact, both with **8k billable output**. They aren't conversions of the measured characters or claims about typical app spend. [OpenRouter Opus 5.5 providers](https://openrouter.ai/anthropic/claude-opus-5.5/providers) · [Anthropic caching rates and exceptions](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

| Cache state on one attempt | Full system scenario | Compact system scenario |
| --- | ---: | ---: |
| No cache, ordinary input | $1.7640 | $0.4160 |
| Cold write, five-minute TTL | $2.1640 | $0.4680 |
| Cold write, one-hour TTL | $3.3640 | $0.6240 |
| Fully warm static prefix | $0.2440 | $0.2184 |

- At a fixed prefix length where every request fully reads or writes the prefix, the 1-hour option is cheaper than five minutes if its miss fraction is under **61.5% of the five-minute miss fraction**, since `(5 − 0.2) / (8 − 0.2) ≈ 0.615`. If both can fully hit, their read cost ties in this scenario. Validate supported TTL, partial hits and actual provider rates before applying that threshold.
- Against plain input in this simplified read/write model, break-even for a five-minute cache is a hit fraction above **20.8%**, and for 1 hour above **51.3%**. In real traffic, unsupported caching, partial reuse, fallbacks and retry bursts change that mix.
- With 1-hour writes, a full prompt that hits 99% of the time averages **$0.2752** per attempt here. A compact prompt that hits 70% of the time averages **$0.3401**, despite processing substantially less text. Compact would need approximately **86.0%** hits to beat the former in this scenario with the other inputs held fixed. This illustrates why every variant needs a cache-friendly common prefix and measured end-to-end cost.
- Any output savings and repair savings are additive only when they do not change success rates. A 2,000-token output reduction at $20 per million saves $0.04 on that call. One extra 8,000-token repair adds $0.16 in output alone, before any extra input. This is why output caps, routing and fallback should be evaluated per playable workflow.

The controlled comparison should include a traffic-shaped cache replay. With authorization, use timestamps and coarse experiment metadata from aggregate observations to simulate cache windows separately by model, provider, prefix version and payer class. Compare first-use, repeat within five minutes, repeat between five and 60 minutes, and post-release cold traffic. A fixture loop that runs every second says little about one-off builds spread over a day. Session hints, retention, or TTL settings should be separate variants so the prompt comparison remains interpretable.

### Measure the bill as well as the cache

Current `GenerateUsage` represents input, output, cached reads, model and cost from the final usage chunk. The aggregate adds observed counts but labels the result with the last contributing model. It has no explicit component for cache writes, actual endpoint, generation name/ID, reason for retry, or reasoning usage. Exceptions and interrupted streams can lose final usage. The Worker already distinguishes known spend and unknown calls for paid admission and settlement. An experiment should preserve those boundaries while exposing a more useful internal sample. [Usage parser](../../../packages/generator/src/models/openrouter.ts) · [Usage aggregation](../../../packages/generator/src/generate.ts) · [Hosted meter](../../../apps/worker/src/app.ts)

- Record per-attempt role (picker, first completion, retry, validation correction, runtime repair, fallback), configured and resolved model, actual provider if exposed, mode, budget cohort, static prefix/variant version, coarse typed fixture capability, and whether usage was reported. Retain nulls distinctly from zero.
- Capture cache reads and writes, native token counts where available, reasoning, visible output length, actual billed cost, generation ID when supported, finish reason and network abort class. Server-stream recovery and a subsequent user action should be separable in the accounting.
- Track time to first response, first tool delivered, first playable interaction in a controlled fixture, validation failures, runtime errors and follow-up repairs. Keep p50, p90, and rates by mode and source, since a better median can coexist with a costly long tail.
- Validate field meaning per provider, including whether input totals include cache reads and writes and whether output already includes reasoning. Use aggregate reconciliation against authorized account reporting. Avoid a second generation call to recover cost when metadata is available. [OpenRouter caching usage fields](https://openrouter.ai/docs/guides/best-practices/prompt-caching#usage-object-fields) · [Generation metadata](https://openrouter.ai/docs/api/api-reference/generations/get-generation)

## Options and their quality risks

| Option | Expected effect | Design and what could go wrong |
| --- | --- | --- |
| Offer an existing template when it fully meets the request | Avoids generation for the subset people voluntarily choose. | Reuse the current metadata/synonym matcher. Show the matched behavior and keep the custom build path available. Track match acceptance and whether the started drill still met the intent. A broad word like “tempo” is weak evidence of fit. [Template matching](../../../apps/web/src/library/templates/template-match.ts) |
| Deterministic selection of two to four relevant examples | Large decrease in input volume, no extra inference call, simple rollback. | Rank small metadata using goal, category, instrument, required capabilities and mode. For edits, use the request and static SDK call inventory from the base file as signals. Include complementary capability examples instead of selecting multiple near-identical files. Exclude hidden or removed templates in every entry path. Keep the complete reference and conventions at first. |
| Compact handcrafted examples with a stable common core | Fewer dynamic tokens and better cache locality. | Derive snippets from verified templates. Make each self-contained enough to teach corresponding setup, normal behavior and cleanup, and retain at least one complete manifest-to-interaction exemplar until tests show it's unnecessary. Never hand-maintain copies of API signatures without drift tests. |
| Retrieve exact SDK sections by capability | Cuts much of the remaining 208k-unit baseline after examples are reduced. Helps limited-context models. | Index generated, named sections with a complete capability map and explicit dependencies. Keep permission model, timing requirements, phone layout, state behavior and output contract in a universal core. Include related data dependencies such as file plus memory or microphone plus timing. Use full reference on low confidence, image-only ambiguity, unusual combinations and parity failures. |
| Lexical retrieval before embeddings or model selection | Cheap, deterministic and inspectable. Its ranked options can be tested offline. | Template count is small. Measure expected capability recall against a hand-labeled corpus before adding an embedding API or service. A classifier can help ambiguous requests if its cost and extra data processing are justified. User note text should stay in the existing generation path unless a separate decision admits another processor. |
| Predictor for Auto, then lower effort or smaller model on clearly scoped requests | Potential output, reasoning and picker savings. | Evaluate after prompt comparison. Use a fall-through on ambiguity and preserve explicit model choice. Compare rules without an extra API call, existing picker, fixed model and bounded escalation. Promote using observed win/fail rates, latency and end-to-end cost by request type. Protect complex music-timing, permissions and multimodal changes as separate strata. |
| Output compactness | Can reduce costly completion tokens. | A concise summary and use of existing SDK widgets can help. Prefer factoring real repetition to minification or missing instructions. Continue to emit a complete readable tool. Sparingly test path-specific output ceilings with length-failure and retry guardrails, and measure reasoning separately. |
| Validated compact edit operations | Could avoid regenerating a long tool for a tiny change. | Longer-term, refine-only experiment. Anchor changes to the exact base revision and use structured bounded operations applied locally. Require the current full-file validator, manifest identity constraints, behavior-preservation tests and full-file fallback. Incomplete matches, hotspots, and permission changes can make a cheap patch expensive end to end. |
| Shorter correction context and deterministic fixes | Reduces resending generated code for easy failure classes. | Correct mechanical formatting only when provably reversible and validated. Hold behavior and permission checks constant. For true semantic defects, preserve minimum necessary evidence and allow full-file repair. Keep a cap on corrections and distinguish provider reliability from model quality. |
| Provider response or semantic caching, generic token pruning, fine-tuning | Some workloads may benefit eventually. | Response reuse risks stale or inappropriate personalization across tool versions, settings or users. Generic token pruning can corrupt exact API signatures, musical notation and safety instructions. Fine-tuning requires an eval baseline, a trustworthy corpus, model eligibility, continuous SDK refresh and enough usage to recover ongoing operational cost. Defer these while measurable prompt-level changes remain. |

### What external research transfers

- **Long-context placement matters.** Liu et al. found that the position of relevant information changed retrieval and question-answering performance, often favoring the ends of the context. This supports separating stable universal instructions from relevant details near the request and testing ordering. Their tasks were not interactive application generation. [Lost in the Middle, TACL 2024](https://aclanthology.org/2024.tacl-1.9/)
- **Conditioned compression can help when source texts are long.** LongLLMLingua compresses or reorders context around the query on several benchmark workloads. Practice Lab requires exact function names, option shapes and timing semantics in executable output. Prefer preserving verbatim canonical passages and curated snippets over importing the paper's compression ratio as a savings prediction. [LongLLMLingua, ACL 2024](https://aclanthology.org/2024.acl-long.91/)
- **Routing is a quality/cost curve.** RouteLLM studies routing from preference data and FrugalGPT studies prompt adaptation, approximation and cascades. For this builder, validator success alone is a weak escalation signal for musical quality. Collect matched preferences and explicit domain failures before training or buying a router. Generic model ranking is a starting prior. [RouteLLM, ICLR 2025](https://proceedings.iclr.cc/paper_files/paper/2025/hash/5503a7c69d48a2f86fc00b3dc09de686-Abstract-Conference.html) · [FrugalGPT](https://arxiv.org/abs/2305.05176)

## Benchmark design

### Build a holdout from real jobs without real private material

Use a curated, versioned dataset of synthetic prompts and assets. Record a fixed minimal acceptance test for each and separate development and holdout fixtures by job family and base tool. Otherwise a matching rule can overfit familiar nouns and produce excellent reported coverage while missing unseen combinations. Use existing template bodies, original diagrams and synthetic lesson notes for repeatable inputs.

| Fixture family | Example and acceptance check |
| --- | --- |
| Basic creation | Tap through two silent bars with a metronome and show early or late feedback. It actually runs, counts the right bars and reports the right direction for scripted input. |
| Capability combinations | Sight-read a short phrase with MIDI and use score display plus performance feedback. Test correct and incorrect notes, cleanup, MIDI permission and an alternative interaction where requested. |
| Direct-media practice | Load a local recording and define two loop markers. Test playback boundaries, source selection, persistence and room for controls on a phone. Use a local test asset. |
| Multimodal | Rebuild an original phone-width sketch or a notation photo as a practice tool. Verify actual musical requests and legibility of small notation. Include a picture-only request and more than one image. |
| Lesson and language | Create from synthetic lesson notes in casual language with a particular instrument, transposition, tempo and goal. Check every explicit constraint and whether the proposed drill matches the instructional intent. |
| Small edit on a long file | Change one interval range while preserving grading, saved settings, manifest identity and input modes. Include hidden regression checks away from the edited area. |
| Repair | Remove a known runtime error while keeping unrelated controls and timing. Fixture includes a supplied error and a test that fails before the repair. |
| Rare feature and negative cases | Export requires a click, uncommon notation, offline-capable state, or deliberate ambiguity. Test canonical capability recall, exact API usage and preservation of permission/size boundaries. |

For an offline selection score, label every fixture with required SDK capability IDs and acceptable related examples. Report whether the selected set covers all required capabilities, recall across capability IDs, duplicate-example rate, unresolved confidence, and context size distribution. Track retrieval mistakes separately from generation mistakes. Cover negative cases such as “use a click” where the requested main task is singing. If a mode is image-only or uses ambiguous shorthand, use the broader bundle or an explicit user selection at first. A high example match score cannot supersede canonical API coverage.

### Compare one lever at a time

1. **Offline:** snapshot the current full prompt, verify deterministic assembly and template visibility parity, label required capability and example coverage, and meter zero-cost mock runs with malformed, missing-usage and retry responses. Check actual local payload distribution across the fixture set. This establishes the baseline without calling providers or measuring model quality.
2. **Paid controlled pilot after authorization:** pair full context and the proposal’s stable curated set with model, effort, tool version, request, input images, routing settings and evaluator fixed. Where provider routing can’t be held constant, record and stratify it. Run budgeted synthetic cold/warm sequences in separate or distinguishable cache partitions. Randomize or balance order within strata and use repeated fixtures to expose variability. A handful of canaries checks infrastructure and large regressions. It cannot establish non-inferiority.
3. **Blind assessment:** static validator and runtime smoke, then weighted behavior and musical checks. Give two reviewers or one reviewer plus an adjudicator the task and anonymous tools in shuffled order. Rate correct feature behavior, domain accuracy, first-session ease, accessibility, mobile fit, readability and unchanged behavior in refinements. Keep critical failures explicit rather than hiding them inside averages.
4. **Evaluate per workflow:** after counting all attempts, compare observed cost per playable tool, first-attempt playable rate, final playable rate, task-quality score, repair rate, and p90 delivery time. Report both paired deltas and uncertainty with a paired interval or bootstrap. Report complex and image-heavy failures separately from averages.
5. **Predeclare release gates:** name an acceptable quality loss margin before collecting results, require the confidence bound on the quality difference to clear it, and set zero tolerance for critical permission, account data, recording or unsafe persistence changes. Add cost and latency targets such as the proposal’s 25% lower cost per playable tool and no material p90 regression. Treat small or underpowered strata as unproven and keep them on the control or require more data. For illustration, zero failures in 12 independent cases still permits an exact one-sided 95% upper failure bound near 22%. A 12-case sanity check is not a quality guarantee.
6. **Then isolate the next lever:** test compact SDK bundles, routing or effort against the chosen prompt winner as separate variants. Benchmark provider cache TTL independently where feasible. Start rollout with a small versioned cohort and full-context fallback. Track how often and why fallback triggers and attribute both costs. The existing dry benchmark fake can exercise the plumbing, while its real mode spends and needs approval. [Benchmark runner](../../../scripts/bench/benchmark.ts) · [Build quality investigation](../../investigations/03-build-quality.md)

### Data handling

Cache only common public reference text and project-owned examples. Leave lesson transcripts, uploaded pictures, prompts, base tools, generated responses and tool errors containing user content out of telemetry and cache keys. A hash of a short user prompt can still be identifiable or guessable. A prefix hash should cover public inputs only. Benchmark samples use synthetic material and local test assets. For telemetry, use short-retention authorized access, aggregate by coarse request strata, and verify provider settings and account parity before enabling anything for real users. Prompt prefix caching and response retention have separate provider semantics. Key and consent boundaries must hold for hosted and own-key requests. [OpenRouter data collection](https://openrouter.ai/docs/guides/privacy/data-collection) · [OpenRouter retention tiers](https://openrouter.ai/blog/insights/zero-data-retention/)

## Questions still open

- What are baseline provider-native prompt, reasoning and output token distributions, by mode and payer?
- What share of clicks produce any billable attempt, and how much upstream cost is attributable to failed, abandoned or recovered workflows?
- What are actual cold/write/read proportions per key class and model, and how much churn comes from template visibility, releases or provider switching?
- Which capabilities have the lowest selection recall, and which high-risk requests should always receive broader context?
- Does the current picker outperform fixed model selection or local rules after accounting for repairs and additional latency?
- How much lower is spend per usable tool under real request spacing? Can observed savings support a quality-preserving rollout under the existing limits?

These questions are the boundary between a promising byte-size result and verified savings. The lowest-risk first comparison is unchanged model and effort, unchanged SDK contract, and a small, stable set of examples covering distinct capabilities. A later fixture-controlled comparison can determine whether request-specific examples beat it.
