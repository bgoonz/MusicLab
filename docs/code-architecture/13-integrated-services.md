# 13. Integrated services

Every outside system this code talks to: what it does, which file owns the integration, how it is
configured, and what happens when it is missing.

`apps/web/src/admin/services.ts` is the live, in-app version of this list (the admin dashboard's
**Services and tools** section, with dashboard links and a "configured" flag per service). Keep
the two in step.

## The map

```
                    browser (practicelabmusic.com, Firebase Hosting)
                      │
    ┌─────────────────┼──────────────────┬───────────────┬──────────────────┐
    │                 │                  │               │                  │
 Firebase          sandbox            Worker          openrouter.ai      Formspree
 Auth · Firestore  (CF Pages)         (CF Workers)    (own key only)     (email copy)
 App Check · GA      │                   │
                     │                   ├── D1 (free AI, credits, payments)
         youtube/tiktok/                 ├── OpenRouter (free + paid keys)
         facebook/instagram              ├── Stripe (Checkout + webhook)
         embeds, per-page CSP            ├── GitHub Issues (feedback)
                                         └── Cloudflare Realtime (TURN relay)
```

## Firebase

One Google Cloud project (`deploy.json.firebaseProject`), five products.

| Product             | Used for                                          | Owned by                                           | Without it                                                             |
| ------------------- | ------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| **Hosting**         | Serves the app and its pre-rendered public pages  | `firebase.json`, `scripts/deploy.mjs app`          | — (it _is_ the site)                                                   |
| **Authentication**  | Google sign-in                                    | `services/auth.ts`, `services/firebase.ts`         | `LocalAuthService`: everyone is a local guest                          |
| **Cloud Firestore** | Accounts' data, community, live lessons, counters | `services/firestore.ts` + `firestore.rules`        | Guest IndexedDB only                                                   |
| **App Check**       | Proves Worker requests come from the real app     | `services/app-check.ts`, `apps/worker/src/auth.ts` | No header sent; the Worker requires one only when `APP_CHECK = "true"` |
| **Analytics (GA4)** | Traffic reporting on the live site                | `services/firebase.ts#startGoogleAnalytics`        | Nothing loads                                                          |

**Configuration.** The web config comes from `apps/web/.env.local` as `VITE_FIREBASE_*` (never
committed, never opened by a session). It is not a secret — access is controlled by Auth and the
rules — but it is the switch: `firebaseConfig()` returns `null` unless `API_KEY`, `PROJECT_ID` and
`APP_ID` are all present, and then the whole app runs locally. That is how the e2e suite runs.

**Loading.** Firebase is deliberately split so a first visit pays for almost none of it:

