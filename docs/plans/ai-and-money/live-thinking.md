# What the AI is thinking, shown while it builds

**31 December 2026. Built, not live.** On from the landing that sets `SHOW_THINKING` to `"on"` in
`apps/worker/src/settings.ts` ([rollback](../../rollback.md) has what is live). Next: land it, then one real build on each
kind of model to see what arrives ([what only a real build shows](#what-only-a-real-build-shows)).

Bryan, 31 December: people should be "a little bit entertained" while their tool is built, and should "just see what we're
willing to show them automatically". So there is no button, no "show more" and no setting: under the build's progress, one
sentence at a time of what the model is thinking.

## Switching it off

Set `SHOW_THINKING` to `"off"` in `apps/worker/src/settings.ts` and deploy the Worker. Nothing is asked for, sent or shown
from then on. Builds on a person's own key read the same switch from `GET /free/offer`, which browsers may keep for five
minutes, and an app that is open keeps its answer until it is loaded again.

## The path

| Build | Thinking comes from | Filtered in | Page closed and opened again |
|---|---|---|---|
| The month's shared pool | Anthropic, `thinking_delta` | The Worker | Goes on when signed in, not for a visitor without an account |
| Free builds and credits | OpenRouter, `reasoning` / `reasoning_details` | The Worker | Goes on |
| A person's own key | OpenRouter, to the browser | The browser | Closing the page ends the build, as before |
| Local development | OpenRouter | The local server | Doesn't show it on return |

Automatic fixes and corrections show it too. The plan and Auto's choice of model don't: they take seconds, and are about
models. A request asks OpenRouter for the text only when it will be shown (`exclude: false`, and `summary: "auto"` for OpenAI's
models). The thinking is made and paid for either way, so the price is the same. If a model's service refuses such
a request (400), it is asked once more the old way.

The text is in memory only: in the page, and the last three sentences in the build's Durable Object for a page
that comes back. Not in the database, the kept result, the logs or analytics. It goes when the build ends. The privacy
page needed no change: nothing it says became untrue.

## The filter

`packages/generator/src/thinking.ts`, code and no AI call. The thinking is untrusted: it can quote our instructions, and a
request can tell it what to say. A sentence is shown only if it passes everything; in doubt it is dropped.

- Whole sentences of 20 to 170 characters, from a capital to a full stop. No headings, no halves.
- Plain letters, digits and punctuation only. No HTML, links, addresses, code marks, invisible characters, or names from code.
- Nothing in a code fence, and nothing after one that never closes.
- No keys, long numbers or long runs of letters.
- None of a list of words about instructions, code, models, costs or our own parts, in the six languages.
- No five words in a row that we sent the model, and not 40% of it in runs of three. The person's own words don't count.
- Nothing about what the person seems to be.
- At most eight at once, then one every 2.5 seconds, and 120 in a build.

If the filter fails it goes quiet, and the build carries on.

It costs good sentences too ("rule", "example", "file"). It can't catch our instructions retold in quite other words. Summaries
by Anthropic and OpenAI are written to be shown, which makes that less likely; Kimi, DeepSeek and GLM send their thinking itself.

## Languages

Models mostly think in English whatever the request is written in. Chosen: **English is shown in every language, under a label that says it is
in English**; a sentence in the app's own language is shown under the plain label; any other language isn't shown. Translating
it would take another AI call for every sentence. Showing nothing would leave five of the six languages without it. If
musicians find the English odd, `withThoughts` in `apps/web/src/app/ai/ai-progress.ts` is the one place to leave it out.

## On the page

`apps/web/src/app/ai/Thinking.tsx`. Its room is there from the build's first moment and keeps one height, so nothing moves. It has
no frame, so a model that sends nothing leaves some blank space and no empty box: chosen over a page that jumps when the
first sentence comes. Each stays 2.5 to 7 seconds by its length; a page that falls behind skips to the newer ones. Screen
readers don't read it (the progress line beside it is read out at every change), and page help doesn't send it on.

## Which models send what

From the documentation of OpenRouter and Anthropic, read on 31 December 2026, and of the others as far as it could be opened. Not tried on a real build.

| Models | Expected |
|---|---|
| Claude Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.2 | A summary, as it thinks |
| Claude Opus 5.6 | A summary, but only once a stretch of thinking has ended: a quiet start, then several sentences |
| GPT-6.2 Sol | A summary when OpenAI makes one; often nothing |
| Grok 4.7, Gemini 4 Carbon and Argon | A summary; may be missing |
| Kimi K3 and K3.1 Pro, DeepSeek V4.1 Flash, GLM-5.3 Prime | The thinking itself; hidden when it is in Chinese |
| Amazon Ergo 1.0 | Not known |

Any model may skip thinking on an easy request.

Left for later: Anthropic's short titles of what it is thinking (`display: "titles"`, in beta) could fill the quiet start of Opus 5.6.

## What only a real build shows

- How many sentences get through for each model, and whether they are fun to read.
- Whether each model's service takes the request with its thinking, or uses the second try.
- Whether anything slips through that shouldn't. Read along on the first few builds.
