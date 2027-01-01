# 2. Repository map

Top-level folders, then a "start in this file" table. Later chapters explain how the pieces behave. This chapter is where to look.

## Top level

```
Music Tool/
├── apps/
│   ├── web/            the React app (website and the phone's web bundle)
│   ├── sandbox/        the page that executes tool code
│   ├── worker/         hosted AI, credits, email, staff routes
│   ├── server/         local-only generation API
│   └── mobile/         Capacitor iOS and Android projects
├── packages/
│   ├── protocol/       Zod schemas shared across every boundary
│   ├── sdk/            window.lab
│   └── generator/      prompts, OpenRouter, the validation loop
├── templates/          starter tools (also the AI's examples)
├── tests/              Playwright suites and benches (unit tests sit beside the code)
├── scripts/            build, deploy, sounds, checks, landing
├── infra/www-redirect/ www → the bare domain
├── docs/               this folder, features, plans, rules
├── deploy.json         public addresses of the live deployment
├── firebase.json       Hosting rewrites, headers, Firestore pointers
├── firestore.rules     access control for every collection
└── package.json        workspace root and the npm scripts
```

`bench/results/` holds model-comparison runs and is gitignored.

## Find it here

| You want… | Start here |
|---|---|
| A route or a page | `apps/web/src/app/App.tsx`, then the folder named in [Web app](06-web-app.md) |
| Which implementation a page gets | `apps/web/src/app/services.tsx` |
| The sidebar and beta pages | `apps/web/src/app/nav.ts`, `packages/protocol/src/user-settings.ts` (`BETA_FEATURES`) |
| Unfinished feature flags | `apps/web/src/app/features.ts` |
| The tool iframe and its requests | `apps/web/src/sandbox/ToolFrame.tsx`, `controller.ts` |
| Microphone and MIDI | `apps/web/src/sandbox/input.ts`, `apps/web/src/services/sound/raw-mic.ts` |
| The looper | `apps/web/src/sandbox/looper/looper.ts` (host) and `packages/sdk/src/recordings/looper.ts` (what the tool calls) |
| How a tool is executed | `apps/sandbox/src/run.ts` |
| Sandbox security headers | `apps/sandbox/headers.mjs` |
| A `lab.*` method | `packages/sdk/src/lab.ts`, then [REFERENCE.md](../../packages/sdk/REFERENCE.md) |
| A custom element (`<lab-*>`) | `packages/sdk/src/ui/elements/` |
| The tool-file schema or a permission | `packages/protocol/src/manifest.ts` |
| A host ↔ sandbox message | `packages/protocol/src/messages.ts` |
| The builder prompt | `packages/generator/src/prompt/prompt.ts`, `prompt-variants.ts`, `lean-prompt.ts` |
| A Worker route | its area's file in `apps/worker/src/routes/`, tests in `app-<area>.test.ts` in the folder of the same subject (`app.ts` registers them; `index.ts` has feedback, handoff and community images) |
| Free and paid accounting | `apps/worker/src/ai/store.ts`, `apps/worker/src/credits/ledger.ts` |
| Firestore access | `firestore.rules` |
| A template | `templates/<id>.html` and the row in `templates/README.md` |
| The phone shell | `apps/mobile/README.md` and [Phone app](14-phone-app.md) |
| A translated sentence | `apps/web/src/i18n/` and [Languages](15-languages.md) |
| Publish | `scripts/deploy.mjs`, [chapter 9](09-build-deploy-and-config.md) |

## `apps/web` — the React app

