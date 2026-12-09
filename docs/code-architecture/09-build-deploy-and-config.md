# 9. Build, deploy and configuration

## npm scripts (workspace root)

| Script                          | What it does                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| `dev`                           | `concurrently` starts the sandbox (build+watch+serve), the API server and the web app |
| `build`                         | Local build of the sandbox and the app, with local origins                            |
| `build:prod`                    | `scripts/build-prod.mjs` — the real build, driven by `deploy.json`                    |
| `deploy:app` / `deploy:sandbox` | Build then publish (`scripts/deploy.mjs worker` also exists)                          |
| `typecheck`                     | `tsc -p tsconfig.json --noEmit` over the whole monorepo                               |
| `test`                          | Vitest, node environment                                                              |
| `test:e2e`                      | Playwright (reuses running dev servers outside CI)                                    |
| `check`                         | typecheck + test + test:e2e                                                           |
| `sounds`                        | Re-render the MP3 sample library from the SoundFont                                   |
| `bench`                         | Model comparison                                                                      |
| `social-images`                 | Redraw icons and share images                                                         |

## `deploy.json`

Everything about _where_ the live site is. Nothing in it is secret — it all ends up in the public
bundle.

```json
{
  "firebaseProject": "practice-lab-dev-9d0aa3",
  "siteUrl": "https://practicelabmusic.com",
  "appOrigins": [
    "https://practicelabmusic.com",
    "https://practice-lab-dev-9d0aa3.web.app",
    "https://practice-lab-dev-9d0aa3.firebaseapp.com"
  ],
  "sandboxOrigin": "https://practice-lab-sandbox.pages.dev",
  "pagesProject": "practice-lab-sandbox",
  "formspreeForm": "mwkydnkp",
  "cloudflareAnalyticsToken": "",
  "firebaseMeasurementId": "G-E9RXM1DZGH",
  "appCheckSiteKey": "…", // public reCAPTCHA Enterprise site key
  "freeApi": "https://practice-lab-free.bryan-guner5677.workers.dev"
}
```

`DEPLOY_CONFIG=/path/to/other.json` points the build at a different settings file — useful for
trying a production build locally.

## What `build-prod.mjs` does

**Sandbox:**

1. `vite build` with `SANDBOX_ORIGIN`, `APP_ORIGINS` and `SANDBOX_OUT_DIR=dist-prod`
   (a separate directory, so it never clobbers what the local sandbox is serving).
2. Writes `dist-prod/_headers` from `cloudflareHeadersFile(origins)` — generated from
   `headers.mjs`, never hand-written.

**App:**

1. `vite build` with the environment below.
2. Runs `apps/web/prerender-snapshots.ts`, which opens the built app in headless Chromium and
   saves the rendered HTML for each public page, plus the three shells the hosting rewrites serve.
3. Writes `dist/deploy-meta.json` with the ISO timestamp and the short git commit — read by the
   admin dashboard and by `UpdateBanner`.

## Environment variables

### Build-time (`VITE_*`, baked into the bundle)

| Variable                       | Source                                      | Effect                                     |
| ------------------------------ | ------------------------------------------- | ------------------------------------------ |
| `VITE_SANDBOX_ORIGIN`          | `deploy.json.sandboxOrigin`                 | Where `ToolFrame` loads `run.html` from    |
| `VITE_SITE_URL`                | `deploy.json.siteUrl`                       | Canonical links, sitemap, share image URLs |
| `VITE_API`                     | `"off"` in production                       | Turns off every `/api` call                |
| `VITE_FREE_API`                | `deploy.json.freeApi`                       | The free-AI Worker; empty disables free AI |
| `VITE_FORMSPREE_FORM`          | `deploy.json.formspreeForm`                 | Enables the feedback form                  |
| `VITE_CF_ANALYTICS_TOKEN`      | `deploy.json`                               | Adds the cookie-free Cloudflare beacon     |
| `VITE_FIREBASE_MEASUREMENT_ID` | `deploy.json`                               | Google Analytics, live production only     |
| `VITE_APP_CHECK_SITE_KEY`      | `deploy.json.appCheckSiteKey`               | Turns on App Check; absent ⇒ no tokens     |
| `VITE_FIREBASE_*`              | `apps/web/.env.local` (**never committed**) | Enables accounts; absent ⇒ fully local     |

### Server-side

