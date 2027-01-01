# 9. Build, deploy and configuration

How a commit becomes the website, the sandbox, the Worker and the phone bundle. The operational steps, including the rollback row, are in [setup.md](../setup.md) and [rules.md](../rules.md). This chapter is what the scripts actually build.

## npm scripts (workspace root)

| Script | What it does |
|---|---|
| `dev` | Sandbox, local API and the web app together |
| `build` | Sandbox, then the web app, for a local production-shaped build |
| `build:prod` | `scripts/build-prod.mjs`. Reads `deploy.json` |
| `deploy:app`, `deploy:sandbox` | `scripts/deploy.mjs` for those parts. Worker and rules use the same script |
| `typecheck`, `lint`, `test`, `test:e2e` | The four pieces of `npm run check` |
| `checks` | Those checks, recorded per commit, so the next session can skip a pass that already happened |
| `test:rules`, `test:tool-edit` | Firestore emulator |
| `test:app` | The phone bundle in WebKit |
| `test:e2e:live`, `test:acceptance`, `test:layout-shift` | The other Playwright configs ([testing](10-testing.md)) |
| `status`, `plans` | Live commits and worktrees; every plan and its status |
| `claim`, `board` | Path claims, retired 19 December 2026 |
| `golden-path` | The live daily-five pages |
| `sounds`, `sounds:acoustic`, `sounds:band` | Rebuild samples |
| `bench` | Model comparison |

On a shared machine, a long test or a deploy goes through `scripts/heavy.sh` so two heavy runs do not fight over ports and CPU. `npm run status` shows the lock.

## `deploy.json`

Public addresses. `scripts/build-prod.mjs` reads it. Nothing here is secret.

| Field | Used for |
|---|---|
| `firebaseProject`, `siteUrl` | Hosting project and the canonical origin |
| `appOrigins` | Who may embed the sandbox (`frame-ancestors`), including the phone webview origins |
| `sandboxOrigin` | Where the website loads `run.html` |
| `offlineSandboxOrigins` | The packed sandbox inside each phone app. Native code answers these. They are not on the network |
| `pagesProject` | The Cloudflare Pages project for the sandbox |
| `freeApi` | The Worker |
| `formspreeForm` | The public contact form |
| `cloudflareAnalyticsToken`, `firebaseMeasurementId` | Beacons. Cleared in the phone build |
| `appCheckSiteKey` | Firebase App Check in the browser |
| `googleIosClientId` | Native Google sign-in on iOS |

`DEPLOY_CONFIG` points the build at a different file. That is how a second environment would be selected. There is one live file.

## What `build-prod.mjs` does

| Argument | Result |
|---|---|
| `sandbox` (or part of the default) | `@practice-lab/sandbox` into `dist-prod`, plus `_headers` generated from `headers.mjs` |
| `app` | `@practice-lab/web` into `dist`, pre-rendered snapshots, `deploy-meta.json` |
| default `all` | Sandbox, then app |
| `native` | The phone bundle. Not part of `all` |

The native build sets `VITE_TARGET=native` and writes `apps/web/dist-native`. It also builds the sandbox into `dist-offline` and copies it to `dist-native/offline-sandbox`. There is a size ceiling in the script so the packed sandbox cannot grow without someone noticing. It writes `app-build.json` (commit and time). It does not prerender and it does not write `deploy-meta.json`. Analytics tokens are cleared. Workshop, Admin, billing and live-lesson code are left out of the bundle.

The app build bakes every `VITE_*` value. Changing `deploy.json` does nothing until the next build.

## Environment variables

Names only. Values live in `.env`, `apps/web/.env.local`, or Worker secrets. Sessions do not open the env files.

### Build-time (`VITE_*`, baked into the bundle)

