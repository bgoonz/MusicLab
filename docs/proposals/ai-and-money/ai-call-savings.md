# Cheaper and faster AI calls

28 December 2026. Research and a benchmark that is ready to run. No paid or
free-quota model call was made. Two changes go live with this branch (update below); the rest are proposals.

**Labels.** _Measured_: from our own saved runs or code. _Vendor_: a company's claim about its own product.
_Study_: a published paper. _Estimate_: worked out here from measured sizes and list prices. _Guess_: my judgment.

## Update, 28 December: common sense first

Bryan would rather spend as little as possible on tests and make the common-sense changes. Built with no model
called. The rule for changes and the draft fix go live when this branch lands; the shorter prompt stays off:

- **A shorter prompt, `lean-v2`, built but not the default.** It leaves out the contributor catalogue in
  `templates/README.md` (the conventions stay) and doesn't pay for a cache write on the part written for one request:
  only a correction would read it, and about 1 build in 15 had one. A new tool costs about 10% less (_estimate_).
  `DEFAULT_PROMPT_VARIANT` turns it on.
- **No model pick before a paid change or fix on Auto.** Sonnet makes it, or Opus when there is a picture or more than
  600 characters of description. A model chosen by name is still used. Live with this branch.
- **The draft bug is fixed** (see the end), and so is a tool cut short when its own script holds ``` in a string. Live with
  this branch.

**Dropped:** leaving out examples over 60,000 characters. A request for a looper lost the looper example.

**The small paid check is done (29 December):** 8 builds, $2.05 of the $4 Bryan allowed ([results](#the-small-paid-check-done-29-december)).
The shorter prompt still makes working tools; it stays off by default. The full run (about $26, capped at $32) stays ready for when Bryan
wants to know which is better. No more paid builds until then.

```bash
npx tsx scripts/bench/bench-savings-run.ts --size full          # the plan and price, free
npx tsx scripts/bench/bench-savings-run.ts --size full --paid   # the real run, only with Bryan's yes
```

It stops if the judge can't be trusted. It needs Bryan to copy `.env`
into the worktree first ([how](../../rules.md#the-shared-checkout-and-worktrees)).

**Waiting for Bryan:** free builds on Sonnet 5.5, which Auto already uses, instead of Opus. That halves a free build and
needs no new model.

The rest of this report describes the site before these changes.

## Short answer

1. **The biggest saving is which model writes the tool.** Free builds always use Opus 5.5, about $0.66 each.
   The same build on Sonnet 5.6 with a shorter prompt is about $0.27, 59% less, so the $15 a month covers about
   56 builds instead of 22, if nothing else used it (_estimate_).
2. **A shorter prompt saves about 20% on every new tool** without changing the model (_estimate_). A quarter of
   the shared prompt is a catalogue of templates written for contributors.
3. **Speed comes almost only from writing less.** A build takes about 80 s because the model writes about 11,700
   tokens at about 148 a second (_measured_, 11 December). Prompt size and caching barely change that. Lower
   effort, or a faster model, does.
4. **Don't switch on trust.** Run the benchmark below first: about **$26 expected, $32 at most**, with at most
   six short comparisons for Bryan.

## What the site calls today

Checked against the live version on 28 December (`fd9f5aa6`, same builder code as `main`). Overrides set as
secrets or in a dashboard can't be seen from here.

| Call                 | Model                                                 | Prompt and cache                                     | Output           | Who waits, who pays                           |
| -------------------- | ----------------------------------------------------- | ---------------------------------------------------- | ---------------- | --------------------------------------------- |
| Brief before a tool  | Sonnet 5.5, low                                       | about 5,800 tokens, not cached                       | about 540 tokens | 5 s, $0.017; then title and plan show         |
| New tool, free       | Opus 5.5, medium                                      | about 41,000 shared + 40,000 for this request, 5 min | about 11,700     | about 80 s on Sonnet; free budget, $15/month  |
| New tool, Auto, paid | Sonnet 5.5, or Opus when the brief says "hard"        | same                                                 | same             | credits                                       |
| Change or fix        | paid Auto: **an Opus 5.5 call picks the model first** | shared prompt + the whole current tool               | small edits      | edits took 2.8 s in the test, picker excluded |
| Lesson notes         | DeepSeek V4.1 Flash, or a pick on Auto                | about 3,000 characters + template list, 1 h          | up to 24,000     | free budget, credits or own key               |
| Practice planner     | same                                                  | about 2,900 characters, 1 h                          | up to 8,000      | same                                          |
| Page help            | Haiku 5.5, low                                        | 17,000 characters, 1 h                               | up to 1,500      | credits, 60 a day                             |
| Tool picture         | GPT Image 2.6 Sunburst                                | –                                                    | one picture      | about $0.05; credits, or $4/month of ours     |
| Publish check        | DeepSeek Flash, low                                   | short                                                | up to 200        | free budget                                   |
| Admin chat           | Sonnet 5.5, low                                       | up to 360,000 characters, cached                     | up to 4,000      | staff, $10/month limit                        |

Builds with someone's own key use the same builder in their browser. Song Studio (Modal) and voice typing (the
browser's own) aren't language-model calls. A failed tool can add one correction call, and the page can send up to
two automatic fixes.

**Where the money goes in one new tool** (Sonnet 5.5, nothing cached, _estimate_): $0.12 writing the answer,
$0.10 the shared prompt, $0.10 this request's examples, $0.02 the brief. In all $0.34, or $0.66 with Opus 5.5.
Saved live records were hours or days apart, so most builds found nothing cached.

## What the earlier round settled

From [the December plan](../../plans/ai-and-money/ai-build-cost-and-speed.md), [the token report](reduce-ai-token-spend.md) and the
saved runs, all _measured_:

- **Fewer examples** (52 to 13): rated the same, about half the cost. Shipped.
- **Lean prompt**: $0.87 to $0.29 a build with nothing cached, 61 to 50 s. Bryan preferred the old one 6–5 with 7
  the same. Shipped.
- **Brief**: Bryan preferred it 9–3. It made builds slower (53 to 85 s) and about 50% longer. Shipped.
- **Edits instead of whole files**: 8 of 8 applied, 44 to 2.8 s, $0.30 to $0.13. Shipped.
- **Left over**: a week of live numbers, and counting fixes by kind of error.
- **Turned down, and I agree**: keep-warm pings, special "apply" models, reusing answers, fine-tuning.

## What others do

- **Vercel v0** counts the share of answers that give a working preview. It feeds in a few hand-picked examples,
  keeps the shared text identical so caching works, and repairs known mistakes with code while the answer streams
  (_vendor_). [How they built it](https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent),
  [model family](https://vercel.com/blog/v0-composite-model-family).
- **Cloudflare VibeSDK** is open source: a strong model plans, a cheap fast one writes the code.
  [Settings](https://github.com/cloudflare/vibesdk/blob/main/worker/agents/inferutils/config.ts).
- **Lovable** keeps a project on one provider for a few minutes so its cache is found again (_vendor_, no figure
  given). [Post](https://lovable.dev/blog/routing-billions-of-tokens-per-minute). We already do this.
- **Dyad** has a small model choose the files to send. [Docs](https://www.dyad.sh/docs/guides/large-apps). Our brief
  does this.
- **Edits against whole files.** Aider found whole files the most reliable and the dearest: 79.7% against 75.2% for
  one 2024 model (_vendor_). [Post](https://aider.chat/2024/09/12/o1.html). Our edits already fall back to a whole file.
- **Predicting unchanged text.** Cursor rewrites files at about 1,000 tokens a second (_vendor_).
  [Post](https://cursor.com/blog/instant-apply). It needs their own hosted model, so it isn't open to us.
- **Cheap model first, strong one if it fails.** One study saved 26% on average (_study_).
  [Paper](https://arxiv.org/abs/2405.15842). Anthropic reports the same pattern with effort: low first, then only the
  failures again at high, beat high for everything on cost and score (_vendor_, coding tasks with tests).
  [Cost guide](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence). Both
  need a check that reliably spots failures. Ours isn't there yet (see "What the free test showed").

**Models and prices** (OpenRouter's public list, 28 December). The list in `pick-model.ts` still has only the 5.5 models.

| Model            | In / out, $ per million tokens | Speed and code score (OpenRouter)                                 |
| ---------------- | ------------------------------ | ----------------------------------------------------------------- |
| Opus 5.5 and 5.6 | 4 / 20                         | 5.6 needs 30-day data retention at Anthropic                      |
| Sonnet 5.5       | 2 / 10                         | 118 tokens/s, 41.9%                                               |
| Sonnet 5.6       | 2 / 10                         | 109 tokens/s, 52.4%                                               |
| Haiku 5.5        | 0.10 / 0.50                    | 154 tokens/s, 34.9%; five times dearer from 100,000 prompt tokens |

[Sonnet 5.5 and 5.6](https://openrouter.ai/compare/anthropic/claude-sonnet-5.5/anthropic/claude-sonnet-5.6) ·
[Haiku and Sonnet 5.6](https://openrouter.ai/compare/anthropic/claude-haiku-5.5/anthropic/claude-sonnet-5.6). Cache
reads cost 5% of normal input and a 5-minute write 125%
([Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)), so caching the shared prompt pays
off once about one call in five finds it.

## Options, best first

Savings are for one new tool with nothing cached, unless noted.

| #   | Option                                                     | Saves (_estimate_)                  | Speed                       | Quality risk                           | Work   | Tested by                      |
| --- | ---------------------------------------------------------- | ----------------------------------- | --------------------------- | -------------------------------------- | ------ | ------------------------------ |
| 1   | Free builds on Sonnet 5.6 instead of Opus 5.5              | about half; 59% with option 2       | unknown until measured      | medium: a newcomer's first impression  | small  | `live-free` v. `sonnet56`      |
| 2   | Shorter prompt, four parts below                           | 20%                                 | brief perhaps quicker       | low                                    | small  | `live-auto` v. `sonnet56`      |
| 3   | Sonnet 5.6 for Auto                                        | same price                          | about 8% slower (_vendor_)  | low, likely better                     | small  | same arm                       |
| 4   | Low effort for everyday builds                             | about 7% (_guess_)                  | about 20% faster (_guess_)  | medium                                 | small  | `sonnet56-low`                 |
| 5   | A rule instead of the Opus pick before paid changes        | a cent or two a change              | seconds off each change     | low: use the model that built the tool | small  | usage records, then unit tests |
| 6   | Haiku 5.5 first, Sonnet when the checks fail               | about 64% if 6 in 10 pass (_guess_) | faster, or slower on a miss | high today: checks miss too much       | medium | `haiku`, worked out for free   |
| 7   | Tool picture only when a tool is published                 | about $0.05 a tool                  | none                        | none for the tool, a plainer library   | small  | Bryan's choice                 |
| 8   | One fixed cheap model for lesson notes and planner on Auto | under a cent                        | skips the pick              | low                                    | small  | not worth a paid test          |

**The four parts of option 2:** leave the template catalogue out (7%), leave out example templates over 60,000
characters (3%), don't pay to cache the part only a correction would reuse (5%), and write the brief with Haiku (5%).
Leaving the long examples out also keeps every test prompt under Haiku's dearer 100,000-token step.

**Not worth it now:** Opus's fast mode (twice the price), several builds at once to pick the best, half-price batch
calls (they can take hours), and lower output limits (a cut-off answer is paid for and then written again).

### Decisions I'd change, if the test agrees

- **Free builds on Opus** (11 December, to win newcomers over): move to Sonnet 5.6. This is the one with real money in it.
- **Auto = Sonnet 5.5 or Opus 5.5**: move both to 5.6. Opus 5.6's 30-day retention needs Bryan's OK and perhaps a
  line in the privacy page.
- **A picture for every tool** (19 December): consider waiting until it's published.
- **Keep** the brief, edits, 5-minute cache and one-provider routing.

## The benchmark

It extends `npm run bench`. Prompt changes are applied by the benchmark itself, so the live builder stays as it is.

**What it compares:** 13 made-up requests that differ from our templates, each built by five setups: `live-free`,
`live-auto`, `sonnet56`, `sonnet56-low` and `haiku`. (`opus56-low` is ready too, but adds $6.) "Cheap first, strong if
it fails" is worked out from the same results at no cost.

**Scored without a person:**

- _Code:_ it was built, the script reads as valid, every SDK name exists, no clicks run on a browser timer.
- _Browser, muted:_ it loads, shows no errors, Start works, Stop stops, at least 80% of its sounds were asked for
  ahead of time (so they follow the clock), and it fits a 393-pixel phone.
- _Cost and time:_ as billed, as if nothing was cached, per tool that passed, time to first text and total time.

**Did it do what was asked, and is it any good?** A model compares two tools blind, twice with the order swapped,
against the request's own checklist. If the order changes its answer, that counts as "the same". It is GPT-6.2 Sol, not
a Claude model, so it isn't marking its own family. Studies support a pair at a time and showing the code, and warn
about order ([order](https://arxiv.org/abs/2406.07791), [judging web pages](https://arxiv.org/html/2510.18560v2)). In
the second, the best model agreed with experts 70% of the time and people agreed with each other 84.6%.

**Can the judge be trusted?** It has to pass this first, with marks fixed in advance, or its answers are ignored:

- choose the working tool in 9 of 10 pairs where a bug was planted;
- say "the same" for a tool beside itself, every time;
- agree with Bryan's December ratings in 7 of 10 pairs where both took a side (there are 34 to check);
- change its answer with the order in no more than about a third of pairs.

For scale, always choosing the longer tool agrees with Bryan in 20 of 34. The one blind model review we have agreed
with Bryan in 6 of the 8 pairs where both took a side (_measured_).

**What Bryan does:** at most three blind pairs against each of today's two setups, about six minutes in all, only where the judge couldn't decide and the setup is
still undecided. They appear on localhost in the page used in December (Admin → System → Prompt comparison).

**The rule for each setup:** out if two more tools fail than today's, or if it loses by three pairs or more. Worth a
live trial if it is at least 10% cheaper or faster, fails no more tools and trails by at most one pair. Otherwise undecided.
Thirteen pairs only show big differences: a setup as good as today's gets through about 70% of the time, and one that
loses 70% of decided pairs still gets through about 25% of the time (_simulated_). So a pass earns a live trial that can be switched
back, never a permanent change.

### What the free test showed

Run on copies of December's saved tools, with no model calls:

- It re-counts costs correctly: edits 54% cheaper and 94% faster, the lean prompt 64% cheaper.
- **The automatic checks aren't enough alone.** Bryan called three tools with a browser check broken. The checks
  caught one. That is why the judge and the close calls exist, and why option 6 isn't safe yet.
- The stand-in judge, which just prefers the longer tool, was correctly refused as untrustworthy.
- All of it works end to end with stand-in answers, and its tests pass.

### The browser trial (29 December, finished)

Free and muted, on all 77 tools saved from three December runs, plus nine control tools.

**The first try showed faults in the checks, not the tools.** Fixed:

- It hung when Start turned into Stop without a sound, as in a microphone tool, and recorded nothing for 10 of 77 tools.
- It pressed a mode button called "Play it" instead of "Start".
- The timing check compared sounds with a clock that already runs slightly ahead, so correct tools failed it. It now asks
  whether each sound was given a planned time.
- It counted the browser's harmless "ResizeObserver loop" message as an error.

**Now:**

- All 77 tools get a result, and all nine controls came out right: the two that play from a browser timer have no planned
  sounds, the one with a planted error shows only that error, and the good ones, four templates included, are clean.
- Three of the 77 fail, and all three look real: December's looper with a count-in (an error), the rudiments tool with a brief
  (a crash) and the strumming tool with a brief (it doesn't start).
- Others don't start by themselves because they first need a video, a recording, a microphone or a MIDI keyboard, or are
  worksheets. The score doesn't count that against them.
- The acceptance tests pass with the changed checks: 26 in Chromium (one skipped) and 27 in WebKit at phone size.
- **They still catch only one of the three tools Bryan called broken.** Caught: the rudiments tool with a brief, which
  crashes. Missed: the other rudiments tool, and the worksheet from the older prompt, which open and run without an error but
  don't do their job. So a pass means "opens, starts, keeps time", not "a good tool".

**The "AudioContext is suspended" message: settled from the code, and the check now ignores it.** It is a warning, not an
error. Both tools play a sound straight from the Start press, while the browser is still starting the audio. The audio clock
stands still until then and the sound is timed on that clock, so it should play a moment later rather than be lost. December
had no such message because the audio was made when the page loaded; since 16 December (`42321b1c`) it is made at the first press.

It counted as an error through a mistake in the check, which looked for the word "warn" in the message instead of at its
level. The check now follows the Workshop's own rule: errors, and anything the sandbox blocked. So that a tool that really
stays silent can't slip through, it also checks that the audio clock moves after Start (`audio-runs`).

Rerun, both tools are clean and their audio clock runs. The first December run (36 tools) was not repeated with the new audio
check.

**Timing:** the Mac's load was between about 12 and 30 during these runs. Nothing close came up that needed a rerun.

### The small paid check: done, 29 December

**$2.05 spent of $4.** Each figure is from one build of each tool, so it shows whether the tools work, not which setup is better.

| Setup                                      | Four tools cost | Average time | Load without errors | Start, play and stop |
| ------------------------------------------ | --------------- | ------------ | ------------------- | -------------------- |
| Shorter prompt (`lean-v2`), Sonnet 5.5     | $0.96           | 81 s         | 4 of 4              | 3 of 4               |
| Shorter prompt (`lean-v2`), Sonnet 5.6     | $1.10           | 108 s        | 4 of 4              | 4 of 4               |
| Today's prompt with a plan, 5.5 (December) | $1.09           |              |                     |                      |

- **The one that didn't start** (dynamics) listens to the player first, so a silent test can't take it further. Not a fault.
- **Too wide on a phone:** rudiments and strumming, in both setups, by 18 to 21 px at 393 px. None of December's eight were. The cause is
  the tempo control beside a wide Start button or a menu, not the prompt. A style change for it is on
  branch `claude/tempo-row-fits-phone`.
- **Sonnet 5.6** was no cheaper and slower here. No reason to switch to it on this evidence.
- **A false alarm, fixed:** the score called two rudiment tools' drums "played from a browser timer"; the drum came after the timer, not from it.

### First paid run

| Step                                                  | Expected      | Cap     |
| ----------------------------------------------------- | ------------- | ------- |
| 1. Check the judge (55 pairs, 110 calls)              | $4.81         | $6      |
| 2. Build 65 tools                                     | $16.38        | $20     |
| 3. Judge 52 pairs (three setups v. Auto, one v. free) | about $4.50   | $6      |
| **Total**                                             | **about $26** | **$32** |

It uses the paid key ($300 in total) and refuses the free one. Each step stops before a call that could pass its cap.
If the judge fails step 1, I stop there and report back. Estimates assume December's answer lengths; the judge's are a guess.

```bash
npm run bench -- --suite judge --calibrate --cap-usd 6
npm run bench -- --suite savings --arms live-free,live-auto,sonnet56,sonnet56-low,haiku --cap-usd 20
FIRST_RUN_BENCH=bench/results/prompt/<run>.json scripts/heavy.sh npx playwright test -c playwright.acceptance.config.ts first-run --project=chromium --workers=2
npm run bench -- --suite judge --run <run> --arms sonnet56,sonnet56-low,haiku --cap-usd 4.50
npm run bench -- --suite judge --run <run> --baseline live-free --arms sonnet56 --cap-usd 1.50
npm run bench -- --suite score --run <run>
npm run bench -- --suite score --run <run> --baseline live-free
```

Step 1 needs December's rated run files copied from the main checkout's `bench/results/prompt/`. The free versions are
`--plan` and `--dry`.

**Needs Bryan's ears or eyes:** the close calls, and how a tool sounds and looks. No automatic check here judges taste.

## Live records that would help

Reading these needs Bryan's OK. They are totals from the `build_calls` table, which holds no user, request or tool
text. For the last 30 days, grouped by week, free or paid, kind of request, step and model:

- number of calls and builds, and how each call ended;
- total cost and tokens (in, out, cache read, cache written);
- typical and slowest-tenth durations;
- counts of each kind of problem and error.

That would show which option matters most, how often anything is found in the cache, and how long the Opus pick keeps
people waiting before a change.

## Found on the way

- **A live bug, fixed when this branch lands.** If a model's answer held two tools (a draft, then a rewrite), the builder kept the
  first. It now keeps the last whole one, also when the draft stops midway. In December's run 2, the rudiments tool with a
  brief crashed and its answer was about three times as long as the tool that was kept, which fits, but that answer wasn't saved.
- The older prompt benchmark's spending guard assumes 3 characters a token. Real prompts ran at 2.5 to 2.8, so its
  worst case is a little low. The new runs assume 2.2.
