# Admin alerts (daily email)

**Enabled 9 December 2026.** The Worker email binding and verified destination are configured. The setup steps below are for restoring or recreating delivery.

Bryan's decision of 7 December 2026: **one email a day, only when something needs him.** The Worker's cron
(`[triggers] crons = ["0 13 * * *"]` in `apps/worker/wrangler.toml`, 13:00 UTC = 8 or 9 am New York) runs
`runDailyAlert` in `apps/worker/src/admin/alerts.ts`. On a quiet day nothing is sent.

## What it checks

| Check             | When it's in the email                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Refund requests   | Any open (an automatic refund failed; refund in Stripe, then **Mark refunded** under Admin › Money)   |
| Credit shortfalls | Any open                                                                                              |
| Card disputes     | Any open (answer in Stripe before its deadline)                                                       |
| Free AI budget    | 80 % used or more ($30 a month)                                                                       |
| OpenRouter        | Credit low or out (the smaller of the account balance and what's left of the paid key's $300)         |
| OpenRouter keys   | The paid or the free key is refused (deleted, disabled or mistyped), or the paid one couldn't be read |
| The check itself  | Payments or the free AI budget couldn't be read: the email says so, as silence means all is well      |
| Paid key expiry   | Exactly 60, 30, 14 and 7 days before 31 May 2027, then every day from that day                        |
| Reward feedback   | Added as an "Also" line when the email goes out anyway; never sends one on its own                    |

The same checks are on the admin Home's "Needs attention", which also has the sandbox and community reports.

**Community reports email at once** (App Review 1.2 and 4.7.1). After the app files a
report, it calls `POST /free/report-alert` (signed in only; `apps/worker/src/community/report-alert.ts`), which sends the tool's
link and the reason through the same binding and addresses, never anything about the reporter. At most 5 a day per
reporter and 30 a day in all (counted in `feedback_sends` with a `report:` sender). Without the binding it only logs.

## Turning the email on (once)

**Done 9 December 2026.** Kept for reference, for example to move it to another address (add and verify it, then `pnpm exec wrangler secret put ALERT_TO --name practice-lab-free`). Without the binding or the secrets the check only logs (`pnpm exec wrangler tail` shows "not sent").

1. Cloudflare dashboard › practicelabmusic.com › **Email › Email Routing**: enable it (it adds MX and SPF records;
   the domain sends no other mail, so nothing breaks).
2. Under **Destination addresses**, add the address the alert should go to and click the link Cloudflare emails.
3. In `apps/worker/wrangler.toml`, add the binding (no address in the repo):

   ```toml
   [[send_email]]
   name = "ALERT_EMAIL"
   ```

4. Set where it goes and comes from, as secrets so no address is committed:
   `pnpm exec wrangler secret put ALERT_TO` (the verified address) and
   `pnpm exec wrangler secret put ALERT_FROM` (any address at practicelabmusic.com, for example `alerts@…`).
5. Deploy the Worker (`node scripts/deploy.mjs worker`, with a rollback row).

To test without waiting a day: `pnpm exec wrangler dev --test-scheduled`, then open
`http://localhost:8787/__scheduled?cron=0+13+*+*+*`.
