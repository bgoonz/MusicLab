# 8. AI generation

## One library, three hosts

`packages/generator` runs **unchanged** in the browser, in Node and on Cloudflare Workers. That is
only possible because it:

- uses nothing but `fetch` and web-standard streams;
- takes its documents (`GeneratorSources`) as an argument rather than reading them from disk;
- accepts a `ChatModel` interface, so tests can inject a scripted fake.

```ts
interface ChatModel { complete(request: CompletionRequest): Promise<CompletionResult>; }
interface GeneratorSources { reference: string; conventions: string;
                             templates: { file: string; source: string }[]; }
```

Where the sources come from in each host:

| Host | Sources |
|---|---|
| Browser | `services/browser-generation.ts` (its own chunk): `?raw` imports of `REFERENCE.md` and `templates/README.md`, plus every template's HTML (`loadTemplateSources()`) |
| `apps/server` | `readFile` on every request, so edits show up without a restart |
| `apps/worker` | Bundled at build time (`src/sources.ts`) — Workers have no filesystem |

## The three generation paths

`apps/web/src/services/generation.ts` defines one interface with three implementations:

| Kind | When | Where the request goes | Who pays |
|---|---|---|---|
| `browser` | The user saved their own OpenRouter key | Browser → `openrouter.ai` directly | The user |
| `server` | Local dev with `OPENROUTER_API_KEY` in `.env` | Browser → `/api/*` (Vite proxy) → loopback Hono | The developer |
| `free` | Signed in, using the hosted allowance or credits | Browser → Cloudflare Worker → OpenRouter | The shared free budget or the account’s purchased credits |

`AiProvider` picks one per call via `toolGenerator()` (tool builds) and `assistGenerator()`
(lesson notes and the planner — a separate, cheaper allowance). A personal key always wins.

All three stream **newline-delimited JSON** with identical event shapes, so the UI code is the
same regardless of path:

```
{"type":"status","message":"Designing your tool…"}
{"type":"progress","chars":1840}
{"type":"tool","tool":{…},"summary":"…","usage":{…}}
{"type":"error","message":"…"}
```

`postStream()` reads them with a `TextDecoderStream`, buffering partial lines. Auto adds
`{"type":"model","pick":{"model","reason","auto":true}}` before the work starts.

**Progress while the model thinks.** Reasoning isn't streamed back (`exclude: true`), so a build can go a
minute or more with no text. `onActivity` (any bytes from OpenRouter, keep-alive comments included) repeats
the last `progress` count at most every 4 s (`progressCallbacks`), so the app can tell slow from stuck.
`app/AiProgress.tsx` shows the status, "Thinking before writing" or "N.Nk characters written", the time so
far, and after 45 s with no event a calm "Nothing new from the AI" notice. With reduced motion the spinner
fades instead of turning (`global.css`).

## The prompt

`buildSystemPrompt(sources)` produces **the same text for every request**, placed first, with an
OpenRouter cache breakpoint whose lifetime is `PROMPT_CACHE_TTL` (`prompt.ts`): five minutes since
11 December, because hosted builds were hours apart with no change after them, so the hour's double-price
write was never read. A build's correction and the Workshop's automatic fix still read it. Every build call
also sends a `session_id` made from the prompt's version (`buildSessionId`, never anything about the
person), so OpenRouter keeps a model's builds on the provider that holds the cache (it falls back to
another provider when that one fails).

