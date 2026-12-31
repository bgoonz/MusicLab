# Dev environment plan

**Status, 29 December 2026: decided, not building it** ([OP2](../../proposals/operations/operations-open-questions.md#decisions-for-bryan)).
Instead, the golden path is to run before a release as well as after it. Reopen this only on the triggers listed there. Written 5 December 2026.

Today every deploy goes straight to the live site: Hosting, the Worker, D1 and the sandbox all have one
copy each, and real people, real Stripe money and the paid OpenRouter key sit behind them. This plan adds a
second, complete copy (**dev**) that a session can deploy to and test against before releasing to
production.

## What exists now

| Piece                      | Production                                                | Deployed by                      |
| -------------------------- | --------------------------------------------------------- | -------------------------------- |
| App (Firebase Hosting)     | `practicelabmusic.com`, project `practice-lab-dev-9d0aa3` | `npm run deploy:app`             |
| Firestore + Auth           | same project                                              | `node scripts/deploy.mjs rules`  |
| Worker + D1                | `practice-lab-free`, D1 `practice-lab-free`               | `node scripts/deploy.mjs worker` |
| Sandbox (Cloudflare Pages) | `practice-lab-sandbox.pages.dev`, branch `main`           | `npm run deploy:sandbox`         |

Watch out: the **production** Firebase project is the one named `practice-lab-dev-9d0aa3`. The name is only
a leftover. Don't use it as the dev project.

`scripts/build-prod.mjs` already reads `DEPLOY_CONFIG` to pick another settings file. `scripts/deploy.mjs`
does not: it always reads `deploy.json`.

## Decision: a separate Firebase project, not a preview channel

Firebase Hosting preview channels (`firebase hosting:channel:deploy`) are quicker to set up, but they share
the production Firestore, Auth users and Worker. A test on one would write real people's data and could
spend real credits. Use a new Firebase project (e.g. `practice-lab-staging`) so that data, accounts and
rules are separate. Preview channels can still come later for a quick look at front-end-only changes.

## Target layout

| Piece            | Dev                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| App              | new Firebase project, served at `https://<project>.web.app` (optionally `dev.practicelabmusic.com`)        |
| Firestore + Auth | that project. Google sign-in enabled, with authorized domains for the dev host and localhost.              |
| Worker           | `[env.dev]` in `apps/worker/wrangler.toml` → Worker `practice-lab-free-dev`                                |
| D1               | new database `practice-lab-free-dev`, same `migrations/`                                                   |
| Sandbox          | same Pages project, branch `dev` → `dev.practice-lab-sandbox.pages.dev`                                    |
| Payments         | Stripe **test mode** keys and its own test webhook, `BILLING_LIVE` stays true so checkout runs             |
| AI               | its own OpenRouter key with a **$5 limit**, so dev can never draw on the $15 free cap or the $300 paid key |

## Steps

1. **Firebase project.** Create it in the Firebase console, enable Firestore (`nam5`), Auth with Google, and
   a web app. Copy its web config into `apps/web/.env.dev` (not committed). Add an alias in `.firebaserc`:
   `"dev": "<project-id>"`. Deploy rules and indexes to it.
2. **`deploy.dev.json`.** Copy `deploy.json` and replace `firebaseProject`, `siteUrl`, `appOrigins`,
   `sandboxOrigin` (`https://dev.practice-lab-sandbox.pages.dev`), `freeApi` (the dev Worker URL) and
   `appCheckSiteKey` (leave it empty and set `APP_CHECK = "false"` in dev, or make a second reCAPTCHA key).
   Leave `firebaseMeasurementId` and `cloudflareAnalyticsToken` empty so dev traffic stays out of analytics.
3. **Scripts.** Teach `scripts/deploy.mjs` a `--dev` flag (or `DEPLOY_ENV=dev`) that:
   - reads `deploy.dev.json` and passes `DEPLOY_CONFIG` on to `build-prod.mjs`;
   - loads `apps/web/.env.dev` in place of `.env.local` (the `requireFirebaseConfig` check must check the
     right file, or a dev build could ship production keys, or the reverse);
   - deploys Pages with `--branch dev`, the Worker with `--env dev`, and D1 migrations with
     `--env dev --remote`;
   - refuses `--dev` when `firebaseProject` equals the production one.
     Add `deploy:dev:app`, `deploy:dev:sandbox`, `deploy:dev:worker`, `deploy:dev:rules` to `package.json`.
4. **Worker env.** Add `[env.dev]` to `wrangler.toml`. Wrangler does **not** inherit `vars` or bindings
   into an env, so repeat every var and the D1 binding there, with `FIREBASE_PROJECT_ID`, `APP_ORIGINS` and
   `APP_CHECK` changed and caps lowered (`LAUNCH_CAP_USD`/`MONTHLY_CAP_USD` = 2). Create the D1 database
   (`npx wrangler d1 create practice-lab-free-dev`) and apply migrations. Set the secrets per env
   (`npx wrangler secret put NAME --env dev`): `OPENROUTER_API_KEY`, `OPENROUTER_PAID_KEY` (both the $5 dev
   key), `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (test mode), `PRACTICE_CODE_SECRET` (new value),
   `STAFF_UIDS` (your dev-project UID). Optional: `GITHUB_TOKEN` (or point `FEEDBACK_REPO` at a scratch
   repo so dev feedback doesn't file real issues), `TURN_KEY_*`, `OPENROUTER_MANAGEMENT_KEY`.
5. **Hosting headers.** `firebase.json` names production origins in its CSP (report-only today) and
   `frame-src`. Either generate the header from `deploy*.json` at build time or accept the report-only
   noise in dev. Do this before CSP becomes enforcing, or the dev app can't frame the dev sandbox.
6. **Keep dev out of search.** Dev must not compete with the live pages for ranking. Serve
   `X-Robots-Tag: noindex` and a `Disallow: /` robots.txt on dev builds, and leave the sitemap out. The
   canonical links already point at `siteUrl`, so with `siteUrl` set to the dev host they must not be
   indexed either.
7. **Seed data.** A short script (or a documented click-path) that makes a staff account, grants dev
   credits with `scripts/grant-credits.mjs`, and saves a few tools, so a fresh dev env is testable.
8. **Workflow.** Release order becomes: dev deploy → Playwright live suite against dev
   (`playwright.live.config.ts` with a `BASE_URL` for dev) → manual check → production deploy of the
   **same commit**. Record dev deploys in the handoff's Current state like production ones.
9. **Docs.** Add the dev rows to [setup.md](../../setup.md) (setup: `.env.dev`, wrangler login) and a
   line to [rollback.md](../../rollback.md).

## Cost

Firebase Spark is free at this traffic. If the project needs Blaze for something, budget alerts at $1.
Cloudflare Workers, D1 and Pages fit the free plan. The only spend is the dev OpenRouter key, capped at $5.
Stripe test mode is free.

## Open questions for the owner

- A custom host (`dev.practicelabmusic.com`) or just the `.web.app` address? The custom host means a DNS
  record and adding it to the three allowlists (Auth domains, `APP_ORIGINS`, sandbox `_headers`).
- Should dev be private (Hosting has no password; a Cloudflare Access gate in front of a custom host is one
  way) or is "noindex and unlinked" enough?
