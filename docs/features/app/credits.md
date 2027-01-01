# Paid generation credits: ledger rules

Every source that can charge the owners, including free AI, Modal, ads and renewals, is listed in [spend.md](../../spend.md). This file is the credit ledger.

Credits are live on the website. Signed-in users buy packs through Stripe Checkout and see their balance through `GET /free/credits`. The Worker records purchases, reserves credit for paid AI requests and settles each request against the ledger.

- `POST /free/checkout {pack}` → Stripe Checkout URL (only when `BILLING_LIVE` is `true` and both Stripe secrets are set).
- `POST /stripe/webhook` → verified with `STRIPE_WEBHOOK_SECRET` (5-minute tolerance). `checkout.session.completed` (paid) adds the pack's credit with the payment intent as `ref`; `charge.refunded` (full or partial) takes back credit in proportion to the amount refunded so far, less earlier refunds and never more than is left; the `ref` is `payment_intent:cumulative_refunded_cents`, so each refund state applies once.
- When the free allowance is used up, `/free/lesson` and `/free/plan` hold `PAID_HOLD_USD` ($1) of credit, and `/free/generate` (a build or a fix) holds `PAID_BUILD_HOLD_USD` ($2), or the buyer's available credit if that is less but at least $1. They run on the model and effort the request names (`402 no_credits` with less than $1 available).

## Units

Amounts are integers in millionths of a US dollar of **model cost** (what OpenRouter charges for the request), the same unit as the free-tier budget (`cost_micro`). A purchase adds less credit than it costs, and the difference covers card fees, OpenRouter's credit fee and the service margin (see [competition and monetization](../../plans/reaching-musicians/competition-and-monetization.md)).

## Tables (`apps/worker/migrations/0005_credit_ledger.sql`)

| Table | What |
|---|---|
| `credit_accounts` | One row per account: `balance_micro` and `reserved_micro`. Available = balance − reserved. Both have `CHECK (… >= 0)`. |
| `credit_entries` | Every change to a balance, never edited: `grant`, `purchase`, `usage`, `adjustment` or `refund`, the signed amount, the balance after, an optional external `ref` and a note. `(kind, ref)` is unique. |
| `credit_holds` | Credit held for a paid request in progress: amount, when, and once settled, what was charged and the outcome (`ok`, `failed`, `expired`). |

## Rules (`apps/worker/src/credits/ledger.ts`)

1. **One transaction per change.** A balance update and its ledger entry are written in one D1 batch, and the entry records the balance after it.
2. **Exactly once.** An entry with a `ref` (a Stripe event id, a hold id) is applied once; repeating it returns `duplicate` and changes nothing.
3. **Reserve, then reconcile.** A paid request places a hold for the most it may cost; the hold fails if the available balance is too low (counting other holds). When the request ends, the hold is settled with the real cost, **capped at the hold**, and released; the unused part of the hold goes back to the buyer. A call whose cost OpenRouter doesn't report is **not charged**: the buyer pays only the known cost (Bryan, 7 December). The hold still records what it may have cost upstream (`upstream_micro`, the whole hold then). Settling is exactly-once: the hold is claimed with a conditional update before the balance changes.
4. **Failures are free.** A request that fails or is cancelled is settled with no charge; the platform absorbs the model cost. An automatic fix (up to two after a build whose tool starts with errors) is a request of its own, with its own hold, charged like any other change (kept so by Bryan, 31 December); on a free build it is free, up to the allowance. **But only 3 a day** (E17, below).
5. **Crashes don't charge.** A hold still open after 15 minutes (`HOLD_TIMEOUT_MS`, the Worker was stopped) is released without a charge the next time any hold is placed.
6. **No negative balances.** A refund or negative adjustment that would take the balance below zero is refused (`insufficient`); handle it by hand (for example, a partial refund).
7. **Corrections are new entries**, never edits: an `adjustment` with a note.

## Decided (1 December 2026)

