# 8. AI generation

How a description becomes a tool file, and how the other hosted model calls (lesson cleanup, the planner, page help, moderation, the admin chat) share the same library. Prices, pack sizes and the refund rules are in [credits](../features/app/credits.md). This chapter is the path through the code.

## One library, three hosts

`packages/generator` is the same code in three places. It takes a `ChatModel` and the documents (the SDK reference, the template guide, the example HTML). It does not read the filesystem and it does not know which key is paying.

| Host | When | Key |
|---|---|---|
| The browser (`services/ai/builds/browser-generation.ts`) | The musician chose their own OpenRouter key | That key, sent to OpenRouter from the browser. The Worker is not on the path |
| The Worker (`apps/worker`) | The live site, signed in, free allowance or credits | The Worker's free key or its paid key |
| The local API (`apps/server`) | `npm run dev` | `OPENROUTER_API_KEY` from `.env`, if set. Loopback only |

The live app is built with `VITE_API=off`. `/api` exists for development.

## The three generation paths

```
page  →  services/ai/builds/generation.ts  (ToolGenerator)
            ├─ payWith: "key"     browser → OpenRouter
            ├─ payWith: free/paid Worker POST /free/generate
            └─ dev                POST /api/generate
```

All three stream NDJSON: status, progress, text, a tool when one validates, usage, and an error the page can show. The wording for a failed run is `packages/generator/src/errors.ts`. The page never shows a provider's raw body.

Lesson cleanup (`POST /free/lesson`, `digestLesson`) and the planner (`POST /free/plan`, `planPractice`) are the same shape with different prompts and a JSON result instead of an HTML tool. Page help is `POST /free/help`.

A hosted build has an id. `GET /free/run/:id` returns it, and `POST /free/run/:id/cancel` stops it. The Workshop can leave and come back (`services/ai/builds/run-recovery.ts`): the Worker keeps the run, and the page reconnects. One account has one busy run (`free_users.busy_run`).

`thinking` events carry what the model is thinking, filtered by `packages/generator/src/thinking.ts` and never kept ([how](../plans/ai-and-money/live-thinking.md)).

## The prompt

`packages/generator/src/prompt/prompt-variants.ts` selects the shape. The default is `lean-v1` (`lean-prompt.ts`): a cached prefix with the core of `REFERENCE.md` and the standing instructions, then the sections and the two or three examples that match this request. The earlier variants are still in the code.

| Variant | What the model sees |
|---|---|
| `full` | The reference, the template guide, and every listed template |
| `curated-v1` | The reference, the guide, and the fixed list `CURATED_EXAMPLES_V1` |
| `curated-v1-picked` | The curated list, plus up to two templates matched to this request, after the cached prefix |
| `lean-v1` | The default. Core reference and instructions, then the sections and examples this request needs |