```
apps/web/
├── index.html
├── vite.config.ts          React, CSS-module names, /api proxy, the native build's omissions
├── prerender.ts            head tags, sitemap, robots, analytics beacon
├── prerender-snapshots.ts  headless render of the public pages
├── template-manifests.ts   `file.html?lab-manifest` imports only the manifest
├── public/                 icons, manifest, share images, app-versions.json
└── src/
    ├── main.tsx            boot
    ├── platform.ts         IS_NATIVE, site URL, build stamps
    ├── config.ts           sandbox origin
    ├── global.css
    ├── app/                shell, routes, settings, billing UI, nav, flags
    ├── i18n/               catalogs and t()
    ├── native/             Capacitor bridges, compiled only into the phone bundle
    ├── library/            Library, Templates, practice pages, SEO, template loading
    ├── tool/               the saved-tool page
    ├── workshop/           the builder
    ├── sandbox/            ToolFrame and everything the host does for a tool
    ├── practice/           routines
    ├── calendar/
    ├── lessons/
    ├── live/
    ├── videos/
    ├── community/
    ├── profiles/           Discover (feature flag)
    ├── guides/
    ├── excerpts/           MusicXML and the score library picker
    ├── admin/              the staff pages: people, money, system, docs, pictures, models, sound review
    ├── help/
    ├── legal/
    ├── ui/                 shared components (design system)
    └── services/           repository interfaces and their implementations
```

`services/` is the data layer, in folders by subject: `sign-in/`, `account/`, `ai/`, `credits/`, `community/`, `tools/`, `practice/`, `lessons/`, `sound/`, `recordings/`, `files/` and `analytics/`. What they all stand on (`firebase.ts`, `firestore.ts`, `records.ts`, `worker-request.ts`) stays at the top; `app/`, `library/`, `files/`, `sandbox/`, `packages/protocol/src`, `scripts` and `tests/e2e` are laid out the same way. A file in `services/` is an interface with a guest and an account implementation, a pure module with a test beside it, or a thin client of one Worker route. Nothing in `services/` imports a component. The choice between implementations is `app/services.tsx`, described in [Data model](07-data-model.md).

The largest host files, when you need to know where the weight is: `sandbox/looper/looper.ts`, `sandbox/controller.ts`, `sandbox/ToolFrame.tsx`, `live/LiveRoomPage.tsx`.

## `apps/sandbox` — the tool runtime

```
apps/sandbox/
├── run.html                 the document that runs a tool
├── score.html               the score player (no network, no frames)
├── youtube.html, tiktok.html, facebook.html, instagram.html
│                            one trusted player page per site, each with its own CSP
├── src/run.ts               install lab, receive one tool, run it, forward logs
├── src/players/             loop controls and the bridge the player pages share
├── headers.mjs              the security headers (dev server and production _headers)
├── server.mjs               local static server that sends those headers
├── config.mjs               origins, from the environment
└── public/sounds/, public/scores/   samples and the bundled score library
```

`headers.mjs` is the only copy of the sandbox CSP. Do not paste those headers into another file. `scripts/build-prod.mjs` turns them into Cloudflare's `_headers`.

## `apps/worker` — hosted AI and the account API

```
apps/worker/
├── src/index.ts         entry: feedback, handoff, community images, deploy-meta, cron
├── src/app.ts           the /free/* Hono app: setup, middleware, and the order the routes register in
├── src/app-context.ts   what the app's parts share: its deps, and the one context each route group gets
├── src/config.ts        every setting, read from wrangler.toml's vars
├── src/deploy-meta.ts   which commit is live, for the deploy script
├── src/routes/          the routes by area: account, relay, pool, billing, ai, admin, reward-feedback,
│                        moderate, pictures, song-studio, codes, stripe-webhook
├── src/accounts/        who is asking (auth.ts: Firebase ID tokens, App Check), sign-in links, the welcome email
├── src/admin/           the staff side: reports, the daily alert, Admin → Docs, the admin chat, IndexNow
├── src/ai/              AI builds and requests: run-engine.ts (every request, free or paid), the free allowance
│                        (store.ts), what a call cost, refusals, OpenRouter's credit, and what the model reads
├── src/community/       what people publish: the publish check, a report's email, a tool's share image
├── src/credits/         money: the ledger, payments and refunds, Stripe
├── src/feedback/        what people write to us: GitHub issues, and feedback that earns credits
├── src/pictures/        the drawn picture on a new tool's card
├── src/song-studio/     tickets and limits for separating a song (stems.ts) and writing its notes (notes.ts)
├── src/teaching/        a live lesson's room, for the paid relay, and signed completion codes
├── src/test-app.ts, test-d1.ts   what the tests share: setup(), and D1 on Node's SQLite
├── migrations/          D1, 0001 through 0025
└── wrangler.toml        vars, the D1 binding, the cron
```