- **Price:** packs are the AI cost plus 40% (`CREDIT_PACKS` in `apps/worker/src/settings.ts`): $5 for $3.57 of AI, $10 for $7.14, $25 for $17.86. Stripe's fee (2.9% + $0.30) comes out of the markup, about 9% of a $5 pack and 3% of a $25 one.
- **Credits never expire.**
- **Your own key pays first, until you choose otherwise** (changed 4 December 2026). Options, beside Build, lesson cleanup and the planner, picks your OpenRouter key, the one-time free allowance, or paid credits, and the model and effort for a key or credits. Until an effort is chosen, the planner runs at low and tool builds and lesson cleanup at medium. With nothing saved, a key still wins, then the free allowance, then credits. A saved "free" means free first (Bryan, 30 December 2026): when free AI is used up, paused or over budget, a key pays, then credits, without a visit to Options. The app sends `ownKey` with a free request, so the Worker says no instead of using credits, and the app sends it again with the key (`services/ai/free-then-key.ts`).
- **The free allowance (decided 7 December): 2 tool builds on Claude Opus 5.5** (`FREE_TIERS`; at high effort until 11 December, medium since: Bryan, after a high-effort build took over four minutes; was 2 Opus low + 10 GPT-6.2 Sol before 7 December), plus 10 DeepSeek requests (`FREE_ASSISTS`) for lesson notes and the planner. Building and fixing no longer fall back onto those requests (decided 7 December, to bring the paid moment forward): after the 2 builds, and each build's 2 free fixes, building uses credits or the musician's own key. `GET /free/status` reports `repairsRemaining` so the app keeps Fix with AI open while free fixes are left. The public `GET /free/offer` also lists the packs on sale, for the `/pricing` page.
- **The free allowance is once per account.** Builds, fixes and the other free requests are lifetime counts on `free_users`. A new month does not give them back. The monthly cap (`MONTHLY_CAP_USD`) is only the shared pool Practice Lab pays for, so new people can still start after the pool refills.
- **Refunds are automatic (decided 2 December).** Unused purchased credit is refunded on request, with no approval, and automatically when an account is deleted. `POST /free/credits/refund` (`refundToCards` in `apps/worker/src/routes/billing.ts`) goes through the account's purchases newest first. For each payment it takes the unused credit off the balance as a `refund` entry under the payment's `pi_…:` ref, then asks Stripe to refund that share of what the payment charged, sales tax included (`POST /v1/refunds`, with an idempotency key). Because the credit comes off first, it can't be spent while the refund runs. The `charge.refunded` webhook that follows finds the credit already taken (`refundedFor`), so nothing is taken twice. If Stripe refuses, the entry is cancelled (`…:undo`) and the remaining credit falls back to `refund_requests` for a person to refund by hand. In the admin panel: Admin › Money › Refund requests, **Refund in Stripe** opens
  the account's newest card payment, refund it there (the `charge.refunded` webhook takes the credit back),
  then **Mark refunded** (`POST /free/admin/refunds/done`, logged in the audit log). Open requests and card
  disputes are also in the [daily alert](../operations/admin-alerts.md). From a terminal:
  `pnpm exec wrangler d1 execute practice-lab-free --remote --command "SELECT * FROM refund_requests WHERE status = 'open'"`
  `pnpm exec wrangler d1 execute practice-lab-free --remote --command "UPDATE refund_requests SET status = 'done', done_at = unixepoch() * 1000 WHERE id = '…'"`
  Credit from a `grant` isn't money, so it isn't refunded. Used credit isn't refundable.
- **One refund of an account at a time** (28 December): the request takes the account's lock (`accountLock` in
  `payments.ts`, a row in `payment_locks`), and gives back the credit of requests that never ended first. A second
  request meanwhile is answered 409 `busy`.
- **When Stripe doesn't answer** (28 December), the refund is asked for once more with the same idempotency key. If
  Stripe still hasn't said, the credit stays off the balance and an open request says which payment to check: refund
  it in Stripe only if the refund isn't there. The `charge.refunded` webhook closes that request, and the set-aside
  one whose amount was refunded. A part refund that matches none leaves them open: use **Mark refunded**.
- **A refund that couldn't be delivered** (`refund.failed`) opens a request too; the credit stays off. Only **Mark
  refunded** closes it, once the money has been sent another way. A dispute
  takes back what the refunds before it left, and a won dispute also clears the shortfall it recorded.
  Refunding a payment while a bank's inquiry is open (which often settles it) books the credit as refunded, so the inquiry's
  closing gives back only what wasn't.
