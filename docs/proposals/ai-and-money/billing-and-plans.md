# Billing and plans

Proposals for what people pay for and how. Shipped so far: the credit ledger, credit packs through
Stripe Checkout with tax, paid AI on credit with a hold, automatic refunds of unused credit, the paid
TURN relay for live lessons, and Settings › Plan & billing. **Payments have been live for everyone since
2 December**; listed pack prices include applicable tax since 3 December (`f82dc53`, deployed; the
invoice PDF and refund for that change weren't verified in Stripe's sandbox).

Sources: [competition and monetization](../../plans/reaching-musicians/competition-and-monetization.md) (M),
[credits](../../features/app/credits.md) (CR), the retired session handoff (H),
[pending work](../../archive/records/pending-work-branches.md) (D, decisions). Status: **Open** unless marked.

## After going live (H, open tasks)

Done 2 December: the live Stripe account, Stripe Tax with a New Jersey registration, App Check, live keys
and webhook, `BILLING_LIVE = "true"`, and one real $5 purchase with its automatic refund.

Still open, all the person's:

- Watch the first real purchases (payments, webhook deliveries, `refund_requests`, `credit_shortfalls`).
- Confirm OpenRouter auto top-up is on, and create the `OPENROUTER_MANAGEMENT_KEY` secret.
- Renew or raise the paid OpenRouter key before it expires on **31 May 2027** ($300 total limit;
  [details](../../features/app/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026)).
- File New Jersey sales tax returns each quarter, even with no sales.
- The TURN relay secrets, without which the paid relay isn't available.

## Plans (M)

Principles: practising stays free, your own key stays free and unlimited, every plan caps its AI cost
with an allowance, and prices are shown in credits, never dollars of AI (H).

|                                               | Free            | Pro                    | Teacher                                      |
| --------------------------------------------- | --------------- | ---------------------- | -------------------------------------------- |
| Price                                         | $0              | ~$6/month or ~$48/year | ~$15/month or ~$150/year                     |
| Hosted builds                                 | Trial allowance | A monthly allowance    | A larger allowance, lesson notes and planner |
| Recordings and takes                          | On the device   | Synced, more storage   | Synced, more storage                         |
| Practice history                              | Recent          | Full                   | Full, for each student                       |
| Students, assignments, recaps, studio library | —               | —                      | ✓                                            |

- **Pro subscription** (M rollout step 3; decision 12: after credit packs): Stripe Billing on the same
  ledger, a monthly credit grant, renewals, a customer portal, cancellation. Ship it with something
  only Pro has. The first idea, synced takes, was overtaken on 21 December: files sync through the musician's own Google
  Drive or Dropbox ([plan](../../plans/product/my-files-sync.md)). **Decided 29 December: no Pro; Teacher by hand first**
  ([pricing](pro-and-teacher-pricing.md)).
- **Teacher plan** (M step 4): after the teacher features in [teaching and lessons](../practice-and-lessons/teaching-and-lessons.md);
  start with a free pilot of 10–20 teachers.
- **Memberships** (CR, decided): cancel any time, no refund for the period already paid.
- **Live lessons and plans** (D, decisions 22 and pricing): any plan that includes lessons is open to
  students too; plans include a few relay hours a month, then $0.50 an hour (without a plan, $1 an hour).
- **A time-limited Pro trial** (M): trial users bring in more revenue than direct buyers; test it.
- **Student pays instead** (M): a student Pro at a teacher discount.

## Later revenue (M)

- **Creator payouts** for premium tool packs or followed routines, after profiles and Discover have
  traffic.
- **Lesson-pack and method-book partnerships.**
- **Schools and districts:** need FERPA and COPPA compliance, single sign-on, LMS integration, purchase
  orders and accessibility documentation.
- **Paid analysis jobs** if stem separation or chord detection ever run on a server
  ([media and recording](../sdk/sdk-media-and-recording.md), proposal 6).
- **No ads.**

## Policies still to write (M)

- **Minors:** many students are under 18; only parents or teachers should make purchases on teacher and
  school plans. Write the policy for student accounts, data and payments.
- **International tax and VAT** from the first international sale (Stripe Tax registrations).
