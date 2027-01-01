# Operations: dev copy, admin leftovers, missing AI cost

Researched 29 December 2026. Nothing built. Read from the code on `main` at `02684f38`, the parked branch
`claude/owner-email-419cf4`, and the vendors' own pages. No live data was read. **Checked** means read in code or on
the vendor's page, **Reported** means someone else's claim, **Estimate** means worked out here.

## Short answer

1. **Missing AI cost first.** Don't run the $1 paid test (E6). The likely cause is visible in the code: when a small
   helper call (the plan, or Auto's model pick) times out, or a connection drops, we stop listening before the cost
   arrives. Run one free, read-only count, then have the Worker look the cost up afterwards.
2. **Don't build a full second copy of the site.** It would mostly have missed what actually went wrong, and it
   doubles every secret. Instead, run the golden-path check in Safari's engine *before* a release goes live as well
   as after, and use a Stripe sandbox when payment code changes.
3. **Close E14.** Ideas 7, 10 and 14 are live, and you answered 9, refunds and GA4 on 7 December. What remains is not
   worth building now, except one correction to how card *inquiries* are handled.

## Decisions for Bryan

| ID | Question | Recommendation | Cost and effort |
| --- | --- | --- | --- |
| OP1 | Replace E6's $1 paid build with a free read-only count and a code fix? | **Yes** | $0; S. You OK the read and run it |
| OP2 | Drop the full dev copy (F13), and reopen it only on the triggers listed below? | **Yes** | $0; saves about a week, and 1 to 2 hours of your time |
| OP3 | Run the golden path in WebKit before each app or sandbox release? | **Yes** | $0; S. Adds an estimated 2 to 4 minutes a landing |
| OP4 | Close E14 with the answers in the table below? | **Yes** | $0; no work |
| OP5 | Turn on Stripe's Smart Disputes auto-respond? | **Yes**, after reading the win fee it shows | 2 minutes; a share of the money only when you win |

## What exists today

**Releases.** `npm run land` merges waiting branches, runs the release checks once on the exact commit, moves `main`,
deploys the parts, then runs the golden path on the live site ([rules](../../rules.md#deploying)). There is no staging step.
Deploys refuse unsafe commits, and each part can be rolled back ([rollback](../../rollback.md)).

**Isolated testing already here** (Checked):

- `playwright.config.ts`: browser tests with Firebase turned off.
- `playwright.live.config.ts`: Auth and Firestore emulators with the real rules, for live lessons and tool memory.
- `playwright.funnel.config.ts`: the same emulators, but with a **pretend** Worker.
- `apps/worker/src/*/app-*.test.ts` and their neighbours: the Worker's code with every database migration, on Node's SQLite.
- `scripts/golden-path.ts`: accepts `GOLDEN_PATH_SITE` and `GOLDEN_PATH_SANDBOX`, so it can already check another copy.

**Admin.** Account pages, Money, disputes, alerts, the staff list and IndexNow are on `main`, in `apps/web/src/admin` and
`apps/worker/src`. [admin-panel.md](admin-panel.md) still says several of them sit on an unmerged branch.

**AI cost.** The browser and the Worker share `packages/generator/src/models/openrouter.ts`. The Worker adds up reported costs in
`metered()`, and settles in `respond()`, both in `apps/worker/src/app.ts`. `build_calls` keeps each call's cost and outcome.

## 1. A dev copy of the site

### What a copy would have caught

Ten problems from the rollback table, the gotchas and the build reliability notes. "By hand" means only if someone
had tried it there first. This is a judgement from the written record, not a replay.

| Problem | Full copy | Preview channel | Emulators and local Worker | Live check and quick rollback |
| --- | --- | --- | --- | --- |
| Closing the browser stranded AI builds (7 Dec) | Yes, by hand | No | Maybe | Only after harm |
| Open tabs broke after a deploy (7 Dec) | Only with an old tab open | No | No | Only after harm |
| OpenRouter's account ran dry (8 Dec) | **No**: a different key and balance | No | No | The alerts now cover it |
| iPhone dropped a build's stream (9 Dec) | By hand, on a phone | No | No | No |
| Looper Record did nothing on the phone (10 Dec, reverted) | By hand, on a phone | Only if tools load there | No | No |
| Analytics rule refused a full day's counters (12 Dec) | Only with a full day of data | No | **Yes**: it was measured there | No |
| A notice covered the Looper's Play in Safari (16 Dec) | Yes | Only if tools load there | **Yes**, with the golden path | **Yes**, but live |
| Renamed Modal function broke Separate for three minutes (17 Dec) | Yes, with a second Modal copy | No | No | Yes, by hand |
| A CSP rule needed a new hash (8 Dec, report-only) | Yes | Yes | Yes, with the live headers | Yes |
| `/files` and `/tools` didn't return 200 (fixed 21 Dec) | Yes | Yes | Yes, with the Hosting emulator | Yes |

The expensive failures were phones, money accounts and old tabs. A copy misses those unless somebody tests by hand.

### The options

| | Full second copy | Preview channels only | Emulators and local Worker | Live "canary" |
| --- | --- | --- | --- | --- |
| Monthly cost | $0 to $5 of AI; Modal use on top | $0 | $0 | $0 |
| Your setup | 60 to 90 min (Estimate) | 0 to 5 min | 0; 5 to 10 for a Stripe sandbox key | 0 |
| Session setup | M | S | S to M | Already there |
| Upkeep (Estimate) | 1 to 3 hours a month | Little | Little; runs with the tests | Little |
| Separate accounts and data | Yes | **No** | Yes | **No** |
| Finds vendor setup mistakes | Yes | Hosting only | No | Yes, on real people |

**Full copy.** The December plan is still sound in shape: a separate Firebase project per environment is Google's own
advice. It has aged in these ways:

- The Worker now reads about 17 optional secrets (`apps/worker/src/index.ts`). Wrangler doesn't share secrets, variables or
  database bindings between environments, so each one used in dev needs a second value.
- The daily cron **is** inherited by a Wrangler environment. A dev Worker would run the alert job unless told not to.
- It says nothing about Modal. Stems and notes would need second services, addresses and ticket secrets, or be off in dev.
- It says nothing about sign-in links, the welcome email or tool pictures. All three should be off in dev.
- App Check needs its own reCAPTCHA key. Google's debug tokens are for local and automated tests: a registered token
  passes App Check without a real device, so it must stay private and never ship.
- Stripe now advises a separate **sandbox**, not the old shared test mode, for new work.
- The iPhone app carries the live addresses and Google sign-in id. A dev app would need its own build and settings.
  TestFlight already does the useful part: a phone test before release, against the live backend.
- Firebase usually allows only about 5 to 10 projects on the free plan. That is enough.

**Preview channels.** A temporary web address for a new build, for 7 days by default and 30 at most. Google says it uses
the project's **real** backend, and anyone with the address can open it. It is also incomplete for us: the sandbox lets
only the origins in `deploy.json` embed it, so tools would not load on a preview address without a sandbox change. Good
for Hosting headers and redirects, not for signed-in work.

**Emulators and a local Worker.** `wrangler dev` uses a local database by default, so it can't touch live data. One gap:
the Worker accepts only sign-ins signed by Google (`apps/worker/src/accounts/auth.ts`), and emulator sign-ins aren't. Never add a
switch for that to the live Worker. A test-only entry file can pass its own checker, as the unit tests do.

**Canary.** Cloudflare can send a share of traffic to a new Worker version, and give a version its own address. Both use
the live database. With few visitors, a 5% share says nothing for days. The daily alert, golden path and quick rollback
are the useful form of this, and exist.

### Recommendation: don't build the copy

Do this instead:

1. **Golden path before going live** (OP3). On 16 December this check found the covered Play button in WebKit, but only
   once it was live. Serve the release build locally, run the same check in WebKit, and stop the landing if it fails twice.
2. **A Stripe sandbox for payment changes only.** Free and isolated from live money. Use Stripe's test cards for a purchase,
   a refund, a dispute and an inquiry against a local Worker with a local database.
3. **Keep phone checks on TestFlight.** Nothing else here replaces them.

**Build the full copy when one of these becomes true:** a subscription launches; a change rewrites existing customers'
data; a second person starts releasing; or two incidents in a quarter would clearly have been caught by it.

**The plan's two open questions,** if that day comes:

- *Custom host or `.web.app`?* **`.web.app`.** It needs no DNS and sits outside the live domain. Its address still goes
  in the sign-in, Worker and sandbox lists.
- *Private or unlisted?* **Unlisted, with noindex, and accounts limited to a short list.** It holds only made-up data.
  Cloudflare Access is free for up to 50 people, but needs a custom host sent through Cloudflare in front of Firebase, and
  its login gets in the way of the app's calls and automatic tests. If it must ever hold private data, use Access.

## 2. Admin leftovers

| Idea | State in the code (Checked) | Answer |
| --- | --- | --- |
| 7. Account search and page | **Built**: `AdminAccount.tsx`, `/admin/people/<id>`, `AdminReports.account` | Done. You said no to a Grant credits button |
| 9. One admin list | **Decided 7 Dec** (keep both) and built: the staff list shows on the Admins card | No. E18 only takes your email out of the code; money stays behind the Worker's own list |
| 10. Daily alert email | **Live since 9 Dec**: `apps/worker/src/admin/alerts.ts` | Done |
| 11. Live lessons card | Half: the Worker returns 7-day relay hours; no page shows them | Later. The relay's keys (D1) aren't set, so it would show zero |
| 12. Growth group | Mostly built: usage, IndexNow, Ads, and links to Search Console, Bing and GA4 | No to the rest. A sitemap count wouldn't change a decision |
| 13. Rolled-up stats and trend charts | Not built. Daily counters and a by-day table exist | Later: when counts get slow or costly, or there are enough people for a trend to mean something |
| 14. Stripe disputes | **Built**: Home, Money and the daily email | Done, with the inquiry fix below |
| Refund from the panel | "Mark refunded" and a Stripe link are built | **No.** Decided 7 Dec. Automatic refunds cover the normal case |
| GA4 Data API | Links only | **No.** Decided 7 Dec |

### Stripe disputes

- **Deadline:** usually 7 to 21 days, set by the card network. The dispute shows the exact time. No answer means you lose.
- **Stripe already tells you** by email and in the Dashboard, and by push if you subscribe. Our daily email is a second
  reminder. More alerts aren't needed.
- **You get one go.** After you send evidence it can't be edited.
- **Cost in the US:** $15 for every dispute, normally kept even if you win. Answering by hand adds $15, returned if you win.

So answering by hand rarely pays. Leaving out the $15 already lost, the chance of winning at which it breaks even is
`15 ÷ (pack + 15)`: 75% for a $5 pack, 60% for $10, 38% for $25 (Estimate). **Smart Disputes** sends Stripe's evidence at
the deadline, with no $15 answering fee, for a percentage if you win. For small packs, turn auto-respond on and add
evidence by hand only for a $25 pack or a pattern. If someone simply wants money back, refund *before* it is a dispute.

**A correctness fix worth making (S).** Some cards, mostly American Express and Discover, start with an *inquiry*: a
question, before any money is taken. Stripe marks it with a status starting `warning_`. Our webhook doesn't look at the
status, so it takes the customer's credit back at once, and restores it only for `won`. An inquiry that ends well closes
as `warning_closed`, so the customer would keep losing credit they paid for. The parked branch doesn't change this.
Fix: show an inquiry but leave the credit; take it on `charge.dispute.funds_withdrawn`; and restore anything an older
inquiry took when it closes as `warning_closed`. While there, show Stripe's `evidence_details.due_by` on Money and in the
daily email. Test with Stripe's inquiry test card.

### GA4 Data API

It would need the API turned on in Google Cloud, and a service account (a robot login) added to the Analytics property as
**Viewer**, with its key stored as another Worker secret. The scope can be read-only. Google publishes quotas (200,000
tokens a day for a normal property) but its page names no price, so treat "free" as Reported.

The real cost is one more long-lived key, a report to maintain, and numbers that won't match our own counters because
some visitors block Analytics. **Simpler:** as a property administrator, schedule GA4's own weekly email. It allows up to
50 reports, daily to quarterly, for up to 12 months at a time. Admin › Growth already has the day-to-day counts.

## 3. Missing AI cost

### What the code shows

The request asks for usage in both old ways. OpenRouter now says those two settings are **deprecated and do nothing**,
because full usage is always sent, in one last chunk just before the stream ends. So asking for it wrongly isn't the cause.
**A call that ends early never reaches that chunk.** `metered()` then marks the whole request's cost as unknown.

The early evidence is weaker than the note in E6 suggests. "6 of 12 paid runs were charged the full $1" fits an unknown
cost, but also fits a build that really cost **over** $1, because the charge stops at the hold. The one hosted build
recorded on 10 December cost **$2.74**, with its cost reported properly.

A paid benchmark that day made 49 successful calls. Its reported costs came to $8.30; OpenRouter counted $8.22 on the
key. No large cost was missing. That is good evidence that finished calls do report their cost.

### Likely causes, in order

| Rank | Cause | Evidence |
| --- | --- | --- |
| 1 | **Our own helper timeouts.** The plan stops after 8 seconds and Auto's pick after 20. The build continues and succeeds, but its total is marked unknown | Checked in `brief.ts`, `pick-model.ts`, `metered()`. These began on 9 and 11 December, so they explain **new** cases, not the first six |
| 2 | **It wasn't missing:** the build cost more than the hold | Checked as possible; the count below decides. Strongest candidate for the first six |
| 3 | **Cancels, the 12-minute limit, a dropped connection, an error mid-reply** | Checked: each exits before the last chunk. These explain failed runs better than successful ones |
| 4 | **The provider kept working after we stopped.** OpenRouter lists Anthropic as stopping at once, but Amazon Bedrock and Google as not: they finish and bill in full | Checked on OpenRouter's page. It decides how much an early end costs, not why it's missing |
| 5 | **A finished reply without a cost** | Possible in theory; no example found. Log it loudly |
| 6 | **Your own provider key at OpenRouter.** The top-level cost could then leave out what the provider charged you | Unlikely: it would be a low number, not a missing one. No sign it's in use |

**This also hurts the free budget.** When a free build has any unknown cost, the whole $1 reserve counts as spent. One
timed-out plan, worth cents, can use $1 of the monthly budget. On a paid build it uses up a quarter of the hold, which can
stop a later retry. The buyer isn't overcharged: they pay only the known cost.

### Is the $1 test still needed?

**No.** One normal build would probably succeed and prove nothing: the fault needs a call that ends early. Nobody has added
a lookup yet. No branch mentions OpenRouter's generation endpoint, although each finished call's id is already read into
`CallUsage.generationId` and then dropped before D1.

**First, the free count** (read only; needs your OK, as in [the rules](../../rules.md#secrets-money-and-live-data)). Run in
`apps/worker`. The number is 7 December, 20:10 UTC, when charging changed.

```bash
npx wrangler d1 execute practice-lab-free --remote --command "
SELECT CASE WHEN created_at < 1796674200000 THEN 'before' ELSE 'after' END AS period, outcome, COUNT(*) AS runs,
       SUM(upstream_micro = amount_micro) AS cost_unknown, SUM(upstream_micro > amount_micro) AS cost_over_hold
FROM credit_holds WHERE id NOT LIKE '%:%' GROUP BY 1, 2;
SELECT role, outcome, COUNT(*) AS calls, SUM(cost_micro IS NULL) AS no_cost FROM build_calls GROUP BY 1, 2;
SELECT kind, ok, COUNT(*) AS runs, SUM(cost_micro = reserved_micro) AS whole_reserve FROM free_runs GROUP BY 1, 2;"
```

- `cost_over_hold` near 6 in the "before" rows: those six were never a missing cost. Cause 2.
- `no_cost` only on `aborted` or error rows: causes 1 and 3. Build the lookup.
- `no_cost` on `valid` or `invalid` rows: a finished reply lacked a cost (cause 5). The lookup still fixes the number.

An unknown cost is stored as exactly the hold, or as the known part if that is larger, so `cost_over_hold` can hide a few
unknown ones. The second query settles recent cases; `build_calls` only began on 10 December.

**Then, the fix:**

1. Read the id from OpenRouter's `X-Generation-Id` header as soon as the reply starts, before any text. Pass it out through
   a small callback, so it survives a timeout or a dropped connection.
2. When a request ends with unknown costs, settle at once as today. The musician never waits for a lookup.
3. In the background, ask `GET /api/v1/generation?id=…` for `total_cost`, after about 2, 4, 8 and 12 seconds. OpenRouter
   documents a "not found" answer but no delay; others report needing a short wait. Cloudflare allows 30 seconds of
   background work after the reply ends.
4. If every missing cost was found, correct the free budget from $1 to the real cost, or the paid hold's upstream cost. If
   not, keep today's safe figure and log one line: the call's role, model, reason and id, never the prompt.
5. **Never charge the buyer later.** Your rule stays: only the cost known when the build ends.

A call stopped before any reply starts has no id, so a few may stay unknown. That is acceptable if it is rare and logged.

## Build plan

| Step | Files | Test | Effort | Depends on, and what only you do |
| --- | --- | --- | --- | --- |
| 1. The free count | None | The three results above | 10 minutes | You OK and run it (OP1) |
| 2. Look up missing costs | `packages/generator/src/models/openrouter.ts`; `apps/worker/src/app.ts`, `index.ts`, `upstream.ts`, `store.ts`, `ledger.ts` | Worker tests: plan timeout, dropped stream, 404 then found, never found, no late charge, settled once | S | After `claude/owner-email-419cf4` lands: it changes the same settling code. No migration |
| 3. Inquiries and the deadline | `apps/worker/src/app.ts`, `admin-reports.ts`, `alerts.ts`; `AdminMoney.tsx` | Worker tests for inquiry closed, inquiry escalated, dispute won and lost; then a Stripe sandbox | S | The same branch. You add `charge.dispute.funds_withdrawn` to the live webhook **before** it ships |
| 4. Golden path before release | `scripts/checks.mjs`, `scripts/golden-path.ts`, a small local server for the built files | Cover Play on purpose: the landing must stop, with `main` untouched | S | OP3 |
| 5. Local Stripe rehearsal | A test-only Worker entry and a short page in `docs/` | Purchase, refund, dispute, inquiry | S to M | Only when payment code next changes. You make the sandbox and paste its key |

Do 1 and 2 first, then 3, then 4. Step 5 waits.

## Costs and risks

- **Money:** the plan costs $0. A lookup spends no AI money. E6's $1 is not spent.
- **Privacy:** the lookup returns counts and costs. Never call OpenRouter's separate endpoint for stored prompts.
- **A wrong correction** could free too much budget. Correct a run once, only when all its missing costs were found.
- **Landing time:** a flaky pre-release check would block everyone. Give it one retry alone, and drop it if it stops good
  releases more than once a month.
- **No full copy** means a mistake in a vendor's own settings is still found live. Quick rollback limits it, but a
  rollback can't undo a data change, which is why that is a trigger.

## Still not known

| Question | Smallest test | Go or stop |
| --- | --- | --- |
| How often is a cost really missing? | The free count above | None since 11 December: skip step 2. Any on a free build: do it |
| How long until a generation can be looked up? | Log the wait on the first 20 real lookups | Over 25 seconds often: move the retry to the daily cron |
| Does an escalated inquiry send a second "created" event? | Stripe sandbox: inquiry test card, then `escalate_inquiry_evidence` | The fix must take credit exactly once either way |
| Has any real customer had an inquiry? | You look in Stripe › Disputes | If so, check whether their credit was put back |
| Smart Disputes' exact win fee | Stripe's Disputes settings show it to you | Reported as about 30%. Leave it off if it is much more |
| How long the WebKit check takes before release | Time five landings | Over 5 minutes: run it only when the app or sandbox ships |

## Sources

All read 29 December 2026. Many vendor pages show no date; those that do are marked.

- OpenRouter: [usage accounting](https://openrouter.ai/docs/use-cases/usage-accounting), [streaming and cancelling](https://openrouter.ai/docs/api-reference/streaming), [errors](https://openrouter.ai/docs/api-reference/errors), [get a generation](https://openrouter.ai/docs/api-reference/get-a-generation), [your own provider keys](https://openrouter.ai/docs/use-cases/byok)
- Firebase: [preview channels](https://firebase.google.com/docs/hosting/test-preview-deploy), [channel expiry](https://firebase.google.com/docs/hosting/manage-hosting-resources), [a project per environment](https://firebase.google.com/docs/projects/dev-workflows/general-best-practices), [project limits](https://firebase.google.com/support/faq), [App Check debug tokens](https://firebase.google.com/docs/app-check/web/debug-provider)
- Cloudflare: [environments](https://developers.cloudflare.com/workers/wrangler/environments/) (18 October 2026), [Wrangler settings](https://developers.cloudflare.com/workers/wrangler/configuration/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) (30 October 2026), [local D1](https://developers.cloudflare.com/d1/best-practices/local-development/) (8 December 2026), [version addresses](https://developers.cloudflare.com/workers/configuration/previews/) (16 December 2026), [gradual deployments](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/gradual-deployments/) (30 November 2026), [background work limit](https://developers.cloudflare.com/workers/runtime-apis/context/) (22 December 2026), [Access free plan](https://www.cloudflare.com/plans/zero-trust-services/)
- Stripe: [responding to disputes](https://docs.stripe.com/disputes/responding), [how disputes and inquiries work](https://docs.stripe.com/disputes/how-disputes-work), [auto-respond](https://docs.stripe.com/disputes/smart-disputes/auto-respond), [US dispute fees](https://support.stripe.com/questions/june-2025-pricing-updates-for-disputes) (June 2025), [event types](https://docs.stripe.com/api/events/types), [test cards](https://docs.stripe.com/testing), [sandboxes](https://docs.stripe.com/sandboxes)
- Google Analytics: [Data API quotas](https://developers.google.com/analytics/devguides/reporting/data/v1/quotas), [Data API setup](https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart-client-libraries), [scheduled report emails](https://support.google.com/analytics/answer/13722168)
- Repo: [dev environment plan](../../plans/code/dev-environment.md), [credits](../../features/app/credits.md), [admin alerts](../../features/operations/admin-alerts.md), [build reliability](../../plans/ai-and-money/build-reliability.md), [the first reliability findings](../../archive/plans/ai-builds/build-reliability.md), [build cost and speed](../../plans/ai-and-money/ai-build-cost-and-speed.md), [token spend pilot](../../archive/plans/ai-builds/reduce-ai-token-spend.md)