| Variable                                           | Where                                   | Purpose                                                                                              |
| -------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `OPENROUTER_API_KEY`                               | `.env` (dev) / Wrangler secret (Worker) | Generation locally; free AI and the publish check on the Worker                                      |
| `OPENROUTER_MODEL`, `PRACTICE_LAB_EFFORT`          | `.env`                                  | Defaults for requests that name neither                                                              |
| `PRACTICE_LAB_APP_ORIGINS`                         | `.env`                                  | Extra origins allowed to POST to the dev API                                                         |
| `SANDBOX_ORIGIN`, `APP_ORIGINS`, `SANDBOX_OUT_DIR` | build env                               | Sandbox build and local server                                                                       |
| `GITHUB_TOKEN`                                     | Wrangler secret                         | Files feedback issues (fine-grained, Issues RW, one repo)                                            |
| `OPENROUTER_PAID_KEY`                              | Wrangler secret                         | Paid AI's own OpenRouter key (a total limit and an expiry; see [credits.md](../features/credits.md)) |
| `OPENROUTER_MANAGEMENT_KEY`                        | Wrangler secret (optional)              | Lets the Worker read the account's OpenRouter credit (`/free/upstream`)                              |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`       | Wrangler secrets                        | Checkout and webhook signatures                                                                      |
| `PRACTICE_CODE_SECRET`                             | Wrangler secret                         | Signs completion codes for shared routines                                                           |
| `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`                | Wrangler secrets (not set yet)          | The paid relay for live lessons                                                                      |
| `STAFF_UIDS`                                       | Wrangler secret                         | Accounts treated as staff (e.g. test purchases)                                                      |

The Worker's other settings (`BILLING_LIVE`, `APP_CHECK`, `CREDIT_PACKS`, `PAID_MODELS`, the free
caps and so on) are plain `[vars]` in `apps/worker/wrangler.toml`, each with a comment.

Secrets are **never** committed: `.gitignore` covers `.env`, `.env.*` (except `.env.example`),
`.dev.vars`, `.local/` and `bench/results/`.

## Hosting configuration (`firebase.json`)

Rewrites decide which pre-built shell serves each path:

| Pattern                                                                                                                                | Serves                     | Why                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------- |
| `/community/**`                                                                                                                        | `shell.html`               | Public, indexable; covers tools published since the last build |
| `/new`, `/calendar`, `/today`, `/routines/**`, `/lessons`, `/lessons/**`, `/t/**`, `/templates/**`, `/feedback`, `/settings`, `/admin` | `app.html`                 | Private app pages — `app.html` says `noindex`                  |
| anything else unmatched                                                                                                                | `404.html` with a real 404 | Honest to search engines, while the app still boots            |

There is deliberately **no catch-all rewrite**, and `cleanUrls` is deliberately **off** (it would
redirect the Search Console verification file). Pre-rendered practice pages are therefore written
as `practice/{slug}/index.html`.

> **If you add a new public route, add it to `firebase.json` rewrites.** Otherwise it works for
> people but returns 404 to search engines.

