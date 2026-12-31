# Admin, analytics and operations

Proposals for running the service: the owner's admin page, product analytics, outside services,
deploys and costs. Shipped so far: `/admin` with inventory counts, daily usage counters, a read-only
user browser, moderation (warnings, bans, unpublish), an announcement banner, feature flags, the
free-AI budget line, model comparisons, deployment health, the Services list, and a staff-only Page help
usage table (deployed in `a2f6250`; unverified in a browser).

Sources: [admin and settings](../../archive/ideation/admin-and-settings.md) (AS), [roadmap](../../archive/records/roadmap.md) (R),
the retired session handoff (H), [competition and monetization](../../plans/reaching-musicians/competition-and-monetization.md) (M).
Status: **Open** unless marked.

## Admin page

- **Admin roles, audit log and fresh sign-in for sensitive actions** (R21): separate roles (owner,
  moderator), log every admin action, and ask for a fresh sign-in before bans and takedowns.
- **Daily rolled-up stats** (AS phase C, R11): a scheduled job writes daily snapshots, so charts don't
  scan collections. Revisit when aggregate reads get expensive.
- **Usage alerts** (AS): email when Firestore reads near the plan limit or AI spending runs fast.
- **Richer retention and community reporting** (R11): weekly active practitioners, repeat practice in
  7 and 30 days, community opens, remixes, reports by category.
- **OpenRouter balance on the admin page** (H, open task 3): needs the `OPENROUTER_MANAGEMENT_KEY` secret.

## Metrics to watch (M)

Activation (first tool built and played), share of users with a routine, retention in weeks 1 and 4,
upgrade prompt → checkout → paid, allowance use by plan, generation cost as a share of revenue,
refunds and failed-build complaints, and teacher → active students. Add a "would you pay for this?"
question to the feedback flow. Never record prompts, lesson text or keys in analytics.

## Operations (H)

- **OpenRouter safeguards:** confirm auto top-up is on and create the management key. (Paid AI moved to
  its own key on 2 December, so the free key's monthly limit no longer blocks it; renew the paid key
  before 31 May 2027.)
- **Benchmark the new models** with `npm run bench` (spends money; ask first).
- **Leftover "… 2.tsx" and "… 3.css" copies** and temporary scripts from the UI redesign: **removed from the
  repository** in `7f6ab35` (3 December).
