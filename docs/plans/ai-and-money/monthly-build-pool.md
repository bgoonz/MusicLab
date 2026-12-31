# A monthly pool of free builds for anyone

**Built on 30 December 2026 on `claude/modest-brahmagupta-duldlf`, reviewed, now on `claude/free-builds-grouped`, not landed. It is on (`POOL_LIVE`) from the moment it lands.** Next:
land it, then [the first real build](#switching-it-on).

Bryan, 30 December: a Claude Max plan comes with $100 of API credits a month. Spend those first on the website's tool builder, for
anyone, signed in or not. When they are gone, everything is as it was: two free builds for an account, then credits or your own key.
The aim is that visitors try the builder and come back.

## What Anthropic says (read on 30 December 2026)

| Question | Answer | Source |
|---|---|---|
| Does Max include API credits? | Yes: "Claude Max, Ultra, and Team plans include monthly credits for the Claude API." $100 on Max | [credits for subscribers][credits] |
| With an ordinary API key? | They have to be claimed first: claude.ai › Settings › Billing › API credits, linking one Claude Console organization (after 7 days on the plan; the link can't be changed without support). Then "everyone with an API key in the linked organization draws from the same balance" | [credits][credits], [help][help] |
| May they pay for an app's visitors? | Neither credits page speaks of an app's users. The credits are to "build and run your own applications and agents", and the Commercial Terms allow "products and services Customer makes available to its own customers and end users". The credit terms: only "the holder of the Anthropic account" may use them, and they can't be sold or passed on. Our reading: Practice Lab making the calls and giving the result away is fine. Selling them would not be | [commercial terms][terms], [credit terms][creditterms] |
| When do they expire? | "At the end of each billing cycle"; they don't roll over. New ones come shortly after the plan's payment, so the day is Bryan's own renewal day | [credits][credits] |
| At $0? | "API requests stop until your next monthly API credits arrive. Usage is never charged to your Claude plan." But credits **bought** in that organization, or auto-reload, would be spent next | [credits][credits], [help][help] |
| A hard limit? | Yes, a monthly spend limit on the organization and on a workspace. It starts again on the 1st of the month, not on the renewal day | [rate limits][limits], [workspaces][workspaces] |

Two duties come with it: users must be told not to rely on what the AI says without checking (our Terms do), and the usage policy and
supported countries apply.

[credits]: https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers
[help]: https://support.claude.com/en/articles/17154008
[terms]: https://www.anthropic.com/legal/commercial-terms
[creditterms]: https://www.anthropic.com/legal/credit-terms
[limits]: https://platform.claude.com/docs/en/api/rate-limits
[workspaces]: https://platform.claude.com/docs/en/manage-claude/workspaces

## How it works

`POST /free/generate` asks the pool first (`apps/worker/src/build-pool/`), then today's rules.

1. **Who may ask.** Anyone whose request carries a valid App Check token. A browser Google's check turns away is
   answered `unchecked` by `/free/pool` and `app_check` by `/free/generate`; the page says to reload, try another browser or sign in.
   Signed out, the browser also sends its random id (the one Song
   Studio uses). People on their own OpenRouter key never reach the Worker, so nothing changes for them. People on credits get the
   pool only when they chose nothing it can't do (another model, more effort, the gear's choices); otherwise their credits pay as before.
   A fix that names no purse is the pool's when the pool made the tool; of any other tool, on a model they chose, it is their credits'.
2. **Set aside.** One database statement checks every limit and sets $2 aside, so requests at the same moment can't pass the
   cap together. Each call to Anthropic is cut to what is left of that $2 (`meter.ts`); one that can't fit isn't sent.
3. **Build.** Anthropic's own API through its official SDK, on Claude Opus 5.5 at medium effort, the same as today's free builds, with
   Sonnet 5.5 as the backup. Everything else (the prompt, the checks, a broken stream collected later) is today's engine.
4. **Settle** to the real cost, from the usage Anthropic reports and the price list in `anthropic.ts`. A run that never reports back
   counts as the whole $2.
5. **If the pool can't pay** (switched off, empty, over a limit, no key, the key or credit refused, Anthropic down, a database error),
   the same request goes on by today's rules, in the same stream, with no error shown. A visitor is asked to sign in; an account
   goes on to its own free builds, then to its credits if it has them (Bryan, 30 December), even when it chose "free". After Anthropic refuses the credit or limit the pool stays shut for 6 hours (1 hour for a refused key).

A build the model itself declines, or that comes back broken, is shown as it is today: it isn't paid for twice.

## The limits, and why

They are in `apps/worker/src/settings.ts`; changing one is a Worker deploy.

| Limit | Value | Why |
|---|---|---|
| A month (`POOL_CAP_USD`) | $95 | A little under the credit, for rounding and price differences |
| A day (`POOL_DAILY_USD`) | $8, about 11 builds | Draining a month takes at least 12 days, so there is time to notice |
| One person (`POOL_PERSON`) | 2 a day, 6 a month | Enough to try it and come back; a heavier user has an account's builds or credits |
| One network (`POOL_NETWORK`) | 4 a day, 15 a month | Clearing the browser or making accounts doesn't help; a family or classroom still gets a few |
| One network's money (`POOL_NETWORK_USD`) | $10 a month, fixes included | Bryan, 31 December ("like 10 from any one network"). A run starts only while the $2 it sets aside fits, so the last starts at $8 spent: about 12 builds, fewer with fixes. A school, or many phones on one mobile carrier, can be one network. After that visitors are asked to sign in or use their own key, accounts go on to their own free builds, and other networks notice nothing |
| Fixes | 2 for each tool, as today | They answer only to the month's cap and the network's $10; past either, a fix goes on by today's rules like a build |
| Set aside for each run (`POOL_RESERVE_USD`) | $2 | A build costs about $0.55 to $0.65, and a second try fits |

**About 130 to 150 builds for $100**, at $0.65 to $0.75 each with fixes. That is an estimate from prices and today's prompt sizes; no
paid call was made. The admin page shows the real figure after the first few.

**Renewal day.** `POOL_RENEWS_DAY` is the plan's billing day (UTC). In a month without that day it is the last one. Anthropic's
own spend limit starts again on the 1st instead, so a $100 workspace limit can shut the pool early in a month whose use falls on both
sides of the renewal day. Visitors only see today's rules when that happens.

## What is kept

`pool_runs` ([migration 0027](../../../apps/worker/migrations/0027_build_pool.sql)): each run's cost, day and result, and a keyed hash of the person and of the
network. Never an address or an account id. The hashes are emptied within 35 days, by the Worker's daily job, whether or not the pool is on. A signed-out visitor's result is kept for collection
like an account's, under the long random id only their browser knows.

The tool itself is saved in the visitor's browser, and moves into an account when they make one, as guests' tools already do.

Staff see it on Admin › Money, "Free builds for anyone", apart from the OpenRouter budgets.

## What visitors read

Everything is worded to be true with the pool full, empty or off: "up to 2 free AI tool builds a day, while the month's shared pool
lasts" shows on Pricing and in "How free AI works" only while it is switched on. Whether there is room now is asked
(`POST /free/pool`) only when somebody is about to build and nothing else can pay.

**The privacy page** says that some free builds go straight to Anthropic, that scrambled codes of the browser or account and of the network
are kept for up to 35 days, never the address, and lists Anthropic under "Who else sees it"; the About page's data answer names it too. Bryan
left these words to the session on 30 December; they go live with this landing and are true with the pool on or off.

## Switching it on

1. Done 30 December by Bryan: the credits are claimed, the organization has no payment method, and the key was stored again from its API keys page
   ([A36](../../human-tasks.md#a36)). `POOL_LIVE` is "true" in the branch.
2. Landing `sandbox,worker,app` runs migration 0027 and switches the pool on. Bryan said yes by voice on 31 December, with one network at $10 a month (passed on by the main chat). Without the tables it quietly does nothing.
3. One build signed out on the live site; look at Admin › Money and at the Console's usage: the two should agree to the cent. This is the first
   time the real Anthropic is asked.
4. `POOL_RENEWS_DAY` is the 6th: the Console shows the credits expiring on 6 January. Bryan first gave the 17th, so look on 6 January that new credits came.

The key is the Worker secret `CLAUDE_API_KEY`, which Bryan stored on 30 December. The Worker reads it only while `POOL_LIVE` is "true" and
`POOL_RENEWS_DAY` is set.

<a id="if-0027-is-taken"></a>
**If 0027 is taken** when this lands (background builds, `claude/brave-hypatia-pncnoy`, has a 0027 too): `git mv apps/worker/migrations/0027_build_pool.sql`
to the next free number, and change the number where `git grep "0027"` finds the pool: the comment at the top of `apps/worker/src/build-pool/store.ts`, this
plan, `HANDOFF.md` and `docs/human-tasks.md`. The SQL stays as it is; the two migrations touch different tables. Never renumber one that has run.

**Off again:** `POOL_LIVE = "false"` and deploy, or delete the key at Anthropic, which works at once.

## Left out on purpose

- Anthropic can retry a declined request on another model by itself. It isn't used: that model's price could pass the $2.
- Lesson notes, the planner and page help stay on OpenRouter.
- Visitors' tools get no drawn picture until they have an account, as today.