- `initializeApp` + `initializeAuth` only, in the entry chunk (no popup resolver — see
  [chapter 12](12-authentication-and-authorization.md#sign-in-is-a-popup-and-the-popup-is-set-up-lazily));
- Firestore (~142 KiB Brotli) is its own chunk behind `loadDb()`, loaded by a signed-in account
  before the first render and by guests only when a feature needs it;
- App Check (reCAPTCHA Enterprise, ~700 KiB) starts inside `appCheckHeaders()`, on demand;
- GA4 starts in `afterStartup`, with `allow_google_signals: false` and
  `allow_ad_personalization_signals: false`, and only on the deployed site.

Firestore is initialised with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`
(offline reads, writes shared across tabs) and `ignoreUndefinedProperties: true`.

**Emulators.** `VITE_FIREBASE_EMULATORS=<host>` plus a page served from `localhost`/`127.0.0.1`
points Auth (`:9099`) and Firestore (`:8080`) at the emulator suite and exposes
`window.__testSignIn(email)`. `firebase.emulators.json` configures it; `tests/live/` uses it so
two browsers can share a database without real Google accounts.

## Cloudflare Pages — the sandbox

Project `practice-lab-sandbox`, serving `run.html`, the four player pages, the SDK bundles and the
committed MP3 sample library.

It exists for one reason: **a different registrable site from the app**, so browsers give tool
code its own OS process and a `null` origin. `apps/sandbox/headers.mjs` is the single source of
the CSP and other headers; `server.mjs` applies them locally and `scripts/build-prod.mjs` turns
them into a Cloudflare `_headers` file. Never hand-write those. Details in
[chapter 4](04-sandbox-and-protocol.md).

## Cloudflare Workers — the API

Worker `practice-lab-free`, entry `apps/worker/src/index.ts`. It fronts five outside systems and
one database, and is the only place the app's own money is spent.

| Route group                                      | Does                                               | Talks to                    |
| ------------------------------------------------ | -------------------------------------------------- | --------------------------- |
| `/free/offer` · `status` · `budget` · `upstream` | What the allowance is and how much is left         | D1, OpenRouter              |
| `/free/generate` · `lesson` · `plan`             | Streamed AI, free or paid                          | OpenRouter, D1              |
| `/free/help` · `help/stats`                      | Page-help chat (credits only) and its staff totals | OpenRouter, D1              |
| `/free/admin/chat`                               | Staff chat about the site, from a docs bundle      | OpenRouter (paid key), D1   |
| `/free/moderate`                                 | The publish-time check                             | OpenRouter (low-cost model) |
| `/free/credits` · `checkout` · `credits/refund`  | Balance, ledger, buying and refunds                | Stripe, D1                  |
| `/stripe/webhook`                                | Verified payment events                            | Stripe, D1                  |
| `/free/turn`                                     | An hour of relay for a live lesson                 | Cloudflare Realtime, D1     |
| `/free/practice/{start,finish,verify}`           | Signed completion codes                            | — (HMAC only)               |
| `/feedback`                                      | A message becomes a GitHub issue                   | GitHub, D1                  |

`index.ts` builds the dependency object and **leaves a capability out entirely when its secret is
missing** — no Stripe secrets ⇒ no `stripe`, so `purchasesAreOpen()` is false and checkout answers
"Buying credits isn't open yet"; no `TURN_KEY_ID` ⇒ no `turn`, so `/free/turn` is a 404 and calls
stay direct-only; no `OPENROUTER_PAID_KEY` ⇒ no `adminChat`. There is no half-configured state.

## Cloudflare D1 — the Worker's database

Database `practice-lab-free`, bound as `DB`, migrations in `apps/worker/migrations/` (0001–0011,
applied through `0011_turn_requests.sql`). `scripts/deploy.mjs worker` applies migrations
**before** deploying the code.

| Area     | Tables                                                                    | Added by                                                                               |
| -------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Free AI  | `free_users`, `free_budget`, `free_runs`                                  | 0001, 0002 (assists), 0003 (`model`, `output_hash`, `failures`), 0010 (`settle_token`) |
| Feedback | `feedback_sends`                                                          | 0004                                                                                   |
| Credits  | `credit_accounts`, `credit_entries`, `credit_holds`                       | 0005, 0007 (`CHECK` constraints), 0009 (`upstream_micro`)                              |
| Refunds  | `refund_requests`                                                         | 0006                                                                                   |
| Payments | `stripe_checkouts`, `stripe_events`, `payment_locks`, `credit_shortfalls` | 0008                                                                                   |
| Relay    | `turn_requests`                                                           | 0011                                                                                   |

Money is stored in **micro-dollars** (integers), never floats. `D1Database` in `store.ts` is a
four-method interface, which is why the Worker's tests run the real SQL on `node:sqlite` instead
of Miniflare. The concurrency rules that live on top of these tables are in
[chapter 12](12-authentication-and-authorization.md#the-anti-abuse-checks-are-writes-not-reads).

## OpenRouter

Every AI request in the product, from three places with three payers
([chapter 8](08-ai-generation.md)). `packages/generator/src/openrouter.ts` is the only client, and
it uses nothing but `fetch` and web streams, so it runs unchanged in the browser, in Node and on
Workers.

| Key                         | Where                             | Pays for                                             | Bounded by                                                                                                           |
| --------------------------- | --------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| The musician's own          | `localStorage`, AES-GCM encrypted | Their own builds                                     | Their OpenRouter account                                                                                             |
| `OPENROUTER_API_KEY`        | Wrangler secret                   | Free AI (signed-in accounts only), the publish check | `LAUNCH_CAP_USD` / `MONTHLY_CAP_USD` in `free_budget`, kept below the key's own monthly limit                        |
| `OPENROUTER_PAID_KEY`       | Wrangler secret                   | Credit-paid requests, page help, the admin chat      | A hold per request (`PAID_HOLD_USD`), `PAID_MODELS`, `PAID_MAX_TOKENS`; the admin chat also `ADMIN_CHAT_MONTHLY_USD` |
| `OPENROUTER_MANAGEMENT_KEY` | Wrangler secret (optional)        | Nothing — it only _reads_ the account's credit       | —                                                                                                                    |

`upstream.ts` reads how much credit is left (the management key's `/credits`, else the key's own
`limit_remaining`), caches it 60 s, and maps it to `ok` / `low` / `out` against `UPSTREAM_LOW_USD`
and `UPSTREAM_STOP_USD`. At `out`, paid requests stop _before_ OpenRouter refuses. A request that
OpenRouter does refuse for money reasons (402 or 403) answers `code: "paid_limit"` and costs the
musician nothing.

The system prompt is identical for every request and is sent with
`cache_control: { type: "ephemeral", ttl: "1h" }`, so **nothing request-specific may go in it** —
that would break caching for everyone. Reasoning is requested as `{ effort, exclude: true }`.

## Stripe

Selling credit packs. `apps/worker/src/stripe.ts` implements only what is needed, with `fetch` and
WebCrypto — no SDK.

- **Checkout.** `createCheckoutSession` posts form-encoded `line_items` with the pack's price as
  the **total** (`tax_behavior: "inclusive"`, marked by the `pack_price_is_total` metadata flag so
  older sessions still reconcile at their pre-tax price). With `STRIPE_TAX = "true"` it enables
  `automatic_tax`, requires a billing address, uses tax code `txcd_10000000`, and turns on invoice
  creation so the PDF itemises the tax. `uid`, `pack` and `credit_micro` ride along in both the
  session's and the payment intent's metadata.
- **Webhook.** `POST /stripe/webhook`, signature-verified, handles
  `checkout.session.{completed,async_payment_succeeded}`, `charge.refunded`,
  `charge.dispute.created` and `charge.dispute.closed`. **Credit is only ever added by a verified
  webhook**, never by the browser coming back from Checkout.
- **Refunds.** Automatic and unapproved: unused purchased credit goes back to the cards that paid,
  newest purchase first, tax included. The credit comes off the balance _first_ so it can't be
  spent mid-refund, and is restored if Stripe refuses. Anything that can't be refunded
  automatically becomes a `refund_requests` row for a person.
- **API version.** The account is on **2020-08-27**. Charges are read with
  `GET /v1/charges?payment_intent=…` rather than a payment intent's `latest_charge`, which only
  exists from 2022-11-15 on.

Secrets: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Settings: `BILLING_LIVE`, `STRIPE_TAX`,
`CREDIT_PACKS` (`id:priceCents:creditMicro`). See [credits.md](../features/credits.md).

## Cloudflare Realtime — the TURN relay

Live lessons are peer to peer; the relay is only for networks that block that, and it is the one
part of a lesson that costs money. `POST /free/turn` sells **one hour at a time** from credits,
then calls `https://rtc.live.cloudflare.com/v1/turn/keys/{keyId}/credentials/generate`.

Four guards, all inside `ledger.holdRelay`'s single statement: the account's daily hours
(`TURN_DAILY_HOURS`), everyone's daily hours (`TURN_SERVICE_DAILY_HOURS`, so one bug can't run up
the bill), an optional `requestId` idempotency key, and the credit itself. Cloudflare's answer is
validated by `validIceServers` (1–10 servers, `stun:`/`turn:`/`turns:` URLs, credentials wherever
there's a TURN URL, at least one relay) **before** anything is charged; a failure settles the hold
at zero. Secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` are not set yet, so this is currently a
404 and calls stay direct-only.

## GitHub

`apps/worker/src/feedback.ts` turns a feedback message into an issue labelled `feedback` in
`FEEDBACK_REPO` (`bgoonz/MusicLab`), with a fine-grained `GITHUB_TOKEN` (Issues read/write, one
repo). It includes **nothing about the sender**, breaks `@mentions` with a zero-width space so a
message can't notify GitHub users, and rate-limits by a truncated SHA-256 of the IP (5/hour and
20/day per sender, 100/day overall) in one atomic statement. The email copy is Formspree's job;
the Worker only files the issue.

## Formspree

The feedback and About-page contact forms email the maintainer, posted straight from the browser
to `VITE_FORMSPREE_FORM` (`deploy.json.formspreeForm`). No account, no server. Empty ⇒ the form is
off.

## Embedded video players

Four sites, each in its **own sandbox document** with its own CSP (`PLAYER_SOURCES` in
`headers.mjs`) — that separation is the entire point. Nothing connects to any of them until the
musician presses "Load …". No account, no app ID, no API key.

| Site      | Embed                                             | What a tool can control                                                             |
| --------- | ------------------------------------------------- | ----------------------------------------------------------------------------------- |
| YouTube   | IFrame Player API, framing `youtube-nocookie.com` | play, pause, seek, **speed**, state                                                 |
| TikTok    | `tiktok.com/player/v1/{id}`, postMessage          | play, pause, seek, state — only after the musician presses ▶ inside the player once |
| Facebook  | Facebook SDK `fb-video` (no app ID)               | play, pause, seek, state; public videos only                                        |
| Instagram | `instagram.com/{p,reel}/{id}/embed/`              | shown only; Instagram offers no control or events                                   |

Tools adapt through `VIDEO_CAPABILITIES`, and the builder prompt tells models about the
differences. `lab.media` needs no player page at all: the musician's own file plays in the app's
`MediaPanel` and is never uploaded.

## Content and tooling

| Thing                                      | Used for                            | Note                                                                                                                                        |
| ------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **MuseScore MS Basic SoundFont**           | The sampled instruments and drums   | Rendered to MP3 by `npm run sounds`, committed under `apps/sandbox/public/sounds/ms-basic/`. MIT — **the licence file must stay with them** |
| **Google Search Console** / Bing Webmaster | Indexing the public pages           | Runbook: [search-and-indexing.md](../features/search-and-indexing.md)                                                                       |
| **Cloudflare Web Analytics**               | Optional cookie-free page analytics | On only when `cloudflareAnalyticsToken` is set (currently empty)                                                                            |
| **Reddit Ads**                             | The owner's campaign account        | Linked from the admin page; the link does not approve spend                                                                                 |

Libraries with an integration cost worth knowing: `tone` (one shared audio context for every
tool), `tonal` (`lab.theory`), `abcjs` (lazily loaded by `lab.notation`), `zod` (configured
`jitless`), `hono` (the Worker and the dev server), `jose` (token verification), `idb` (guest
storage and takes), `spessasynth_core` + `@breezystack/lamejs` (sample rendering, dev only).

## Configuration summary

Public, in `deploy.json` (all of it ends up in the bundle): `firebaseProject`, `siteUrl`,
`appOrigins`, `sandboxOrigin`, `pagesProject`, `formspreeForm`, `cloudflareAnalyticsToken`,
`firebaseMeasurementId`, `appCheckSiteKey`, `freeApi`.

Secret, never committed:

| Secret                                       | Where                 | Missing ⇒                                                     |
| -------------------------------------------- | --------------------- | ------------------------------------------------------------- |
| `VITE_FIREBASE_*`                            | `apps/web/.env.local` | No accounts; fully local app                                  |
| `OPENROUTER_API_KEY`                         | Wrangler              | The Worker answers 503 for everything                         |
| `OPENROUTER_PAID_KEY`                        | Wrangler              | Paid requests fall back to the free key; no admin chat        |
| `OPENROUTER_MANAGEMENT_KEY`                  | Wrangler (optional)   | `/free/upstream` reads the key's limit instead of the balance |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Wrangler              | Buying credits is closed                                      |
| `PRACTICE_CODE_SECRET`                       | Wrangler              | Completion codes say "not set up"                             |
| `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`          | Wrangler              | `/free/turn` is 404; calls stay direct-only                   |
| `GITHUB_TOKEN`                               | Wrangler              | Feedback is emailed but not filed                             |
| `STAFF_UIDS`                                 | Wrangler              | No staff: no admin chat, no help stats, no test purchases     |

> **Never open `.env`, `apps/web/.env.local` or `apps/worker/.dev.vars`.** The owner pastes secrets
> into `wrangler secret put` themselves. `admin-context.ts` additionally scrubs anything that looks
> like a key, token or email address from the admin chat's docs bundle, in case one is pasted into
> a doc by mistake.

## Adding a service

1. Decide **where it is called from**. Anything needing a secret belongs in the Worker; anything
   a tool touches belongs behind a player page or the request protocol, never in the tool's own
   document.
2. If the browser will reach a new origin, add it to the **report-only CSP in `firebase.json`**
   and to `apps/web/hosting-csp.test.ts`. If the _sandbox_ will, add it to `PLAYER_SOURCES` in
   `apps/sandbox/headers.mjs` (`headers.test.ts` checks the result).
3. Put its public address in `deploy.json` and its secret in `wrangler secret put`.
4. Add a row to `apps/web/src/admin/services.ts` with its dashboard links and a `configured` flag,
   and a `ping` if it has a public health address. `services.test.ts` checks the shape.
5. If it spends money, follow the Worker's pattern: a conditional write for the limit, a hold, a
   settle, and an entry in `services/protected-requests.test.ts`.
6. Add it here and to the handoff's **Current state** if it needs watching.