- **Paid credit is spent first (decided 7 December, bug hunt A).** When an account has both purchased and
  granted credit (staff awards, feedback rewards), spending uses the purchased credit first, and only
  purchased credit is refunded. A refund is capped at what was bought, less what was already refunded, less
  the purchased credit already spent (and less any credit a request in progress is holding). `CreditLedger.paidCreditMicro`
  replays the account's ledger in the order it was written into two pools: a purchase adds to paid; a grant
  or a positive adjustment adds to granted; usage, a refund and a negative adjustment take from paid first,
  then from granted; a positive refund (`…:undo`, `…:dispute-won`) puts paid credit back. Credit spent
  before anything was bought came from grants, so it doesn't reduce a later purchase's refund.
  `refundableMicro` (paid left, less reserved, at most what's available) caps both `refundToCards` and a
  `refund_requests` fallback.
  Worked example: buy the $5 pack (2.5M), staff award 2.5M, spend 1M. The 1M came from the pack, so 1.5M is
  refundable: $3.00 back to the card, and 2.5M of granted credit stays on the balance. Spend 2.5M instead,
  and nothing is refundable. With two $5 packs, a 1M grant and 3M spent, 2M of paid credit is left; it's
  refunded from the newest payment ($4.00), and the 1M grant stays.
- **Memberships, when they come: cancel any time, no refund for the current period.** Cancelling stops the next charge, the period already paid for isn't refunded, and the membership works until it ends. Settings › Plan & billing and the terms already say so.
- **Sales tax: Stripe Tax** (`STRIPE_TAX = "true"`). Keep your tax registrations configured in the Stripe dashboard.
  The listed pack price is the total charged. Stripe calculates the included tax from the buyer's address
  and creates a paid invoice with tax itemized in the PDF. [Stripe charges for one-time paid invoices](https://support.stripe.com/questions/pricing-for-post-payment-invoices-for-one-time-purchases-via-checkout-and-payment-links).
  The webhook checks the total for new sessions and the subtotal for sessions created under the earlier
  pricing. Refunds use the original amount Stripe charged, including tax in both cases. Deploy the web app
  before this Worker change so billing can show the pricing policy reported by either version.
- **App Check before going live.** With `APP_CHECK = "true"`, checkout and paid requests need a Firebase App Check token. Setup:
  1. In the Firebase console, App Check → register the web app with **reCAPTCHA Enterprise** (create the site key in Google Cloud, allowing `practicelabmusic.com`, `practice-lab-dev-9d0aa3.web.app` and `practice-lab-dev-9d0aa3.firebaseapp.com`, the hosts in `deploy.json` `appOrigins`). Don't turn on App Check *enforcement* for Firestore or Auth in the console; only the Worker checks tokens.
  2. Put the site key (public) in `deploy.json` as `appCheckSiteKey`; `scripts/build-prod.mjs` builds the app with it as `VITE_APP_CHECK_SITE_KEY`.
  3. `APP_CHECK_PROJECT_NUMBER` is set in `apps/worker/src/settings.ts` (138237056136). Deploy the app, check checkout still works, then set `APP_CHECK = "true"` and deploy the Worker.
- **Subscriptions** (Pro, Teacher) come after credit packs.
- **The live-lesson relay is paid (decided 1 December).** Direct calls are free. The TURN relay, the one part of a live lesson that costs money (Cloudflare: 1,000 GB a month free, then $0.05 per GB), costs **$1 of credit per hour**, taken up front when someone chooses "Use the relay" after a direct call fails. Each purchase is a one-hour credential, and an account can buy at most **4 hours a day**. An hour of a relayed lesson is a few GB, so even past the free tier the price is several times the cost, and with packs at cost plus 40% the person pays $1.40. A failed credential request (no answer, or an answer without a usable TURN server) is charged nothing and doesn't count toward the daily limit. The limit and the credit are reserved in one D1 step, so two requests at once can't both take the last hour, and everyone together can buy at most `TURN_SERVICE_DAILY_HOURS` (100) a day. The page sends a `requestId` per purchase: sending it again returns the hour already paid for (a new credential ending when that hour does), never a second charge. Change the price and the limits with `TURN_HOUR_USD`, `TURN_DAILY_HOURS` and `TURN_SERVICE_DAILY_HOURS` in `wrangler.toml`. Code: `POST /free/turn` in `apps/worker/src/app.ts`, `live/call/useIceServers.ts`.

## Running out part-way, and what a build cost (10 December)

- **Since 31 December our free budget finishes it** when it has room: the account's own free build first, then the month's pool
  ([the rules](../../plans/ai-and-money/finish-from-free-budget.md)). What follows is for when neither has any.
- A paid build that stops for lack of credit (`credits_short`) is charged what it cost so far, capped at its hold
  (bug hunt 15 December, A-2: before, an account holding $1-2 could spend the paid key without limit on pauses).
  The resumed build charges only the rest. The Worker keeps its draft in
  `run_results`. After adding credits, a request with `resume: <runId>` carries on from it. The app holds the
  paused build for a day (`services/ai/builds/paused-build.ts`), and `POST /free/checkout` takes a Workshop `returnTo`.
- A finished build whose save fails is kept, not thrown away (bug hunt 15 December, E-2; Bryan, 16 December): the
  save is tried three times over about four seconds, then the build waits on the device
  (`services/ai/builds/unsaved-build.ts`, a week, per account) and the Workshop page it was built on offers **Save again**
  (and Discard, which asks first), also after a reload. Nothing is built or charged again.
- A finished hosted build reports its cost in the AI bar (`RunCost`, `workshop/build/run-cost.ts`): credits charged and
  left, or free builds left.
- Checkout analytics: each order gets a random id (`stripe_checkouts.analytics_id`), and the app sends GA4
  `purchase` only after `GET /free/checkout/order` says the order is credited.

## Safeguards (security audit, 1 December)

- **Atomic ledger.** A hold, a settlement and a refund request are each one D1 transaction, and the database refuses reserved credit above the balance (migration 0007).
- **Payments reconciled.** Checkout records what it sold (`stripe_checkouts`); a paid session adds credit only when it matches. Each webhook event is handled once (`stripe_events`), one payment at a time (`payment_locks`). A refund or dispute that arrives before its purchase is answered 503 so Stripe retries. Disputes take credit back and a won dispute restores it, as a positive `refund` entry under `pi_…:dispute-won` (before 7 December it was an `adjustment`, which `refundedFor` missed: bug hunt B), so a later refund of the same payment takes it back. Credit that was already spent is recorded in `credit_shortfalls` (migration 0008); check it with
  `pnpm exec wrangler d1 execute practice-lab-free --remote --command "SELECT * FROM credit_shortfalls WHERE resolved_at IS NULL"`. One that stays (a lost dispute on credit already spent) is mailed daily until it is written off, which only Bryan does (live data), with the id from that list:
  `pnpm exec wrangler d1 execute practice-lab-free --remote --command "UPDATE credit_shortfalls SET resolved_at = unixepoch() * 1000 WHERE id = '…'"`
- **Paid AI bounded.** Only `PAID_MODELS`, at most `PAID_MAX_TOKENS` per call, no new call after half the hold is used (a call with an unreported cost, such as one that dropped part-way, counts as a quarter of the hold, so a build retries a dropped connection once or twice but stays within the hold), one paid request per account at a time, and each hold records the real upstream cost (migration 0009).
- **Uncharged failures capped (E17, decided 9 December, built 10 December; audit finding 2).** Cancelling or failing a paid build charges nothing, but the paid key still paid for the tokens, so this could be repeated to spend the key. After `PAID_UNCHARGED_DAILY_LIMIT` (**3**, in `apps/worker/src/credits/ledger.ts`) paid requests of an account in one UTC day ended cancelled, failed or expired without a charge, `paidRun` refuses new ones until the next midnight UTC: **429** `paid_uncharged_limit`, with `resetsAt` (ISO). The count is a query on D1 `credit_holds` (`CreditLedger.unchargedToday`: settled holds made since midnight UTC with no `ok` outcome and no charge, on the `(uid, created_at)` index), so there's **no new table, no migration and no Firestore read**. Counted: holds without a prefix (builds, fixes, lesson notes and the planner, which share the one-at-a-time paid slot). Not counted: successes, charged holds, open holds, page help (`help:`) and relay (`turn:`) holds, and, since 11 December (Bryan, 10 December), a build that paused because the person ran short of credits (`failure_reason` `credits_short`) or that OpenRouter refused for money (`spending_limit: …`), since neither was the person's doing. A build that ran short with nothing kept to carry on from (`credits_short_no_draft`) does count. Free builds keep their own limits. The builder shows the Worker's message like other refusals; the app swaps "midnight UTC" for the person's clock (`inLocalTime` in `apps/web/src/services/credits/paid-limit.ts`). Other upstream failures still count (Bryan's decision: "cancelled or failed"); if OpenRouter has a bad day, an account can hit the limit without doing anything wrong, and it resets at midnight UTC.
- **OpenRouter credit.** Customers' credit all draws on one OpenRouter balance, kept funded by OpenRouter's **auto top-up** (its credit settings charge a saved card when the balance falls below a threshold); set that threshold above `UPSTREAM_LOW_USD`. Decided 2 December: the Worker doesn't buy OpenRouter credit itself. OpenRouter's machine-payment API (`POST /api/v1/credits/purchases`) would need a management key that can spend money stored in an internet-facing Worker, and adds a fee and a failure point to every pack. The Worker reads the remaining credit (`GET /free/upstream`, shown on the admin page): below `UPSTREAM_LOW_USD` it warns, at `UPSTREAM_STOP_USD` paid AI pauses. To read the account balance it needs a management key (`pnpm exec wrangler secret put OPENROUTER_MANAGEMENT_KEY`, created under OpenRouter → Settings → Management keys); without one it uses the API key's own credit limit, if the key has one.

## Free AI cost and the two OpenRouter keys (decided 2 December 2026)

The owner doesn't want free AI to cost more than a little each month, and paid AI must never stop for
paying customers. So:

- **Two OpenRouter keys.** `OPENROUTER_API_KEY` ("MusicLab", **$35/month** limit in OpenRouter) pays for free
  AI and the publish-time check. `OPENROUTER_PAID_KEY` ("MusicLabPaidAutoTopUp") pays for requests paid with
  credits (`paidChat` in `run-engine.ts`), so the free key's tight limit can't stop paid AI. The credit check
  (`/free/upstream`) reads the paid key when there's no management key.
- **Free cap: $30 every UTC month** (`MONTHLY_CAP_USD`; everything up to the end of 2026 counted as one launch period; raised from $15 on Bryan's OK of 20 December), below the free key's $35 with the $4 for pictures added, so people see "budget used up"
  before OpenRouter refuses. (Visitor trial builds, one per network signed out, shared it until they were removed on 8 December.) (30 November said
  $10; 1 December's "decision 16" had raised it to $100.)
- **Paid AI is prepaid:** credit is held before each request and packs are cost + 40%, so it can't lose money;
  the one exposure is a dispute after the credit was spent.
- **Both keys share one account balance.** The paid key's $300 is only a per-key cap: on 8 December 2026
  the account fell to $2.82 (auto top-up off) and paid requests failed although the key had about $270
  left. Only the management key lets the Worker see the account balance (next section).
- ⚠️ **REMINDER: paid key limits.** the paid key "MusicLabPaidAutoTopUp" (`OPENROUTER_PAID_KEY`) has a **$300 total** limit (not monthly) and **expires 31 May 2027**; when either runs out, paid AI stops for paying customers. Before then: raise or renew it (or make it monthly) and
  `pnpm exec wrangler secret put OPENROUTER_PAID_KEY --name practice-lab-free` for a new key.
- Later, with sales data: let the free pool grow with revenue (e.g. $10 + a share of last month's markup), and
  consider paying OpenRouter from the Stripe balance (Stripe Issuing card on auto top-up).

## When paid AI hits a spending limit (2 December 2026)

If a paid request is blocked by an OpenRouter limit (the paid key is out of credit or past its limit,
HTTP 402/403, or the Worker's credit check says `out`), the Worker answers with code **`paid_limit`** and
says Practice Lab is still in testing with set spending limits; the request uses no credits. The app
(`PaidLimitNotice.tsx`, triggered from `services/credits/paid-limit.ts`) then offers:

- **Refund unused credits:** the normal automatic refund (`POST /free/credits/refund`).
- **Report it, get $5 of credits:** opens `/feedback` with the reward form (topic `paid-limit`). Since
  6 December it is kept by the Worker like the promotion's feedback (below) and awarded from the admin
  page; before that it was an email and `scripts/grant-credits.mjs` by hand (still works).

### Money limit or moderation refusal (8 December 2026)

On 8 December the OpenRouter account ran out ($2.82, auto top-up off). Paid requests failed upstream
within a second or two, and users saw "Paid AI reached a limit". The Worker's pause at
`UPSTREAM_STOP_USD` didn't fire because `OPENROUTER_MANAGEMENT_KEY` wasn't set, so it only saw the paid
key's own limit (about $270 left). Fixed:

- **Refusals told apart** (`apps/worker/src/ai/refusals.ts`). A 402, or a 403 that isn't moderation (the
  key's limit), is a spending limit: paid runs answer `paid_limit` as above. A 403 from the provider's
  content check (OpenRouter's "flagged" error, with moderation `reasons`) answers code
  **`content_refused`**, free or paid: "The AI provider's content check refused this request, so it
  wasn't run. No credits were used. Try rewording it." It offers no refund or reward and doesn't open
  `PaidLimitNotice` (`CONTENT_REFUSED_CODE` in `services/credits/paid-limit.ts`). A free 402 keeps its own
  message.
- **The reason is recorded.** Every failed paid or free run logs one `console.error` JSON line
  (`paid_failed` / `free_failed`, or `paid_paused` for the pre-check): uid, model, and the reason:
  HTTP status, OpenRouter's code, message, moderation reasons, provider. It never includes the prompt or
  the flagged input. `wrangler tail` shows it. D1 keeps it too: `credit_holds.failure_reason` (migration
  `0014_hold_failure_reason.sql`) for paid holds, and appended in brackets to `free_runs.error` for free
  runs.
- **Pause before failing.** A paid request is refused with `paid_limit` before anything runs when the
  credit check says `out`, or when the known remaining balance is below what it may cost: its hold
  (`PAID_BUILD_HOLD_USD` for builds, `PAID_HOLD_USD` otherwise) or `UPSTREAM_STOP_USD`, whichever is
  higher.
- **Unknown balance is visible.** Without the management key `upstream.ts` reports
  `account: "unknown"` (`accountProblem: "no_management_key"`, or `"read_failed"` if the read failed).
  Paid AI isn't blocked then, but the admin Home's Needs attention says "OpenRouter account balance not
  visible: add OPENROUTER_MANAGEMENT_KEY", `/free/upstream` tells staff the same (`accountNote`), and the
  daily alert email warns every day until it's set (alongside the low/out warning and the paid key's
  expiry reminder).

**Account balance reporting was configured on 9 December.** If the management key needs replacing, Bryan can create one at openrouter.ai → Settings → Management
keys, then paste it in your own terminal:

```bash
cd apps/worker && pnpm exec wrangler secret put OPENROUTER_MANAGEMENT_KEY
```

No redeploy is needed for a secret; the next check (cached a minute) reads the account balance. Auto top-up was on at the 9 December check. Keep its threshold above `UPSTREAM_LOW_USD`.

## Feedback rewards (6 December 2026)

A **promotion banner** (Firestore `announcements/promotion`: `text`, `linkText`, `active`, `updatedAt`;
admins write it from Admin → Feedback rewards) sits under the announcement on every page and links to
`/feedback?reward`. Since 16 December it is **off by default** (Bryan: the "brutal feedback" banner looked
unprofessional); an admin can show a new one from the same editor, and `/feedback?reward` still works. That form needs sign-in and sends `POST /free/reward-feedback { topic, message, page }`
to the Worker, which keeps it in D1 `reward_feedback` (migration `0013`; 5 per account per day; never a
public issue). A Formspree email tells the owner it came in, without whose it is. The sender sees their messages and whether
each was used under the form.

When an account is deleted, its messages keep their words and lose what leads to the person (`forgetSender`, Bryan 31 December 2026):
the account ID, its name and any email address, the page, the time of day, and the row's own id, which the credit history has beside
the account's. They can still be read and marked **Not used**, not awarded. If it fails, the account isn't deleted and the app asks again.

Staff (`STAFF_UIDS`) see every message in Admin → Feedback rewards (`GET /free/admin/reward-feedback`),
open one to read it, and press **Award** (500 credits by default, 1–2500;
`POST /free/admin/reward-feedback/award`) or **Not used** (`…/decide`). An award is a ledger `grant` with
ref `feedback:<id>`, so each message is paid once even if Award is pressed twice. Granted credit is spent
only on paid AI, so it comes out of the paid OpenRouter key (`OPENROUTER_PAID_KEY`, $300 total limit,
expires 31 May 2027). Like every grant, it isn't refundable.


**Done 2 December 2026:** all steps below, live keys in, `BILLING_LIVE = "true"`, a real $5 purchase and refund checked.

1. Apply the migrations: `pnpm exec wrangler d1 migrations apply practice-lab-free --remote` (0005 to 0009).
2. Stripe, in test mode first: Developers → API keys, then `pnpm exec wrangler secret put STRIPE_SECRET_KEY`. Developers → Webhooks → add an endpoint at `<worker URL>/stripe/webhook` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`, `refund.failed` (or `charge.refund.updated`), `charge.dispute.created` and `charge.dispute.closed`; put its signing secret in `pnpm exec wrangler secret put STRIPE_WEBHOOK_SECRET`.
3. Stripe Tax: turn it on and add your registrations, then set `STRIPE_TAX = "true"`.
4. App Check (above), then `APP_CHECK = "true"`.
5. OpenRouter: auto top-up on, a spending limit on the API key, and the management key secret.
6. Deploy the Worker, buy a pack with a Stripe test card, refund it, and check the balances and `credit_shortfalls`. Then switch Stripe to live keys and set `BILLING_LIVE = "true"`.

## Checks

`apps/worker/src/credits/ledger.test.ts` runs the real SQL on Node's SQLite: idempotent purchases, holds capped and settled once, insufficient holds, free failures and expiry, and refusing negative balances.

## Auto model choice (9 December 2026)

Bryan: "if the user requests a tool or any ai action without specifying a model, first call Opus 5.5 low
effort to determine which model would best do the task... consider the compromise between quality, speed
and cost and make a decision."

- **Auto is the default** in every model picker (tools, lessons, the planner): no saved model means Auto.
  Choosing a model in Options or Settings turns it off for that picker.
- **The gear: choices for people who want to experiment** (Bryan, 29 December). Where tools are built, Options is a
  small gear. Everything in it starts on the default, which is what is described here, and nothing extra is sent
  unless something was changed. One press goes back to all the defaults.
  - **Plan** and **Build** each have their own model. Choosing only the build model leaves the plan on Sonnet 5.5.
    A chosen plan model keeps the plan's low effort and 8 seconds; if it fails or is slower, the tool is built
    without a plan. Sonnet 5.5 took 3.7 to 5.9 seconds in our saved builds; no Opus or Fable plan has been timed.
  - Under **More**: effort; skip the plan; how many example tools are sent (Auto, none, 1, 2 or 3); standard or shorter
    instructions (`lean-v2`). With the plan skipped, Auto builds with Sonnet 5.5, or Opus 5.5 for a picture or a
    long request (`pickForChange`).
  - **Not offered:** the old, fuller prompt (`curated-v1`). It is about 3.5 times the size, and with a dear model one
    call could pass half of the $2 a build holds.
  - **By name only.** The request carries the names (`planModel`, `plan`, `examples`, `promptSize`); the Worker refuses
    one it doesn't know. It uses them only on a paid run, and a plan model only from `PAID_MODELS`. Free builds are
    fixed. The plan's cost is charged with the build.
  - **Spending.** No combination sends more than the default can, so the hold and the limits are unchanged. A chosen plan
    stopped at 8 seconds has no reported cost; it counts as $0.15 (`BRIEF_MOST_USD`, more than any plan can cost) towards
    the build's limit, not as a whole build call, so a correction still fits.
    `packages/generator/src/prompt/build-choices.test.ts` builds every combination without an AI call.
  - **To compare builds**, a saved version keeps the choices that weren't the defaults (`madeWith`), and the gear shows them.
  - The choices are kept on the device, per account (`services/ai/builds/build-choices.ts`): the account's settings document
    already has the 20 fields `firestore.rules` allows. The build model and effort sync as before.
- **Claude Opus 5.6** can be chosen by name, and since 31 December Auto's plan may name it for a hard new tool
  (Bryan: "make sure Sonnet considers 5.6 as an option"). Anthropic keeps what is sent to it for 30 days, the same rule
  as Fable 5.2; that is why it was never a default before.
  - The plan's answer has a `model` for a hard tool: Opus 5.6 or Opus 5.5 (`brief.ts`). None, or another one: Opus 5.5.
    Both cost $4 in and $20 out per million tokens, so the hold and the limits are unchanged.
  - It needs Opus 5.6 in the host's list (`PAID_MODELS`, passed as `AutoOptions.allowed`). Take it out there to switch this off.
  - If it can't be used (its service fails, or a key that allows only zero retention refuses it), Opus 5.5 writes the tool:
    one try, no wait, no error, and the line "Auto chose" changes to Opus 5.5. Only calls with a known cost are charged.
  - Unchanged: free builds, changes and fixes, a plan that failed or was skipped, a model chosen by name, lessons and the planner.
- **How it picks** (`packages/generator/src/models/pick-model.ts`): one call to Claude Opus 5.5 at low effort, at most
  1,200 output tokens and 20 seconds, with the request's words (up to 1,500 characters), a few facts (pictures,
  the current tool's size, the number of errors; never the code) and the candidates' cost, speed and strengths.
  It must answer `{"model", "reason"}` naming one candidate; anything else, an error or a timeout uses the
  default (the model the app sends as the fallback: Opus 5.5 for tools and lessons, Haiku 5.5 for the planner).
- **A change or fix of a tool isn't asked about** (29 December, [why](../../proposals/ai-and-money/ai-call-savings.md)): a rule gives it Sonnet 5.5,
  or Opus 5.5 when it comes with a picture or more than 600 characters of description (`pickForChange`). It starts at once.
- **Who pays for the pick:** whoever pays for the request. Your own key pays OpenRouter directly; with credits
  the pick runs inside the request's hold and is charged with it (only the known cost); free AI counts it
  in the free budget.
- **Tool requests choose between two models** (Bryan, 11 December; step 1.2 of the
  [build cost plan](../../plans/ai-and-money/ai-build-cost-and-speed.md)): a build, change or fix on Auto gets Sonnet 5.5 for
  everyday requests or Opus 5.5 for hard ones (`TOOL_AUTO_MODELS`; a hard new tool also Opus 5.6, above), whatever else the host allows. Each model
  keeps its own prompt cache, so two models find it warm more often than six. Lesson notes and the planner
  still choose among all six. A model picked by name is unaffected.
- **Free builds always use Opus 5.5** at medium effort (`FREE_TIERS`; Bryan, 11 December: "They should use
  Opus. Free builds only happen twice per user and we want to funnel new users into using the website."),
  with no pick first. Free lesson notes and planner requests use Auto (Bryan, 9 December: "Everything should
  use the auto picker."): `FREE_AUTO_MODELS` lists the six models, and `FREE_ASSISTS` (10 requests at medium)
  gives the count, the effort and the fallback (DeepSeek). A fix of a free build keeps the model that made
  it. Each pick costs roughly $0.01–0.03 (Opus 5.5 low, ≤1,200 tokens), which can be more than a DeepSeek
  request itself, so the $30 free budget runs out a little sooner; it can't be overspent.
- **The app shows the pick** in one line ("Auto chose Claude Sonnet 5.5: …") with "Choose a model", which opens
  Options.

## Free AI is accounts only (8 December 2026)

_One exception, built 30 December, on once it lands: the [monthly pool](../../plans/ai-and-money/monthly-build-pool.md) pays for a few tool builds a day for
anyone. The page-help facts, the About FAQ and the build guide no longer say that every free build needs an account; Pricing and
"How free AI works" change only while it is on._

Bryan: "you need to log in to get the two free uses." The signed-out visitor trial build is removed
(Worker: no `visitor:` uids, no `VISITOR_TIER` / `VISITOR_DAILY_BUILDS`; app: no "one free build to
try"). Signed-in accounts keep their 2 free builds (Opus 5.5 high) and the DeepSeek lesson/planner
requests. Signed out, Build opens the sign-in card: **Sign in** for the free builds, or **Use my own
OpenRouter key** (bring-your-own-key works without an account, as before). Every message says free AI
needs an account: the Worker's `signed_out`, the builder's AI line, "How free AI works", Pricing, the
About FAQ, the build guide and the page-help facts. Moving a guest's work into a new account is
unchanged.

## Song separation behind credits (17 December 2026)

Bryan: separating songs (Song Studio stems, a paid GPU) is "behind the paywall of buying credits". Signed out, 5
free songs per browser and network; with an account, 10 more, once; then **5 cents of credit a song** (50,000
micro, about 7 cents of money at pack prices; it costs about 2). The hold is `stems:<ticket>`, placed when the
ticket is given and settled only by the separation service's signed report: charged when the song was separated,
released when it wasn't, and expired uncharged after 15 minutes if no report comes. Stems holds are left out of
the paid-build rules (they don't make a build busy and don't count as failed builds). The button names the price
("Separate for 5 cents"); on the phone apps there is no Buy credits link. Details:
[Song Studio, stems](../tools/song-studio.md#stems-live-17-december-2026).

## Funnel events and inline buy button (7 December 2026)

- **Funnel events** (`apps/web/src/services/analytics/funnel.ts`, Google Analytics on the live site only): `sign_up` / `login`, `build_start` / `build_done` / `build_failed` (mode, who pays: visitor, free, credits, browser or server key; a failure's code, never its message), `build_delivered` / `build_delivery_failed` (after `build_done`: the tool was saved and ran with no errors, or the fixed stage delivery stopped at, with `path` direct or reconnect and `step` first pass, automatic or manual fix; `workshop/build/delivery.ts`), `free_builds_used` (once a tab), `begin_checkout` (pack, price, where: `settings` or `free_builds_used`), `checkout_cancelled`, and `purchase` (`purchase-measurement.ts`). No account, email, prompt or payment detail is sent.
- **Inline buy button** (`app/credits/BuyCredits.tsx`): where a signed-in person's free builds run out, "Buy 500 credits, $5.00" goes straight to Stripe Checkout for the smallest pack on sale (`GET /free/offer` packs), with "Other packs" linking to Plan & billing. Not in the iOS and Android apps.

## Paid hold decisions (7 December 2026)

Bryan's answers to the questions in [build reliability](../../archive/plans/ai-builds/build-reliability.md#paid-hold-findings-and-decisions):

| Question | Answer | What it does (`apps/worker/src/ai/run-engine.ts`) |
|---|---|---|
| Paid build hold | "About $2" | `PAID_BUILD_HOLD_USD = 2` for builds and fixes (`buildHold` → `paidRun` `holdUpToUsd`). With less available, the hold is what's available, down to `PAID_HOLD_USD` ($1). Lesson notes and the planner still hold $1. New calls stop at half the hold, so an Opus build ($0.60–0.85 a call) can now retry a file that failed the checks. |
| Paid retry after a dropped connection | "Yes, within the hold" | `metered()` counts an unreported call at a quarter of the hold instead of refusing every further call. With $2 held, a dropped call leaves room for one retry; two drops stop the request. |
| Full hold charge | "Charge only the known cost" | `respond()` charges a paid request the cost OpenRouter reported, never the whole hold. Free runs still count the whole reservation against the free budget when a cost is unknown, to stay under the $30 cap. |
| Visitor fixes count | "Count builds only" | `VISITOR_DAILY_BUILDS` counts visitor builds only (`store.ts`), and a visitor's fix isn't checked against it. The shared free budget still caps visitor spending. |

Tests: `apps/worker/src/ai/app-paid-runs.test.ts` "paid hold decisions".

