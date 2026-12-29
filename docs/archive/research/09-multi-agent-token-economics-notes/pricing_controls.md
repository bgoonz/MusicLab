# API pricing and production budget controls for multi-agent workflows

Retrieval date for every page fetched in this pass: **16 December 2026**. Where a pricing page does not print its own “last updated” timestamp, the date relied on is that retrieval date, and the page’s own effective-date language is quoted when it exists. Dollars are USD per 1 million tokens unless noted. Arithmetic in **Inferences** is derived from the cited rates and is not a vendor quote.

Scope note: model IDs moved in 2026. OpenAI shut down `gpt-5`, `gpt-5-mini`, `gpt-5-nano`, `gpt-5-pro`, `o3`, and `o3-pro` in the API on 11 December 2026, so those IDs are historical, not a current bill. — [LeanOps, updated 15 December 2026](https://leanopstech.com/blog/gpt-5-o3-shutdown-migration/); last listed GPT-5 rates also in [CloudQuell, prices as of 2026-12-01](https://cloud.cloudquell.com/llm/gpt-5/) and [Finitizer, verified 23 November 2026](https://tools.finitizer.com/llm-pricing/openai/gpt-5).

## What are the December 2026 input, output, cached-input, and batch prices, and the output-to-input ratios?

### Takeaway

On the flagship and main mid-tier text models, list price is almost uniformly **5× output versus input**. Cache reads are 2.5–10% of input, cache writes (where they exist) are 1.25× to 2.5× input, and batch is 50% off. The ratios that change a workflow are not the 5× headline: they are prompt-length cliffs (Haiku 5.5 over 100k tokens, Gemini 3.1 Pro over 200k, OpenAI over 272k), Flash-Lite’s 8.3× output ratio, and Gemini 4’s lack of a cache-write premium until 12 January 2027.

### Cited Findings

#### OpenAI — retrieved 16 December 2026

Source page: [OpenAI API pricing](https://developers.openai.com/api/docs/pricing) (fetch of `https://platform.openai.com/docs/pricing` returned this page). The extract has **no last-updated timestamp**. It does date other facts on the same page: “Priority processing was renamed Fast mode on July 30, 2026”; “Starting December 15, 2026, you can’t submit new self-serve fine-tuning jobs”; “Promotional Ultrafast pricing for GPT-6.2 Astra and Sol ends February 28, 2027 (Pacific time).”

The first flagship table, read as **Standard / short context** (the page says “Use Short for up to 272,000 input tokens”):

| Model | Input | Output | Cached input | 30m write | 12h write | Output/input |
| --- | --- | --- | --- | --- | --- | --- |
| gpt-6.3-astra | $8.00 | $40.00 | $0.40 | $10.00 | $20.00 | 5 |
| gpt-6.2-sol | $2.00 | $10.00 | $0.10 | $2.50 | $5.00 | 5 |
| gpt-6.1-terra | $1.00 | $5.00 | $0.05 | $1.25 | $2.50 | 5 |
| gpt-6-luna | $0.10 | $0.50 | $0.01 | $0.125 | $0.25 | 5 |

The page then says model token rates for eligible **background** requests on those models “are 30% below Standard for the 2-hour completion window and 40% below Standard for the 8-hour completion window.” The markdown extract did not include a separate background price table.

A following table is **exactly 2×** the short-context rates (astra $16 / $80 / cached $0.80 / 30m write $20 / 12h write $40; sol $4 / $20 / $0.20 / $5 / $10; terra $2 / $10 / $0.10 / $2.50 / $5; luna $0.20 / $1.00 / $0.02 / $0.25 / $0.50). The Short/Long tab labels were dropped in the HTML-to-markdown conversion, so this 2× block is the best reading of the Long tier the page announces, but the word “Long” is not attached to that table in the extract. A secondary writeup updated 15 December 2026 says prompts over 272k input tokens are “2x input and cache rates and 1.5x output, for the whole request,” which **conflicts** with a literal 2× output in the extracted table. — [LeanOps, updated 15 December 2026](https://leanopstech.com/blog/gpt-5-o3-shutdown-migration/). Do not treat 1.5× output as confirmed.

**Batch** is labeled on the page (“these rates apply only to the Batch API”; “These models don’t support Flex processing”) at half the short-context rates, including cache columns:

| Model | Batch input | Batch output | Batch cached input | Batch 30m write | Batch 12h write |
| --- | --- | --- | --- | --- | --- |
| gpt-6.3-astra | $4.00 | $20.00 | $0.20 | $5.00 | $10.00 |
| gpt-6.2-sol | $1.00 | $5.00 | $0.05 | $1.25 | $2.50 |
| gpt-6.1-terra | $0.50 | $2.50 | $0.025 | $0.625 | $1.25 |
| gpt-6-luna | $0.05 | $0.25 | $0.005 | $0.0625 | $0.125 |

**Fast mode** (renamed from Priority on 30 July 2026), same page: gpt-6.2-sol $6 input / $30 output / cached $0.30 / 30m write $7.50 / 12h write $15 (3× the short Standard rates). gpt-6.2-astra $24 / $120 / cached $1.20 / $30 / $60. Ultrafast promo ends 28 February 2027; from 1 March 2027 Ultrafast is 6× Standard for those models.

Other multipliers on the same page: “Regional processing (data residency) adds 10% for models released on or after March 5, 2026.” “Private Inference (alpha) adds 40% to standard token rates.”

Per-call fees that a fan-out multiplies independently of tokens, same page: Web search “$10.00 / 1k calls” plus search-content tokens at model rates for the non-preview tool; file search “$2.50 / 1k calls” and storage “$0.10 / GB per day” after 1 GB free; containers from $0.03 (1 GB) to $1.92 (64 GB) per 20-minute session.

Still listed, deprecated, not frontier: gpt-4.1-2025-04-14 training $25, input $3, output $12, cached $0.75; batch input $1.50, output $6, cached $0.50. Output/input = 4.

Historical GPT-5, **not on the current pricing page**. Last list price reported by secondary trackers: input $1.25, cached input $0.125 (10% of input), output $10 (ratio 8), batch input $0.625, batch output $5, **no cache-write premium**. — [CloudQuell, as of 2026-12-01](https://cloud.cloudquell.com/llm/gpt-5/); [Finitizer, verified 23 November 2026](https://tools.finitizer.com/llm-pricing/openai/gpt-5); [LeanOps table, updated 15 December 2026](https://leanopstech.com/blog/gpt-5-o3-shutdown-migration/). Frontier Terminal says OpenAI delisted gpt-5 batch on 10 December 2026 at those batch rates. — [Frontier Terminal, observation dated 10 December 2026](https://frontierterm.com/prices/model:openai:gpt-5:batch).

How a cache write is billed (secondary, not restated as a separate line on the pricing table): “On GPT-5.6 and later, the prompt caching guide says cache writes cost 1.25x the input rate for the default 30-minute lifetime, or 2.5x for a 12-hour lifetime. It's not an added fee: each input token is billed once, as plain input, a cache read or a cache write.” — [LeanOps, updated 15 December 2026](https://leanopstech.com/blog/gpt-5-o3-shutdown-migration/). OpenRouter’s caching guide says the same 1.25× write for GPT-5.6 and later, and that caching can be turned off per request “to avoid the cache-write charge.” — [OpenRouter prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching), retrieved 16 December 2026.

#### Anthropic — retrieved 16 December 2026

Source page: [Claude Platform pricing](https://platform.claude.com/docs/en/about-claude/pricing). No last-updated line in the extract. Marketing page [anthropic.com/pricing](https://www.anthropic.com/pricing) was also fetched; figures below are from the platform docs.

Standard, per million tokens:

| Model | Input | Output | 5m cache write | 1h cache write | Cache hit | Output/input | Hit vs input |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Claude Fable 5.2 | $8 | $40 | $10 | $16 | $0.20 | 5 | 0.025× |
| Claude Opus 5.5 | $4 | $20 | $5 | $8 | $0.20 | 5 | 0.05× |
| Claude Sonnet 5.5 | $2 | $10 | $2.50 | $4 | $0.10 | 5 | 0.05× |
| Claude Haiku 5.5, prompt ≤100,000 tokens | $0.10 | $0.50 | $0.125 | $0.20 | $0.01 | 5 | 0.1× |
| Claude Haiku 5.5, prompt >100,000 tokens | $0.50 | $2.50 | $0.625 | $1 | $0.05 | 5 | 0.1× of the higher input price |

Official multipliers: “Cache write tokens with a 5-minute TTL are 1.25 times the base input tokens price. Cache write tokens with a 1-hour TTL are 2 times the base input tokens price. Cache read tokens are 0.1 times the base input tokens price,” with the exceptions in the table (Fable 5.2 and Mythos 5.2 at 0.025×; Fable 5.1 and Mythos 5.1 at 0.025×; Opus 5.5 and Sonnet 5.5 at 0.05×). “These multipliers stack with other pricing modifiers, including the Batch API discount and data residency.”

“Caching saves money after a small number of cache reads: 5-minute duration (1.25x write): after one cache read; 1-hour duration (2x write): after two cache reads.”

Haiku cliff, same page: “Claude Haiku 5.5 is priced by prompt length: a request whose prompt is over 100,000 tokens pays higher prices. A request’s prompt length counts all of its input tokens, including cache reads and cache writes. Each request is priced on its own: a request over the threshold pays the higher prices even when part of its prompt is a cache hit.” “Claude 4.6 and later models (except Claude Haiku 5.5) and Claude Mythos Preview include the full 1M token context window at standard pricing.”

Batch, “50 percent discount on both input and output tokens”: Fable 5.2 $4 / $20; Opus 5.5 $2 / $10; Sonnet 5.5 $1 / $5; Haiku 5.5 $0.05 / $0.25 up to 100k prompt tokens and $0.25 / $1.25 above. The batch table in the extract does not repeat cache columns; stacking is stated in the caching section, and OpenRouter’s live batch SKUs match half of the cache rates (see aggregator section).

Fast mode, same page, “up to 2.5x higher output tokens per second at premium pricing,” research preview for Opus 5, **not available with the Batch API**: Fable 5.2 and Mythos 5.2 $16 / $80; Opus 5.5 $8 / $40; Opus 5 $10 / $50. That is 2× standard input and output. “Prompt caching multipliers apply on top of fast mode pricing.” US-only inference via `inference_geo` is a **1.1×** multiplier on input, output, cache writes, and cache reads for Claude 4.6 and later, including Haiku 5.5’s over-100k prices.

Prompt-cache lifetime detail: default TTL is 5 minutes, refreshed at no extra charge when used; the lifetime is measured from the **start** of the request that writes or reads, so a long generation consumes the TTL. — [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), retrieved 16 December 2026. Batch cache hits are best-effort, “typically … 30 percent to 98 percent,” and the 5-minute lifetime still applies. — [Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), retrieved 16 December 2026.

#### Google Gemini — retrieved 16 December 2026

Source page: [Gemini Developer API pricing](https://ai.google.dev/gemini-api/docs/pricing) (same content at [AI Studio pricing](https://aistudio.google.com/docs/pricing)). No “last updated” line. The page itself dates several rates.

Page banner: “Batch API (50% cost reduction).” The extracted tables are the **Standard** tab; halved dollar rows for Carbon were not in that extract. Separately, Google Cloud’s batch page says batch is “a 50% discounted rate compared to real-time inference,” implicit caching is on by default for Gemini 2.5 and later at “a 90% discount on cached input tokens,” and “Gemini 3 and later models: … the cache and batch discounts stack, providing a 95% total discount on cached input tokens compared to standard input tokens,” while “Gemini 2.5 models: The discounts for cache and batch don't stack. The 90% cache hit discount takes precedence.” Most jobs complete within 24 hours; after 24 hours incomplete jobs are cancelled and “you'll only be charged for completed requests.” Batch does not support explicit caching. — [Google Cloud batch inference](https://docs.cloud.google.com/gemini/platform/models/consumption-options/batch-inference), snippet dated 16 December 2026 in search metadata; full page was not re-fetched.

Upcoming, on the AI Studio page, **not in effect on 16 December 2026**: “Starting January 12, 2027, cache writes on all Gemini 4 models cost 1.25x your service tier's base input rate,” in exchange for a default minimum 5-minute TTL “for the 95% read discount (0.05x).”

Standard paid tier, thinking tokens included in output:

| Model | Input | Output | Cached input | Output/input | Notes dated on the page |
| --- | --- | --- | --- | --- | --- |
| gemini-4-carbon | $4.00 | $20.00 | $0.20 implicit only | 5 | No free tier. Explicit caching not supported. |
| gemini-4-neon | $3.00 | $15.00 | $0.15 implicit only | 5 | No free tier. |
| gemini-4-hydrogen | $1.50 | $7.50 | $0.075 implicit only | 5 | Free tier exists. |
| gemini-3.8-flash | $0.75 | $3.75 | $0.075 | 5 | These three rates and storage **through 31 December 2026**; **$1.50 / $7.50 / $0.15 from 1 January 2027**. Storage $0.50 per 1M tokens per hour through 31 Dec 2026, $1.00 after. |
| gemini-3.6-flash | same as 3.8 Flash | same | same | 5 | Same dated step-up. |
| gemini-3.5-flash-lite | $0.30 | $2.50 | $0.03 | 8.33 | Storage $1.00 per 1M tokens per hour. |
| gemini-3.1-flash-lite | $0.25 text/image/video; $0.50 audio | $1.50 | $0.025 text/image/video; $0.05 audio | 6 on text | Storage $1.00 per 1M tokens per hour. |
| gemini-3.1-pro-preview | $2.00 ≤200k prompt; $4.00 above | $12.00 ≤200k; $18.00 above | $0.20 ≤200k; $0.40 above | 6 short; 4.5 long | Storage $4.50 per 1M tokens per hour. |
| gemini-2.5-flash-lite | $0.10 text/image/video; $0.30 audio | $0.40 | $0.01 text/image/video; $0.03 audio | 4 on text | Storage $1.00 per 1M tokens per hour. Grounding then $35 / 1,000 grounded prompts, not the Gemini 3+ rate. |

Carbon’s listed cache price ($0.20 on $4 input) is already a **95%** discount versus standard input (pay 5%). That does not match the Cloud batch page’s description of a 90% cache discount that stacks with batch to 95% off. See Inferences. A 1 December 2026 secondary says Carbon and Argon **doubled on 1 December 2026** from $2 / $10 / cached $0.10 to $4 / $20 / cached $0.20 on Standard, with Batch/Flex remaining half of Standard ($2 / $10 / cached $0.10). — [LeanOps, 1 December 2026](https://leanopstech.com/blog/gemini-4-carbon-argon-price-increase/). The post-increase Standard numbers match the official page retrieved 16 December 2026. Argon routing: a 4 December 2026 secondary says from 15 December 2026 `gemini-4-argon` is routed to Carbon and billed at Carbon rates. — [startupcredits.fyi, 4 December 2026](https://startupcredits.fyi/blog/gemini-api-pricing/). Not re-checked on the official page in this pass.

Grounding with Google Search, Gemini 3 and newer, same official page: 5,000 free search requests per month shared across those models, then **$14 per 1,000 requests**, daily cap 1,500 requests per day per project. “You will be charged for each individual search query performed.”

#### OpenRouter — live catalog retrieved 16 December 2026

`GET https://openrouter.ai/api/v1/models` returned 473 models. Prices below were converted from USD per token to USD per million tokens. They are **OpenRouter’s listed route prices**, not a second copy of the provider invoice. Docs for the fields `prompt`, `completion`, `input_cache_read`, `input_cache_write`: [OpenRouter models](https://openrouter.ai/docs/guides/overview/models), retrieved 16 December 2026.

Rows that match the provider list prices above (per 1M tokens: input, output, cache read, cache write):

| OpenRouter id | Input | Output | Cache read | Cache write |
| --- | --- | --- | --- | --- |
| openai/gpt-6.3-astra | 8 | 40 | 0.40 | 10 |
| openai/gpt-6.3-astra:batch | 4 | 20 | 0.20 | 5 |
| openai/gpt-6.2-sol | 2 | 10 | 0.10 | 2.5 |
| openai/gpt-6.2-sol:batch | 1 | 5 | 0.05 | 1.25 |
| openai/gpt-6.1-terra | 1 | 5 | 0.05 | 1.25 |
| openai/gpt-6-luna | 0.10 | 0.50 | 0.01 | 0.125 |
| anthropic/claude-fable-5.2 | 8 | 40 | 0.20 | 10 |
| anthropic/claude-fable-5.2:batch | 4 | 20 | 0.10 | 5 |
| anthropic/claude-opus-5.5 | 4 | 20 | 0.20 | 5 |
| anthropic/claude-opus-5.5:batch | 2 | 10 | 0.10 | 2.5 |
| anthropic/claude-sonnet-5.5 | 2 | 10 | 0.10 | 2.5 |
| anthropic/claude-sonnet-5.5:batch | 1 | 5 | 0.05 | 1.25 |
| anthropic/claude-haiku-5.5 | 0.10 | 0.50 | 0.01 | 0.125 |
| anthropic/claude-haiku-5.5:batch | 0.05 | 0.25 | 0.005 | 0.0625 |
| google/gemini-4-carbon | 4 | 20 | 0.20 | 0.375 (see note) |
| google/gemini-4-carbon:batch | 2 | 10 | 0.10 | 0.375 |
| google/gemini-4-neon | 3 | 15 | 0.15 | 0.0833 |
| google/gemini-4-hydrogen | 1.50 | 7.50 | 0.075 | 0.0833 |
| google/gemini-3.5-flash-lite | 0.30 | 2.50 | 0.03 | 0.0833 |

The Anthropic and OpenAI cache-write columns match the **short TTL / 30-minute 1.25× write**, not the 1-hour or 12-hour write. Batch rows are half of standard **including cache read and the 1.25× write**, which is the numeric form of Anthropic’s “multipliers stack” sentence and of OpenAI’s labeled batch table.

Mismatches, so OpenRouter must not be treated as the provider list:

- `google/gemini-3.8-flash` listed at $0.825 / $4.125 / cache read $0.0825, which is **exactly 1.10×** Google’s published $0.75 / $3.75 / $0.075 (through 31 December 2026). Batch listing $0.375 / $1.875 / cache read $0.0375 is half of Google’s standard, not half of the 1.10× row.
- `openai/gpt-6-astra` is listed at $10 / $50 / cache read $1 / write $12.50, and `openai/gpt-6-sol` at $2 / $10 / cache read **$0.20** / write $2.50. Those are different SKUs from `gpt-6.3-astra` ($8 / $40 / $0.40) and `gpt-6.2-sol` (cache read $0.10). A 16 December 2026 comparison table still shows “GPT-6 Astra” at $10 / $1 cached and marks OpenAI rows “Not independently verifiable.” — [Measured Lab, prices as listed 16 December 2026](https://measuredlab.com/api-pricing/caching-and-batch/).
- Haiku on OpenRouter shows only the ≤100k rates. The >100k 5× surcharge is not a separate SKU in this filter.
- Gemini `input_cache_write` values (Carbon $0.375) do **not** match Google’s published “no write premium until 12 January 2027.” Do not use them as Google’s write price.

Catalog-level measurement, not a list-price quote: as of **16 November 2026**, across 354 paid text models on OpenRouter, the unweighted median was **$0.41 input and $1.93 output** per million tokens (middle half $0.14–$1.50 input and $0.50–$7.33 output). Of those, 259 listed a cache-read price at a median of **12% of input**, and 72 listed a cache-write price at a median of **1.25× input**. — [OpenRouter, published 2 December 2026, catalog date 16 November 2026](https://openrouter.ai/blog/insights/how-much-does-an-ai-token-cost/).

### Inferences

- Output/input ratio on the current flagship standard rates (gpt-6.3-astra, gpt-6.2-sol, gpt-6.1-terra, gpt-6-luna, Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 at both cliffs, Gemini 4 Carbon, Neon, Hydrogen, and 3.8 Flash) is exactly **5**. Derived from the tables above. Historical GPT-5 was **8** ($10 / $1.25), so a workflow tuned on GPT-5 overweighted output even more than one tuned on December 2026 flagships.
- Exceptions that change design: Gemini 3.5 Flash-Lite is **8.33** ($2.50 / $0.30); Gemini 3.1 Flash-Lite text is **6** ($1.50 / $0.25); Gemini 3.1 Pro Preview is **6** at ≤200k ($12 / $2) and **4.5** above 200k ($18 / $4); Gemini 2.5 Flash-Lite text is **4** ($0.40 / $0.10). Critiques on 3.5 Flash-Lite are more output-dominated than critiques on Sonnet or Sol.
- Cache-read discount versus input: OpenAI short-context flagships **5%** ($0.10 / $2 on sol; $0.40 / $8 on astra). Anthropic Fable 5.2 **2.5%**, Opus 5.5 and Sonnet 5.5 **5%**, Haiku 5.5 and “all other” Claude models **10%**. Gemini 4 Carbon **5%** ($0.20 / $4); Gemini 3.5 Flash-Lite and 3.1 Pro **10%**.
- Cache-write premium versus input: OpenAI 30-minute **1.25×**, 12-hour **2.5×**. Anthropic 5-minute **1.25×**, 1-hour **2×**. Gemini 4: **no write premium on 16 December 2026**; 1.25× writes start 12 January 2027 per the pricing page. If the LeanOps reading is right that an OpenAI write **replaces** the input charge rather than adding to it, a token must not be priced as input plus write.
- Batch at 50% does not change the output/input ratio. It does change cache arithmetic where stacking is real: Sonnet 5.5 batch cache read is $0.05, which is 0.05× × 0.5 = **0.025×** base input, and batch 5-minute write is $1.25, which is 1.25× × 0.5. Both match the OpenRouter `:batch` row retrieved the same day. Derived from the official multipliers plus that listing.
- Gemini batch dollars for Carbon are **not printed** in the extracted Standard tables. Applying the page’s “50% cost reduction” to the official $4 / $20 / $0.20 gives batch **$2 / $10 / cached $0.10**. OpenRouter’s `google/gemini-4-carbon:batch` row is exactly those three numbers. The Cloud page’s “95% total discount” for stacked Gemini 3+ cache+batch would mean cached batch input = 5% of standard input = **$0.20** on Carbon, i.e. the cache discount is not halved again. OpenRouter’s $0.10 cache-read on the batch SKU is half of $0.20, i.e. a **97.5%** discount versus $4 ($0.10 / $4 = 2.5%). Those two stack stories disagree. For budgeting on 16 December 2026, the safe Carbon batch cache-read figure to **plan against** is the higher one ($0.20 per million, 95% off standard input) until a fetched official batch tab says $0.10.
- Haiku’s over-100k prices are 5× the short prices on input, output, writes, and hits. A cache hit does not pull a request back under the cliff, because cache reads count toward prompt length.
- Gemini 3.1 Pro’s long tier is not a uniform multiplier: input and cache **2×**, output **1.5×** ($12 to $18), so the output/input ratio falls from 6 to 4.5. OpenAI’s extracted Long table, if it is the Long tier, is 2× on output as well. Do not copy one vendor’s cliff onto the other.
- Holding explicit cache has a storage meter the token discount hides. Derived from the listed storage prices: 1 million tokens of Gemini 3.8 Flash cache for 24 hours costs 24 × $0.50 = **$12** through 31 December 2026 (24 × $1 = $24 from 1 January 2027). The same 1 million tokens of Gemini 3.1 Pro cache for 24 hours costs 24 × $4.50 = **$108**. Carbon’s standard tab lists no storage price and says implicit caching only.

### Gaps

- The OpenAI pricing extract lost tab labels. The 2× table is not explicitly titled “Long” in the text that was fetched, and a 15 December 2026 secondary claims 1.5× output rather than 2×. Background 30% / 40% discounts are stated in prose but have no price table in the extract.
- Official Gemini batch dollar cells for Carbon, Neon, Hydrogen, and Flash were not in the rendered Standard tables. The 50% banner is official; the $2 / $10 Carbon batch row is derived and corroborated by OpenRouter, not copied from a fetched batch tab. The Cloud “95% stacked” sentence and OpenRouter’s $0.10 batch cache read conflict.
- No provider page in this pass prints “last updated: 16 December 2026.” Currency of the OpenAI, Anthropic, and Gemini figures rests on the retrieval date plus effective dates printed on the Gemini page.
- OpenRouter does not expose Haiku’s >100k surcharge or OpenAI’s 12-hour write as separate fields in the rows above. GPT-6 versus GPT-6.2 versus GPT-6.3 SKUs on OpenRouter are easy to mix; only the IDs in the matching table should be treated as aligned with the official flagship table.
- Google’s 12 January 2027 cache-write sentence does not say whether the 1.25× write replaces input billing or is added on top.

## How do cache reads, cache writes, and batch change whether a fan-out is cheaper than one long call?

### Takeaway

Uncached fan-out of a shared prefix is several times a single call, because input is rebilled per agent while output is not. A cache read discount removes most of that gap but a write premium keeps a same-output fan-out **more expensive** than one call. Fan-out wins when it dodges a prompt-length cliff the single call would pay, or when forcing one call inflates output. Batch scales both designs by half; it does not, by itself, make the fan-out the cheaper shape.

### Cited Findings

Rates used below are the 16 December 2026 list prices in the previous section. Break-even language from Anthropic: a 5-minute (1.25×) write pays for itself “after one cache read”; a 1-hour (2×) write “after two cache reads,” relative to reprocessing, and the multipliers stack with batch. — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing). Haiku prices the whole request at the high tier when prompt length, **including cache reads and writes**, exceeds 100,000 tokens. — same page. Batch cache hits are best-effort (about 30–98%) and the cache still expires on the 5-minute clock measured from request start. — [Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing); [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching).

OpenRouter’s own repeated-request measurement (22 October 2026, costs from `usage.cost`, not reconstructed): Claude Sonnet 5.5 with a cache breakpoint cost $0.0176 on the first call (3,631 tokens written) and $0.0078 on the second (those tokens read), versus $0.0140 and $0.0149 with nothing cached. GPT-6.1 Sol’s first call was $0.0089 rather than $0.0075 at plain input pricing because of the cache-write charge; the second was $0.0025 with 2,855 tokens cached. — [OpenRouter, published 2 December 2026](https://openrouter.ai/blog/insights/how-much-does-an-ai-token-cost/).

### Inferences

Illustrative workloads, not measured traces. **Derived.** Assumption unless noted: the single call emits the same total output tokens as the fan-out and does not restate the shared prefix in the output. Cache assumption: the shared prefix is written on the first call and read on the others; the small per-agent instruction is uncached input and is not written. If implicit caching instead writes every uncached input token (LeanOps’s description of OpenAI’s default breakpoint at the end of the latest message), unique instructions would also pay the write rate once. That extra is small in these examples (500 tokens).

**1. Uncached fan-out versus one call. Sonnet 5.5 at $2 / $10.** Shared prefix 80,000 tokens, 5 agents, 500 tokens of unique instruction each, 2,000 tokens of output each.

- Fan-out input tokens = 5 × (80,000 + 500) = 402,500. Output = 10,000.
- Fan-out cost = 402,500 × 2 / 1e6 + 10,000 × 10 / 1e6 = $0.805 + $0.100 = **$0.905**.
- One call input = 80,000 + 2,500 = 82,500. Cost = 82,500 × 2 / 1e6 + $0.100 = **$0.265**.
- Fan-out is 0.905 / 0.265 = **3.42×** the single call. Output is 11% of the fan-out bill and 38% of the single-call bill. The gap is duplicated input.

gpt-6.2-sol standard is the same $2 / $10, so the uncached result is the same dollars. Gemini 4 Carbon at $4 / $20 with no cache is 5 × (80,500 × 4 + 2,000 × 20) / 1e6 = 5 × $0.362 = **$1.810**, versus one call (82,500 × 4 + 10,000 × 20) / 1e6 = $0.330 + $0.200 = **$0.530**, or **3.42×** again. The multiplier is the same whenever output/input is 5 and nothing is cached; only the dollar level changes.

**2. Same Sonnet fan-out with a 5-minute cache (write $2.50, hit $0.10).**

- Write 80,000 × 2.50 / 1e6 = $0.200.
- Four reads: 4 × 80,000 × 0.10 / 1e6 = $0.032.
- Unique input: 5 × 500 × 2 / 1e6 = $0.005.
- Output: $0.100.
- Total **$0.337**, which is 63% below the uncached $0.905 and still **1.27×** the single call’s $0.265.

The write premium versus billing that prefix once as normal input is 80,000 × (2.50 − 2.00) / 1e6 = **$0.040**. Four reads replace 4 × 80,000 × 2 / 1e6 = $0.640 of repeated input with $0.032. Cache is why fan-out became thinkable; it is not why fan-out beat one call.

Tie against the single call if the single call’s output grows from 10,000 tokens to (0.337 − 0.165) × 1e6 / 10 = **17,200 tokens** (1.72× the fan-out’s combined output), input held at $0.165. Above that, the single call costs more because output is $10 per million.

**3. Cache-write TTL versus “just call once.”** For a 1.25× write and a 0.05× read (Sonnet 5.5, Opus 5.5, gpt-6.2-sol 30-minute cache), one write plus one read costs 1.25 + 0.05 = **1.30×** a single normal input. That beats two uncached calls (2×), which is Anthropic’s “after one cache read,” and still loses to not splitting. A 1-hour Anthropic write at 2× loses to a single call even before the read. An OpenAI 12-hour write at 2.5× with a 0.05× read beats uncached repetition only once n processings satisfy 2.5 + 0.05(n − 1) < n, i.e. n > 2.58, so the third processing is the first win versus reprocessing (2.5 + 0.05 + 0.05 = 2.60 versus 3). It never wins versus a single call on input alone.

**4. Haiku 5.5 cliff: splitting under 100k beats one long call; caching a still-too-long prefix does not.**

- One call, 120,000 input + 8,000 output, over 100k, so the high tier ($0.50 / $2.50): 120,000 × 0.50 / 1e6 + 8,000 × 2.50 / 1e6 = $0.060 + $0.020 = **$0.080**.
- Eight shards under the cliff, 15,000 input + 1,000 output each, short tier ($0.10 / $0.50): 8 × (15,000 × 0.10 + 1,000 × 0.50) / 1e6 = 8 × $0.002 = **$0.016**. About **5× cheaper** than the one long call. This win is the cliff, not the cache.
- Eight calls that each still send the 120,000-token document, with a 5-minute cache at the **high** rates (write $0.625, hit $0.05, output $2.50), because cache tokens count toward the 100k test: write $0.075 + seven reads $0.042 + output 8 × 1,000 × 2.50 / 1e6 = $0.020, total **$0.137**, which is **1.71×** the single long call. Caching a fan-out that stays over the cliff makes it worse than one call.

**5. Gemini 4 Carbon today, no write premium, implicit cache assumed to hit.** Same 80k / 5 / 500 / 2,000 shape at $4 / $20 / cache $0.20.

- First call pays full input: (80,500 × 4 + 2,000 × 20) / 1e6 = **$0.362**.
- Next four: 4 × (80,000 × 0.20 + 500 × 4 + 2,000 × 20) / 1e6 = 4 × $0.058 = **$0.232**.
- Cached fan-out **$0.594** versus one call **$0.530**. Still about 12% more expensive, but much closer than Anthropic’s $0.337 versus $0.265 (27% more), because there is no 1.25× write. Implicit hits are not guaranteed; a miss collapses this toward the uncached $1.810. From 12 January 2027 a 1.25× write, if it replaces the $4 input rate, adds 0.25 × 80,000 × 4 / 1e6 = **$0.080** to the first call and pushes the fan-out to about $0.674.

**6. Batch stacks on top; it does not flip the shape.** Sonnet 5.5 batch rates used here are the official 50% token discount stacked with cache multipliers, matching OpenRouter’s 16 December 2026 `:batch` row: input $1, output $5, 5-minute write $1.25, hit $0.05.

- Same cached fan-out: write $0.100 + reads $0.016 + unique $0.0025 + output $0.050 = **$0.1685**.
- One **interactive** call was $0.265, so a batch cached fan-out beats an interactive single call.
- One **batched** single call is half of $0.265 = **$0.1325**, still cheaper than the batch fan-out ($0.1685 / $0.1325 = 1.27, the same ratio as example 2). Batch is a level shift. Use it when the fan-out must stay parallel for isolation or latency and can wait; do not use it as a reason to split a call that could have been one batch request.
- Best-effort batch cache hits (documented 30–98%) mean the $0.1685 figure is a high-hit case. At a 30% hit rate, most prefix tokens pay the write or the full batch input rate, and the fan-out moves back toward 5 × (80,500 × 1 + 2,000 × 5) / 1e6 = **$0.4525** if nothing hits, which is far above one batched call.

**7. OpenAI long-context cliff, with the labeling caveat.** If the unlabeled 2× table is the >272k tier, one gpt-6.2-sol call at 300,000 input and 8,000 output costs 300,000 × 4 / 1e6 + 8,000 × 20 / 1e6 = $1.20 + $0.16 = **$1.36**. If instead output is only 1.5× (the 15 December secondary), output is 8,000 × 15 / 1e6 = $0.12 and the total is **$1.32**. Six shards of 50,000 shared tokens, standard rates, 30-minute cache, about 1,333 output tokens each: write 50,000 × 2.50 / 1e6 = $0.125, five reads 5 × 50,000 × 0.10 / 1e6 = $0.025, output 6 × 1,333 × 10 / 1e6 ≈ $0.080, total **≈ $0.230**. Staying under 272k is the win. The 1.5× versus 2× output dispute does not flip it, because the input cliff is $1.20 of the ~$1.33 bill.

**8. Per-call tool fees.** Five OpenAI web searches at $10 / 1,000 calls = **$0.05** plus model tokens. Five Gemini 3+ Search groundings, after the shared 5,000 free requests, are 5 × $14 / 1,000 = **$0.07**, and one user request can fan out into multiple billed queries. On gpt-6-luna ($0.10 / $0.50) those call fees can exceed the token bill of a short fan-out. On gpt-6.3-astra they are rounding error next to an 80k-prefix fan-out ($0.905 in example 1 at Sonnet/Sol rates; astra is 4× that, about $3.62 uncached).

### Gaps

- No vendor publishes a worked “fan-out versus one call” example at these December 2026 rates. All totals above are derived.
- Implicit-cache hit rates for a cold parallel fan-out (Gemini; OpenAI automatic cache; Anthropic batch) were not measured here. Anthropic’s 30–98% range is for batch traffic generally, not for this shape.
- Whether OpenAI Long output is 2× or 1.5× is unresolved (see previous section). The fan-out-versus-one-call conclusion under the 272k cliff does not depend on it.
- Tokenizer differences change the token counts. OpenRouter measured the same support-ticket prompt as 4,209 input tokens on Sonnet 5.5 and 2,858 on GPT-6.1 Sol (47% more on Claude). — [OpenRouter, 2 December 2026](https://openrouter.ai/blog/insights/how-much-does-an-ai-token-cost/). A price comparison that assumes equal tokens overstates Claude’s cost or understates OpenAI’s.

## Which budget controls cut cost without destroying quality, and which truncate the answer?

### Takeaway

Controls that stop **another call** (dollar caps, step caps that raise a named error, retry budgets, tool allowlists, batch, caching, a cheaper model for a step) preserve the text the model already finished. Controls that lower **max output tokens** return HTTP 200 with a truncated or empty body, and on reasoning models they can spend the whole cap on thinking before any visible answer. Step caps that substitute a “best answer” (CrewAI) look like success.

### Cited Findings

**Per-request output caps (these truncate):**

- OpenAI Chat Completions: `max_completion_tokens` is “an upper bound for the number of tokens that can be generated for a completion, including visible output tokens and reasoning tokens.” `max_tokens` is deprecated and “is not compatible with o-series models.” — [OpenAI API reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create/), retrieved 16 December 2026.
- OpenAI help center: Responses API uses `max_output_tokens`; for `compaction_trigger` requests, either omit it or set it to at least 20,000. — [OpenAI Help Center](https://help.openai.com/en/articles/5072518-controlling-the-length-of-openai-model-responses), retrieved 16 December 2026. The page still discusses GPT-5 and o-series naming, so parts of it may be stale relative to the 11 December 2026 shutdowns.
- A truncated OpenAI response is still success at the HTTP level: Responses API `status: "incomplete"` with `incomplete_details.reason: "max_output_tokens"`; Chat Completions `finish_reason: "length"`. Reasoning tokens sit inside the same cap. Secondary writeups say the cap can be hit “before any visible output tokens are produced,” so the client pays for input and reasoning and gets an empty string, and structured output can be cut mid-JSON. — [OceanToken, 6 November 2026](https://oceantoken.ai/blog/fixes/gpt-reasoning-tokens-empty-reply-max-output-tokens); [Dreaming.press, 1 July 2026](https://dreaming.press/posts/how-to-handle-a-truncated-llm-response.html). Dreaming.press also lists Anthropic `stop_reason == "max_tokens"` and Gemini `finishReason == "MAX_TOKENS"`, and says reading Gemini `response.text` can throw when the truncated candidate has no usable part. Those stop-reason strings were not re-fetched from the vendor reference in this pass.
- Anthropic task budgets, per a 23 November 2026 comparison that cites Anthropic’s own task-budget doc: beta, set in `output_config.task_budget`, minimum 20,000 tokens, “a soft hint, not a hard cap.” The model sees a countdown and paces itself. The comparison says to pair it with `max_tokens`, which is the enforced limit. Manual thinking `budget_tokens` must be at least 1,024 and less than `max_tokens`, so thinking comes out of the same ceiling. — [VariantGate, 23 November 2026](https://variantgate.com/articles/llm-api-budget-caps). The task-budget doc itself was not re-fetched on 16 December 2026.

**Account and gateway caps (these refuse a later request; they do not shorten the one in flight):**

Same VariantGate article, checked by its author against vendor docs on **23 November 2026** (three weeks before this retrieval; treat error strings as possibly stale):

- OpenAI hard spend limit: `429` with `project_spend_limit_exceeded` or `organization_spend_limit_exceeded`. A spend alert only notifies. “Enforcement is not instantaneous, so recorded spend can slightly exceed the limit.” Monthly reset. No per-key limit on that page.
- Anthropic Console spend limit: stops with `400` `invalid_request_error`, “You have reached your specified API usage limits.” Monthly. The tier cap stops separately with a 429. A limit on the default workspace “may not count Console, Managed Agents or Claude Code use there.”
- Gemini API project spend cap in AI Studio: stops, but “billing data can lag about ten minutes, and overages in that window are yours.” Google calls it experimental. “Batch jobs and agent sessions may run past the cap.” Resets on the 1st. Google Cloud spend-cap budgets stop new usage of an eligible service; in-flight requests finish.
- AWS Budgets and Azure budgets, and Google Cloud budgets that are alerts only, notify and do not stop token spend unless an action is wired. AWS Budgets “updated up to three times a day.”
- Cloudflare AI Gateway spend limits: `429` or a fallback route to a cheaper model. Eventually consistent, so concurrent bursts can pass the limit. Up to 20 rules per gateway.
- LiteLLM: `max_budget` fails requests once crossed; `budget_duration` such as `30m` or `30d`. Needs a database or requests keep being served. Budget edits take up to a minute.
- OpenRouter: per-key credit limits, `402` `openrouter_key_limit` (cited, not re-fetched).
- Vercel AI Gateway and Claude Managed Agents check spend before a request starts, so the request that crosses the line was admitted while still under and is allowed to finish. Overshoot is about one request per concurrent caller.
- “A cap only covers the traffic that goes through it.” Gateway budgets do not see calls made with another key straight to the provider.

**Quality-preserving pattern the same article recommends, attributed in part to Anthropic’s task-budget guide:** set the per-run ceiling from the 99th percentile of observed run cost, not from the model’s max output; size `max_tokens` from the longest useful answer plus thinking room; give each agent its own key with a **daily** cap so a bad night cannot spend a month; put the provider monthly hard limit above the sum of the daily caps.

**Tool allowlists and non-token side effects:**

- Claude Agent SDK examples set `allowed_tools` explicitly (Read, Grep, Glob, Agent). — [Subagents in the SDK](https://code.claude.com/docs/en/agent-sdk/subagents), retrieved 16 December 2026.
- VariantGate, 23 November 2026: none of the token limits see a purchase, a refund, an ad-budget change, or a paid third-party API. “One cheap model call can trigger any of these.”
- OpenAI web search and Gemini grounding are per-query fees (previous section). An allowlist that drops search cuts those fees without shortening the model’s text.

**What a timeout does:** it aborts a stream mid-generation. That is truncation of an in-flight answer, not a clean refusal of the next call. The OpenClaw incidents below are timeout retry storms, which is the opposite failure: the timeout fires and the client immediately pays for another call.

### Inferences

- A low `max_output_tokens` is the control most likely to be filed as a quality bug: the HTTP call succeeds, the stop reason is a field not an exception, and on reasoning models the visible answer can be empty while the output meter still runs. Log the stop reason. Do not use the output cap as the budget for a loop.
- A dollar cap or a step cap that raises `error_max_budget_usd`, `MaxTurnsExceeded`, or `GraphRecursionError` fails visibly. The answer already produced is intact. Quality drops only if the caller catches the error and returns a partial or a made-up fallback as if the task had finished. OpenAI’s Agents SDK documents that pattern: an error handler keyed `"max_turns"` can “return a controlled final output instead of ending the run with the corresponding error.” — [Running agents](https://openai.github.io/openai-agents-python/running_agents/), retrieved 16 December 2026. That handler is useful and also the place a truncated run starts to look successful.
- CrewAI’s `max_iter` is documented as “Maximum iterations before the agent must provide its best answer” and “Maximum attempts before giving best answer,” not as an exception. — [CrewAI agents](https://docs.crewai.com/en/concepts/agents), retrieved 16 December 2026. Hitting it can look like a finished, shallow result.
- Caching, batch, and a cheaper model for critique steps reduce the bill without cutting tokens off the winner. They change cost composition (previous section) or which model speaks. A tool allowlist reduces loop width. None of those four shorten a completed message.
- Monthly org caps stop a runaway only after the lag window and only if the cap is tight enough that the loop hits it. A 60-second retry storm (next section) finishes before a 10-minute billing lag notices. A per-run cap checked before the next model call is the control that matches the failure shape. Daily key caps bound the night; monthly caps bound the quarter.

### Gaps

- Anthropic `stop_reason: max_tokens`, Gemini `MAX_TOKENS`, OpenAI spend-limit error strings, and the Gemini “about ten minutes” lag were taken from secondary articles dated 1 July, 6 November, and 23 November 2026, not re-fetched from the vendor pages on 16 December 2026.
- The official Anthropic task-budget page was not fetched. The “soft hint, minimum 20,000” description could have changed.
- Default tool permission for the Claude Agent SDK (allow-all versus deny-by-default) was not established. The docs show `allowed_tools` as a field you set; they do not, in the pages fetched, state the default set.
- No page fetched here quantifies how often production “quality” bugs were actually `max_tokens` truncations.

## What is published about runaway loops, retry storms, and billing incidents, and which controls would have stopped them?

### Takeaway

Published incidents are retries that ignore a terminal error, an idle timeout, or a rate limit, while the prompt is replayed on every attempt. The controls that match those reports are a per-run dollar cap, a retry budget that does not retry usage-limit errors, and a circuit breaker on consecutive timeouts. A monthly account cap and auto-recharge did not stop the spikes that were already over in a minute or that kept going after the provider said stop.

### Cited Findings

**Claude Code usage-limit loop (secondary).** A 16 April 2026 post says Anthropic’s `claude-code` repository had a July 2025 issue in which one user session consumed **1.67 billion tokens in five hours**, peaked at **224 requests per second**, and was estimated at **$16,000 to $50,000**. One stated cause: **253 “usage limit” errors that did not stop the loop**. A separate October 2025 issue is mentioned but not quoted with figures in the fetched snippet. The GitHub issue was not opened in this pass. — [Tian Pan, 16 April 2026](https://tianpan.co/blog/2026/04/16/retry-budget-llm-agent-cost-amplification).

The same post’s own model: a 3-step agent at a 20% per-step retry rate has expected tokens “roughly 1.7–1.9× baseline” because each retry replays context. It cites the SRE book’s retry-budget result (cap retries per request, then refuse further retries when `retries / total_requests` over a window exceeds 10%: load grows to 1.1× instead of 3×) and argues the agent version should be denominated in **retry tokens**, checked inside the agent loop, at about 10–15% of the session’s baseline token budget, with a per-step attempt cap, a per-tenant dollar ceiling alerted at 80%, and a non-retryable list (content-filter, invalid auth, hard schema violations). Those percentages are the author’s recommendations, not a measured production result.

**Weekend agent, $4,200 (secondary reconstruction).** A 26 April 2026 DEV Community post summarizes a Sattyam Jain Medium postmortem: an unattended agent ran **63 hours** and the invoice was **$4,200**. The reconstruction’s curve is $42 in the first hour, $200 by hour four, $1,000 by hour twelve. The loop was plan, tool call, 429, replan, with the rate-limit error not fed back as state, “roughly 4,800 iterations per hour,” no backoff, no cumulative cost ceiling. The post says a **$50 per-trace ceiling** would have stopped the run in the first hour, and that an identical-tool-call check would have tripped near iteration 30 rather than 4,800. This is a reported reconstruction, not an invoice that was inspected here. — [DEV Community, 26 April 2026](https://dev.to/gabrielanhaia/an-ai-agent-burned-4200-in-63-hours-three-guardrails-that-catch-it-1jpk).

**Idle-timeout retry storm (primary pull request).** Merged OpenClaw PR 76345 (3 May 2026) says a reporter saw **761–1,384 paid Anthropic Sonnet 4.6 calls in 60 seconds** across two incidents, “costing $20–30 each,” and that auto-recharge hid the spike until billing. A single idle timeout propagated up, the upstream retry layer called the model again, and that retry also timed out. The patch’s default cap is **5** consecutive idle timeouts (`DEFAULT_MAX_CONSECUTIVE_LLM_IDLE_TIMEOUTS = 5`); the 6th retry throws before `baseFn` and costs nothing. The PR author estimates “roughly $0.10–0.30 per incident vs $20–30 today” at Sonnet 4.6 list prices for the heartbeat-sized context in the report. A reviewer noted the previous backstop was a broad 32–160 iteration limit and that they did not run a live paid reproduction. Setting the cap to 0 restores the old behavior. — [openclaw/openclaw#76345](https://github.com/openclaw/openclaw/pull/76345).

**Framework default that stopped being a backstop.** LangGraph’s default recursion limit was 25 before January 2026, then 10,000 (12 January 2026), then **10,007** (30 March 2026). Official docs, retrieved 16 December 2026, state the 10,007 default since version 1.1.4 and 10,000 for 1.0.6–1.1.3, overridable with `LANGGRAPH_DEFAULT_RECURSION_LIMIT` or `recursion_limit`, raising `GraphRecursionError`. — [LangGraph graph API](https://docs.langchain.com/oss/python/langgraph/graph-api). A 21 October 2026 source reading (LangGraph 1.2.16) makes the same history and notes that at about two super-steps per tool round the new default is on the order of 5,000 tool rounds, so the context window usually dies first. — [ReadHandoff, 21 October 2026](https://readhandoff.com/agent-stuck-in-loop-step-limit/).

### Inferences

- The July 2025 Claude Code report, as relayed, would have been stopped by treating “usage limit” as non-retryable. A higher monthly cap would not have helped while the client retried the errors that were the cap. A per-session retry-token budget would have stopped it after a small multiple of one successful pass instead of after 1.67 billion tokens.
- The $4,200 reconstruction is the textbook per-trace dollar cap: $50 against a run that was $42 in hour one. A 429 retry budget per error class (the DEV post’s second guardrail) would have stopped the same loop even if the dollar cap were loose. An identical-tool-call breaker is the third, and it does not require a price table.
- The OpenClaw storm is small in dollars ($20–$30) and fast (60 seconds, hundreds to about 1,400 calls). Account spend limits that lag by minutes, and auto-recharge, do not interrupt it. A consecutive-timeout cap of 5 does, and the PR’s own before/after is about two orders of magnitude on that incident ($20–$30 versus $0.10–$0.30). The author’s dollar estimate uses Sonnet 4.6 list prices and the heartbeat context; it was not re-priced on Sonnet 5.5’s $2 / $10.
- LangGraph’s move from 25 to 10,007 super-steps removed the accidental spend ceiling. A graph that used to fail a loop in tens of steps can now bill until the context window or the org cap stops it. Setting `recursion_limit` back down is a cost control; leaving the default is not.
- None of these controls need to truncate a good answer. They refuse the next identical call.

### Gaps

- The Claude Code GitHub issue was not opened. The 1.67 billion tokens, 224 requests per second, and $16,000–$50,000 range are one blog’s account of that issue, including an estimated bill with a 3× spread.
- The $4,200 figure is a secondary summary of a Medium postmortem. The Medium post itself was not fetched. No provider invoice was seen.
- OpenClaw’s $20–$30 and $0.10–$0.30 are the PR author’s estimates. The reviewer said they did not reproduce the storm against a live paid provider. “$20–30 each” sits next to “two real incidents”; the later sentence “$0.10–0.30 per incident vs $20–30 today” indicates per incident, not per call.
- No 2026 postmortem in this pass publishes a full before/after production bill for adding a dollar cap across a fleet (only the single-incident OpenClaw estimate and the reconstructed $4,200 weekend).

## How should output-heavy steps be redesigned, and what do traces show about output share?

### Takeaway

At a 5× output price, a step whose tokens are one-third output is already about three-quarters of the bill, and reasoning billed as output pushes that higher. Parallel full drafts are an output product: five of them cost roughly five times one draft, because the shared input is the cheap part. The redesign that preserves quality is one full draft plus short critiques, or a cheap model for the critique, not a lower `max_output_tokens` on the draft.

### Cited Findings

**Trace measurement.** arXiv:2601.14470v1, 20 January 2026, ChatDev, 30 software tasks, model `gpt-5-2025-08-07`. Across tasks the authors partition tokens as **53.9% input, 24.4% output, 21.6% reasoning** (they sum to about 100%, so reasoning is reported separately from visible output). Code review averaged **59.4%** of tokens. Coding, when it ran, was output-heavy: **58% output versus 6.9% input**. Initial coding averaged 8.6% of tokens and design 2.4%; documentation 20.1%; testing 10.3% in the tasks where that phase ran. — [arXiv:2601.14470](https://arxiv.org/html/2601.14470).

**Billing rule for reasoning.** OpenAI’s `max_completion_tokens` counts “visible output tokens and reasoning tokens” together. — [OpenAI API reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create/). Gemini’s pricing tables label output as “including thinking tokens.” — [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing). A trace-tooling doc states the invariant that thinking tokens are a subset of output tokens and must not be priced again: OpenAI `reasoning_tokens` sit inside `completion_tokens`, Anthropic thinking is billed as output, and Gemini `thoughtsTokenCount` is folded into `output_tokens`. — [mcp-replay insights](https://mcpreplay.dev/docs/insights), retrieved 16 December 2026. The ChatDev paper’s split (output and reasoning as disjoint shares) is therefore a logging partition. For a bill, both shares are output-priced if the logger subtracted reasoning out of the completion count.

**Single-request output mix, not a multi-agent trace.** OpenRouter’s 22 October 2026 support-ticket probe: Sonnet 5.5 returned 651 output tokens of which 311 were reasoning (about 48% of that output); GPT-6.1 Sol returned 180 output tokens of which 111 were reasoning. A DeepSeek V4.1 Flash run hit a 4,000-token output that was entirely reasoning and an empty reply. — [OpenRouter, 2 December 2026](https://openrouter.ai/blog/insights/how-much-does-an-ai-token-cost/).

**Price ratio the redesign has to absorb.** Flagship standard output is 5× input on 16 December 2026 (first section). Gemini 3.5 Flash-Lite is 8.33×. Historical GPT-5, the model in the ChatDev paper, was 8× ($10 / $1.25) with no cache-write premium.

### Inferences

**Cost share if the paper’s partition is billed at today’s 5× output price.** Input weight 0.539 × 1. Billed output weight (0.244 + 0.216) × 5 = 2.30. Output’s share of the bill = 2.30 / (0.539 + 2.30) = **81%**. Token share said “mostly input” (53.9%). The bill says mostly output. Derived. At GPT-5’s historical 8× ratio the same partition is (0.460 × 8) / (0.539 + 3.68) = 3.68 / 4.219 = **87%** of the bill. The paper’s claim that input is the main consumption is true in tokens and false in dollars at either ratio. Code review being 59.4% of tokens matters because that phase is where a multi-agent loop rebills the growing transcript as input **and** writes more critique as output; the output portion is the expensive one.

**Five full drafts versus one draft and four short critiques.** Sonnet 5.5 or gpt-6.2-sol at $2 / $10. Spec 4,000 tokens, each full draft 8,000 tokens, uncached. Derived.

- Five parallel drafts: 5 × (4,000 × 2 + 8,000 × 10) / 1e6 = 5 × $0.088 = **$0.440**. Output is 8,000 / 12,000 = 67% of tokens and 0.080 / 0.088 = **91% of the cost** of each call.
- One draft ($0.088) plus four critiques of 400 tokens that only see the 4,000-token spec: 4 × (4,000 × 2 + 400 × 10) / 1e6 = **$0.048**. Total **$0.136**, which is **69% less** than five drafts. This version does not show the draft to the critics.
- If each critic also reads the 8,000-token draft: 4 × ((12,000 × 2) + (400 × 10)) / 1e6 = **$0.112**, plus the draft $0.088, total **$0.200**, still **55% less** than $0.440. Caching the draft across the four critics (5-minute write $2.50, hit $0.10) on the 8,000-token draft: write 8,000 × 2.50 / 1e6 = $0.020, three reads 3 × 8,000 × 0.10 / 1e6 = $0.0024, versus four uncached reads of the draft at 4 × 8,000 × 2 / 1e6 = $0.064. Savings about $0.042 on top of the $0.200 shape, i.e. the cached version lands near **$0.158** if the 4,000-token spec is still uncached each time. The large saving is “don’t emit four extra drafts,” not the cache.

**Same five drafts on Gemini 3.5 Flash-Lite ($0.30 / $2.50, ratio 8.33):** 5 × (4,000 × 0.30 + 8,000 × 2.50) / 1e6 = 5 × $0.0212 = **$0.106**. Output is 0.020 / 0.0212 = **94%** of each call’s cost. Moving critiques to Flash-Lite and keeping one Sonnet draft ($0.088) plus four Flash-Lite critiques that read the draft (12,000 × 0.30 + 400 × 2.50) / 1e6 = $0.0046 each, times 4 = $0.0184, total about **$0.106**. That matches five Flash-Lite drafts in dollars and keeps the draft on the stronger model. Derived. Quality is then a model-routing choice, which is visible, rather than a truncated Sonnet draft.

**What not to do.** Cutting `max_output_tokens` on the draft to save the 91% output share truncates the artifact. The ChatDev coding phase was the output-heavy phase (58% output tokens) and was only 8.6% of tokens; the expensive phase in tokens was review. Shorten the review emissions and the number of full drafts. Leave the winning draft’s output cap above the longest good draft plus thinking.

### Gaps

- The ChatDev study is 30 tasks on one framework and on GPT-5, which was shut down 11 December 2026. It is the only multi-agent trace partition found with input, output, and reasoning shares. No December 2026 production corpus (LangSmith, Claude Code fleet, or similar) with output-share percentages was found.
- The paper does not say whether its “output” count already included reasoning tokens. The 81% cost share assumes the two shares are disjoint and both billed as output. If reasoning was already inside the 24.4%, adding 21.6% double-counts, and the output cost share at 5× would be (0.244 × 5) / (0.539 + 1.22) = **69%** instead. Both readings are derived; the paper’s text says the three shares are the composition of overall token usage.
- No measurement was found of how much output tokens fall when critiques are capped at a few hundred tokens, versus how much task quality falls. The 69% and 55% savings assume the short critique is actually 400 tokens.

## What budget defaults do LangGraph, CrewAI, AutoGen, the OpenAI Agents SDK, and the Claude Agent SDK expose?

### Takeaway

As of the docs retrieved 16 December 2026, only the Claude Agent SDK has a dollar cap, and it defaults to off. OpenAI Agents SDK defaults to a small turn cap (constant `DEFAULT_MAX_TURNS`; source reads say 10). LangGraph’s default of 10,007 super-steps does not cap spend. CrewAI defaults to 20 iterations and then forces a best answer, with no dollar cap. The AutoGen team tutorial will loop until a termination condition you supply, and the sample condition is the word “APPROVE.”

### Cited Findings

**OpenAI Agents SDK (Python), retrieved 16 December 2026.** [Running agents](https://openai.github.io/openai-agents-python/running_agents/): a turn is one model call, including tool calls. If another turn would exceed `max_turns`, the runner raises `MaxTurnsExceeded`. `max_turns=None` disables the limit. An `error_handlers` entry for `"max_turns"` can return a fallback final output instead. [Runner reference](https://openai.github.io/openai-agents-python/ref/run/): the default value of `max_turns` is the constant `DEFAULT_MAX_TURNS`. The integer is **not inlined** on either page. Two independent readings of `run_config.py` report the constant as **10**: Agents SDK Python 0.18 on 12 July 2026, and 0.24.0 on 21 October 2026. — [LeanOps, 12 July 2026](https://leanopstech.com/blog/ai-agent-max-turns/); [ReadHandoff, 21 October 2026](https://readhandoff.com/agent-stuck-in-loop-step-limit/). No dollar cap is documented on the running-agents page. Handoffs keep counting against the same `max_turns` (LeanOps, from the docs and source as of 12 July 2026).

**Claude Agent SDK, retrieved 16 December 2026.**

- [How the agent loop works](https://code.claude.com/docs/en/agent-sdk/agent-loop): `max_turns` / `maxTurns` default **no limit**. `max_budget_usd` / `maxBudgetUsd` default **no limit**. Hitting either returns a result subtype `error_max_turns` or `error_max_budget_usd`. The budget includes subagent spend. Once the cap is reached, spawning another subagent fails with `Budget limit reached` and background subagents are stopped. Enforcement of those cap behaviors “require Claude Code v2.1.217 or later.” With streaming input, a queued message that arrives as a turn hits max-turns **starts a new turn whose max-turns count resets**, while the **budget keeps accumulating**. A `/clear` resets the budget.
- Budget headroom, same page: the SDK compares spend after the response arrives, because cost comes from returned usage. “Spend can therefore pass the cap by up to the cost of that one response, plus anything that subagents still running at that moment spend before they stop.”
- [Python reference](https://code.claude.com/docs/en/agent-sdk/python): `max_turns: int | None = None`, `max_budget_usd: float | None = None`. The reference’s description of `max_budget_usd` says it “Counts only the call’s own spend; totals restored from a resumed session don’t count.”
- [Configuration](https://code.claude.com/docs/en/agent-sdk/configuration): `max_turns` of **0 means unlimited**, the same as unset. `max_budget_usd` of **0 is rejected** and the session never runs.
- [Cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking): `total_cost_usd` is a running client-side estimate. In streaming mode, `usage` on a result is that turn’s main loop only, not subagents; `total_cost_usd` includes the call so far. `/clear`, `/reset`, and `/new` restart the running totals.
- [Subagents](https://code.claude.com/docs/en/agent-sdk/subagents), TypeScript SDK v0.3.219 and Python SDK v0.2.127 and later (Claude Code v2.1.219+): `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` default **3** (a subagent at the bottom layer does the work itself instead of spawning). `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` default **at least 20**, and “sessions with ultracode active are exempt.” Spend default remains no limit. Earlier releases “are missing or default differently.”

**LangGraph, retrieved 16 December 2026.** [Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api): “Starting in version 1.1.4, the default is 10,007 super-steps. Between 1.0.6 and 1.1.3, the default is 10,000 steps.” Exceeding it raises `GraphRecursionError`. Override with `LANGGRAPH_DEFAULT_RECURSION_LIMIT` or config key `recursion_limit` (not under `configurable`). No dollar cap on that page. History of the jump from 25: [ReadHandoff, 21 October 2026](https://readhandoff.com/agent-stuck-in-loop-step-limit/).

**CrewAI, retrieved 16 December 2026.** [Agents](https://docs.crewai.com/en/concepts/agents):

| Field | Default on that page | Behavior |
| --- | --- | --- |
| `max_iter` | 20 | “Maximum iterations before the agent must provide its best answer.” |
| `max_retry_limit` | 2 | “Maximum number of retries when an error occurs.” |
| `max_execution_time` | unset / none in the constructor example | Seconds. Optional. |
| `max_rpm` | unset / none | Optional request-rate cap. |
| `llm` | “OpenAI’s `gpt-6-luna`” | Documented default model, which is the $0.10 / $0.50 tier on OpenAI’s 16 December 2026 price page, not a flagship. |

No dollar field on that page. A 12 July 2026 source reading said CrewAI 1.15.2’s `BaseAgent` defaulted `max_iter` to **25** while the docs said 20, and that on the cap the framework makes one more model call asking for the best final answer rather than raising. — [LeanOps, 12 July 2026](https://leanopstech.com/blog/ai-agent-max-turns/). The docs fetched 16 December 2026 still say 20. The code default was not re-read.

**AutoGen, retrieved 16 December 2026.** [Teams tutorial](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/teams.html) (AgentChat, the current AutoGen tutorial path): the team runs until a `termination_condition`. The documented example is `TextMentionTermination("APPROVE")` on a round-robin of a writer and a critic. There is no numeric turn default and no dollar cap on that page. `ExternalTermination` can stop the team from outside; “the speaking agent was able to finish its turn before the team stopped.” A single-agent loop example uses `TextMessageTermination` so the agent stops when it emits a final text message instead of a tool summary. The termination-conditions reference (which would list `MaxMessageTermination` or similar, if it still exists) was **not** fetched.

### Inferences

- A stock Claude Agent SDK loop and a stock LangGraph agent do not have a spend ceiling. Claude will also compact context and continue, so filling the window is not a stop (LeanOps, 12 July 2026, describing the docs). LangGraph will run thousands of super-steps first.
- OpenAI’s default of 10 turns, if the constant is still 10, is the only default here that stops a loop quickly, and it will also stop a legitimate research agent that searches several times. Disabling it with `None` without adding a dollar check removes the only default brake.
- CrewAI will spend at luna prices by default ($0.10 / $0.50), 20 iterations, 2 retries, then a best-answer call. That is a bounded bill on the default model and an unbounded-looking quality result, because the best answer is returned as normal completion. Pointing the same defaults at gpt-6.3-astra ($8 / $40, 4× sol and 80× luna on input) multiplies the bill by about 80 versus luna with no new cap. Derived from the docs’ default model name and the OpenAI price table.
- AutoGen as documented will not stop a critic that never says APPROVE. That is an uncapped multi-agent debate loop unless the caller adds a message, token, or time termination that this tutorial does not show.
- Claude’s concurrency default of at least 20 subagents is a fan-out width. Combined with “no limit” on budget, one prompt can start 20 parallel agents, each of which can nest 3 deep. Depth 3 bounds the tree; 20-wide does not bound the money. The dollar cap is the control that counts subagent spend, and it can overshoot by one response plus in-flight subagents, so the operational setting has to sit below the true maximum.
- Streaming’s max-turns reset (new turn, budget continues) means `max_turns` does not cap a long conversation. `max_budget_usd` does, until `/clear`.

### Gaps

- `DEFAULT_MAX_TURNS` was not read from the OpenAI Agents SDK source on 16 December 2026. The live docs only name the constant. The value 10 is from source reads on 12 July and 21 October 2026.
- CrewAI’s code-versus-docs `max_iter` (25 versus 20) was not re-checked in the package. Only the docs, which say 20, were fetched.
- AutoGen’s termination catalog was not fetched, so this note cannot cite `MaxMessageTermination`, `TokenUsageTermination`, or `TimeoutTermination` as current APIs. The teams tutorial that was fetched has no numeric default.
- Claude Agent SDK default for tools and for model effort were not fully extracted. Subagent depth and concurrency defaults are version-gated (v2.1.219+); earlier SDKs “default differently,” and the older defaults were not copied out.
- No framework page fetched here documents a default timeout in seconds except CrewAI’s optional `max_execution_time`, which ships unset.
