# Our free budget finishes a build whose credits ran out

Bryan, by voice, 31 December 2026: "Can we actually just change it so that if they run out of credits partway through, we spend our
free budget on finishing their tool?" Built on `claude/finish-build-from-free-budget`, goes out with `claude/ai-builds-31-december`. Bryan's yes to the Terms sentences below (31 December, typed to
the main chat, which passed it on): "Yes, that can go into the terms. Do whatever you got to do to keep it moving."

Before: the part done was charged, the build stopped, and asked for credits. Now it goes on by itself to the end. The person pays for
the part their credits did; the rest costs them nothing.

## The rules

1. **When.** A build, change or fix paid with credits stops because of the person's balance (`credits_short`), not because of our own
   cost limit. A build that held the full $2 and still isn't done ends as before.
2. **Who pays for the rest.** The account's own free budget first (2 builds, once per account; $30 a month for everyone), then the month's
   shared pool. Each is taken exactly as for a free build, in the same tables and statements, so every limit holds: $95 a month, $8 a
   day, 2 a day and 6 a month for a person, 4 a day, 15 a month and $10 a month for a network, and App Check.
3. **It counts as one free build** of whichever paid, a finished change or fix too.
4. **No room in either:** as before. The part done is charged, the draft is kept for a day, and credits carry it on.
5. **The automatic fixes and the picture that follow are free too**: a fix is one of the two free fixes of that build, and the picture comes out of
   the owners' $4 a month.

## Cases

| What happens | Charged | Free builds used |
|---|---|---|
| Finished | The part the credits did | 1 |
| The answer was cut off, so there is nothing to carry on from: built again from the start, by free AI | Nothing (and it is one of the 3 uncharged requests a day) | 1 |
| Free AI can't make it either | The part done; credits can carry it on | The pool counts a try, the account only a finished build |
| The free key's service is down | As finished: the pool takes over | The pool's 1 |
| Cancelled meanwhile | Nothing, as any cancelled build | The pool counts a try |
| Fewer than 2 of the run's 12 minutes left | The part done, as before | 0 |

## Changing the model or the provider half-way

Nothing is lost that was usable. What carries over is the last whole answer and what was wrong with it, as text, so any model can go on
from it: one more call, on Claude Opus 5.5 at medium effort, the model of every free build. The account's budget goes through OpenRouter, the
pool straight to Anthropic. What doesn't carry over is the first provider's stored copy of our instructions, so they are read once more at full
price (estimated at a few cents to 20 cents), and an answer cut off in the middle, which is started again.

## What it can cost

**At most $125 a month, the same as before this change:** $30 for accounts' free builds and $95 for the pool, which is paid from the Claude
plan's credits. A finish takes a place a free build could have had; it adds no pot. One finish is a call or two, so about what a build costs
or less ($0.55 to $0.65, an estimate); it can't pass $1 set aside on an account by much (as for any free build) or $2 in the pool.

## Starting many builds with a little credit

A paid build needs $1 of credit to start, not a cent, and pays for its own part. Past that, the counts above stop it: with a balance topped
up each time, an account gets its 2 finishes ever and the pool's 2 a day, then today's rule. Six accounts on one network get 4 a day.
`apps/worker/src/ai/finish-free.test.ts` shows both, on the live number of free builds.

## The words

The Terms' new sentences (AI features › Credits; the Terms are in English only, and say so in the other languages):

> If your credits can't cover the rest of a tool that is being built, you pay for the part that was done, and we finish the tool from our free
> AI budget at no charge to you, while that budget and its limits have room; this counts as one of your free builds. If there is no room, the
> build stops there and you can add credits to carry on.

Pricing, Settings › Plan & billing and "How free AI works" say the same in all six languages, and the page help knows it. While it happens the build
bar says "Your credits don't cover the rest, so our free budget is finishing your tool…", and afterwards the cost line says our free budget finished it, at no cost to them.

A build stops asking the credits for more once half of what it set aside is used, because the next call could pass the rest. So a person can keep some
credits after a finish; the words say the credits "couldn't cover the rest", not that none are left.

## In the code

`apps/worker/src/ai/finish-free.ts` (the order, the deadline, what a failure does), `accountPurse` and `orFinish` in `ai/run-engine.ts`,
`build-pool/finish.ts`. `RunCost.finishedFree` tells the app. If the Durable Object dies during a finish, the credits are released by its alarm, and the
free slot by the usual 15-minute clean-up. No migration. **Off:** `FINISH_FREE` ([how](../../rollback.md#finish-free)).
