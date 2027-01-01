# Can we distinguish checkout drop-off from missing purchase measurement?

**17 December 2026.** The [confirmed purchase release](#confirmed-purchase-release) shipped on 10 December. The earlier signal descriptions below are historical. Continue with [credit reconciliation](../plans/ai-and-money/credit-reconciliation.md).

Research investigation · 9 December 2026

## Finding and decision

Use Stripe and the credit ledger to determine whether an order was paid and delivered. Use web analytics to study the behavior of measured visitors. The current `begin_checkout` fires before a checkout session is created, while `purchase` depends on the browser returning and sending an event. Their ratio currently combines purchase intent, session creation failures, abandonment, blocked or lost analytics, and fulfillment. Reconcile the operational records first. Then test whether the credit offer itself needs work.

The [public Pricing page](https://practicelabmusic.com/pricing) separates free practice, free accounts, and one-time credits. The actual checkout entry points are **Plan & billing** and the inline offer when a signed-in builder reaches the free allowance. Signed-in checkout and production metrics were outside this investigation. The [handoff](../../HANDOFF.md) records a historical staff purchase and refund, and a later check where `begin_checkout` was absent from GA4 Recent events. Neither observation establishes today's funnel rates.

## What each signal can tell us

| Stage and source | Current meaning and limits |
| --- | --- |
| Offer seen or free allowance exhausted | The existing `free_builds_used` marker is once per browser tab when the state is encountered. It is not a unique count of people or an impression of each purchase placement. [Free AI UI](../../apps/web/src/app/ai/free-ai.tsx) · [Funnel client](../../apps/web/src/services/analytics/funnel.ts) |
| Button clicked | Both purchase entry points send `begin_checkout` before awaiting the token and session-creation response. A failure here can count as an attempt even if the buyer sees no Stripe page. A slow script or navigation can also interrupt delivery of the analytics event. [Inline checkout](../../apps/web/src/app/credits/BuyCredits.tsx) · [Billing UI](../../apps/web/src/app/credits/Credits.tsx) |
| Checkout created | The Worker creates a Stripe Checkout Session, records its ID, owner, pack, price, currency and credit amount, then returns the Stripe URL. That record shows the session was created and recorded. It does not show that the shopper's browser reached Stripe. Compare Stripe-created sessions and D1-created rows separately when diagnosing a request that partially completed. [Worker](../../apps/worker/src/app.ts) · [Payment records](../../apps/worker/src/credits/payments.ts) |
| Paid and credited | The signed Stripe webhook verifies paid status, looks up the session and checks price/currency, then writes a purchase entry and marks the checkout paid. It deduplicates event IDs, uses a payment lock where a PaymentIntent exists, and the ledger deduplicates purchase references. Stripe payment success and credit delivery still need individual checks, since an unmatched or mismatched checkout is recorded as processed without granting credit. [Worker webhook](../../apps/worker/src/app.ts) · [Credit safeguards](../features/app/credits.md#safeguards-security-audit-1-december) |
| Cancel return | The browser emits `checkout_cancelled` on the cancel redirect, once per tab. Closing the Stripe tab or letting a session expire need not produce that redirect. [Billing UI](../../apps/web/src/app/credits/Credits.tsx) |
| Purchase event | The billing UI parses pack and cents from the success URL and strips those parameters from the current address. The query values are format-checked rather than verified against a fulfilled order. GA4 receives a fresh browser-generated transaction UUID. This avoids sending Stripe IDs, but does not link events to orders or deduplicate independent emissions for the same order. A paid session that never returns can still earn credits. [Purchase parser](../../apps/web/src/services/credits/purchase-measurement.ts) · [GA4 emitter](../../apps/web/src/services/firebase.ts) · [Stripe fulfillment guide](https://docs.stripe.com/checkout/fulfillment?ui=full-page) |

## Reconciliation without changing production

1. Ask Bryan for approved read-only aggregates or have him perform the match in the billing environment. Choose a fully observed checkout-creation cohort, report the cutoff and timezone, and leave unsettled sessions as pending until their status resolves. Produce separate period totals by payment time for the financial comparison. Separate staff tests, refunds and disputes, and compare packs by the recorded order data rather than today's offer.
2. Join Stripe sessions to `stripe_checkouts.id` within approved operational access. Join each fulfilled checkout to the matching `credit_entries` purchase by the recorded payment reference. The normal reference is the PaymentIntent. The webhook falls back to the Checkout Session ID when there is no PaymentIntent. The column name alone does not tell those cases apart. Verify owner and credit amount internally and compare with the purchased pack. Treat Stripe webhook event IDs as delivery identifiers. Multiple events may correspond to one order. [Payment migration](../../apps/worker/migrations/0008_payment_records.sql) · [Ledger](../../apps/worker/src/credits/ledger.ts)
3. Tabulate paid and credited, paid while delivery is pending, paid but unmatched or rejected, ledger purchases without matched payment, and created sessions with no paid outcome by cutoff. For a discrepancy, compare webhook processing notes, the Stripe paid state, amount/currency, and ledger reference before interpreting it as a lost or duplicate order. Keep gross card charge, tax, advertised pack price, credits granted, refunds and disputes in distinct columns. The ledger's internal credit units differ from card cents. A refund or dispute is a subsequent event on the original order. [Credit units and refunds](../features/app/credits.md)
4. Compare GA4 counts in aggregate by period and pack, with tracking eligibility and staff/test exclusions called out. The current random analytics transaction UUID cannot be joined to Stripe or D1. A difference between GA4 purchases and paid orders therefore describes disagreement between two totals, without identifying which orders were missed or counted independently more than once. Keep GA4 attribution separate from the gross and refunded totals in the billing records. Store only the smallest necessary aggregate in the research report, with small cohorts combined where appropriate.

## Instrumentation options to validate

Start with the smallest web-only change. Distinguish **click** from **checkout created** and optional **checkout returned** using coarse pack, placement, outcome bucket, and release. Avoid naming a session-created event as proof Stripe rendered. If the product needs comparison by placement from creation through payment, consider recording a validated placement enum in the private checkout record. GA4 may miss a fast redirect, so scope any accuracy requirement for session creation to the application's operational record.

For purchase measurement, first compare keeping a clearly named browser return metric plus private operational totals with adding a confirmed browser purchase event. A confirmed event could use an authenticated Worker lookup of the current buyer's settled order and a stable random analytics ID generated once for that order. Supply pack and price from the verified record. Keep Stripe session, payment and customer identifiers private. Google recommends the same unique, non-personal transaction ID when reporting the same order. Confirmed browser measurement would improve integrity and deduplication while retaining the ceiling imposed by missing returns. [GA4 transaction ID guidance](https://support.google.com/analytics/answer/12313109)

Consider server-side advertising measurement only if the business needs more attribution coverage and can establish the permitted consent and data path before implementation. A server confirmation of payment does not itself establish consent or identify a campaign. Review current disclosures, live tag configuration, eligible audiences, allowed data collection, and retention before changing the event. The code disables Google signals and ad personalization signals, which are distinct from consent state. The privacy page describes website measurement and the native app differs. Verify the expected handling of allowed, denied, unavailable and withdrawn consent. Checkout and fulfillment should continue in all those states. Do not export identity, contact, card, or raw payment identifiers to analytics. [Privacy page](https://practicelabmusic.com/privacy) · [GA initialization](../../apps/web/src/services/firebase.ts) · [Google consent guidance](https://developers.google.com/tag-platform/security/guides/consent)

## User study and acceptance

Run four to six short moderated sessions with adults who have already tried or need a second AI build. Use a fixture with an exhausted allowance and a mocked checkout or isolated Stripe test-mode handoff. Mix desktop and phone and vary which entry point participants see first. Ask participants to explain the cost, what the pack lets them do, how they would compare packs, and what they expect to see after returning. Observe time to the correct action, confusion between free practice and paid AI, backtracking, selection errors, and confidence they can confirm receipt. Record whether they understand the offer before they see Stripe. A simulated proceed action measures comprehension and intent, with actual willingness to pay still unknown.

| If we observe… | Decision |
| --- | --- |
| Some paid Stripe orders lack a corresponding purchase entry after the observation window | Treat it as a fulfillment reconciliation issue. Investigate webhook delivery or validation before judging the offer or buying traffic. |
| Broad agreement between Stripe and ledger, with missing or duplicated web events | Fix measurement or rely on operational totals. Compare verification and coverage in a test property before relying on the changed event for Ads decisions. |
| Many clicks with few recorded sessions and reproducible errors | Fix the authentication, availability or handoff failure. Recheck with fixtures and compare operational counts before revising the copy. |
| Sessions created and resolved without paying, with participants unclear on the offer | Test revised explanation and pack selection on the existing interface. Reassess measured behavior with raw counts and cohort dates. |
| Participants understand the offer but say another build does not justify it | Learn what they expected from the first build. Prioritize successful and repeat use if they give a concrete product reason. |

Cover these fixtures before any live verification: session creation fails after click, successful session with no return, cancelled or expired session, successful return before webhook, duplicate webhook and multiple returns, same order across browser tabs, unavailable analytics, correct isolation across accounts, mismatched price or currency, and refunded or disputed order. Include native navigation checks so web-only checkout measurement and purchase entry stay in the intended surface. Acceptance means each valid paid order grants its expected credits once, failed or unverified returns create zero confirmed purchase events, repeated confirmed browser events (if adopted) use one order ID, and consent behavior leaves payments functional. Existing coverage includes [Worker payment tests](../../apps/worker/src/credits/app-credits.test.ts), [purchase parser tests](../../apps/web/src/services/credits/purchase-measurement.test.ts), and [Pricing browser tests](../../tests/e2e/ai/pricing.spec.ts).

This desk investigation made no live orders, refunds, reads of private billing records, or analytics changes. The [working rules](../rules.md#secrets-money-and-live-data) require Bryan's approval for real purchases, refunds, spend and live data changes. Use local fixtures first. Owner-approved access and separate authorization for any live financial actions are prerequisites for a live validation pass.

## Confirmed purchase release

Work done from the [review](../archive/research/review-2026-12-10.md) (wave 2a). **`begin_checkout` is unchanged**: same moment
(before the Worker is asked for a session), same parameters. Bryan marked it as a GA4 key event on 12 December.

**New events** ([checkout-measurement.ts](../../apps/web/src/services/credits/checkout-measurement.ts)). Each has
only a pack id, a fixed placement word, a fixed outcome word and `release: "checkout-v1"`:

| Event | When | Parameters |
| --- | --- | --- |
| `checkout_created` | the Worker made the Stripe session; sent just before the redirect | pack, placement, release |
| `checkout_failed` | the Worker refused (`http_<status>`) or couldn't be reached (`network`) | pack, placement, outcome, release |
| `checkout_returned` | Stripe sent the buyer back; once per order per browser | pack, placement, outcome `bought`/`cancelled`, release |
| `purchase` | **changed:** only after the Worker confirms this account's order is paid and credited | GA4's purchase shape; `transaction_id` is the Worker's analytics order id |

`checkout_cancelled` (once a tab) is kept as it was. `checkout_created` can still be lost to a fast
redirect. The Worker's `stripe_checkouts` row is the count to trust for sessions created.

**Confirmed purchase.** The Worker gives each checkout one random analytics order id (`crypto.randomUUID()`,
migration `0018_checkout_analytics.sql`: `stripe_checkouts.analytics_id` and `placement`). It puts it in
the success and cancel addresses (`order=`), and nowhere else Stripe sees. The new
`GET /free/checkout/order?order=<id>` (signed in, no App Check: it only reads) answers `paid` only when the
webhook marked the checkout paid **and** the ledger has its purchase entry. It answers `refunded` when any of
it was refunded or disputed. Another account's order, an unknown id and a malformed id all get the same 404.
The answer has no Stripe ids. On Plan & billing the app looks the returned order up: now, then after 2, 4,
8 and 16 s while it is pending. On `paid` it sends one `purchase`, with pack, price and currency taken from
the Worker's record and never from the address. The browser remembers the orders it started for 7 days in
localStorage, so a paid order whose return was lost is confirmed the next time Plan & billing opens (at
most 5 lookups a visit). Tabs share that storage, so two tabs returning to one order send it once. GA4
also drops a repeated transaction id. The success address keeps `pack` and `cents` only so app builds from
before this release still work. The new app ignores them and removes `order`, `pack` and `cents` from the
address.

**What changes in GA4 and Ads (Bryan should know).** `purchase` is a primary Google Ads conversion. After
this release it fires only for a confirmed paid order, with a stable id. A return address typed by hand,
a return whose payment was rejected, and a refunded order no longer count. A return that arrives before
the webhook counts when the webhook lands (within about 30 s, or on the next billing visit). The GA4 and
Ads configuration needs no change. The three new events can be marked as key events later if wanted.

**Deploy order: Worker first, then app.** The Worker change (migration plus `order` in the addresses) is
safe with the old app, which still reads `pack` and `cents`. An app deployed before the Worker would get no
order ids and send **no** `purchase` until the Worker follows.

**Fixtures covered.** Worker ([app-credits.test.ts](../../apps/worker/src/credits/app-credits.test.ts), "confirmed orders for
Analytics"): session creation fails, no return or a return before the webhook (pending, then paid),
cancel or expire, duplicate webhooks and repeated returns, cross-account isolation (and unknown or malformed
ids), price and currency mismatch, refund, dispute and dispute won, unknown placements, no Stripe ids in the
answer. Web ([checkout-measurement.test.ts](../../apps/web/src/services/credits/checkout-measurement.test.ts)):
the same list from the browser's side, plus cross-tab, analytics or storage unavailable, signed out, the
Worker's price used over the address's, and an older return with no order id. Request headers:
[protected-requests.test.ts](../../apps/web/src/services/protected-requests.test.ts). The funnel browser
test ([build-checkout.spec.ts](../../tests/funnel/build-checkout.spec.ts)) now expects `placement` in the
checkout request and one `checkout_created`. Native: the apps never show a Buy button (`IS_NATIVE`), and
the Worker refuses checkout from app origins as before. Not checked on a phone.

**Reconciliation.** [credit reconciliation](../plans/ai-and-money/credit-reconciliation.md) is a read-only query plan
(D1, Stripe exports, GA4 aggregates). It was not run.

### For Bryan (only he can do these)

1. **Run the reconciliation** in [credit reconciliation](../plans/ai-and-money/credit-reconciliation.md) when he wants the
   answer to "drop-off or lost measurement". It reads live billing records.
2. **Only with separate approval**, check a real purchase: GA4 DebugView or Realtime should show `checkout_created`,
   `checkout_returned` and one `purchase` whose `transaction_id` is a UUID. That is a real payment, so it
   needs his OK (refund it afterwards if he likes).
3. **Optional, his call:** star `checkout_created` or `checkout_returned` as GA4 key events. Leave
   `begin_checkout` as it is.
4. **The user study** above (4–6 participants) is conditional on unexplained drop-off after reconciliation and approval for recruitment.
