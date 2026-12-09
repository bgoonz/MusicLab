# Welcome email

Bryan's request of 9 December 2026: **a welcome email to people who create an account.** One short email,
once per new account, sent through Resend's free plan. Code: `apps/worker/src/welcome-email.ts` (Worker),
`apps/web/src/services/welcome-email.ts` (the app's request), migration `0016_welcome_email.sql`.

## How it works

1. A Google sign-in that **creates** an account (`isNewUser` in `firebase-auth.ts` `signIn`) makes the app
   call `POST /free/welcome` with the new ID token. Fire and forget: sign-in never waits on it or fails
   because of it.
2. The Worker sends only when all of these hold, otherwise it logs `welcome email skipped (<reason>)`:
   - **set up:** both secrets `RESEND_API_KEY` and `WELCOME_REPLY_TO` exist (`not_configured`);
   - **on:** staff haven't turned it off on admin Home (`turned_off`);
   - **a verified email** in the ID token (`no_verified_email`). Google accounts always have one;
     anonymous accounts are refused before this (`auth.ts`);
   - **a fresh sign-in:** the token's `auth_time` is under an hour old (`not_fresh`), so an old account
     can't ask for one later;
   - **once:** a row in D1 `welcome_emails` is claimed before sending, uid as the primary key, in one
     statement (`already`). A retry, a second device or a later sign-in finds the row. Resend also gets an
     `Idempotency-Key` of `welcome-<uid>`;
   - **today's limit:** fewer than `WELCOME_DAILY_MAX` (default 90, under Resend's free 100 a day) went out
     since 00:00 UTC (`daily_limit`). Over it, the account is marked skipped and never sent one later.
3. **A failed send** (Resend refuses it, network error, 10-second timeout) is recorded as `failed` with a
   short reason and **never retried**. The account works either way. No email address is stored or logged.

## The email

From `Practice Lab <welcome@practicelabmusic.com>` (override with the `WELCOME_FROM` var), reply-to
`WELCOME_REPLY_TO`. Subject "Welcome to Practice Lab". Plain-text and HTML parts: Hi + first name (from the
Google profile, only if it looks like a name), Library, Templates, Community, building a tool with AI and
its 2 free AI builds, Guides, "just reply to this email", the site address, and a footer saying it's a
one-time email with a link to the privacy policy. A `List-Unsubscribe` mailto header points at the reply-to
address. There are no further emails to unsubscribe from. If that ever changes (newsletters,
reminders), add a real unsubscribe link and consent first.

The text lives in `welcomeMessage()`. **If the free builds change** (`FREE_TIERS`), change "2 free AI
builds" there too.

## Admin

Admin › Home › **Welcome email**: sent (and today), failed, skipped over the daily limit, last sent, and a
**Turn off / Turn on** button (`POST /free/admin/welcome-email`, staff only, D1 `worker_settings`). The
Setup list shows whether the two secrets are set. Turning it off sends nothing to new accounts. Accounts
created while it's off never get one later.

## Why Resend (researched 9 December 2026)

| Option                                                            | Free limit                          | Arbitrary recipients free?                                                       | Notes                                                                                  |
| ----------------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Cloudflare Email Routing `send_email` (the admin alert's binding) | n/a                                 | **No**: only verified destination addresses                                      | Fine for the alert to Bryan, not for users                                             |
| Cloudflare Email Sending (Email Service, beta)                    | Free plan: verified addresses only  | **No**: needs Workers Paid ($5/month minimum, 3,000/month, then $0.35 per 1,000) | Would cost money                                                                       |
| **Resend** (chosen)                                               | 100 a day, 3,000 a month, 3 domains | Yes                                                                              | Free plan stops at the limit, no overage charge. Simple HTTPS API, works from a Worker |
| Brevo                                                             | 300 a day                           | Yes                                                                              | Free sends carry a "Sent with Brevo" badge                                             |
| Mailjet                                                           | 200 a day, 6,000 a month            | Yes                                                                              | Free sends carry Mailjet branding                                                      |
| Firebase "Trigger Email" extension                                | n/a                                 | Yes, through your own SMTP provider                                              | Needs the Blaze plan and still needs a provider like Resend                            |

Sources: Cloudflare's [Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/)
and [limits](https://developers.cloudflare.com/email-service/platform/limits/), the
[send_email docs](https://developers.cloudflare.com/email-routing/email-workers/send-email-workers/)
(error `E_RECIPIENT_PLAN_RESTRICTED` on the free plan), [Resend pricing](https://resend.com/pricing) and
[quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits).

Resend's free plan: at the daily or monthly limit the API answers 429 and the email isn't sent (it doesn't
queue or charge). Keep bounces under 4% and spam complaints under 0.08% or Resend pauses the account.

## Bryan's setup (once, ~20 minutes)

Until this is done the feature does nothing (the Worker logs `welcome email skipped (not_configured)`).

1. **Make a Resend account** at resend.com on the free plan. Don't add a card.
2. **Add the domain:** Resend › Domains › Add domain › `practicelabmusic.com`. Resend shows the DNS records.
   Use **Auto configure** with Cloudflare if offered, or add them by hand in Cloudflare › practicelabmusic.com
   › DNS. They're typically:
   - `MX send` → `feedback-smtp.<region>.amazonses.com`, priority 10;
   - `TXT send` → `v=spf1 include:amazonses.com ~all`;
   - `TXT resend._domainkey` → the DKIM key Resend shows;
   - `TXT _dmarc` → `v=DMARC1; p=none;`, only if there's no `_dmarc` record yet.
     Copy the exact values from Resend. Set each record to **DNS only** (grey cloud). They sit on the `send.`
     subdomain, so they don't clash with Email Routing's records for the alert email (A1). Wait for Resend to
     say **Verified** (minutes to a few hours).
3. **Make an API key:** Resend › API Keys › Create, permission **Sending access**, domain
   `practicelabmusic.com`.
4. **Choose the reply-to address** you'll read: your own address, or an `@practicelabmusic.com` one
   forwarded by Email Routing.
5. **In your own terminal**, paste each one when asked:
   ```bash
   cd apps/worker && npx wrangler secret put RESEND_API_KEY
   ```
   ```bash
   cd apps/worker && npx wrangler secret put WELCOME_REPLY_TO
   ```
   Secrets take effect at once. No redeploy is needed once the code is live.
6. **Optional:** a different sender name or address goes in `WELCOME_FROM` in `wrangler.toml` [vars], e.g.
   `"Bryan at Practice Lab <hello@practicelabmusic.com>"`. It must be on the verified domain.
7. **Test:** make a new Google account (or delete and remake a test one), sign in on the site, check the
   inbox, then check Admin › Home › Welcome email shows 1 sent.
