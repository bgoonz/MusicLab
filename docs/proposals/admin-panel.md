# Admin panel: organization, usability and new features

Original proposal, written 6 December against `7b4bbcd`. The grouped panel shipped and later added Docs. The [7 December decisions](#decisions-7-december) record which proposals Bryan accepted. Code read:
`apps/web/src/admin/*`, the staff routes in `apps/worker/src/app.ts`, the D1 migrations, and the handoff's
Open tasks. The older list of admin ideas is [admin-and-operations.md](admin-and-operations.md); this doc
supersedes its "Admin page" section where they overlap.

**Effort:** S = a day or two, M = about a week, L = more. **💲 = Bryan decides** (touches money, refunds,
credentials or who has access). Another session is moving the tables to **AG Grid Community** right now
(`claude/ag-grid-tables-fe8e7a`, `apps/web/src/ui/DataGrid*`); every table idea below assumes that grid and
adds columns or actions to it, not a second table component.

## Ranked

| #   | Idea                                                                                                                                               | Why                                                                                                                                   | Effort | 💲                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------- |
| 1   | **Home with "Needs attention" and the numbers that matter**                                                                                        | One screen on a phone answers "is anything wrong, is anything waiting for me" instead of 14 sections                                  | M      |                                    |
| 2   | **Split the page into six groups with their own URLs; load only the open group**                                                                   | Today all 14 sections load at once (~20 Firestore counts, 200 community docs, 5 Worker calls) and a phone scrolls through all of them | S–M    |                                    |
| 3   | **Money page (read-only first):** purchases, open refund requests, credit shortfalls, grants, with Stripe links                                    | Replaces the `wrangler d1 execute` commands in [credits.md](../features/credits.md)                                                   | M      | 💲 for any button that moves money |
| 4   | **AI keys and limits card:** free AI $ of $15 this month, paid key $ left of $300 and days to 31 May 2027, OpenRouter balance, admin chat $ of $10 | The two limits Bryan must be reminded about, always in view; needs bug-hunt fix M first                                               | S      | 💲 thresholds                      |
| 5   | **Audit log** of every admin action (flags, announcement, admins, moderation, awards, refunds marked done)                                         | Nobody can see who changed what today; several sessions and admins act                                                                | S–M    |                                    |
| 6   | **Setup status:** which Worker secrets and outside settings are in place, as yes/no only                                                           | Turns handoff tasks 2–4 (TTL, management key, relay secrets) into a checklist the panel checks itself                                 | S      | 💲 for adding a secret             |
| 7   | **Account search and an account page:** credits and ledger, free builds used, moderation, feedback sent, tools                                     | Answering a support email means reading D1 by hand today                                                                              | M      | 💲 for "Grant credits"             |
| 8   | **Phone fixes:** sticky group menu, tables that scroll or turn into cards, no `window.prompt`, 44 px targets                                       | Bryan works mobile-first; several tables overflow at 375 px                                                                           | S      |                                    |
| 9   | **One admin list** instead of two (Firestore `admin/config` emails and the Worker's `STAFF_UIDS`)                                                  | A new admin sees half the page say "staff only"                                                                                       | M      | 💲 access                          |
| 10  | **Daily alerts by email** from a Worker cron (budget near cap, paid key low or expiring, refund waiting, shortfall, sandbox down)                  | Problems reach Bryan without opening the panel                                                                                        | M      | 💲 channel                         |
| 11  | **Live lessons card:** rooms and relay hours in 7 days, relay credit charged, relay configured or not                                              | Live lessons have no numbers anywhere                                                                                                 | S–M    |                                    |
| 12  | **Growth group:** today's Analytics plus Search (sitemap URL count, links to Search Console and Bing, IndexNow ping) and Advertising               | Collects the three places adoption is watched                                                                                         | M      | 💲 IndexNow key, any ad spend      |
| 13  | **Daily rolled-up stats and trend charts** (already proposed, AS phase C)                                                                          | Counts get dearer as data grows; trends beat totals                                                                                   | M      |                                    |
| 14  | **Disputes:** record Stripe `charge.dispute.*` webhooks and show them on Home                                                                      | A dispute has a deadline; today only Stripe's email tells Bryan                                                                       | M      | 💲                                 |

**Live since 7 December:** ideas 1, 2, 4 (then without the paid key's dollars), 5, 6, 8 and 3 read-only.

**On branch `claude/admin-decisions`** (7 December, not merged or deployed; Bryan reviews first), the
decisions below: bug-hunt fixes M and N (the paid key's remaining dollars now shown), **Mark refunded** plus
**Refund in Stripe** on open refund requests, card disputes on Money and Home, the Worker's staff list on the
Admins card, **Tell search engines** (IndexNow) under Growth, account search and the account page
(`/admin/people/<id>`), and the daily alert cron ([admin-alerts.md](../features/admin-alerts.md); the email
needs Bryan's one-time Email Routing setup). Preview with made-up data at `/dev/admin`.

Suggested order: 2 and 8 together (structure and phones), then 1 with 4 and 6 (the Home), then 5, then 3 and
7, then the rest.

## Decisions (7 December)

Bryan's answers on the decision page:

| Question                       | Answer                                                                                                                                                                                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paid key check (bug-hunt M, N) | Fix now; show what's left of the $300                                                                                                                                                                                                                      |
| Refunds from the panel         | **Mark refunded** plus a button to the payment in Stripe (refund there). A panel refund with a second sign-in factor was asked about: possible with Firebase multi-factor (needs Identity Platform), not needed while automatic refunds cover normal cases |
| Grant credits                  | No (keep the script and the feedback Award)                                                                                                                                                                                                                |
| One admin list                 | Keep both; show the staff list on the Admins card                                                                                                                                                                                                          |
| Alerts                         | Daily email, only when something's wrong; key expiry reminders at 60/30/14/7 days                                                                                                                                                                          |
| Warning thresholds             | Keep: 60/14 days, 80 %, $20                                                                                                                                                                                                                                |
| Disputes                       | Show on Home                                                                                                                                                                                                                                               |
| IndexNow                       | Yes, a "Tell search engines" button                                                                                                                                                                                                                        |
| GA4                            | Link out only                                                                                                                                                                                                                                              |
| Account search and page        | Build next, on a branch for review                                                                                                                                                                                                                         |
| `admin-panel` worktree         | Deleted                                                                                                                                                                                                                                                    |

## What's there today

One long page, `/admin` (`AdminPage.tsx`, 917 lines), web only (the app shows "web only"). Access is a
Firestore read of `admin/config`; Worker numbers need the account's uid in `STAFF_UIDS` as well.

| Section          | Shows                                                                    | Actions                                    | Problems                                                                                                          |
| ---------------- | ------------------------------------------------------------------------ | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Change log       | Commits by day, new since last visit                                     | Show all, show handoff notes               | First on the page, though it's the least urgent                                                                   |
| Admins           | Owner plus listed emails                                                 | Add, remove (confirm)                      | Doesn't cover `STAFF_UIDS`; no record of who added whom                                                           |
| Ask AI           | Chat over the repo docs                                                  | Ask, stop, new conversation                | Spends the paid key up to $10/month; spend not shown                                                              |
| Usage            | 14 count tiles, page help table                                          | none                                       | Every tile is its own Firestore count on every visit                                                              |
| Analytics        | 30-day visit sources, landings, practice funnel, AI builds, 14-day table | none                                       | 7-column table overflows a phone; no trend                                                                        |
| Accounts         | 20 at a time by last active; details row with counts and recent tools    | Load more                                  | No search; no credits, builds, moderation or feedback per account; no link from a report or reward to the account |
| Model comparison | Benchmark runs, play and score each tool                                 | Start (uses your own AI key), save, import | A developer tool among daily tasks                                                                                |
| Moderation       | Open reports, last 200 published tools, warned and banned list           | Dismiss, unpublish, warn, ban, lift        | Warn and ban use `window.prompt`; 200 tools in a plain list with three red buttons each; no search                |
| Announcement     | Current banner                                                           | Publish, remove                            | Fine; lives apart from the promotion banner, which is in Feedback rewards                                         |
| Feedback rewards | Promotion banner editor, feedback list with filters                      | Show/hide banner, award credits, not used  | Awarding is money (paid key); unread count only visible inside the section                                        |
| Flags            | Known flags with on/off                                                  | Toggle for everyone, add/remove by name    | Changes go live instantly with no record; console instructions for previewing                                     |
| Deployments      | Last deploy, free AI budget, OpenRouter credit, sandbox ping, five links | none                                       | The two money lines sit under "Deployments"; links repeat Services                                                |
| Advertising      | Hand-written Google Ads snapshot of 5 December                           | Links                                      | Snapshot looks live but isn't; no date warning when old                                                           |
| Services         | Every outside service with links, filter, ping                           | Filter                                     | Good reference; long on a phone                                                                                   |

Not in the panel at all: purchases, refunds (`refund_requests`), `credit_shortfalls`, ledger grants,
Stripe webhook health, the paid key's limit and expiry, relay usage, Search Console and Bing state, which
secrets are set, and any history of admin actions.

## Proposed structure

Six groups, each its own route (`/admin`, `/admin/people`, …) and its own lazy chunk, so opening the panel
loads only Home. On a phone the groups are a sticky segmented bar (or a select) under the title; on desktop
a left rail. Each group keeps the existing section cards, in this order:

1. **Home**: Needs attention, key numbers, recent admin actions (idea 1, 4, 5).
2. **People**: Account search and account page, Moderation (reports first, published tools as a grid),
   Admins.
3. **Money** 💲: AI keys and limits, purchases, refund requests, shortfalls, grants and awards, disputes.
   Feedback rewards' award list moves here or links here; its banner editor moves to Messages.
4. **Messages and switches**: Announcement and promotion banner side by side (one preview of what visitors
   see), Feature flags.
5. **Growth**: Analytics, Search and indexing, Advertising.
6. **System**: Setup status, Deployments, Services, Live lessons, Model comparison, Change log, Ask AI.

### Home, in detail

**Needs attention** (each line a link into its group; hidden when zero):
open reports · new reward feedback · open refund requests · unresolved credit shortfalls · disputes ·
free AI over 80 % of $15 · paid key under $50 left or under 60 days to 31 May 2027 · OpenRouter balance
low · sandbox or Worker not answering · a secret from the setup list missing · Advertising snapshot
older than 7 days.

**Key numbers** (one row of tiles, each with the change from last week once rollups exist): active
accounts 7 days, practiced 7 days, new accounts 7 days, AI builds 7 days and failure rate, revenue 30 days,
credit outstanding (bought, not spent).

**Recent admin actions**: the last 10 audit log entries.

One staff-only Worker route (`GET /free/admin/overview`) returns the D1 counts (refunds, shortfalls,
reward feedback, purchases, relay holds, budget, admin chat spend) in one call, and the Firestore counts
come from the existing `getCountFromServer` calls, cached for a few minutes in `sessionStorage`.

## Usability fixes (all S)

- Open on Home, not the change log; move Change log and Ask AI to System.
- Replace the warn/ban `window.prompt` with the shared `ConfirmDialog` plus a note field (it already exists).
- Tables: wrap every table in a scroll container now; when AG Grid lands, use its row grouping/auto-height
  or a card layout under 600 px rather than seven narrow columns.
- Counts show "…" for each tile separately; on a phone that is 14 spinners. Show one loading state per
  group and cache results for the session.
- Show the free-AI budget and OpenRouter credit under a "Money" heading, not "Deployment health".
- Advertising: show "Snapshot is N days old" in warning style after 7 days.
- Flags: show who last changed each flag and when (from the audit log); ask to confirm turning a flag
  on for everyone.
- Link everything that names an account (reports, warned publishers, reward feedback) to its account page.
- Put the unread count of each group in the group bar (Moderation 2, Money 1).
- Keep the panel web-only; the app's tab bar has no Admin and the mobile app plan has no admin
  ([mobile app scope](../plans/capacitor-app.md)).

## New features, in more detail

**3. Money page.** Read from D1 through new staff-only Worker routes: `stripe_checkouts` (date, account,
pack, amount, status), `refund_requests` (open first) with a **Mark refunded** button that does only what
the documented `UPDATE … SET status = 'done'` does, `credit_shortfalls` with **Mark resolved**, and ledger
`grant` entries. Each payment links to its Stripe dashboard page by payment intent id. 💲 Bryan decides
whether the panel may ever start a refund itself; the safe default is that refunds stay in Stripe and the
panel only records that they were done. Bug-hunt items A and B (touch refunds) should be settled first.

**4. AI keys and limits.** Free AI: spent and reserved of `MONTHLY_CAP_USD` ($15), resets on. Paid key
(`OPENROUTER_PAID_KEY`): remaining of the $300 total and a countdown to 31 May 2027 that turns amber at 60
days and red at 14. The Worker can read this from OpenRouter's `/key` endpoint with the key it already
holds, but only after bug-hunt fix **M** (it skips `/key` when the management key is set) and **N**.
OpenRouter account balance needs `OPENROUTER_MANAGEMENT_KEY` (open task 3). 💲 Bryan sets the warning
thresholds.

**5. Audit log.** A Firestore `adminLog` collection (admins write, nobody edits or deletes, enforced in
`firestore.rules`) for the Firestore-side actions, and a D1 `admin_actions` table for Worker-side ones
(awards, refunds marked done). Each entry: who, what, target, before/after for flags and banners, time.
Shown on Home and filterable in System.

**6. Setup status.** A staff-only Worker route that returns booleans only, never values: management key
set, paid key set, relay `TURN_KEY_ID`/`TURN_KEY_API_TOKEN` set, Stripe keys and webhook secret set,
billing live, last Stripe webhook received at. Client-side checks: deploy meta, sandbox ping. Items the
panel can't check (Firestore TTL policy, OpenRouter auto top-up, Bing/IndexNow) stay as a checklist with a
"checked on" date Bryan ticks. 💲 Adding or changing any secret stays outside the panel.

**7. Account search and page.** Profiles hold only name and dates (no email), so search is by name prefix
or uid. The account page joins Firestore (counts, tools, moderation) with a staff Worker route for D1
(credit balance and history, free builds used, purchases, reward feedback). Actions: warn, ban, lift
(existing), and 💲 **Grant credits** with a required note (today `scripts/grant-credits.mjs`), which
spends the paid key. Never show prompts, lesson text or tool code beyond titles.

**9. One admin list.** Options for Bryan 💲: (a) the Worker reads `admin/config` from Firestore and
treats those accounts as staff; (b) keep `STAFF_UIDS` for money actions only, and show its members
read-only on the Admins card so the difference is visible; (c) Firebase custom claims set by a script.
(b) is the cheapest and keeps money behind the Worker secret.

**10. Alerts.** A Cloudflare cron trigger (none in `wrangler.toml` today) runs once a day and sends one email
if anything on Home's Needs attention list is set, plus reminders at 60, 30, 14 and 7 days before
31 May 2027. 💲 Which address and which service (the Worker sends no email today; feedback mail goes
through Formspree from the browser).

**11. Live lessons.** From `credit_holds` for relay purchases and Firestore `liveLessons`: rooms in 7 days,
relay hours sold, relay credit charged, and whether the relay is set up (today it isn't: open task 4).

**12. Growth.** Search: URL count from the deployed `sitemap.xml`, links to Search Console and Bing
property pages, and an IndexNow submit button 💲 (needs a key file). GA4: link out; the Data API needs a
service account credential 💲, so leave it as a link for now. Advertising: keep the snapshot, add its age.

## Not proposed

- Pausing ads, changing Stripe settings or buying OpenRouter credit from the panel: money actions that
  belong in each service's own dashboard (and [credits.md](../features/credits.md) already decided against
  the Worker buying OpenRouter credit).
- Admin in the mobile app.
- Showing any user's email, prompts, lesson text or recordings.