A test sits beside the file it tests; an `app-<area>.test.ts` asks through the whole app and sits with its subject. A new file goes in the folder of what it is for; the top of `src/` is for what every folder shares.

`index.ts` is the file that reads secrets. A missing secret omits that capability (no Stripe keys means checkout answers that billing is not open). The route list is in [Integrated services](13-integrated-services.md) and [Authentication](12-authentication-and-authorization.md).

## `apps/server` — local generation API

`main.ts` loads `.env`, listens on `127.0.0.1` only, and serves `app.ts`: `/api/status`, `/api/models`, `/api/generate`, `/api/plan`, `/api/lesson`, plus run lookup and cancel. `sources.ts` reads the SDK reference and the templates from disk on each request, so an edit shows up without a restart.

The live site is built with `VITE_API=off` and never calls `/api`.

## `apps/mobile` — the phone shell

Capacitor projects under `ios/` and `android/`, configured by `capacitor.config.ts`. The web assets come from `apps/web/dist-native`. Native plugins (sign-in, audio session, saving a file, the offline sandbox scheme) live in the iOS and Android projects. How they fit the web app is [Phone app](14-phone-app.md). How to compile them is `apps/mobile/README.md`.

## `packages/protocol` — the shared contract

Every schema both sides of a boundary share. Import `zod-config.ts` first in each schema module (`jitless`).

| File | Owns |
|---|---|
| `manifest.ts` | `SDK_VERSION`, categories, permissions, size limits, the tool schema |
| `tool-file.ts` | parse and serialize the single-file format |
| `messages.ts` | every host ↔ sandbox message |
| `lint.ts` | static rules on tool source, before it runs |
| `settings.ts`, `user-settings.ts` | a tool's settings, and the musician's preferences |
| `generate.ts`, `lesson.ts`, `planner.ts`, `help.ts` | the AI request and event shapes |
| `excerpt.ts`, `audio.ts`, `youtube.ts`, `video.ts`, `media.ts` | score excerpts and the players |
| `takes.ts`, `looper.ts`, `memory.ts`, `export.ts`, `open-link.ts` | recording, shelves, files, allowed links |
| `guide.ts`, `glossary.ts` | page tips and the shared vocabulary |

`SDK_VERSION` is `"0"`. Categories are Metronome, Play-along, Rhythm, Ear training, Technique, Sight-reading and Theory. Permissions are `microphone`, `midi`, `youtube`, `audio`, `video`, `media`, `export` and `record`.

## `packages/sdk` — `window.lab`

`lab.ts` makes and freezes `window.lab`. `lean.ts` loads the parts one tool needs for it (the sandbox); `index.ts` has every part (downloaded tools, tests). The modules are in folders by subject: `sound/`, `timing/`, `music/`, `chords/`, `theory/`, `score/`, `song/`, `reading/`, `input/`, `recordings/` and `saving/`; how they fit is in [Practice SDK](05-practice-sdk.md). Custom elements are one file each under `ui/elements/`, registered from `optional.ts`. The prose contract is `REFERENCE.md`.

## `packages/generator` — AI

