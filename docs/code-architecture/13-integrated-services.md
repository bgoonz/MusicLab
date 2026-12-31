# 13. Integrated services

Every system outside the repository, what it is for, and what goes quiet when its secret is missing. Addresses that are public live in `deploy.json`. Secrets live in Worker configuration or in `.env` files, which sessions do not open. What can charge the owners is listed in [spend.md](../spend.md).

## The map

| System | Used for | Turned on by |
|---|---|---|
| Firebase Auth | Google on the web, Apple and Google on iOS | `VITE_FIREBASE_*` in the app build |
| Cloud Firestore | Account data, community, flags, the template catalog | The same web config. Rules in `firestore.rules` |
| Firebase App Check | Extra attestation on Worker routes that spend money | `VITE_APP_CHECK_SITE_KEY`, and `APP_CHECK` plus the project number on the Worker |
| Firebase Hosting | The website | `firebaseProject` in `deploy.json` |
| Google Analytics | Product analytics on the website | `firebaseMeasurementId`. Omitted from the phone build |
| Cloudflare Pages | The sandbox | `pagesProject`, `sandboxOrigin` |
| Cloudflare Workers | The API | `freeApi`. Worker name `practice-lab-free` |
| Cloudflare D1 | Allowances, credits, handoff codes | The `DB` binding |
| Resend | The one welcome email | `RESEND_API_KEY`, `WELCOME_REPLY_TO` |
| Cloudflare Email Routing | The daily admin alert | The `send_email` binding, `ALERT_TO`, `ALERT_FROM` |
| A second Worker | `www` → apex | `infra/www-redirect`. No shared secret with the API |
| OpenRouter | All hosted and own-key model calls | `OPENROUTER_API_KEY`, `OPENROUTER_PAID_KEY` |
| Modal | Song Studio stem separation and MuScriptor transcription | `STEMS_URL`, `NOTES_URL` and `STEMS_SECRET` on the Worker. [Song Studio](../features/tools/song-studio.md) |
| Stripe | Credit packs | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `BILLING_LIVE` |
| Cloudflare Realtime (TURN) | Live-lesson relay when a direct call fails | `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` |
| GitHub | Feedback becomes an issue | `GITHUB_TOKEN`, `FEEDBACK_REPO` |
| Formspree | The public contact form | `formspreeForm` |
| YouTube, TikTok, Facebook, Instagram | Embedded practice players | No key. Each player page's CSP |
| IndexNow | Telling search engines about new URLs | `INDEXNOW_KEY` |
| Apple / Google sign-in (native) | iOS | The iOS client id in `deploy.json`, and the native plugin |

## Firebase

Auth, Firestore and App Check share the Firebase project in `.firebaserc` and `deploy.json` (`practice-lab-dev-9d0aa3`).

The web SDK is initialized in `services/firebase.ts` from `VITE_FIREBASE_*`. Firestore uses a persistent local cache, so a signed-in musician can read and write on a flaky network and sync later. Batches rather than transactions are what make that safe. See [Data model](07-data-model.md).

App Check is a ReCaptcha-style attestation. The client sends it only to the Worker. Firestore rules do not require it. Turning App Check off on the Worker (`APP_CHECK` unset) leaves spend routes protected by the ID token and the origin check alone.

Hosting, the CSP and the prerender step are in [chapter 9](09-build-deploy-and-config.md). The Search Console and sitemap runbook is [search and indexing](../features/operations/search-and-indexing.md).

Emulators for tests: `firebase.emulators.json`, Auth on 9099 and Firestore on 8080. `VITE_FIREBASE_EMULATORS` points a dev build at them. `npm run test:rules` and `npm run test:e2e:live` start them.

## Cloudflare Pages — the sandbox

`apps/sandbox` deployed as the Pages project in `deploy.json`. Production headers come from `headers.mjs` via `_headers`. The deploy marker is `deploy-meta.json` written into `dist-prod` by `deploy.mjs`.

