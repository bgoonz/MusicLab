# Credit reconciliation across Stripe, D1 and GA4

**17 December 2026 · High priority.** Confirmed purchase tracking shipped on 10 December.
The live comparison is still open. Bryan chooses the window and runs the read-only checks
([D12](../../human-tasks.md#d12)). Keep raw exports on his machine outside the repository.
Share only aggregates with small groups combined.

See [investigation 06](../../investigations/06-credit-funnel.md)
and the [live data rules](../../rules.md#secrets-money-and-live-data).

Check that each paid order delivered the right credits to the right account exactly once. Separate
unpaid checkouts from delivery failures before comparing paid orders with GA4 purchases.

## 0. Choose the window

- **Cohort:** checkouts *created* from `START` to `CUTOFF` (UTC, in milliseconds for D1). Treat a
  still-open, unpaid checkout less than 24 hours old as pending. Stripe Checkout sessions expire
  after 24 hours by default.
- **Money totals:** a separate count by *payment* time (`paid_at`) for the same window, so a late payment
  lands in the period it was paid.
- **Staff and test orders:** list the staff uids (`STAFF_UIDS`, read from the Worker config by Bryan,
  never written into a doc) and count them separately.

In D1 the timestamps are milliseconds since 1970 (UTC). `strftime('%s','2026-12-02')*1000` gives one.
Run from `apps/worker` with `OUT` set to a fresh private folder outside the checkout. In the commands below, replace `:START`, `:CUTOFF` and `:CUTOFF_PLUS_7_DAYS` with those numbers by hand.
`wrangler d1 execute` doesn't bind parameters.

## 1. D1: every checkout in the cohort, with its outcome (read only)

```bash
npx wrangler d1 execute practice-lab-free --remote --command "
SELECT k.id            AS session,
       k.uid,
       k.pack, k.price_cents, k.currency, k.credit_micro,
       k.placement,                               -- NULL before migration 0018
       k.analytics_id IS NOT NULL AS has_order_id, -- NULL before migration 0018
       k.created_at, k.paid_at,
       k.payment_intent                            AS payment_ref,
       p.uid = k.uid                              AS credited_to_owner,
       p.amount_micro                              AS credited_micro,
       p.created_at                                AS credited_at
FROM stripe_checkouts k
LEFT JOIN credit_entries p
       ON p.kind = 'purchase' AND p.ref = k.payment_intent
WHERE k.created_at >= :START AND k.created_at < :CUTOFF
ORDER BY k.created_at" --json > "${OUT:?Set OUT first}/checkouts.json"
```

`payment_ref` is the PaymentIntent. For a session with no PaymentIntent it is the Checkout Session id,
because the webhook falls back to it. If `payment_ref` starts with `cs_`, it was that fallback.

## 2. D1: ledger purchases and refunds in the same window (read only)

```bash
npx wrangler d1 execute practice-lab-free --remote --command "
SELECT e.kind, e.uid, e.ref, e.amount_micro, e.note, e.created_at,
       k.id AS session
FROM credit_entries e
LEFT JOIN stripe_checkouts k ON k.payment_intent = e.ref
WHERE e.kind IN ('purchase', 'refund')
  AND e.created_at >= :START AND e.created_at < :CUTOFF_PLUS_7_DAYS
ORDER BY e.created_at" --json > "${OUT:?Set OUT first}/ledger.json"
```

A purchase with `session` NULL is a **ledger purchase without a matched checkout**. That should never
happen, because the webhook only credits a recorded checkout. Refund refs look like `<payment>:<cents>`,
`<payment>:dispute`, `<payment>:dispute-won` or `<payment>:undo`. Match them to the payment with the part
before the first `:`.

Also read, as they are:

```bash
npx wrangler d1 execute practice-lab-free --remote --command "SELECT id, type, payment_intent, note, processed_at FROM stripe_events WHERE processed_at >= :START AND processed_at < :CUTOFF_PLUS_7_DAYS ORDER BY processed_at" --json > "${OUT:?Set OUT first}/events.json"
npx wrangler d1 execute practice-lab-free --remote --command "SELECT uid, payment_intent, amount_micro, reason, created_at, resolved_at FROM credit_shortfalls WHERE created_at >= :START AND created_at < :CUTOFF_PLUS_7_DAYS" --json > "${OUT:?Set OUT first}/shortfalls.json"
```

In `events.json`, a `note` such as "No matching checkout" or "Checkout reported … expected …; no credit
added." marks a **paid but rejected** event. The event's `payment_intent` ties it to Stripe.

## 3. Stripe: the same cohort, from the Dashboard (read only)

In Stripe → Payments → Checkout sessions (or Reports), export the sessions created in the window, with
these columns: session id, created, status, payment status, PaymentIntent, amount subtotal, amount total,
currency, and metadata `uid` and `pack`. Also export Payments → All payments (charges) for the same window
with refunded amount and dispute status. Include late payments and refunds through the same seven-day follow-up as D1. Separate out-of-cohort payments before comparing totals. Use exports only. Don't use the API with a live key from a
script.

## 4. Match them (on Bryan's machine)

Join Stripe sessions to `checkouts.json` on session id, then join payments to the ledger on the
PaymentIntent. Classify each session once. Check missing records and mismatches first.
Report ledger-only entries separately. Keep recent unpaid sessions pending until the window matures.

| Bucket | Rule | What it means |
| --- | --- | --- |
| Paid and credited once | Stripe paid, D1 `paid_at` set, exactly one `purchase` entry for the checkout owner with `credited_micro` equal to `credit_micro` | Healthy |
| Paid, credit mismatch | Wrong owner or amount, duplicate grant, or inconsistent payment status | Investigate fulfillment before pricing |
| Paid, delivery pending | Stripe paid, D1 checkout present, no ledger purchase or recorded rejection | Look at Stripe → Webhooks → deliveries |
| Paid but rejected | Stripe paid, `stripe_events` note "no credit added" | Price/currency mismatch or unknown session: a **fulfillment** issue, not the offer |
| Paid, no D1 checkout | Stripe paid, session id not in `stripe_checkouts` | The checkout row failed to write after Stripe made the session. The webhook records "No matching checkout" |
| Created, not paid | Stripe `expired` or `open` past the cutoff, D1 `paid_at` NULL | Abandoned or cancelled: the offer question |
| D1 checkout, not in Stripe | Row in `stripe_checkouts` with no Stripe session | Should be impossible: the session id comes from Stripe |
| Ledger purchase, no payment | `ledger.json` purchase with `session` NULL, or no Stripe payment | Investigate before anything else |

Keep these in separate columns, never summed into one number: gross card charge (`amount_total`, tax
included), tax, advertised pack price (`price_cents`), credits granted (`credit_micro`, ledger units,
not cents), refunds, and disputes. A refund or dispute is a later event on its original order. Report it
against that order, not as a new one.

## 5. Webhook duplicates

Several `stripe_events` rows can belong to one order (`checkout.session.completed` and
`async_payment_succeeded`, plus retries). Count orders by session or PaymentIntent, never by event id.
The ledger's unique `(kind, ref)` index means a duplicate purchase entry can't exist. Check anyway:

```bash
npx wrangler d1 execute practice-lab-free --remote --command "SELECT ref, COUNT(*) n FROM credit_entries WHERE kind = 'purchase' GROUP BY ref HAVING n > 1"
```

It should return nothing.

## 6. GA4 (aggregate only)

From GA4 → Reports (or Explore), for the same window and with staff and test traffic excluded: count
`begin_checkout`, `checkout_created`, `checkout_failed`, `checkout_returned` (by `outcome`) and
`purchase`, by `pack` and `placement`. Compare those totals to the D1 buckets above. **Before** the
investigation 06 release, GA4's `purchase` used a random id and fired on the return address, so the
difference is only a difference between two totals. **After** it, `purchase` carries the Worker's
analytics order id and fires only for a paid order. Investigate any difference. Delayed returns,
blocked analytics, refunds and different reporting windows can all affect the comparison. The order id can be matched to
`stripe_checkouts.analytics_id` **inside D1 only**, never by exporting D1 rows to Google.

Report counts by bucket, pack and placement alongside GA4 totals. Omit all identifiers.

## Decision and follow-up

Record the UTC window, release boundary, cohort size, unmatched counts, total paid, refunded
and disputed amounts, and any gaps in coverage. A window without paid orders is inconclusive.
Investigate every unexplained credit discrepancy before judging the offer. This review authorizes
no charges, refunds or ledger changes.

When fulfillment agrees, compare checkout clicks, created sessions and settled purchases.
Use the [checkout study](../../investigations/06-credit-funnel.md#user-study-and-acceptance) only
if drop-off remains unexplained and Bryan approves recruitment. Keep any real purchase test
separate. Feed the aggregate result into the [adoption plan's monthly numbers](../reaching-musicians/adoption-plan.md#reading-the-numbers).

## Showing that Stripe took a refund

**1 January 2027 · A design, not built.** When the answer to "Refund unused credits" is lost, the page can't say that the
refund was made. The Worker writes the `refund` entry before it asks Stripe (`refundToCards` in
`apps/worker/src/routes/billing.ts`) and leaves it there when Stripe doesn't answer, so the entry proves nothing. The
page says that it couldn't be confirmed, which is true.

**What would do it, without a migration or a change to any entry there is:** once `createRefund` has returned, one more
entry of amount 0, kind `refund`, ref `<the refund's ref>:taken`. Every sum (`refundedFor`, `paidCreditMicro`,
`setAsideMicro`, the daily reports) stays the same, because it adds nothing. `history` leaves such entries out and puts
`taken: true` on the refund they belong to; `refundOutcome` then answers "made" when every refund it finds has it.

**Why it waits:** `ledger.credit` refuses an amount of 0 on purpose, and the ledger's first rule is that every entry is a
balance change. This needs a second way in beside that check, in the money's own book, for a case that is rare and
already worded truthfully. A column `confirmed_at` would be cleaner, but that is a migration.

**If it is built:**

- Say "Stripe accepted the refund", not that it arrived: a bank can still turn it down later (`refund.failed`), and then a
  person sends it another way.
- If writing the mark fails, the refund still counts as made in the answer, and the history stays unconfirmed.
- When Stripe never answered and `charge.refunded` comes later, the webhook may write the same mark for the
  refund with that running total. Without it that refund stays unconfirmed, which is still true.
- Refunds from before it have no mark, so nothing may be read from a missing one except "not known".
- Tests: every sum and the balance are the same before and after the mark; a lost answer then says it was accepted; a refusal
  and a silence leave no mark; the webhook sent twice writes one.