| Name | Switches |
|---|---|
| `VITE_TARGET` | `"native"` selects the phone bundle |
| `VITE_SANDBOX_ORIGIN` | The live sandbox |
| `VITE_SITE_URL` | Canonical links. Shared routine and lesson links use this, including from the phone |
| `VITE_API` | `"off"` on the live site. The local API is not called |
| `VITE_FREE_API` | Worker base URL. Empty means hosted AI and billing are absent |
| `VITE_FIREBASE_*` | Web config. Without it the build has no accounts |
| `VITE_FIREBASE_EMULATORS` | Point Auth and Firestore at the emulator |
| `VITE_APP_CHECK_SITE_KEY` | App Check in the browser |
| `VITE_GOOGLE_IOS_CLIENT_ID` | iOS Google sign-in |
| `VITE_OFFLINE_SANDBOX_ORIGINS` | JSON of the packed-sandbox origins |
| `VITE_FORMSPREE_FORM`, `VITE_CF_ANALYTICS_TOKEN` | Contact form, Cloudflare beacon |
| `VITE_APP_BUILD`, `VITE_APP_BUILT_AT` | The About line |

`apps/web/.env.local` holds the Firebase web config for a real build. It is gitignored.

### The local API (`.env.example`)

`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `PRACTICE_LAB_EFFORT`. Used by `apps/server` only.

### The Worker (`apps/worker/wrangler.toml`)

Cloudflare allows 64 settings per Worker, secrets included, and refuses the deploy past that. So `wrangler.toml` holds what somebody may
want to change quickly (switches, caps, limits, models), and `apps/worker/src/settings.ts` the fixed names and numbers; a value in the
environment wins. `scripts/release/worker-settings.mjs` counts them all, with the secrets by name: `npm run checks` and the Worker's preflight stop past 60.

The two together (none secret) include the Firebase project id, `APP_ORIGINS`, the free-tier JSON, repair and assist counts, launch and monthly caps, `BILLING_LIVE`, `CREDIT_PACKS`, hold sizes, TURN prices, `PAID_MODELS`, help and admin-chat limits, `APP_CHECK`, `SIGN_IN_HANDOFF`, `INDEXNOW_KEY`.

Secrets, set with Wrangler and never written into the repo, include the two OpenRouter keys, `GITHUB_TOKEN`, the Stripe keys, `PRACTICE_CODE_SECRET`, Resend, the handoff signing key, `STAFF_UIDS`, and the alert addresses. A missing secret removes that feature. The table of what disappears is in [Integrated services](13-integrated-services.md).

`DEPLOY_COMMIT` is set by `deploy.mjs` at publish time. `GET /deploy-meta` returns it.

## Hosting configuration (`firebase.json`)

Firebase Hosting serves `apps/web/dist`.

- Redirects (301) for retired template and practice URLs.
- Rewrites: the Apple app-site association file, `/community/**` and other app routes to the right HTML shell, and a catch-all.
- Headers: the website's CSP, caching, and CORS on `app-versions.json` so the phone can read the version gate.
- Pointers at `firestore.rules` and `firestore.indexes.json`.

`hosting-csp.test.ts` keeps the website CSP in step with the origins in `deploy.json`. The sandbox CSP is not in this file. It lives in `apps/sandbox/headers.mjs`.

The language cookie `firebase-language-override` is written by the app. `firebase.json` has no `i18n` block, so Hosting does not serve a different HTML file per language. Translation happens in the browser after the catalog loads. See [Languages](15-languages.md).

## Pre-rendering and SEO

`prerender.ts` (a Vite plugin) emits head tags, `sitemap.xml`, `robots.txt` and the analytics beacon. `prerender-snapshots.ts` then loads the public routes in headless Chromium and writes real HTML (a practice page with its head start, [chapter 6](06-web-app.md#first-paint)), including `shell.html`, `app.html`, `404.html` and `llms.txt`.

Indexed pages get `max-image-preview:large`. Everything else gets `noindex`. Both come from `robotsContent` in the site-meta helpers. A test that expects the robots tag to be absent is wrong. It is always present.

Practice-page copy lives in `library/practice-pages/seo.ts` (title length included) and the search-detail files. A new template's images and sitemap obligations are in [gotchas](../gotchas/app-sdk-tools.md). The Search Console runbook is [search and indexing](../features/operations/search-and-indexing.md).

## Deployment

```bash
scripts/heavy.sh node scripts/deploy.mjs rules
scripts/heavy.sh node scripts/deploy.mjs sandbox
scripts/heavy.sh node scripts/deploy.mjs worker
scripts/heavy.sh node scripts/deploy.mjs app
```

`deploy.mjs` checks `firebaseProject` and `pagesProject` against a hostname-safe pattern before it interpolates them into commands.

Order for a change that spans parts: rules, sandbox, worker, app. Worker migrations ship in the Worker deploy, and they have to be safe for the code that is already live if you cannot deploy code in the same minute. A template or SDK change usually needs both the sandbox (the SDK runs there) and the Worker (the prompt embeds the reference and the templates).

The `www` redirect is a different Worker: `cd infra/www-redirect && npx wrangler deploy`.

### The deploy guard

Before it builds, `deploy.mjs` runs `scripts/release/deploy-guard.mjs` and refuses when:

- tracked files have uncommitted changes (what goes live is exactly a commit);
- the part's live commit is not an ancestor of `HEAD` (it names the commit that would be dropped);
- `HEAD` is not on `main` or `origin/main`;
- the live marker cannot be read, unless `--allow-unknown-live` is passed;
- another deploy of the same part holds `deploy-<part>.lock` in the git common directory.

Live markers: the app's `https://practicelabmusic.com/deploy-meta.json`, the sandbox's `<sandboxOrigin>/deploy-meta.json`, and the Worker's `GET /deploy-meta`. Rules have no marker. They take the lock only.

`--check` runs the preflight and does not deploy (`node scripts/deploy.mjs all --check`). `--rollback "<reason>"` skips the ancestry and on-main checks for a deliberate rollback. `--who "<label>"` names the session in the lock.

After an app or sandbox deploy the script runs the golden path unless `GOLDEN_PATH=0`.

### Deploy from a clean worktree

`deploy.mjs` builds whatever is in the folder. The shared checkout often has another session's uncommitted work. Publish from a clean checkout of the commit you reviewed.

```bash
git worktree add --detach .claude/worktrees/<name> <commit>
```

Then, in that folder:

1. `pnpm install --frozen-lockfile --offline` (seconds, from pnpm's shared store; drop `--offline` if a package is missing from it). Without its own install, a worktree falls back to the main checkout's `node_modules`, uncommitted `packages/` edits included. An undeclared import can still resolve there: see [the pnpm gotcha](../gotchas/sessions-and-worktrees.md).
2. Provide the Firebase web config (`apps/web/.env.local` or `VITE_FIREBASE_*`). Sessions do not open that file. Without it the built app has no accounts.
3. Run `scripts/heavy.sh node scripts/deploy.mjs <part>` for each changed part.

Check `https://practicelabmusic.com/deploy-meta.json` afterwards. The sandbox and Worker markers are the ones named under [the deploy guard](#the-deploy-guard). Record the row in [rollback.md](../rollback.md).

First-time sandbox setup needs a Wrangler login and `pnpm exec wrangler pages project create practice-lab-sandbox` from `apps/sandbox`. Wrangler (pinned) is a dev dependency of `apps/worker` and `apps/sandbox`. Outside that folder, pass `--name practice-lab-free` or you will talk to the wrong Worker.

## TypeScript configuration

One `tsconfig.json` for the repo:

```jsonc
target: "ES2023", module: "ESNext", moduleResolution: "Bundler",
strict: true, noUncheckedIndexedAccess: true, noFallthroughCasesInSwitch: true,
isolatedModules: true, verbatimModuleSyntax: true, allowImportingTsExtensions: true,
noEmit: true
```

`verbatimModuleSyntax` is why type-only imports are written `import type`. `noUncheckedIndexedAccess` is why an index that has already been checked still needs a narrowing the compiler can see.

`npm run typecheck` is `tsc -p tsconfig.json --noEmit` over `apps/*/src`, `packages/*/src`, `templates`, `tests`, `scripts` and the root `*.ts` files.