| File | Does |
|---|---|
| `generate.ts` | generate → extract → validate → repair |
| `prompt/`: `prompt.ts`, `lean-prompt.ts`, `prompt-variants.ts` | the system prompt. Default variant is `lean-v1` |
| `prompt/example-picker.ts` | which templates a request sees |
| `checks/`: `extract.ts`, `structure.ts`, `sdk-check.ts` | pull the HTML block out and reject a bad tool |
| `models/openrouter.ts` | streaming chat |
| `models/pick-model.ts` | Auto's choice of model |
| `assistants/`: `lesson.ts`, `planner.ts`, `help.ts` | the other three hosted tasks |
| `examples/` | one-tool copies of templates that were merged away, still shown to the model |

The package uses `fetch` only and receives its documents as arguments. That is why the same code runs in the browser, in Node, and in Workers.

## `templates/` — starter tools

Each file is a complete tool. `templates.test.ts` checks the manifest, the sandbox lint, presettable settings, `lab.result`, and review support. `templates/README.md` says what each one shows. The catalog by category:

| Category | Templates |
|---|---|
| Metronome | `standard-metronome` |
| Play-along | `chord-play-along`, `groove-pads`, `looper`, `score-player`, `song-studio` |
| Rhythm | `polyrhythm-trainer`, `rhythm-reading`, `trade-fours` |
| Ear training | `interval-ear` (Ear Trainer) |
| Technique | `chromatic-tuner` (Tuner and Drone), `tab-riff-trainer`, `vocal-warm-ups` |
| Sight-reading | `note-reader` (Staff Reader), `sight-reading-listen` (Play It as Written) |
| Theory | `fretboard-shapes`, `key-signature-reader`, `staff-paper`, `theory-calculator` |
| Off the list since 19 December 2026 | `chord-change-minute`, `gap-click-ramp` (Timing Trainer), `keyboard-shapes`, `practice-randomizer`, `sing-back`, `staff-writer`, `video-loop-practice` (Loop a Passage): `UNLISTED_TEMPLATES` in `templates/catalog-status.ts`. Their pages, links and routines still open, and the AI builder still reads them |

Several of those files are two or more older tools behind one mode switch. The AI still sees the retired one-tool versions from `packages/generator/examples/` (`RETIRED_EXAMPLES` in `prompt-variants.ts`). Hiding or deleting a template on the live site, without removing the file, is the Firestore catalog in [Data model](07-data-model.md#template-catalog-status).

## `scripts/`

| Script | npm script | Purpose |
|---|---|---|
| `build-prod.mjs` | `build:prod` | Production builds. `native` is the phone bundle |
| `deploy.mjs` | `deploy:app`, `deploy:sandbox` | Publish app, sandbox, worker, or rules. Also `row` for the rollback log |
| `checks.mjs` | `checks` | The recorded typecheck, lint, unit tests and Worker tests |
| `release-select.mjs` | `checks -- release`, `checks.mjs plan` | Which browser specs a release runs: those the changes since the last passing release reach (import graph included), or all |
| `land.mjs`, `deploy-parts.mjs` | `land` | The only way onto main: one landing at a time, release checks on the exact commit, main fast-forwarded, the parts the change needs deployed |
| `status.mjs` | `status` | Live commits, worktrees, claims, resume files |
| `who.mjs` | `who` | Unfinished branches and worktrees, and which Claude account is on each |
| `claim.mjs`, `board.mjs` | `claim`, `board` | Path claims, retired 19 December 2026 (who is on what is in HANDOFF.md) |
| `render-sounds.ts`, `render-piano.ts`, `render-drums.ts` | `sounds`, `sounds:acoustic` | The sample library |
| `render-band-samples.ts` and `build-*.ts` | `sounds:band` | The band's grooves, comping and bass phrases |
| `benchmark.ts` | `bench` | The same prompts through several models |
| `golden-path.ts` | `golden-path` | The live daily-five pages, after a deploy |
| `social-images.ts`, `card-thumbs.ts`, `template-images.ts` | `social-images`, `card-thumbs` | Icons, the home image, template cards |

Sound sources, licences and how to rebuild them are in [band sound](../features/tools/band-sound.md).
