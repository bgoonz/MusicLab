# Spend

The one list of anything that can charge the owners or maintainers. Caps and product rules stay in the
runbooks linked from each row. Live balances stay on the dashboards; `/health-check` reads them when Bryan
asks. Spending still needs Bryan's OK each time ([rules](rules.md#secrets-money-and-live-data)).

**Keep this file current.** A new paid service, a raised cap, a plan that can bill, or a new command that
spends money belongs here in the same commit as the change. Thresholds for OK / Look / Problem stay in
[health-check.md](features/health-check.md). No secrets, keys, card numbers or account emails.

Inventoried 19 December 2026 from the live Worker config, the feature runbooks and the admin Services list. Checked
against the Worker config again on 29 December 2026.

## How money leaves

| Kind | What it means here |
|---|---|
| Usage | A person using the live product, or a session running a paid command, draws a metered bill. |
| Recurring | A subscription or renewal that charges whether or not anyone visits. |
| Fee or refund | A sale, refund, dispute or tax filing moves money even when the product itself is prepaid. |
| Cliff | Free today. Crossing a quota, turning a plan on, or adding a card starts a bill. |
| Paused | Configured and able to spend the moment someone turns it back on. |

## Usage that can bill now

| Source | Who pays | Cap or brake | At the cap | Watch | Detail |
|---|---|---|---|---|---|
| Free AI (OpenRouter key "MusicLab") | Owners | Worker: **$30** for December (`LAUNCH_CAP_USD`, through 31 Dec), then **$30 a month** (`MONTHLY_CAP_USD`); Bryan, 20 December, $15 until that Worker deploy. OpenRouter key limit **$35/month**. Shared by every free account. Includes free builds, assists, Auto picks, and the publish-time check. | New free requests refused until the pool refills. Paid AI is a different key. | Admin › AI keys and limits; daily alert at 80 %. | [credits](features/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026) |
| Paid AI (OpenRouter key "MusicLabPaidAutoTopUp") | Buyers prepay credit packs; owners fund the OpenRouter balance | Key: **$300 total**, expires **31 May 2027**. Account auto top-up charges a saved card. Worker warns below **$20** (`UPSTREAM_LOW_USD`) and pauses paid AI at **$5** (`UPSTREAM_STOP_USD`). | Paid AI stops for paying customers. | Same admin card; OpenRouter Credits and Keys. | [credits](features/credits.md) |
| Admin chat | Owners, on the paid key | **$10 a month** (`ADMIN_CHAT_MONTHLY_USD`) | Chat refuses until next month. | Worker / admin | [wrangler.toml](../apps/worker/wrangler.toml) |
| Failed or cancelled paid builds | Owners (the paid key still ran) | Buyer is not charged. After **3** uncharged paid requests in a UTC day, that account is refused until midnight UTC (`PAID_UNCHARGED_DAILY_LIMIT`). | Further paid runs from that account wait. | D1 `credit_holds` | [credits](features/credits.md#safeguards-security-audit-1-december) |
| Feedback rewards and staff grants | Owners, when the granted credit is spent on paid AI | Award is 1–2500 credits (default 500). Granted credit is not refundable. | Draws the paid key like any other credit spend. | Admin › Feedback rewards | [credits](features/credits.md#feedback-rewards-6-december-2026) |
| Song separation (Modal, `practice-lab-stems`) | Owners: free for everyone, no credits (since 21 Dec 2026) | Modal Starter **$30 credit/month**; account spend limit **$20/month**. **2 songs a day** signed out, **10** per account, **50 a day for everyone** (`STEMS_ALL_DAILY`, about $30 a month at most). About **½–3 cents** of GPU a song. | Separating stops for everyone until midnight UTC; at the $20 limit, until the next month ([A33](human-tasks.md#a33)). | `modal billing report`; Modal Usage & Billing | [Song Studio stems](features/song-studio.md#stems-live-17-december-2026) |
| Notes by MuScriptor in Song Studio (Modal, `practice-lab-notes`) | Owners: free for everyone | **2,000 songs in 30 days** (`NOTES_MONTHLY_MAX`) and **200 a day** for everyone, **15** per account or signed-out browser and **30** per network signed out. About **1 cent** of GPU a song, so about $20 a month at the most, from the same Modal credit and $20 limit as separation. | The song is written the usual way, on the device. `NOTES_MONTHLY_MAX = "0"` switches it off. | Same Modal dashboard | [Song Studio notes](features/song-studio.md#notes-by-muscriptor-the-instruments-named-live-20-december-2026) |
| Live-lesson TURN relay (Cloudflare Realtime) | Musician pays **$1 of credit per hour**; Cloudflare bills the owners past the free tier | **1,000 GB/month free**, then **$0.05/GB**. Account **4 hours/day**; everyone together **100 hours/day** (`TURN_SERVICE_DAILY_HOURS`). Direct calls are free. | Further relay purchases refused for the day. | Cloudflare Realtime. Secrets may still be unset ([D1](human-tasks.md)). | [credits](features/credits.md), [live lessons](features/live-lessons.md) |
| Page help ("?" chat) | Musician's credits | Hold **$0.0715** of model cost; **60 questions/account/day** | Further questions refused that day. | Paid key | [wrangler.toml](../apps/worker/wrangler.toml) |
| Drawn pictures of new tools (`/free/picture`) | A tool built with credits: the person's credits, on the paid key. Free AI and own-key builds: owners, on the free key "MusicLab" | Owners' share **$4 a month** (`PICTURES_MONTHLY_USD`, Bryan 19 December 2026, kept 29 December); with `MONTHLY_CAP_USD` $30 that is $34 of that key's $35. About **$0.06** a picture ($0.055 for the drawing, the rest is an estimate for the two text calls); **5 an account a day**, 60 for staff, 20 paid with credits. | Cards keep their category's drawing. | D1 `picture_uses` (owners), `credit_holds` ids `picture:` (credits); OpenRouter Activity | [tool pictures](features/tool-pictures.md) |
| Admin › Draw missing pictures | Owners, same key and cap | One press draws every Community tool without a drawing; the button shows the count and the cost. | Stops when the cap or the day's limit is reached. | Same | [tool pictures](features/tool-pictures.md) |
| Local `npm run dev` AI | Owners, on the free key in `.env` | Same OpenRouter free key. Sessions do not open `.env`. | Same as free AI. | OpenRouter Activity | [AI generation](code-architecture/08-ai-generation.md) |
| `npm run bench` | Owners, real OpenRouter money on the **paid** key | Needs `OPENROUTER_PAID_KEY` in `.env`. Bryan's OK each run. | The bench spends until it finishes or is stopped. | OpenRouter Activity | [rules](rules.md#secrets-money-and-live-data) |
| Sunburst UI test | Owners, OpenRouter image model | About **$0.05** a high-quality redraw. Uses `OPENROUTER_API_KEY`. | One image per run; the skill says not to retry in a loop. | OpenRouter Activity | [sunburst skill](../.claude/skills/sunburst-ui-test/SKILL.md) |

Bring-your-own OpenRouter key: the musician pays OpenRouter directly. Those calls do not use Practice Lab's keys.

## Recurring charges

| Source | Amount in the repo | Notes |
|---|---|---|
| Apple Developer Program | **$99/year** | Needed to ship the iPhone app. Individual account. [Capacitor plan](plans/capacitor-app.md) |
| Domain `practicelabmusic.com` | Renewal amount is not in this repo | DNS is on Cloudflare. Check the registrar account for the date and price. |
| Google Play Console | **$25 once**, only if Android ships | Not opened yet. [human-tasks F6](human-tasks.md) |
| Coding sessions (Claude, Cursor, Codex and the rest) | Whatever each account's plan and usage cost | Outside the product. Several sessions run at once; `/health-check` does not track these. |

## Fees, refunds and tax

Credit packs are prepaid AI plus 40 %. Stripe's card fee (2.9 % + $0.30) comes out of that markup. Stripe Tax is on; the listed pack price is the total charged. Unused purchased credit is refunded on request and when an account is deleted. A dispute after the credit was spent is the remaining paid-AI exposure (`credit_shortfalls`).

| Item | What it costs the owners | Detail |
|---|---|---|
| Stripe fees and Stripe Tax invoices | Card fee, plus Stripe's fee for one-time paid invoices | [credits](features/credits.md#decided-1-december-2026) |
| Refunds | Cash back to the card for unused purchased credit | Same runbook; Admin › Money |
| Disputes | Chargeback plus any credit already spent | Daily alert; answer in Stripe before the deadline |
| NJ ST-50 | Filing every quarter, including $0 quarters. First due **20 January 2027** ([B1](human-tasks.md#b1)). Stripe collects tax and does not file it. | [human-tasks](human-tasks.md#b1) |

## Free today, bills if the plan or quota changes

These are on free plans. A quota hit currently **stops the feature**. Moving to a paid plan, or linking a billing account, is what starts a charge. That move needs Bryan's OK.

| Source | Free brake | What would start a bill |
|---|---|---|
| Firebase / Google Cloud (`practice-lab-dev-9d0aa3`) | Spark: Firestore 50,000 reads, 20,000 writes, 20,000 deletes a day. Hosting and Auth on the same free plan. Health check treats **any** Google Cloud charge as a Look. | Blaze pay-as-you-go ([D6](human-tasks.md): Admin has shown Firestore "Quota exceeded"). Budget alerts if that happens. |
| Firebase App Check (reCAPTCHA Enterprise) | Used on checkout, paid AI and stems tickets. | Assessments past Google's free quota, once the Cloud project can bill. |
| Cloudflare Workers, Pages, D1, Web Analytics, Email Routing | Workers free plan: health check looks at 70,000–90,000 requests/day against 100,000. D1 storage watched at 70 %. Email Routing to a verified address is free. | Workers Paid, or Email Sending to arbitrary recipients (**$5/month** minimum). Welcome mail uses Resend so this stays off. |
| Cloudflare Durable Objects (builds that outlive their page, `BACKGROUND_BUILDS`, off) | Workers free plan: 13,000 GB-seconds and 100,000 requests a day, about 430 builds of 4 minutes. Over it, builds run the old way until midnight UTC. | Workers Paid (**$5/month**), which includes about 13,000 such builds a month. |
| Resend welcome email | **100/day**, 3,000/month, hard stop, no overage. Worker sends at most **90/day** (`WELCOME_DAILY_MAX`). Do not add a card. | A paid Resend plan. |
| Formspree contact and reward-feedback mail | Plan's monthly submission limit; over it the form disables. | A paid Formspree plan. |
| GitHub (public repo `bgoonz/MusicLab`) | Actions on the public repo cost nothing. Feedback issues use a token, not a paid API. | Making the repo private, or a paid GitHub plan. |
| Google Analytics, Search Console, Bing, IndexNow, Cloudflare Web Analytics | No product charge at current use. | A paid analytics add-on, if one is ever turned on. |
| Firebase Storage | Not set up. Scores, recordings and `lab.memory` files stay on the device. | Turning Storage on, which also wants Blaze. |
| Second (dev) environment | Plan only. Would add a capped OpenRouter key (suggested $5). | Building [dev-environment](plans/dev-environment.md). |

YouTube, TikTok, Facebook and Instagram embeds have no API key and no Practice Lab bill.

## Paused, still able to spend

| Source | State on 19 December 2026 | Restart |
|---|---|---|
| Google Ads, customer `541-016-8637` | Bryan paused the Search campaign on 10 December. Last recorded cost **$2.33** (7 December). Campaign budget was **$50 total**, 5–30 December, not $50/day. The $50 does not cap the Ads account. | Bryan's decision. [google-ads](features/google-ads.md), [A5](human-tasks.md#a5). Health check: any Enabled campaign spending without that decision is a Problem. |
| Reddit Ads, account `k4qec00ld4x1` | Nothing running. No spend approved. | Bryan's OK. Health check full: anything spending is a Problem. |

## Dated watches

| When | What |
|---|---|
| **31 December 2026** | Free AI launch period ends; the cap becomes $30 each UTC month ([G9](human-tasks.md#g9)). |
| **20 January 2027** | First NJ ST-50 ([B1](human-tasks.md#b1)). |
| **~1 April 2027** | Paid-key expiry alerts start ([A2](human-tasks.md#a2)). |
| **31 May 2027** | Paid OpenRouter key expires, or sooner if the $300 is gone. |
| If separating stops before the month ends | Raise Modal's $20 limit ([A33](human-tasks.md#a33)) or separating stops for everyone. |
| Apple Developer | Yearly renewal; date lives in the Apple account, not in this repo. |

## Dashboards

`/health-check` opens these when Bryan asks. Daily admin alerts cover refunds, disputes, shortfalls, free AI at 80 %, OpenRouter credit, and paid-key expiry.

| Spend | Where to look |
|---|---|
| Free and paid AI, OpenRouter balance | [Admin](https://practicelabmusic.com/admin), [OpenRouter credits](https://openrouter.ai/settings/credits), [keys](https://openrouter.ai/settings/keys) |
| Stripe | [Dashboard](https://dashboard.stripe.com/) |
| Modal | Usage & Billing on modal.com; `modal billing report --for today --show-resources` |
| Google Cloud / Firebase | [Billing](https://console.cloud.google.com/billing?project=practice-lab-dev-9d0aa3), [Firestore usage](https://console.firebase.google.com/project/practice-lab-dev-9d0aa3/firestore/databases/-default-/usage) |
| Cloudflare | Worker, Pages, D1, Realtime in the Cloudflare dashboard |
| Ads | [Google Ads](https://ads.google.com/aw/campaigns?ocid=667684736), [Reddit Ads](https://ads.reddit.com/account/k4qec00ld4x1/dashboard?context_business_id=7c8a9d42-e4a4-4dbe-9a4f-db95a4361544) |
| Mail and forms | Resend, Formspree |
| Stores | [App Store Connect](https://appstoreconnect.apple.com/apps) |

Admin › Services lists the same outside systems with dashboard links (`apps/web/src/admin/system/services.ts`).

## Adding a spend source

1. Put a row in the right table above, with the cap, who pays, and the dashboard.
2. Name the secret in [integrated services](code-architecture/13-integrated-services.md). If a person must click a dashboard, add a [human-tasks](human-tasks.md) item.
3. If `/health-check` should watch it, add a row in [health-check.md](features/health-check.md).
4. Do not raise a cap, turn on a paid plan, run `npm run bench`, or restart ads without Bryan's OK.

## Changes

| Date | What |
|---|---|
| 31 December 2026 | Added Durable Objects for builds that outlive their page: free plan, switched off. |
| 29 December 2026 | Added the MuScriptor notes service. Removed the build pilot and the stems benchmark: Bryan said no to both on 20 December. |
| 19 December 2026 | First inventory. |
