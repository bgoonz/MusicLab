# Paid generation credits: ledger rules

Phase 17 groundwork, on branch `phase-17-credit-ledger`. Nothing is sold yet: the ledger exists, the Worker reports balances at `GET /free/credits`, and credits can only be added by code (grants). Phase 19 (`phase-19-payments`, built on this branch) adds Stripe purchases and spending:

- `POST /free/checkout {pack}` → Stripe Checkout URL (only when `BILLING_LIVE` is `true` and both Stripe secrets are set).
- `POST /stripe/webhook` → verified with `STRIPE_WEBHOOK_SECRET` (5-minute tolerance). `checkout.session.completed` (paid) adds the pack's credit with the payment intent as `ref`; `charge.refunded` (full or partial) takes back credit in proportion to the amount refunded so far, less earlier refunds and never more than is left; the `ref` is `payment_intent:cumulative_refunded_cents`, so each refund state applies once.
- When the free allowance is used up, `/free/generate`, `/free/lesson` and `/free/plan` hold `PAID_HOLD_USD` of credit and run on the model and effort the request names (`402 no_credits` without enough).

## Units

Amounts are integers in millionths of a US dollar of **model cost** (what OpenRouter charges for the request), the same unit as the free-tier budget (`cost_micro`). A purchase adds less credit than it costs, and the difference covers card fees, OpenRouter's credit fee and the service margin (see [competition and monetization](competition-and-monetization.md)).

## Tables (`apps/worker/migrations/0005_credit_ledger.sql`)

| Table | What |
|---|---|
| `credit_accounts` | One row per account: `balance_micro` and `reserved_micro`. Available = balance − reserved. Both have `CHECK (… >= 0)`. |
| `credit_entries` | Every change to a balance, never edited: `grant`, `purchase`, `usage`, `adjustment` or `refund`, the signed amount, the balance after, an optional external `ref` and a note. `(kind, ref)` is unique. |
| `credit_holds` | Credit held for a paid request in progress: amount, when, and once settled, what was charged and the outcome (`ok`, `failed`, `expired`). |

## Rules (`apps/worker/src/ledger.ts`)

1. **One transaction per change.** A balance update and its ledger entry are written in one D1 batch, and the entry records the balance after it.
2. **Exactly once.** An entry with a `ref` (a Stripe event id, a hold id) is applied once; repeating it returns `duplicate` and changes nothing.
3. **Reserve, then reconcile.** A paid request places a hold for the most it may cost; the hold fails if the available balance is too low (counting other holds). When the request ends, the hold is settled with the real cost, **capped at the hold**, and released. Settling is exactly-once: the hold is claimed with a conditional update before the balance changes.
4. **Failures are free.** A request that fails, is cancelled, or needs automatic repairs that don't succeed is settled with no charge; the platform absorbs the model cost. Successful automatic repairs are part of the same request and the same hold.
5. **Crashes don't charge.** A hold still open after 15 minutes (`HOLD_TIMEOUT_MS`, the Worker was stopped) is released without a charge the next time any hold is placed.
6. **No negative balances.** A refund or negative adjustment that would take the balance below zero is refused (`insufficient`); handle it by hand (for example, a partial refund).
7. **Corrections are new entries**, never edits: an `adjustment` with a note.

## Open questions before selling

- How long purchased credit stays valid (OpenRouter's own credits can expire after a year).
- Minimum purchase and pack sizes, given Stripe's fixed $0.30 per payment.
- Whether bring-your-own-key users can also buy credits, and how the app chooses between them.
- App Check or other abuse controls before raising paid capacity.

## Checks

`apps/worker/src/ledger.test.ts` runs the real SQL on Node's SQLite: idempotent purchases, holds capped and settled once, insufficient holds, free failures and expiry, and refusing negative balances.
