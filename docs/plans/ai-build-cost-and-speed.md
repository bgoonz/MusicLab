# Cheaper and faster AI builds, without losing quality

**Steps 1 to 4 on (11 December); watching live for a week.** Bryan answered the decisions in a form; step 1
and the SDK-name check went on first, then steps 2 to 4 after their test runs on 11 December
([results](#status-11-december)). Left: a week on Build usage (rollout, below), then step 5.
[Status](#status-11-december). Written 11 December 2026.
It follows the [token-spend proposal](../proposals/reduce-ai-token-spend.md), which cut the prompt from 52
examples to 13 and is live. This plan covers what that work left: the price of a build when the cache is
cold, the time a build and a change take, and how to check that tools still work the first time.

**Money reminder.** Paid AI runs on a key with $300 in total that expires on 31 May 2027. Free AI is capped
at $15 a month. Every paid test below needs Bryan's OK and its own cap.

## Status, 11 December

**Bryan's decisions** (a question form, 11 December): build steps 1 to 4 now with 2 to 4 switched off, and
switch each on after its test run and his rating; once a step passes every check, switch it on and deploy
without asking again. Read the live build records: yes. Auto gives tool builds Sonnet 5.5 or Opus 5.5 only.
Free builds use Opus ("Free builds only happen twice per user and we want to funnel new users into using the
website"). The SDK-name check goes on for everyone once no template trips it. The brief's title and one-line
plan show while building; a template is offered only when it's a close match and never in the way; while a
build runs, the closest template is offered, and opening it says the build carries on. Tests: under $20 in
all, Sonnet only, on the 10 December test key with its limit raised; he rates the new tools plus five changes
or fixes per run; the test requests are new ones drawn from research, and he can add tools he likes to his own.

**Step 0, the live records** (read-only D1 queries, 11 December):

- `build_calls` since 10 December holds **one** hosted build: 10 December 16:51 UTC, Opus 5.5, cold (273k
  tokens written to the cache, none read), 30k output tokens of which 16.7k reasoning, **257 seconds,
  $2.74**. No change or fix followed it.
- `free_runs` since 3 December: 10 free builds (4 on the 3rd, 3 on the 4th, 1 on the 6th, 2 on the 8th, the
  last two $5.10 together), none since. `run_results`: 3 paid runs on 9 and 10 December.
- So builds are hours or days apart and every one pays the cold price. The 1-hour cache's double-price
  write was never read: the cache is 5 minutes now (step 1.3). A free Opus build at high effort cost about
  $2.70 and took over four minutes, so the $15 a month covered about five; Bryan moved free builds to medium
  effort ([E21](../human-tasks.md#e21)).

**What's built** (branch `claude/ai-build-cost-speed`):

| Part | State | Switch |
| --- | --- | --- |
| 1.1 `session_id` from the prompt's version on every build call | On | `buildSessionId` |
| 1.2 Auto for tool builds: Sonnet 5.5 or Opus 5.5 | On | `TOOL_AUTO_MODELS` |
| Free builds always Opus 5.5 at medium effort, no pick first (medium: Bryan, [E21](../human-tasks.md#e21)) | On | Worker `run()`, `FREE_TIERS` |
| 1.3 Prompt cache 5 minutes instead of an hour | On | `PROMPT_CACHE_TTL` |
| SDK-name check (no template trips it) | On | `SDK_NAME_CHECK` |
| Corrections and fixes counted by kind, D1 migration 0019 | On | — |
| While you wait: the closest template, and the notice on its page | On | — |
| 2. `lean-v1`, the smaller prompt: 136k–204k characters against 716k–757k | On after run 1 (Bryan's call) | `DEFAULT_PROMPT_VARIANT` |
| 3. The brief (Sonnet 5.5, low effort, 8 s at most) | On after run 2 (Bryan's call) | `BRIEF_ENABLED` |
| 4. Edits for changes, fixes and corrections | On after run 3 (passed every gate) | `EDITS_ENABLED` |
| Bench: 13 new requests (`set: "novel"`), arms with `+brief` / `+edits`, first-run check, Add to my tools | Ready | — |

The smaller prompt's examples show as much of what the 21 test requests need as today's prompt does (96.4%
selection coverage each, `npm run bench -- --dry`).

**Run 1, step 2: lean-v1** (11 December, Sonnet 5.5, `bench/results/prompt/2026-12-11-15-07-14-prompt-claude-sonnet-5-5.json`;
$7.18 from the test key, $12.73 left). The $9 cap stopped it before p-chord-load, p-spaced-random and
p-transcribe-media, so 13 new tools and 5 changes or fixes were compared.

| Gate | Today (`curated-v1-picked`) | `lean-v1` | |
| --- | --- | --- | --- |
| Valid on the first reply | 16 of 18 | 16 of 18 | Pass |
| First run (started, no errors) | 12 of 18 | 12 of 18 (11 by the probe, plus Interleaved, below) | Pass |
| Cost per working new tool, cold cache | $0.87 | $0.29 (−67%) | Pass |
| Cost per working change or fix, cold cache | $1.09 | $0.35 (−68%) | Pass |
| Middle time: new tool / change | 61 s / 46.2 s | 50 s / 46.4 s | Pass (0.2 s is noise) |
| Bryan's blind rating | 6 wins | 5 wins, 7 the same | **Fails by one** |

- The ratings (in the run's `-local.json` copy in the main checkout's `bench/results/prompt/`): today's
  prompt won behind-the-beat, rudiments, chord-tone targets, odd meter, vibrato and transpose-MIDI (timing
  and reference-heavy tools); lean-v1 won melodic dictation, dynamics, strumming, the worksheet PDF ("Tool
  A doesn't even work") and the vague timing request; the 5 changes were all the same.
- **Bryan switched lean-v1 on anyway** (11 December, taking 6–5 at one tool per request as a tie).
- The first-run probe timed out on lean-v1's Interleaved Session Planner, but its trace shows the session
  running (block 1 of 6, timer counting, Pause showing): the probe counts a start only by the shared clock
  or a sound, and this tool keeps its own timer.

**Run 2, step 3: the brief** (`2026-12-11-16-31-49-prompt-claude-sonnet-5-5.json`, $5.21; the $6 cap
stopped the brief arm's n-vague-timing, so 12 pairs). Against lean-v1: valid first time 12 of 12 both;
clean first runs 7 of 12 both; **Bryan's blind rating 9 wins to 3 for the brief** (he rated quickly; a
blind AI code review, beside his, gave 6 to 2 with 4 the same). Fails the time gate: with a plan Sonnet
writes about 50% more (11.7k output tokens against 7.7k), so the middle time to a working tool is **85 s
against 53 s** (61 s on the old prompt), and cold cost $0.33 against $0.27 a tool (still 62% below the old
prompt). The brief call itself: Sonnet, about 5 s, about 2 cents. **Bryan switched it on knowing that**
(deployed 11 December). Bugs the review found, model-side: rudiments+brief ended early with a broken
`lab.clock.every(…, null)` (finish reason stop, not the output limit); strumming+brief saves a level
0-based and reads it 1-based.

**Run 3, step 4: edits** (`2026-12-11-17-33-05-prompt-claude-sonnet-5-5.json`, $2.02, all 8 changes and
fixes). Bryan asked for this one to be rated by AI (he was busy); the rating is mine, from each tool's diff
against its template.

| Gate | lean-v1 (whole file) | lean-v1 + edits | |
| --- | --- | --- | --- |
| Valid first time | 7 of 8 | 8 of 8, every one as edits, no fallback | Pass |
| Clean first run | 4 of 8 | 4 of 8 (the same tools; spaced-random timed out in both) | Pass |
| Cost per working change, cold cache | $0.30 | $0.13 (−57%) | Pass |
| Middle time | 44 s | 2.8 s | Pass |
| Rating (AI, from the diffs) | 0 wins | 1 win, 7 the same | Pass |

- The four fixes were the same one-line change in both arms. Interval range, gap defaults and back five
  seconds were about the same (the whole files were a little tidier: no stale comment, an old saved value
  clamped). The Looper count-in went to edits: 22 lines added, while the whole-file answer hit the 32k
  output limit and its second try came back 62,800 characters against the template's 93,860.
- **Switched on** (passed every gate; Bryan's standing OK for this plan).

**Spend:** $14.41 of the test key over three runs ($7.18, $5.21, $2.02); the key shows $26.00 used of
$30, the rest from other use between runs.

**Next:** watch Build usage for a week (cost, calls and fixes per build; how often edits fall back to the
whole file), then step 5. Roll back any step with its switch and a Worker and app deploy:
`DEFAULT_PROMPT_VARIANT = "curated-v1-picked"`, `BRIEF_ENABLED = false`, `EDITS_ENABLED = false`.
The first-run probe counts a start only by the shared clock or a sound, so tools with their own timer or
that wait for a microphone, MIDI or a file show as "not started"; compare arms tool by tool.

**Reading the runs.** The bench sends calls seconds apart, so the control arm's cache stays warm and its
per-build cost looks lower than live, where nearly every build is cold. The 40% gate is about the cold
cache, so work it out from each call's token counts at the cold price (cache reads and writes repriced as a
5-minute write), not from the run's total.

## The short version

1. **A build's cost is mostly the prompt, and mostly when the cache is cold.** Every call sends about
   285,000 tokens of instructions and examples. Reading that from cache costs about 3 cents on Sonnet. Writing
   it to the cache, which the first build in an hour pays, costs about $1.14 on Sonnet and about $2.28 on
   Opus. With few builds a day, spread over six models, most builds are probably cold.
2. **A build's time is mostly the model writing the file.** A small change rewrites the whole tool, so it
   takes as long as a new build (33 to 52 seconds measured on Sonnet).
3. **The plan, in order:** read the real numbers; three small settings fixes; send a prompt about a third
   the size, chosen for each request; let a short "brief" call choose what goes in it (Bryan's
   plan-then-write idea, replacing today's model-picker call); return small changes as edits instead of whole
   files. Each step is switched on only after the benchmark and a blind rating show it is no worse.

| | Today | After (estimate) |
| --- | --- | --- |
| New tool, cold cache, Sonnet 5.5 | about $1.26 | about $0.26 |
| New tool, cold cache, Opus 5.5 | about $2.50 | about $0.54 |
| New tool, warm cache, Sonnet 5.5 | about $0.14 | about $0.15 |
| Small change or fix, Sonnet 5.5 | $0.11 to $0.16, 33 to 52 s | about $0.05, 10 to 15 s |
| Wait for a new tool | model pick, then 20 to 47 s (Sonnet) or about 67 s (Opus) | brief in 3 to 6 s, shown to the person, then 20 to 40 s |

"Today" is worked out from measured token counts and today's list prices, not read from the live records.
"After" is an estimate until the benchmark has run. Step 0 replaces both with real numbers.

## What I found

### Where the money goes

Measured on 10 December (`bench/results/prompt/`, Sonnet 5.5, medium effort, 13-example prompt):

| Call | Prompt tokens | Output tokens | Cost | Time |
| --- | --- | --- | --- | --- |
| First build (writes the cache) | 249,977 | 5,403 | $1.05 | 34 s |
| Later new tools (read the cache) | about 250,000 | 3,900 to 6,500 | $0.06 to $0.09 | 23 to 47 s |
| Changes to a tool | about 260,000 | 7,000 to 11,700 | $0.11 to $0.16 | 33 to 52 s |
| Fixes | about 255,000 | 3,100 to 7,100 | $0.06 to $0.11 | 14 to 31 s |

- **The prompt has grown since.** The template merge made the 13 examples longer: the prompt is 712,991
  characters now against 623,474 then, so about 285,000 tokens (estimated from the measured ratio). Looper
  alone is 93,859 characters, 13% of it.
- **The parts:** examples 507,000 characters (71%), SDK reference 159,000 (22%), template guide 39,000,
  instructions 8,000.
- **Cold against warm, at today's prices** (OpenRouter's model list, 11 December):

  | Model | Input / output per million | Write the prompt to cache (1 hour) | Read it from cache |
  | --- | --- | --- | --- |
  | Opus 5.5 | $4 / $20 | about $2.28 | about $0.06 |
  | Sonnet 5.5 | $2 / $10 | about $1.14 | about $0.03 |
  | Haiku 5.5 | $0.50 / $2.50 at this size | about $0.29 | about $0.01 |

- **What that means for people.** A cold Opus build is about $2.50 of model cost. That is one sixth of the
  month's $15 free budget, more than the $1 the Worker holds for a free build (`RESERVE_USD`), and about 350
  credits of a 500-credit $5 pack. I have not checked this against the live records; see step 0.
- **Size thresholds the prompt crosses.** Haiku 5.5 costs five times less, input and output, for prompts
  under 100,000 tokens. GPT-6.2 Sol doubles its input price at 272,000 tokens, and the prompt is at or near
  that. Grok 4.7 doubles at 200,000.
- **The cache is split more ways than it needs to be.**
  - Auto picks among six models for builds, and each model has its own cache.
  - Each Claude model is served by five providers on OpenRouter (Anthropic, Bedrock, Vertex, Azure, Claude
    Platform on AWS), each with its own cache. OpenRouter keeps a request on the provider that has the cache
    only when the first system message **and the first user message** match an earlier request. Every build
    has a different first user message, so a second person's build can land on a provider with no cache.
    The code sends no `session_id`, which is what would keep them together.
- **Kimi K3's output costs $15.90 per million** on its default route, close to Opus, so it is not the cheap
  option its "about $0.13 a tool" note suggests for long tools.

### Where the time goes

- **Writing the file.** Sonnet took about the same time cold and warm (34 s against 23 to 47 s), so the
  prompt's size costs money far more than time. Time follows output length: a 3,000-token fix took 14 s and
  an 11,700-token change took 51 s.
- **Changes rewrite everything.** A one-line change returns the whole file, 7,000 to 12,000 tokens.
- **Before the build:** one extra call to Opus to pick the model (up to 20 seconds allowed).
- **After the build:** the app runs the tool for 2 seconds, and each automatic fix is another whole-file
  call, up to two.
- **Free builds use Opus at high effort**, the slowest setting on the list. The one measurement on record
  is about 67 s for Opus at medium (30 November, four tools).

### What the research says

- **A smaller, well-chosen prompt tends to help, not hurt.** Anthropic's context engineering guide: find
  "the smallest possible set of high-signal tokens". Chroma's "context rot" study found all 18 models it
  tested did worse as input grew. Our own pilot agrees: 13 examples rated the same as 52 (5 better, 6 worse,
  13 the same), and changes and fixes came back the same with either prompt.
- **A strong model planning for a cheaper one works, within limits.** Anthropic's advisor results: Sonnet
  advised by Opus scored 2.7 points higher than Sonnet alone and cost 11.9% less; Haiku advised by Opus
  doubled its own score but stayed well below Sonnet alone. Aider's architect/editor mode found small gains
  with some pairs and none with others. So a plan helps, but the model that writes the code still sets
  the floor.
- **Returning edits instead of whole files cuts output a lot, and needs a fallback.** Aider's benchmarks
  found whole files the most reliable format and search-and-replace edits the efficient one; a 2026 study
  found weaker models failing to apply diffs. So edits must be applied strictly, with the whole file as the
  fallback.
- **Caching rules** (OpenRouter and Anthropic docs): a 5-minute cache write costs 1.25 times the input
  price and a 1-hour one 2 times; a read refreshes the timer for free; the smallest cacheable prompt on
  the current Claude models is 512 tokens.
- **Paying for speed.** Opus 5.5 has a fast mode at twice the price for up to 2.5 times the output speed.
  Not for free builds; a possible paid option later.

## The plan

### Step 0. Read the real numbers (no spending, no code)

The Worker has recorded every build call since 10 December (D1 `build_calls`, shown on Admin → System →
Build usage). Before changing anything, read:

- the share of builds that wrote the cache (cold), and the gap between builds;
- cost and calls per build, by model, and which models Auto picks;
- how many builds needed an automatic fix, and how long calls took.

**Needs Bryan:** his OK for a read-only D1 query, or a screenshot of Build usage. If cold builds turn out
to be rare (under about 10%), steps 2 and 3 save much less and step 4 becomes the main one.

### Step 1. Three settings fixes (small, each reversible, no change to what the model sees)

1. **Keep builds on one provider.** Send a fixed `session_id` with build calls (the prompt's version, never
   anything about the person), so every build of a model goes to the provider that already holds the cache.
   Check: two builds from different accounts, the second shows a cache read.
2. **Stop spreading builds across six models.** Limit Auto's choices for tool builds to two (Sonnet 5.5 as
   the everyday model, Opus 5.5 for hard requests). Lesson notes and plans keep the cheap models. **Bryan
   decides**, since Auto for everything was his call on 9 December.
3. **Pick the cache lifetime from the data.** Build usage already shows whether the 1-hour cache pays for
   itself. If most builds come more than an hour apart, the 5-minute cache cuts a cold build by 37%.

### Step 2. A smaller prompt, chosen for each request

Today every request gets the whole SDK reference and 13 whole tools. Instead:

- **A core that every request gets, cached** (about 44,000 tokens): the instructions, the template guide,
  and the parts of the reference every tool needs (the capability list, how capabilities combine, the file
  format, the UI components, the clock, sound, scoring and saving).
- **Added for the request** (about 30,000 to 40,000 tokens): the reference sections for the features this
  tool needs, and two or three whole example tools that show them.
  - For a **new tool**, the brief in step 3 chooses them.
  - For a **change or fix**, the tool's own code says which features it uses (`templateCapabilities()` in
    `prompt-variants.ts` already finds them), plus any the request names. No examples: the pilot found they
    made no difference to changes and fixes.
- **A new check that guards the main risk.** With less reference in view, a model is more likely to call
  something that doesn't exist. Before a tool is accepted, check every `lab.…` call and `<lab-…>` element
  in it against a list generated from the SDK itself (the reference-coverage test already builds that
  list). An unknown name goes back to the model in the same request, with the right reference section
  attached, instead of reaching the person as a broken tool. This check is worth having even if the rest of
  step 2 is dropped.
- **How it is built:** a new prompt variant (`lean-v1`) beside the current ones. The reference is split by
  its `##` headings at build time, with a test that every section is either in the core or can be chosen.
  The switch stays `DEFAULT_PROMPT_VARIANT`, so rolling back is one constant and a deploy.

The whole request comes to about 80,000 tokens, under every size threshold above.

### Step 3. A brief before the build (Bryan's plan-then-write idea)

Today's model-picker call becomes a **brief**: one short call to a strong model that sees only the request,
the capability list and a one-line summary of each template (about 6,000 tokens, cached). It answers in a
fixed format:

- which SDK features the tool needs, and which two or three templates to show as examples;
- a design in about 200 words: the skill trained, what is on screen, the defaults, how it scores, what it
  saves, what is easy to get wrong;
- how hard the build is, which sets the model and effort that write it;
- whether a template already does this.

Then the writing model builds from the lean prompt, the brief and the person's own words (their words win
where the two disagree).

- **Cost and time:** about the same as the picker call it replaces (2 to 4 cents, 3 to 6 seconds).
- **Who writes:** Sonnet 5.5 by default, Opus 5.5 when the brief says the build is hard (several features
  together, exact timing, pictures). Haiku 5.5 only for small fixes, and only after the benchmark supports
  it: on 10 December some Haiku tools had errors.
- **If the brief fails** or takes over 8 seconds, the build goes ahead with today's prompt.
- **What the person sees:** the brief's title and one-line plan appear straight away ("Building: silent-bar
  timing drill, the click drops out for two bars"), so the wait starts with something to read.
- **A template that already fits:** offer it beside the build ("This template does that: open it now, or
  build your own"). No cost, no wait, and no free build used. **Bryan decides** whether to show it.

### Step 4. Small changes come back as edits

For changes, fixes and the in-request correction, the model returns only the parts that change, as
"find this exact text, replace it with this" blocks. The server applies them and runs every check a whole
file gets today.

- **Strict:** each block must match the tool's text exactly once. If any block fails, or the result fails
  a check, the model is asked once for the whole file, as now.
- **The model may still return the whole file** when the change touches most of it.
- **Expected:** output falls from 7,000 to 12,000 tokens to about 1,000 to 2,000, so a change takes 10 to
  15 seconds instead of 33 to 52, and costs about a third.
- **To test:** how often edits apply cleanly, and that nothing outside the change moved (compare the rest
  of the file byte for byte).

### Step 5. Fewer second rounds, and a shorter-feeling wait

- Count automatic fixes by kind of error (a category only, never the error text), to see which static
  check would prevent the most.
- While a build runs, offer the closest template to play ("Try this while yours is built").
- Decide on paid speed (Opus fast mode) only after steps 2 to 4 are measured.

## How quality is protected

Nothing ships on cost alone. Each step is compared with today's prompt on the existing benchmark
(`npm run bench`) and Bryan's blind rating on the admin comparison page.

1. **More test requests.** Grow the 18 fixtures to about 30, adding the features that leave the core
   (looper, chord voicings, the randomizer, PDF and sheet), vague requests, and requests with pictures.
2. **An automatic first-run check.** Open each generated tool in a headless, muted browser, press its main
   button and collect errors. This measures "works the first time" directly.
3. **A step ships only if all of these hold:**
   - valid on the first reply at least as often as today;
   - clean first run at least as often as today;
   - in the blind rating, no more losses than wins, and no kind of tool that loses on both models;
   - cost per working tool at least 40% lower with a cold cache;
   - the middle time to a working tool no longer.
4. **One change at a time,** so a drop can be traced: lean prompt first, then the brief, then edits.
5. **Rollout:** the Worker first, then the app's own-key path; a week on Build usage watching cost per
   build, calls per build and fixes per build; roll back with the variant constant.

**Test cost.** A 30-request run with two arms on Sonnet is about $10 to $15 (the control arm pays one cold
write). Three runs, one for each of steps 2 to 4, come to about $40 from a separately capped key, as on
10 December.

## What I am not proposing, and why

- **Pings to keep the cache warm.** Each one reads the whole prompt: about $1.40 a day on Opus.
- **A separate fast "apply" model for edits** (Morph, Relace). The vendor's own accuracy figure is 96 to
  98%, so a few merges in a hundred would be silently wrong. Exact matching with a whole-file fallback
  can't be.
- **Reusing one person's answer for another's request.** Risks a stale or wrong tool.
- **Fine-tuning a model.** Needs a large graded set and redoing whenever the SDK changes.
- **Haiku as the everyday builder.** Cheapest by far once the prompt is under 100,000 tokens, but the
  pilot's errors and Anthropic's own results say it stays below Sonnet even with a plan.

## Decisions for Bryan

Answered on 11 December ([status](#status-11-december)): 1 yes; 2 yes; 3 Opus for free builds, at medium
effort ([E21](../human-tasks.md#e21)); 4 under $20, Sonnet only, on the 10 December test key; 5 yes, a close
match only, never in the way.

## Order and size

| Step | Size | Saves | Risk to quality |
| --- | --- | --- | --- |
| 0. Read the numbers | An hour | Decides the rest | None |
| 1. Settings fixes | Half a day | More cache reads, fewer cold builds | None (the prompt is unchanged) |
| 2. Lean prompt and SDK-name check | 2 to 3 days, plus a test run | Most of a cold build's cost | Medium; guarded by the check and the tests |
| 3. Brief | 2 days, plus a test run | Better choices for step 2; a shorter-feeling wait | Low to medium; falls back to today's prompt |
| 4. Edits for small changes | 2 to 3 days, plus a test run | Most of a change's time and cost | Low; falls back to the whole file |
| 5. Fewer second rounds | Ongoing | Fewer fix calls | None |

## Sources

- Code: `packages/generator/src/` (`prompt.ts`, `prompt-variants.ts`, `example-picker.ts`, `generate.ts`,
  `openrouter.ts`, `pick-model.ts`), `apps/worker/src/app.ts`, `apps/worker/src/build-calls.ts`,
  `apps/worker/wrangler.toml`, `apps/web/src/workshop/useGeneration.ts`.
- Measurements: `bench/results/prompt/` (10 December); the prompt's size measured on this branch on
  11 December with the script in [Investigation 07](../archive/research/07-token-spend.md).
- Prices and providers: OpenRouter's public model list and per-model endpoints, read 11 December.
- [OpenRouter prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching) ·
  [OpenRouter provider routing](https://openrouter.ai/docs/guides/routing/provider-selection) ·
  [Claude prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) ·
  [Claude fast mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode)
- [Anthropic: effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) ·
  [Chroma: context rot](https://research.trychroma.com/context-rot) ·
  [Anthropic: the advisor strategy](https://claude.com/blog/the-advisor-strategy)
- [Aider: architect and editor](https://aider.chat/2024/09/26/architect.html) ·
  [Aider: edit formats](https://aider.chat/docs/more/edit-formats.html) ·
  [Aider: code editing benchmarks](https://aider.chat/docs/benchmarks.html)