To roll back, set `DEFAULT_PROMPT_VARIANT` and deploy the Worker (hosted builds) and the app (builds that use the musician's key). Both embed the generator.

`CURATED_EXAMPLES_V1` is a fixed list so the cached prefix stays byte-stable. A template an admin has hidden is dropped at runtime. The prompt version records which examples were actually sent.

Templates that were merged into another file still have a one-tool copy under `packages/generator/examples/`. `RETIRED_EXAMPLES` names them. They remain candidates for the lean prompt and the curated arms. They are not in the Library and they have no page. Deleting a template without updating this list, or the bench fixtures that import it, fails the generator tests on purpose.

The reference and `templates/README.md` are the prompt. A vague sentence in either becomes a vague tool. An API added to the SDK without a REFERENCE.md section is an API the model will not use.

## The validation loop

`packages/generator/src/generate.ts`:

1. Build the messages. Auto may first call a small picker (`pick-model.ts`) to choose the model. For a new tool the brief (`brief.ts`) plans first and chooses instead: Sonnet 5.5, or for a hard tool Opus 5.6 or 5.5, with 5.5 standing in when 5.6 can't be used.
2. Stream a completion. Transient failures retry.
3. `extract.ts` takes the fenced HTML block. Anything else is a failed extraction.
4. Parse with the protocol schema, run `lint.ts`, run the structure and SDK-name checks (`structure.ts`, `sdk-check.ts`).
5. On failure, send the problems back for a correction. Edits can be applied as a patch instead of a whole new file.
6. Emit the tool event, or a final error.

Roles recorded on a run: picker, brief, first, repair, correction, retry. Usage is reported per call so the ledger can settle the real cost.

The same loop is unit-tested with a fake `ChatModel`. Tests never call OpenRouter. `npm run bench` is the harness that does, and it writes `bench/results/`.

## Runtime repair

If the sandbox reports an error after a build, the Workshop can send that error back through the same loop (**Fix with AI**). A free build includes a small number of repairs (`FREE_REPAIRS_PER_BUILD` on the Worker). Further fixes spend credits or the musician's key. A repair that does not validate is not charged to credits. The exact allowance is in [credits](../features/app/credits.md).

## Key storage (bring your own key)

The musician's OpenRouter key is encrypted in the browser (`services/ai/secrets.ts`): AES-GCM, with a non-extractable `CryptoKey` in IndexedDB (`practice-lab-keys`) and the ciphertext in localStorage. The Worker never sees it. The app can spend it only because the app's origin is the one that stored it, which is why tool code is never allowed to run on that origin.

Own-key requests go to OpenRouter from the browser. They do not appear in D1. They do not consume the free allowance.

## Free AI accounting (`apps/worker`)

Signed-in accounts get a lifetime free allowance: a small number of tool builds, a few repairs on each, and a separate pool of cheaper assists for lessons and the planner. The numbers are Worker vars (`FREE_TIERS`, `FREE_REPAIRS_PER_BUILD`, `FREE_ASSISTS`), not constants in the React app. After the allowance, a build needs credits or the musician's key.

The shared pool Practice Lab pays for is capped each UTC month (`MONTHLY_CAP_USD`). That cap is not per person. When it is exhausted, new people cannot start a free build until it refills. The paid key is a different OpenRouter key, with its own balance.

`store.ts` takes a slot with a conditional update: the row must show remaining builds, remaining repairs, and no other busy run. A second request sees zero rows changed and is refused. Budget is reserved the same way (`spent + reserved + this ≤ cap`). Runs that never finish are reclaimed after a timeout and charged their reservation.

`GET /free/offer` is public and describes the allowance and the packs, for the pricing page. `GET /free/status` is signed-in and reports what this account has left.

### The monthly pool

While `POOL_LIVE` is "true", a build is offered first to a monthly pool paid with Anthropic credits, for anyone with a valid App Check token
(`apps/worker/src/build-pool/`, tables `pool_runs` and `pool_stop`). When it can't pay, the same request goes on by the rules above.
[How it works](../plans/ai-and-money/monthly-build-pool.md).

### Run recovery

The Worker stores the run (`free_runs`, and `run_results` for a short time). The page can disconnect. Coming back calls `GET /free/run/:id` and continues the stream. Cancel is explicit. Closing the laptop is not cancel.

With `BACKGROUND_BUILDS` on, a build runs in a Durable Object of its own (`ai/build-host.ts`, class `BuildRun`), through the same app and run engine, so it ends whether or not anyone is connected. Without it, a build whose page has closed has about 30 seconds. A result nobody saved waits under the account: `GET /free/builds` lists them, `POST /free/run/:id/seen` says an app has one. The app saves them on any page (`workshop/build/collect-builds.ts`), always as version `run-<run id>`, so two devices can't make two. The choice and its limits: [builds that outlive their page](../plans/ai-and-money/builds-outlive-the-page.md).

### Two keys, two kinds of cap

| Key | Env | Client | Spent on |
|---|---|---|---|
| Free | `OPENROUTER_API_KEY` | `deps.chat` | The free allowance, and moderation |
| Paid | `OPENROUTER_PAID_KEY` | `deps.paidChat`, only when the var is set | Credits. The admin chat is created only from this key |

A paid run calls `paidChat ?? chat` (`run-engine.ts`). With both keys set, credit spends the paid key. With only the free key set, the ledger still settles credits, and the HTTP call uses the free key's client. The admin chat does not use that fallback: `index.ts` omits `adminChat` entirely when the paid key is missing.

Upstream balance (`GET /free/upstream`) reads the paid key when it is set, and can use `OPENROUTER_MANAGEMENT_KEY` for the account total. Dollar amounts in that response are staff-only.

Which model actually runs is decided on the server for hosted builds. The client sends a preference. Auto's candidate list and the free-tier models are Worker configuration (`pick-model.ts`, `FREE_AUTO_MODELS`).

## Page help

`POST /free/help` spends credits only. It never draws the free allowance. `HELP_*` vars set the model, the hold and the daily cap. The instructions and a site guide are built in `packages/generator/src/assistants/help.ts`. The panel is behind the `help` flag. See [flow 9](03-runtime-architecture.md#flow-9-page-help).

## Admin chat

`GET` and `POST /free/admin/chat` are staff-only and use the paid key. The context is assembled by `admin-context.ts` from `admin-docs.ts`: status, rules, this folder, the credits runbook, a few feature docs, and an outline of `REFERENCE.md`. Secrets are scrubbed (`scrubSecrets`). The bundle has a character budget. Documents past the budget are dropped, most important first, so a long doc added at the end of the list is the one that disappears.

Admin → Docs (`GET /free/admin/docs`) is a separate staff route that serves the repository's Markdown through `docs-library.ts`. It is the library the admin page renders, not the chat's shorter bundle.

## Moderation

`POST /free/moderate` runs a cheap model over a tool that is about to be published (`moderation.ts`). The publisher sees a warning. The check is not a substitute for the community rules or for a person reviewing a report.

## Feedback → GitHub issues

`POST /feedback` on the Worker (not under `/free`, and not signed in) files a GitHub issue when `GITHUB_TOKEN` is set. It is rate-limited per address, kept only as a keyed hash and for two days (`feedback_sends`). Pictures sent with it go to the owner by email only, never in the issue ([how](../features/app/feedback-pictures.md)). The contact form also has a credential scrub (`packages/protocol/src/secrets.ts`). That list and the admin-chat scrubber are two lists. An update to one does not update the other.

Reward feedback (a report that can earn credits) is a different path: `reward_feedback` in D1, awarded by staff. See `reward-feedback.ts`.

## Model selection

The Workshop's model guide (`apps/web/src/workshop/models/model-guide.ts`) and `RECOMMENDED_MODELS` in the generator have to move together. Auto is a server-side pick over `AUTO_CANDIDATES` in `pick-model.ts`. The cost and speed notes in that file are estimates until `npm run bench` measures them.

Effort (`low` / `medium` / `high` / `xhigh`, as the protocol defines) is part of the request. Hosted free builds run at the effort the free tier configures. Credits and an own key use the effort the musician picked.