The sandbox origin has to stay a different site from the app. See [layer 1](04-sandbox-and-protocol.md#1-separate-site).

## Cloudflare Workers — the API

`apps/worker`, name `practice-lab-free`. One D1 database, a cron for the daily admin alert, and the routes in [authentication](12-authentication-and-authorization.md).

`index.ts` reads the environment once per request and passes dependencies into `createFreeApp`. A missing secret omits the dependency. The route then answers "not set up" rather than throwing on an empty string.

| Missing | What the musician sees |
|---|---|
| `OPENROUTER_API_KEY` | Hosted AI answers that free builds are not set up |
| `OPENROUTER_PAID_KEY` | No admin chat. Paid runs use the free key's HTTP client and still settle credits ([AI generation](08-ai-generation.md#two-keys-two-kinds-of-cap)) |
| Stripe secrets or `BILLING_LIVE` off | Checkout answers that billing is not open |
| `TURN_KEY_ID` / `TURN_KEY_API_TOKEN` | No relay. Live lessons still try a direct connection |
| `PRACTICE_CODE_SECRET` | Shared-routine codes answer `not_configured` |
| `GITHUB_TOKEN` | Feedback returns 503 |
| `APP_CHECK_PROJECT_NUMBER` | App Check is not verified |
| `SIGN_IN_HANDOFF` off, or no signing key | Handoff routes refuse |
| `RESEND_API_KEY` | Welcome email is skipped |
| Alert addresses unset | The daily check runs and does not send |

`STAFF_UIDS` is a comma-separated uid list. It is the staff check. It is not the Firestore admin email list.

The other Worker, `infra/www-redirect`, only 301s `www.practicelabmusic.com` to the apex. `www` is deliberately absent from `appOrigins`. Deploy it on its own. It does not share D1 with the API.

## Cloudflare D1 — the Worker's database

Binding `DB`, database `practice-lab-free`, migrations in `apps/worker/migrations`. The table groups are in [Data model](07-data-model.md#cloudflare-d1). Local tests use `node:sqlite` through the same interface (`test-d1.ts`). Production migrations ship inside `deploy.mjs worker`.

## OpenRouter

Two keys, by design. The free key pays the launch allowance and moderation. The paid key pays credit spends and the admin chat. Own-key musicians never hit either. The balance, the expiry and the monthly cap are tracked by `/health-check`. The runbook is [credits](../features/app/credits.md).

`OPENROUTER_MANAGEMENT_KEY` is optional. With it, the upstream check can report the account balance. Without it, the check still runs against the key it has, and the account total is unknown.

Model ids in the client are requests. The Worker config is what a hosted run is allowed to call. See [which model runs](12-authentication-and-authorization.md#which-model-runs-is-decided-server-side).

## Stripe

Checkout Sessions are created by the Worker (`stripe.ts`, fetch only, no Stripe Node SDK). The webhook is the only writer that grants credits for a payment, and it is authenticated by Stripe's signature. Tax is `STRIPE_TAX`. Packs are `CREDIT_PACKS`.

Refunds of unused credit are in the credits runbook. The short version: the ledger entry is written first, then Stripe is asked to refund the matching share, so the credits cannot be spent while the card refund is in flight.

## Cloudflare Realtime — the TURN relay

Live lessons prefer a direct WebRTC connection. `POST /free/turn` mints short-lived credentials when that fails, for an account that has an active lesson, and records the request in `turn_requests` so the daily cap can be enforced. The product side is [live lessons](../features/app/live-lessons.md).

## GitHub

`POST /feedback` opens an issue in `FEEDBACK_REPO`. The body is scrubbed for credentials. Rate limiting is `feedback_sends`. This is separate from reward feedback, which is a D1 row a staff member awards.

## Formspree

The public contact form posts to the form id in `deploy.json`. It does not go through the Worker. The same credential scrub covers the body.

## Embedded video players

No API key. The sandbox serves one HTML file per site, each with a CSP that names that site and nothing else (`PLAYER_SOURCES` in `headers.mjs`). The tool never iframes those sites itself. See [flow 7](03-runtime-architecture.md#flow-7-video-and-the-musicians-files).

## Content and tooling

| Piece | Where it lives |
|---|---|
| Sample library | `apps/sandbox/public/sounds/`, built by `npm run sounds` and `sounds:acoustic` |
| Band grooves | `npm run sounds:band`. [Band sound](../features/tools/band-sound.md) |
| Score library | `apps/sandbox/public/scores/`, fetched by `lab.library` |
| Share images and cards | `apps/web/public/social/`, `scripts/pictures/template-images.ts`, `npm run card-thumbs` |
| Search verification files | `apps/web/public/` (IndexNow key, Bing, Google) |

## Configuration summary

| File | Holds | Secret? |
|---|---|---|
| `deploy.json` | Public origins, project names, beacon ids, the iOS client id | No. It is baked into the site |
| `apps/web/.env.local` | `VITE_FIREBASE_*` and the other build-time values | Yes. Gitignored. Sessions do not open it |
| `.env` | The local API's OpenRouter key | Yes. Gitignored |
| `apps/worker/wrangler.toml` | Non-secret vars | The values are limits and lists, not keys. Still treat the file as configuration, not as a place to paste a token |
| Worker secrets | The keys in the table above | Yes. Wrangler only |

## Adding a service

1. Decide which program talks to it. The sandbox is the wrong place for a new origin: its CSP would have to widen, and every tool would inherit the access.
2. If the Worker calls it, read the secret in `index.ts` and omit the dependency when the secret is absent. Add a route only behind the existing origin and token checks, plus App Check if it spends.
3. If the browser calls it, add the origin to the website CSP and to `hosting-csp.test.ts`.
4. Document the secret's name in this chapter and, if a person has to click through a dashboard, add a line to [human-tasks.md](../human-tasks.md). If the service can charge the owners or maintainers, add a row to [spend.md](../spend.md) in the same commit.
5. Add its dashboard to [the admin directory](../../apps/web/src/admin/system/services.ts). Pick a dashboard group and put the sign-in destination first. Search includes the service description, identifiers and action labels. Leave the group unset for reference material like SDK docs. Check the result in Admin → System.
