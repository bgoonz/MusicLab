# Stripe ↔ D1 ↔ ledger reconciliation: a read-only query plan

For Bryan, from [investigation 06](06-credit-funnel.md), 10 December 2026. **Not run.** Every step only
reads. They touch live billing records, so they run only when Bryan says so, in his own terminal and
Stripe Dashboard ([rules](../rules.md#secrets-money-and-live-data)). Keep the outputs on his machine.
Copy only the totals in step 6 into a report, with small groups combined.

**What it answers:** was every paid Stripe order credited exactly once? Which checkouts never got paid?
Which ledger purchases have no matching payment? Only then: how far GA4's `purchase` count is from the
real one.

## 0. Choose the window

- **Cohort:** checkouts *created* from `START` to `CUTOFF` (UTC, in milliseconds for D1). Treat a
  checkout created less than 24 hours before `CUTOFF` as still pending. Stripe Checkout sessions expire
  after 24 hours by default.
- **Money totals:** a separate count by *payment* time (`paid_at`) for the same window, so a late payment
  lands in the period it was paid.
- **Staff and test orders:** list the staff uids (`STAFF_UIDS`, read from the Worker config by Bryan,
  never written into a doc) and count them separately.

In D1 the timestamps are milliseconds since 1970 (UTC). `strftime('%s','2026-12-02')*1000` gives one.
In the commands below, replace `:START`, `:CUTOFF` and `:CUTOFF_PLUS_7_DAYS` with those numbers by hand.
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
       p.amount_micro                              AS credited_micro,
       p.created_at                                AS credited_at
FROM stripe_checkouts k
LEFT JOIN credit_entries p
       ON p.kind = 'purchase' AND p.ref = k.payment_intent
WHERE k.created_at >= :START AND k.created_at < :CUTOFF
ORDER BY k.created_at" --json > checkouts.json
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
ORDER BY e.created_at" --json > ledger.json
```

A purchase with `session` NULL is a **ledger purchase without a matched checkout**. That should never
happen, because the webhook only credits a recorded checkout. Refund refs look like `<payment>:<cents>`,
`<payment>:dispute`, `<payment>:dispute-won` or `<payment>:undo`. Match them to the payment with the part
before the first `:`.

Also read, as they are:

```bash
npx wrangler d1 execute practice-lab-free --remote --command "SELECT id, type, payment_intent, note, processed_at FROM stripe_events WHERE processed_at >= :START ORDER BY processed_at" --json > events.json
npx wrangler d1 execute practice-lab-free --remote --command "SELECT uid, payment_intent, amount_micro, reason, created_at, resolved_at FROM credit_shortfalls WHERE created_at >= :START" --json > shortfalls.json
```

In `events.json`, a `note` such as "No matching checkout" or "Checkout reported … expected …; no credit
added." marks a **paid but rejected** event. The event's `payment_intent` ties it to Stripe.

## 3. Stripe: the same cohort, from the Dashboard (read only)

In Stripe → Payments → Checkout sessions (or Reports), export the sessions created in the window, with
these columns: session id, created, status, payment status, PaymentIntent, amount subtotal, amount total,
currency, and metadata `uid` and `pack`. Also export Payments → All payments (charges) for the same window
with refunded amount and dispute status. Use exports only. Don't use the API with a live key from a
script.

## 4. Match them (on Bryan's machine)

Join Stripe sessions to `checkouts.json` on session id, then join payments to the ledger on the
PaymentIntent. Put each Stripe session in exactly one row:

| Bucket | Rule | What it means |
| --- | --- | --- |
| Paid and credited once | Stripe paid, D1 `paid_at` set, exactly one `purchase` entry with `credit_micro` equal to the pack's | Healthy |
| Paid, delivery pending | Stripe paid, no ledger purchase, webhook event not processed yet (or answered `retry`) | Look at Stripe → Webhooks → deliveries |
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
analytics order id and fires only for a paid order. So GA4 ≤ paid orders, and the gap is visits Analytics
couldn't see (blocked, no return within 7 days, other browser). The order id can be matched to
`stripe_checkouts.analytics_id` **inside D1 only**, never by exporting D1 rows to Google.

Write only these into the report: the window, the timezone, the counts per bucket, the counts per pack
and placement, and the GA4 totals. No uids, session ids, PaymentIntents or emails.