```
You write music-practice tools for Practice Lab. …

<sdk_reference>      ← packages/sdk/REFERENCE.md, verbatim
<template_guide>     ← templates/README.md, verbatim
How to build a good tool:  (musical goal first, one focused screen,
                            schedule with `time`, keep progress, theme variables,
                            readable code, keep the manifest id when changing)
Output format: at most two sentences, then the whole file in one ```html block
<examples>           ← 13 curated templates in the default variant
```

All three hosts default to `lean-v1` since 11 December (below); before that, `curated-v1-picked`, where a create request can add up to two matching templates in a separate system content block after the cached prefix. The extra block has a five-minute cache lifetime. Refine and repair use the curated core and the current tool. Hosted builds record prompt and usage details in D1 `build_calls`, visible under Admin → System → Build usage. When writing a batch, the Worker deletes records older than 90 days (`BUILD_CALLS_KEEP_MS` in `build-calls.ts`).

**The smaller prompt, `lean-v1`** (`lean-prompt.ts`, built 11 December, the default since run 1 that day, Bryan's call; step 2 of the
[build cost plan](../plans/ai-build-cost-and-speed.md)): the cached core is the instructions, the template
guide and the reference sections every tool needs (`CORE_SECTIONS`); a second block, for this request only,
adds the sections its features need (`WORD_CAPABILITIES` for a new tool's words, the tool's own
`templateCapabilities` for a change or fix) and, for a new tool, two or three whole templates
(`leanExamples`). Measured: 136k–204k characters against 716k–757k for `curated-v1-picked`. Tests check
nothing in the reference is lost or unreachable (`lean-prompt.test.ts`).

**The brief** (`brief.ts`, built 11 December, on since run 2 that day; step 3, Bryan's plan-then-write idea): before
a new tool is written, one Sonnet 5.5 low-effort call (8 s at most) reads the request, the capability list
and a line per template, and answers with a title and one line for the musician (the `brief` event, shown as
"Building: …"), the SDK parts and example templates the lean prompt should carry, a short design for the
writer (`<brief>` at the end of its request), whether the build is hard (Opus) or everyday (Sonnet), and a
template that already does it. On Auto it replaces the model pick. If it fails or is slow, the build goes on
without it, on the default model, with no second wait.

**Edits for changes and fixes** (`edits.ts`, built 11 December, on since run 3 that day; step 4): with
`EDITS_ENABLED`, a change or fix (and a correction of a whole file) answers with
`<<<<<<< SEARCH` / `=======` / `>>>>>>> REPLACE` blocks. They are applied strictly, in order, each to
exactly one place in the file as the blocks before left it; anything else (no match, two matches, a block cut
off) changes nothing, and the model is asked once for the whole file. The edited file goes through every check
a whole file does. The model may still answer with a whole file. Each call records `format` (`edits` or
`file`) and `edit-failed` problems, so the apply rate can be read from the bench and Build usage.

**While you wait** (`workshop/WhileYouWait.tsx`, live): during a new build the Workshop offers the closest
template to play (`closestTemplate`, a keyword match, or the brief's template when it says one already does
this). Opening it leaves the build running; the template's page says so (`BuildingElsewhereNotice`), the
finished tool is saved to Your tools, and `BuildNotice` says when it's ready (`while-you-wait.spec.ts`).

`buildUserMessage(request)` differs per mode:

| Mode | Contains |
|---|---|
| `create` | `<request>`, optional `<lesson_notes>`, optional `<about_the_musician>`, optional pictures |
| `refine` | `<current_tool>` (serialised tool file), `<request>`, optional about, optional pictures |
| `repair` | `<current_tool>`, `<errors>`, optional `<original_request>`, optional pictures, "find and fix the cause" |

Pictures are up to three JPEG data URLs (`PROMPT_IMAGE_LIMITS` in `packages/protocol`). The
browser shrinks a paste, a drop, or a chosen file before sending. `buildUserContent` puts them on
the user message as `image_url` parts after the text. The system prompt, which stays the same for
every request, tells the model to treat a picture as a reference (a tool, a sketch, a chart, or a
screen) and not to copy logos, trademarks, or artwork. `/free/generate` and the local
`/api/generate` accept a body of up to 2 MB so the current tool plus the pictures fits.

`<about_the_musician>` comes from `aboutTheMusician(settings)` — the instrument and the free-text
"about me" from Settings → AI.

## The validation loop

```ts
for (attempt of 1..maxAttempts) {          // default 2
  result = await chat.complete({ model, effort, messages, stream, onText })
  if (result.finishReason === "length") throw "ran out of output space…"
  extracted = extractToolFile(result.text)         // first ```html block
  finalized = finalizeTool(extracted.file, base)   // parse + zod + lint
  if (finalized.ok) return { tool, summary, usage }
  messages.push(assistant reply,
                "The file you returned can't be used yet: …  Return the complete corrected file.")
}
throw `still had problems after ${maxAttempts} attempts`
```

`finalizeTool` checks: the manifest tag exists, the JSON parses, `ToolManifestSchema` passes, the
HTML fits in 256 KB, no lint rule fires, and — for `refine`/`repair` — the manifest id still
matches the base. The message handed back is the **exact list of problems**, which is what makes
the second attempt usually succeed.

Guards around that loop (see [build reliability](../plans/build-reliability.md)):

- **Transient errors are retried.** Each call goes through `completeWithRetry`. An `OpenRouterError` with
  `transient` set (408/425/429/5xx, an error chunk, a network failure, a garbled chunk, a stream that dropped)
  is tried twice more, then once on `fallbackModel` (the Worker's `BUILD_FALLBACK_MODEL`, Sonnet 5.5 by
  default). Retries don't count as attempts.
- **A reply cut off at the output limit** (`finishReason: "length"`) is asked for again, more compactly,
  without sending the long reply back. Only the last attempt gives up.
- **`structureProblems`** (`structure.ts`) rejects a file cut off inside `<script>`, or a script with
  unbalanced brackets or an unterminated string, template literal, comment or regex. It is a bracket scanner,
  not a parser, because Workers can't run `new Function`. It is checked against every template for false alarms.
- **The SDK-name check** (`sdk-check.ts`, on since 11 December, `SDK_NAME_CHECK`): every `lab.x` / `lab.x.y`
  in a tool's code (not its strings or comments) and every `<lab-*>` element in it is looked up in
  `sdk-names.ts`, a list generated from the SDK itself; `reference-coverage.test.ts` fails when the SDK
  changes until it's regenerated (`UPDATE_SDK_NAMES=1`). A made-up name (`lab.mic.onNote`, `<lab-metronome>`)
  goes back in the same correction as any other problem, with "did you mean" and the reference sections
  that cover it. On the last attempt, or if the correction fails, the tool is accepted as it would have
  been without the check, so it never fails a build. No template trips it (`sdk-check.test.ts`).
- **Problems and errors are counted by kind**, as labels only: each build call records why its answer
  needed a correction (`truncated`, `no-file`, `manifest`, `lint`, `structure`, `unknown-sdk-name`) and a
  repair's first call what kind of errors the tool reported (`sdk-not-a-function`, `not-defined`,
  `sandbox-blocked`…, `error-kinds.ts`), in D1 `build_calls.problems` / `error_kinds` (migration 0019),
  shown on Admin → System → Build usage.
- **The Worker keeps the whole run in `waitUntil`**, so a browser that goes away no longer strands the run
  unsettled (the user's slot or credit held for 15 minutes).

Usage (tokens and cost) is accumulated across attempts by `addUsage` and stored on the resulting
version, so the Workshop can show what a build cost.

## Runtime repair

Validation only catches what is visible in the text. Errors that appear only when the tool runs
are handled by `WorkshopPage`:

1. After a generated tool has been running for 2 s, collect everything that went wrong: runtime
   errors, unhandled rejections, `console.error`, and the sandbox's "Blocked by the sandbox"
   CSP warnings.
2. If there are any, issue a `repair` request with those exact strings.
3. Up to `MAX_REPAIRS = 2` automatic attempts, then stop and offer "Fix with AI" manually.

A tool therefore passes through three layers of correction: static lint → model self-correction →
runtime repair.

## Key storage (bring your own key)

`services/secrets.ts`:

- A 256-bit AES-GCM key is generated with `extractable: false` and stored as a `CryptoKey` in
  IndexedDB. **Its bytes can never be read or exported**, even by the app's own code.
- The API key is encrypted with a fresh 12-byte IV and stored base64 in
  `localStorage["practice-lab:secret:openrouter"]`.
- If the encryption key has gone (partly cleared site data), the stored value is quietly dropped
  rather than reported as an error.

What this protects against: the key sitting in plain text in storage dumps, disk images or profile
backups, and any other origin — including the tool sandbox, which cannot reach the app's storage
at all. What it cannot protect against: code running on the app's own origin. **Hence the rule
that the app must never execute third-party or user-provided script outside the sandbox.**

## Free AI accounting (`apps/worker`)

Configured in `wrangler.toml`:

```toml
FREE_TIERS   = "anthropic/claude-opus-5.5:medium:2"
FREE_ASSISTS = "deepseek/deepseek-v4.1-flash:medium:10"
FREE_REPAIRS_PER_BUILD = "2"
LAUNCH_CAP_USD = "15"   LAUNCH_ENDS = "2026-12-31"   MONTHLY_CAP_USD = "15"
RESERVE_USD = "1"       ASSIST_RESERVE_USD = "0.05"
```

Each signed-in account gets two builds, up to two free repairs per build and ten separate assists for lesson notes or planning. Free builds run on `FREE_TIERS`'s model (Opus 5.5 at medium effort; Bryan, 11 December); Auto can select from `FREE_AUTO_MODELS` for lesson notes and the planner. The shared free budget is $15 for the launch period and $15 per calendar month afterward.

`budgetPeriod()` decides which counter a moment falls in: everything up to the end of `LAUNCH_ENDS`
shares one `"launch"` row, and each UTC calendar month after that has its own `"YYYY-MM"`. Keeping
both at $15 through December means spending already recorded this month stays on one counter.

### Run recovery (9 December 2026)

On a phone, switching apps can cut the stream while the Worker is still building ("Load failed" in
Safari). So every request from the app carries a `runId` (8–64 letters, digits, `-`, `_`). With one:

- the Worker keeps the request running when the browser disconnects, and records the outcome
  (done with its final event, or failed with a message, a code and whether credits were charged) in
  D1 `run_results` (migration `0015_run_results.sql`; rows older than a day are deleted when the
  same account starts another run);
- `GET /free/run/:id` reports `running`, `done`, `failed` or `unknown` (a row still running long
  past its deadline is marked failed); `POST /free/run/:id/cancel` sets a flag the request's watch
  loop picks up. The local server (`apps/server`) has the same routes under `/api/run/:id`, in memory;
- the app (`apps/web/src/services/run-recovery.ts`) wraps each stream in `withRecovery`: on a network
  error, or when the page comes back into view, it asks for the run's status every 3 s until it is
  done or failed, and uses that result. `friendlyError` turns browser network text into plain words.

Without a `runId` (an old app), a disconnect aborts the request as before.

### No visitor trial (removed 8 December 2026)

Free AI is for signed-in accounts only (Bryan, 8 December). A request with no `Authorization`
header gets `401 signed_out` ("Free AI needs an account. Sign in to get your free builds, or use your
own OpenRouter key without signing in."). Until then, a signed-out visitor with a valid App Check token
got one trial build keyed `visitor:{sha256(network)}`, capped by `VISITOR_TIER` and
`VISITOR_DAILY_BUILDS`; that code, `visitor.ts` and those vars are gone. Old `visitor:*` rows stay in D1
as history. In the app, a signed-out person who presses Build sees the sign-in card: "Sign in" for the
free builds, or "Use my own OpenRouter key".

### Two keys, two kinds of cap

| Key (Wrangler secret) | Pays for | Bounded by |
|---|---|---|
| `OPENROUTER_API_KEY` | Free AI and the publish-time check | The Worker's `LAUNCH_CAP_USD` / `MONTHLY_CAP_USD`, set below the key's own monthly limit |
| `OPENROUTER_PAID_KEY` | Requests paid with credits (`paidChat` in `app.ts`) | A hold per request (`PAID_HOLD_USD`, or `PAID_BUILD_HOLD_USD` for builds; `PAID_MODELS`, `PAID_MAX_TOKENS`); only the reported cost is charged and the key's own limit and expiry |

A paid request blocked by an OpenRouter limit answers `paid_limit` and uses no credits. The limits,
the expiry and what to do about them are in
[credits.md](../features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).

### Page help

`POST /free/help` is paid with credits only, on one fixed model with a small hold and a daily limit
(`HELP_MODEL`, `HELP_EFFORT`, `HELP_HOLD_USD`, `HELP_DAILY_MAX`, `HELP_MAX_TOKENS`). Its holds carry a
`help:` prefix, so a question never blocks, or waits for, a running build (`ledger.ts`). The app side
is [flow 9](03-runtime-architecture.md#flow-9-page-help).

### Admin chat

`GET` / `POST /free/admin/chat` (`apps/worker/src/admin-chat.ts`) answer staff (`STAFF_UIDS`) questions
about the website from a **docs bundle** sent as a cached system prompt. `admin-docs.ts` imports the
docs with `?raw` (the session handoff's current sections, this folder, the feature and security docs,
`apps/web/src/admin/services.ts`, `wrangler.toml`, `firebase.json`, `docs/rules.md`, the proposals index, an outline of `REFERENCE.md`, the README, `firestore.rules`) and `admin-context.ts` puts them together within
`ADMIN_CONTEXT_BUDGET_CHARS` (360,000 characters, about 90k tokens; the docs that don't fit are
left out and listed, so **adding a long doc can silently push the last one off the end** —
`admin-chat.test.ts` asserts which must always fit) and
removes anything that looks like a key, token or email address. The bundle is part of the Worker
build, so **it refreshes with every Worker deploy**. Never add `.env` files or secrets to it.

It spends `OPENROUTER_PAID_KEY` (the owner's choice, 4 December), never the free key, within
`ADMIN_CHAT_MONTHLY_USD` a month, counted in `free_budget` under `admin-chat:YYYY-MM` (no migration).
`ADMIN_CHAT_MODELS` is the picker's list (the first is the default), plus `ADMIN_CHAT_EFFORT` and
`ADMIN_CHAT_MAX_TOKENS`. POST needs App Check like other paid requests.

The run lifecycle:

1. **Begin** — reclaim stale runs, then one conditional `UPDATE` takes the user's slot (also
   enforcing "one run at a time" and the failure cap), and a second reserves budget. Either can
   refuse with a reason: `signed_out` · `used_up` · `busy` · `failing` · `budget`.
2. **Allowance** — a build with no free builds remaining requires credits or a personal key. Assists have their own counter.
3. **Choose the model server-side** — never from the request. A build uses the tier for *that*
   build number; a repair uses the model that originally made the tool; anything else uses the
   assist model.
4. **Run** — stream the work through a `metered()` wrapper that sums every call's reported cost.
5. **Settle** — charge what it actually cost (or the whole reservation if any call's cost is
   unknown), release the slot and reservation, count a success or a failure. `waitUntil` keeps the
   Worker alive until settling finishes, even after the response has ended.

A repair is only free for a tool the free AI made *for this user*: the request's base HTML is
SHA-256 hashed and looked up in `free_runs.output_hash`. Fixing a template, your own hand edits,
or a tool built with your own key counts as a build.

Each refusal has a specific, actionable message, and `AiProvider` mirrors the same logic in the
app so the reason can be shown *before* the user tries.

## Feedback → GitHub issues

`apps/worker/src/feedback.ts` turns a feedback message into a labelled GitHub issue in
`FEEDBACK_REPO`. It breaks `@mentions` with a zero-width space so a message cannot notify GitHub
users, includes nothing about the sender, and rate-limits by a truncated SHA-256 of the IP
(5/hour and 20/day per sender, 100/day overall). The email copy still goes through Formspree from
the browser; the Worker only files the issue.

## Model selection

- **Auto (default since 9 December).** The app stores Auto as no saved model (`AUTO_MODEL` in
  `apps/web/src/app/ai-progress.ts`) and sends `autoModel: true` plus the fallback `model`. `generateTool`,
  `digestLesson` and `planPractice` then call `chooseModel` (`pick-model.ts`): a short Opus 5.5 low-effort
  pick among `AUTO_CANDIDATES` (the Worker limits them to `PAID_MODELS`, or `FREE_AUTO_MODELS` for free
  lesson notes and the planner; empty = Auto ignored; `freeGenerator` always sends `autoModel` unless paying
  with credits), a `{"type":"model","pick":{…}}` event, then the real request on the picked model. A tool
  build, change or fix only ever gets Sonnet 5.5 or Opus 5.5 (`TOOL_AUTO_MODELS`, 11 December), and a free
  build skips Auto and runs on its tier's model, Opus 5.5 at medium effort.
  The pick's usage is added to the request's. A failed or invalid pick uses the fallback (`fellBack: true`).
  Rules and costs: [credits](../features/credits.md#auto-model-choice-9-december-2026).
- `DEFAULT_MODEL = "anthropic/claude-opus-5.5"`, `DEFAULT_EFFORT = "medium"`.
- `RECOMMENDED_MODELS` orders the picker; the first four are the benchmarked ones. Keep it in step
  with `apps/web/src/workshop/model-guide.ts`.
- The planner has its own default, `anthropic/claude-haiku-5.5` — it schedules rather than writes
  code.
- Reasoning is requested with `{ effort, exclude: true }`: better code, without paying to stream
  back reasoning text nobody reads.
- `npm run bench` runs the same prompts through several model/effort combinations through the
  **real** `generateTool` path and writes `bench/results/*.json`, readable at `/dev/models` in
  development or in the admin dashboard's Model Lab. `--dry` uses a fake model to check the
  plumbing without spending credit.