Headers: `nosniff`, `strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, a
`Permissions-Policy` allowing only `microphone=(self)` and `midi=(self)`, `no-cache` for pages
(so a deploy shows up on the next load), a day of caching for icons, and a year immutable for
`/assets/**`. A `Content-Security-Policy-Report-Only` header lists the allowed outside origins; add a
new one there and `apps/web/hosting-csp.test.ts` checks it stays in step with `deploy.json`.

## Pre-rendering and SEO

Two steps, deliberately separated:

1. **`prerender.ts`** — a Vite plugin. Injects the home page's head tags into the shell, and after
   the bundle is written emits `sitemap.xml` (with `<lastmod>` from the last git commit that
   touched each page's sources) and `robots.txt`.
2. **`prerender-snapshots.ts`** — runs _after_ the build, in headless Chromium, and saves the real
   rendered HTML for `/`, `/about`, `/terms`, `/privacy`, `/community`, every `/practice/{slug}`,
   and every published community tool (read from Firestore at build time).

Step 2 exists because the app uses CSS Modules with hashed class names: rendering from the real
app is the only way static HTML can match the app's styles. It is static pre-rendering — the
search benefit of server rendering, without a server.

Practice-page copy lives in one place, `apps/web/src/library/seo.ts`, and is used by the live app,
the pre-renderer and the sitemap. Each practice page’s search image is the painted file
`apps/web/public/social/{slug}.jpg`. `npm run social-images` draws the icons and the home image only.

See [`docs/features/search-and-indexing.md`](../features/search-and-indexing.md) for the Search Console runbook.

## Deployment

```bash
npm run deploy:sandbox            # build + wrangler pages deploy (runs from apps/sandbox)
npm run deploy:app                # compile the rules (dry run), build, keep the live deploy's assets/, firebase deploy --only hosting
node scripts/deploy.mjs worker    # d1 migrations apply --remote, then wrangler deploy
node scripts/deploy.mjs rules     # compile, then deploy Firestore rules and indexes
```

`deploy.mjs` validates `firebaseProject` and `pagesProject` against `/^[a-z0-9][a-z0-9-]{0,62}$/`
before interpolating them into shell commands.

### The deploy guard

Before it builds, `deploy.mjs` runs a preflight (`scripts/deploy-guard.mjs`, tested in
`scripts/deploy-guard.test.ts`) and refuses the deploy when:

- tracked files have uncommitted changes (what goes live must be exactly a commit);
- the part's **live commit** isn't an ancestor of `HEAD`: it names the live commit and lists the
  commits that would be dropped (`git log HEAD..<live>`), running `git fetch` first if the commit isn't
  known locally;
- `HEAD` isn't on `main` or `origin/main` (merge first, a hotfix too);
- the live marker can't be read, unless `--allow-unknown-live` is passed;
- another deploy of the same part holds the lock `deploy-<part>.lock` in `git rev-parse --git-common-dir`
  (pid, commit, start time, `--who`). A lock whose pid is gone is taken over; the lock is released on
  exit, failure and Ctrl-C. It covers worktrees on one computer only; the ancestry check covers the rest.

Each part's live marker: the app's `https://practicelabmusic.com/deploy-meta.json` (written by
`build-prod.mjs`), the sandbox's `<sandboxOrigin>/deploy-meta.json` (written into `dist-prod` by
`deploy.mjs`), and the Worker's `GET <freeApi>/deploy-meta`, which serves `DEPLOY_COMMIT` (set by
`wrangler deploy --var` in `deploy.mjs`; `apps/worker/src/deploy-meta.ts`). Rules have no marker and
only take the lock.

Options: `--check` runs only the preflight (`node scripts/deploy.mjs all --check` checks every part);
`--rollback "<reason>"` skips the ancestry and on-main checks, with a warning, for a deliberate
rollback; `--who "<label>"` names the session in the lock.

Order matters for the Worker: **migrations first, then the code that uses them.**

### Deploy from a clean worktree

`deploy.mjs` builds whatever is in the folder, and other sessions may have uncommitted work in the
shared one. So publish only when asked, from a separate worktree of the pushed commit:

```bash
git worktree add --detach <a folder outside the repo> <commit>
```

Then, in that folder:

1. `npm ci`. Without its own install, a worktree _inside_ the repository (`.claude/worktrees/…`)
   resolves `@practice-lab/*` to the main checkout's `packages/`, uncommitted edits included.
2. Provide the Firebase web config (`apps/web/.env.local` or `VITE_FIREBASE_*`; never committed, and
   sessions don't open it). Without it the built app has no accounts.
3. Run the deploys that changed: `worker`, `sandbox`, `app`. The Worker bundles `packages/generator`,
   `packages/protocol`, `packages/sdk/REFERENCE.md` and the templates, and the sandbox bundles the SDK,
   so a template or SDK change usually needs more than the site.

The app build writes `dist/deploy-meta.json` (`{ deployedAt, commit }`, from `git rev-parse` in
that folder); the sandbox and Worker have their own markers (see [the deploy guard](#the-deploy-guard)).
Check `https://practicelabmusic.com/deploy-meta.json` afterwards, and note the sandbox and Worker
deployment ids in the [session handoff](../session-handoff.md).

Wrangler is a pinned dev dependency of `apps/worker` (`npx wrangler …`); outside that folder it needs
`--name practice-lab-free`. The `www` redirect Worker deploys separately
([infra/www-redirect](../../infra/www-redirect/README.md)).

First-time sandbox setup needs `npx wrangler login` and, from inside `apps/sandbox`:
`npx wrangler pages project create practice-lab-sandbox --production-branch main --force`
(`--force` avoids Wrangler's framework detection, which misreads this folder).

## TypeScript configuration

One `tsconfig.json` for everything, with the strictest sensible settings:

```jsonc
target: "ES2023", module: "ESNext", moduleResolution: "Bundler",
strict: true, noUncheckedIndexedAccess: true, noFallthroughCasesInSwitch: true,
isolatedModules: true, verbatimModuleSyntax: true, allowImportingTsExtensions: true,
noEmit: true
include: ["apps/*/src", "apps/*/*.ts", "packages/*/src", "templates", "tests", "scripts", "*.ts"]
```

`verbatimModuleSyntax` is why every type-only import is written `import type { … }`.
`noUncheckedIndexedAccess` is why you see `!` after array indexing in code that has already
checked the bounds.

Workspace packages resolve through npm workspace symlinks and each `package.json`'s `exports`
field, which points straight at **`src/*.ts`**. There is no build step for `packages/*` — Vite and
`tsx` compile them as part of whatever consumes them. That is also why the SDK can export
`./analysis`, `./calibration` and `./wav` as separate entry points for the web app to import directly.
