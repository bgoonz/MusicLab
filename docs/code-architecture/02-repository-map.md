# 2. Repository map

## Top level

```
Music Tool/
├── apps/                 four deployable/runnable applications
│   ├── web/              the React app (Firebase Hosting)
│   ├── sandbox/          the page that executes tool code (Cloudflare Pages)
│   ├── server/           local-only generation API (Hono on Node)
│   └── worker/           free-AI + feedback API (Cloudflare Workers + D1)
├── packages/             shared libraries, never deployed alone
│   ├── protocol/         zod schemas + types shared by everything
│   ├── sdk/              the Practice SDK (window.lab)
│   └── generator/        OpenRouter client, prompts, validation loop
├── templates/            40 starter tools; also the AI's examples
├── tests/e2e/            Playwright browser tests
├── tests/live/           the two-browser live-lesson test (Firebase emulators)
├── scripts/              build, deploy, sound rendering, benchmarks, social images
├── infra/www-redirect/   a tiny Worker: www.practicelabmusic.com → the bare domain
├── docs/                 handoff, rules, plans, proposals, this folder (index: docs/README.md)
├── bench/results/        model-comparison runs (gitignored)
├── firebase.json         hosting rewrites + headers (with a report-only CSP)
├── firestore.rules       access control for every Firestore collection
├── firestore.indexes.json
├── deploy.json           public addresses of the live deployment
├── playwright.config.ts  e2e config, incl. a synthesised fake microphone
├── playwright.live.config.ts  the live-lesson config (two browsers, emulators)
├── firebase.emulators.json    Auth :9099 and Firestore :8080 for that test
├── vitest.config.ts
├── tsconfig.json         one config for the whole monorepo
└── package.json          workspace root + all scripts
```

Two directories at the root — `app/` and `dist/` — are **leftovers from an unrelated earlier
project**. They are empty or stale, untracked by git (`git ls-files app dist` returns nothing), and
`dist/` is gitignored. Nothing in the current build references them. They can be deleted.

## `apps/web` — the React app

```
apps/web/
├── index.html                 Vite entry (becomes the app shell)
├── vite.config.ts             React plugin, CSS-module naming, /api proxy, bench middleware
├── prerender.ts               build plugin: head tags, sitemap.xml, robots.txt, analytics beacon
├── prerender-snapshots.ts     post-build: renders public pages in headless Chromium
├── template-manifests.ts      Vite plugin: `x.html?lab-manifest` imports only a template's manifest
├── hosting-csp.test.ts        keeps firebase.json's CSP in step with deploy.json
├── public/                    icons, manifest, social share images, Search Console file
└── src/
    ├── main.tsx               waits for Auth and the landing page's code, then renders <App>
    ├── global.css             base styles + shared utility classes
    ├── config.ts              SANDBOX_ORIGIN
    ├── app/                   shell: App, Sidebar (pages listed in nav.ts), providers, settings,
    │                          Plan & billing (Credits), theme, AI, page tips, sign-in card and
    │                          error wording, lazy routes, feature flags, RichText
    ├── help/                  page help: the panel, the page-outline reader, tool context
    ├── library/               Library, Templates page, practice pages, tool cards, template match,
    │                          template manifests and on-demand HTML, SEO copy, file import/export
    ├── tool/                  /t/:id run page, tool intro, permission badges, open counter
    ├── workshop/              /new and /t/:id/edit: AI bar (Quality), model guide, editor, console
    ├── sandbox/               ToolFrame, controller, input broker, video/media/takes/looper panels,
    │                          markers, mic timing, the save-file gate
    ├── videos/                the YouTube library's forms, playlists and practice player
    ├── practice/              routines: edit, play with the drill timer, recap, shared routines
    ├── calendar/              week/month calendar, drag-and-drop, planner chat
    ├── lessons/               lesson list/detail/new, transcript parsing, AI cleanup hook
    ├── live/                  /live: one-to-one video lessons (call, transcript, recorder, shared metronome)
    ├── audio/                 /audio: practice with your own recording (behind the `audio` flag)
    ├── community/             community list, published tool page, publish panel, ratings
    ├── profiles/              public profiles and posts (hidden until the audit item is fixed)
    ├── history/               BuildNotice: says when a build finished after you left the Workshop
    ├── guides/                /guides: guides, glossary, and their words (messages.ts)
    ├── excerpts/              MusicXML import (zip/xml parsing) and the excerpt picker
    ├── admin/                 admin dashboard, model lab, services list, moderation, bench config
    ├── legal/                 terms and privacy pages (words in messages.ts)
    └── services/              every repository interface + its implementations
```

### `apps/web/src/services` — the data layer

| File                                | Responsibility                                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `auth.ts`                           | `AppUser`, `AuthService`; `LocalAuthService` (guest) and `FirebaseAuthService` (Google)                  |
| `tools.ts`                          | `ToolRecord`, `ToolVersionRecord`, `ToolRepository`, `IndexedDbToolRepository`, `newToolId`, `asNewTool` |
| `firestore.ts`                      | Firestore versions of the tool, progress and lesson repositories                                         |
| `records.ts`                        | `OwnedRecord`, generic `RecordRepository<T>` over IndexedDB and Firestore, `moveRecords`                 |
| `progress.ts`                       | What tools save with `lab.save` (`LocalProgressRepository`)                                              |
| `lessons.ts`                        | `LessonRecord`, `PlanItem`, `newLesson`, `applyDigest`, IndexedDB repository                             |
| `routines.ts`                       | `RoutineRecord`, `Drill`, `SessionRecord`, `recentMissed`, `starterRoutine`, `routineFromLesson`         |
| `calendar.ts`                       | ISO-week maths, `CalendarWeek`, day mutations, streak counting                                           |
| `planner.ts`                        | Builds the planner's JSON context, describes proposals, applies accepted actions                         |
| `excerpts.ts`                       | `ExcerptRecord`, size-trimming for storage, conversion to the SDK's `Excerpt`                            |
| `community.ts`                      | `PublishedTool`, `Review`, Firestore and device implementations, rating helpers                          |
| `user-settings.ts`                  | `SettingsRepository`, localStorage and Firestore versions, legacy migration                              |
| `secrets.ts`                        | AES-GCM encrypted API-key storage with a non-extractable IndexedDB `CryptoKey`                           |
| `generation.ts`                     | `ToolGenerator` interface; server and free implementations; NDJSON stream reader                         |
| `browser-generation.ts`             | Generation with the person's own key; its own chunk, loaded on first use                                 |
| `help.ts`                           | Page help's calls to the Worker (`/free/help`)                                                           |
| `billing.ts`                        | Credits, checkout and refunds through the Worker                                                         |
| `after-startup.ts`                  | Puts work the first view doesn't need after load, when the browser is idle                               |
| `profiles.ts`                       | Tiny per-account profile for the admin dashboard                                                         |
| `analytics.ts`                      | Day-bucketed counters written to Firestore; `NoAnalytics` elsewhere                                      |
| `firebase.ts`                       | Reads `VITE_FIREBASE_*`, initialises app/auth/Firestore, optional GA                                     |
| `latency.ts`                        | Device microphone-latency value in localStorage                                                          |
| `data.ts`                           | Export/import everything as one JSON file; bulk deletes                                                  |
| `move.ts`                           | Resumable guest → account migration for tools and lessons                                                |
| `recent.ts`                         | Which tools this person opened last, per account, on this device only                                    |
| `drill-timer.ts`                    | When a routine drill's timer runs: waits until the tool makes music, holds while it stops                |
| `shared-routines.ts`                | Teacher sharing: a routine shared by link; recaps sent back                                              |
| `completion-codes.ts`               | Worker-signed time report for a shared routine (time with it open, not proof of practice)                |
| `build-history.ts`                  | This device's record of AI builds, changes and fixes, per account                                        |
| `live.ts`                           | Live lessons: WebRTC handshake and transcript under `liveLessons/{roomId}`                               |
| `recordings.ts`                     | Lesson recordings kept in the browser when a folder can't be written                                     |
| `takes.ts`                          | Your own audio (phase 16): saved sections and takes, keyed by the file's name and size                   |
| `public-profiles.ts`                | Public profiles, apart from the private `users/{uid}` record                                             |
| `moderation.ts`, `publish-check.ts` | Publisher warnings and bans, announcements; the publish-time AI check                                    |
| `app-check.ts`                      | Firebase App Check token for Worker requests that spend money; starts on demand, not at startup          |
| `paid-limit.ts`                     | The `paid_limit` answer and `notifyPaidLimit` for `PaidLimitNotice`                                      |
| `youtube-library.ts`                | Saved videos and ordered playlists, and the `VideoResources` a lesson or routine links to                |
| `tool-takes.ts`                     | Takes recorded for tools (`lab.takes`), in their own IndexedDB database, apart from `/audio`'s           |
| `admin-chat.ts`                     | The admin page's calls to the Worker's staff-only `/free/admin/chat`                                     |
| `announcement.ts`                   | The one site-wide banner (`announcements/current`)                                                       |
| `review.ts`                         | FSRS schedule replayed from the session history; what `lab.review` gets                                  |
| `gap-click-measurement.ts`          | The exposure funnel's `practice_start` / `practice_activated` GA4 events                                 |

Every `services/*.ts` file is either an interface with two implementations (guest and account), a
pure module with a Vitest suite beside it, or a thin wrapper over one Worker route. Nothing in
`services/` imports a component.

## `apps/sandbox` — the tool runtime

```
apps/sandbox/
├── run.html         the document that runs a tool (loads src/run.ts, empty body)
├── src/run.ts       bootstrap: installs lab, receives one tool, executes it, forwards logs
├── youtube.html, tiktok.html, facebook.html, instagram.html
│                    one trusted player page per video site, each with its own CSP
├── src/youtube.ts, tiktok.ts, facebook.ts, instagram.ts   each player page's logic
├── src/players/     shared by the player pages: loop.ts (practice controls), bridge.ts (app messages)
├── headers.mjs      the exact security headers (shared by dev server and Pages _headers)
├── headers.test.ts  asserts the headers stay correct
├── config.mjs       SANDBOX_ORIGIN / APP_ORIGINS from env, with local defaults
├── server.mjs       minimal static server so local dev sends production headers
├── vite.config.ts   five entries (run and the four players); dist/ locally, dist-prod/ for deploy
└── public/sounds/ms-basic/   committed MP3 sample library + its MIT licence
```

`headers.mjs` is the single source of truth for the sandbox's CSP, including each player page's
sources (`PLAYER_SOURCES`). `server.mjs` uses it directly,
and `scripts/build-prod.mjs` turns it into a Cloudflare `_headers` file. Never copy those headers
by hand.

## `apps/server` — local generation API

Four files. `main.ts` loads `.env`, builds an OpenRouter client if a key exists, and serves
`app.ts` on loopback only. `app.ts` is the Hono app (`/api/status`, `/api/models`,
`/api/generate`, `/api/plan`, `/api/lesson`). `sources.ts` reads the SDK reference and templates
off disk on every request so edits show up without a restart.

This server **never runs in production** — the live site builds with `VITE_API=off`.

## `apps/worker` — free AI, paid credits and feedback

```
apps/worker/
├── src/index.ts     Workers entry: routes /feedback and /stripe/webhook, else the app; builds the
│                    free and paid OpenRouter clients
├── src/app.ts       /free/offer, status, generate, lesson, plan, help, moderate, budget, upstream,
│                    checkout, credits (+ refund), practice/start|finish|verify, turn
├── src/store.ts     D1 accounting: conditional UPDATEs so two requests can't take the last slot
├── src/ledger.ts    the credit ledger: holds, settles and refunds as single atomic D1 batches
├── src/stripe.ts    Checkout Sessions and webhook signatures (fetch and WebCrypto only)
├── src/payments.ts  the Worker's record of checkouts and events, with a per-payment lock
├── src/upstream.ts  how much OpenRouter credit the paid key has left
├── src/moderation.ts the publish-time check (a low-cost model)
├── src/codes.ts     signed completion codes for shared routines
├── src/config.ts    parses FREE_TIERS / budgets / caps / paid models from wrangler vars
├── src/auth.ts      verifies Firebase ID tokens (and App Check tokens) against Google's JWKS with `jose`
├── src/feedback.ts  POST /feedback → a GitHub issue, rate-limited
├── src/sources.ts   templates + reference bundled at build time (no filesystem on Workers)
├── src/admin-chat.ts    staff-only GET/POST /free/admin/chat: its schema, messages and budget period
├── src/admin-context.ts assembles the docs bundle within a character budget and scrubs secrets
├── src/admin-docs.ts    which docs go in, in priority order (`?raw` imports, so they refresh per deploy)
├── src/docs-library.ts  the whole docs/ folder for Admin → Docs (staff-only GET /free/admin/docs)
├── migrations/      eleven D1 migrations (0001–0011)
└── wrangler.toml    vars, D1 binding, build command
```

`index.ts` is the only file that reads secrets, and it **omits a capability entirely** when its
secret is missing (no Stripe keys ⇒ no `stripe` dependency ⇒ checkout answers "not open yet").
See [13 — Integrated services](13-integrated-services.md).

## `packages/protocol` — the shared contract

Every schema both sides of a boundary agree on.

| File                      | Contains                                                                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `manifest.ts`             | `SDK_VERSION`, `CATEGORIES`, `PERMISSIONS`, `LIMITS`, `ToolManifestSchema`, `ToolSchema`                                                                         |
| `tool-file.ts`            | `parseToolFile` / `serializeToolFile` — the single-HTML-file format                                                                                              |
| `messages.ts`             | Every host ↔ sandbox message, `InputEvent`, `jsonByteLength`                                                                                                     |
| `settings.ts`             | `SettingField`, `resolveSettings`, `SessionResultSchema`, `ReviewItemsSchema`                                                                                    |
| `generate.ts`             | `GenerateRequest`/`Event`, `GenerateUsage`, `ModelInfo`, `FreeTier`/`Offer`/`Status`                                                                             |
| `lesson.ts`               | `LessonDigest`, `DigestLessonRequest`, limits                                                                                                                    |
| `planner.ts`              | `PlannerAction` union, `PlannerReply`, `PlannerRequest`, default planner model                                                                                   |
| `excerpt.ts`              | `Excerpt`, `ExcerptMeasure`, `ExcerptNote`, size limits                                                                                                          |
| `youtube.ts`              | Video ID parsing and the bounded playback options                                                                                                                |
| `video.ts`                | `lab.video`: `readVideoLink` for YouTube/TikTok/Facebook/Instagram, `VIDEO_CAPABILITIES`, player-page messages                                                   |
| `audio.ts`, `media.ts`    | `lab.audio` and `lab.media`: the app's own player for the musician's file (speed, transpose, focus filter, loops)                                                |
| `help.ts`                 | Page help's request and events, size limits, the paths of unfinished features                                                                                    |
| `guide.ts`, `glossary.ts` | Page tips, workflows and the glossary, shared by the app and page help                                                                                           |
| `issues.ts`               | A schema failure as readable lines                                                                                                                               |
| `user-settings.ts`        | `UserSettings` with `.catch()` defaults on every field                                                                                                           |
| `lint.ts`                 | Six static rules checked on generated tool code before it ever runs                                                                                              |
| `export.ts`               | `lab.export`: the 9 allowed file types (PDF checked for scripts and actions by `checkPdf`) with their extensions and media types, the 24 MB cap, `prepareExport` |
| `takes.ts`, `looper.ts`   | The `takes` and `looper` request methods, their actions and the state sent back                                                                                  |
| `zod-config.ts`           | `z.config({ jitless: true })` — imported first by every schema module                                                                                            |

Markers (`MARKERS_MAX`, `MarkerControlSchema`, `tidyMarkers`) live in `media.ts`, because they
belong to a recording rather than to a tool.

## `packages/sdk` — the `lab` object

| File                                        | Gives tools                                                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `index.ts`                                  | `installLab()` — assembles and freezes `window.lab`                                                              |
| `clock.ts`                                  | `lab.clock`: Tone.Transport, meter, swing, count-in, tempo maps, ranges/loops                                    |
| `sound.ts`                                  | `lab.sound`: click, note, chord, sequence, drum, drone, master volume                                            |
| `sound-catalog.ts`                          | Which instruments/drums exist and which notes are sampled                                                        |
| `samples.ts`                                | Lazy MP3 sample loading, MP3 leading-silence trimming                                                            |
| `theory.ts`                                 | `lab.theory`, built on `tonal`                                                                                   |
| `patterns.ts`                               | `lab.patterns`: rhythm grids, grooves, comping, melodies, transforms                                             |
| `voicings.ts`                               | `lab.voicings`: keyboard inversions, guitar shapes, voice leading                                                |
| `parts.ts`                                  | `lab.parts` / `lab.band`: named layers with mute/solo on the downbeat                                            |
| `position.ts`                               | Pure bar/beat/tick maths, tempo maps, range resolution                                                           |
| `notation.ts`                               | `lab.notation`, lazy-loads `abcjs`                                                                               |
| `excerpt.ts`                                | `lab.excerpt`: an imported MusicXML passage as timed notes + ABC                                                 |
| `random.ts`                                 | `lab.random`, including `seeded()` for repeatable exercises                                                      |
| `spaced.ts`                                 | `lab.spaced` and the app's review schedule: FSRS (`ts-fsrs`) with whole-day waits and boxes 1–5                  |
| `randomizer.ts`                             | `lab.randomizer`: functional progressions, one-bar rhythms and scale licks                                       |
| `youtube.ts`, `video.ts`                    | `lab.youtube` (older) and `lab.video`: offer a video through the host                                            |
| `audio.ts`, `media.ts`                      | `lab.audio` (older) and `lab.media`: the musician's own file, played by the app                                  |
| `charts.ts`, `bass.ts`                      | `lab.charts.parse` for chord charts; walking bass lines for `lab.band`                                           |
| `tuning.ts`                                 | `lab.tuning`: reference pitch, temperaments, transposing instruments, solfège; `set()` makes them the tool's own |
| `activity.ts`                               | Tells the host when the tool's clock or sound starts and stops (the drill timer)                                 |
| `input/mic.ts`, `input/midi.ts`             | `lab.mic`, `lab.midi` — events forwarded by the host                                                             |
| `input/analysis.ts`                         | Pitch detection, onset detection, MIDI parsing (also run in the app's worklet)                                   |
| `input/match.ts`                            | `lab.score.match`: early/late/missed/extra scoring                                                               |
| `input/drift.ts`                            | `lab.score.drift`: how time moved while the click was silent                                                     |
| `input/trace.ts`                            | `lab.analysis`: pitch trace, stability, vibrato, range                                                           |
| `input/calibration.ts`                      | Pure microphone-latency maths                                                                                    |
| `input/time.ts`                             | Wall clock ↔ audio clock conversion                                                                              |
| `ui/components.ts`                          | `defineComponents`: registers the `<lab-*>` custom elements (one per file in `ui/elements/`)                     |
| `ui/elements/*.ts`                          | One file per element (`keyboard.ts`, `score.ts`, …); `shared.ts` holds the base class and helpers                |
| `ui/*-layout.ts`, `ui/staff-input-model.ts` | The elements' pure arithmetic (score, pitch trace and tuner strip, note highway, lanes, staff input)             |
| `ui/styles.ts`                              | The base stylesheet and theme variables injected into every tool                                                 |
| `ui/announce.ts`                            | `lab.announce()` — a polite screen-reader status line                                                            |
| `takes.ts`, `looper.ts`                     | `lab.takes` and `lab.looper`: the tool's side of recording, both behind `"record"`                               |
| `markers.ts`                                | Shared marker handling for `lab.media` and `lab.video` (refs by object, id or name; frozen copies)               |
| `midi-file.ts`                              | `lab.notation.toMidi` — Standard MIDI Files from patterns, events or staff items                                 |
| `render.ts`                                 | `lab.render.wav` — an offline render with the SDK's own instruments, for `lab.export`                            |

## `packages/generator` — AI

| File            | Does                                                                                |
| --------------- | ----------------------------------------------------------------------------------- |
| `openrouter.ts` | Streaming chat client, model list, key check, `DEFAULT_MODEL`, `RECOMMENDED_MODELS` |
| `prompt.ts`     | `buildSystemPrompt` (cached prefix) and `buildUserMessage` per mode                 |
| `extract.ts`    | Pulls the ` ```html ` block out of a reply, parses and validates it                 |
| `generate.ts`   | The retry loop: generate → validate → feed problems back → retry                    |
| `lesson.ts`     | Lesson transcript → `LessonDigest`                                                  |
| `planner.ts`    | Calendar chat turn → `PlannerReply` with proposed actions                           |
| `help.ts`       | Page help: the instructions, the site guide, one answer                             |
| `errors.ts`     | What to tell the person when a model run fails                                      |

Runs **unchanged in three environments**: the browser (user's key), Node (`apps/server`) and
Cloudflare Workers (`apps/worker`). That is why it only uses `fetch` and takes its documents as
arguments rather than reading them from disk.

## `templates/` — 40 starter tools

Each is a complete tool file. They are simultaneously library starters, AI few-shot examples and
integration tests for the SDK. `templates.test.ts` enforces the manifest, the sandbox lint rules,
presettable settings, result reporting and review support. [`templates/README.md`](../../templates/README.md)
says what each one shows, and `templates.spec.ts` loads every one in a real browser.

| Category      | Templates                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Metronome     | `gap-click-ramp`                                                                                                                                                                            |
| Play-along    | `chord-play-along`, `chart-play-along`, `groove-pads`, `improv-jam-tracks`, `looper`, `video-loop-practice`, `wait-mode-play-along`, `youtube-practice`                                     |
| Rhythm        | `rhythm-reading`, `silent-bar-drift`, `trade-fours`, `polyrhythm-trainer`                                                                                                                   |
| Ear training  | `interval-ear`, `chord-quality-ear`, `scale-ear`, `functional-ear`, `pitch-match`, `sing-back`, `transcribe-helper`                                                                         |
| Technique     | `practice-timer`, `intonation-drone`, `intonation-long-tones`, `tuner-long-tones`, `chromatic-tuner`, `vibrato-range-coach`, `vocal-warm-ups`, `media-speed-trainer`, `chord-change-minute` |
| Sight-reading | `note-reader`, `note-reading-race`, `sight-reading-placement`                                                                                                                               |
| Theory        | `fretboard-finder`, `keyboard-note-finder`, `chord-voicing-lab`, `roman-numeral-decoder`, `spaced-repetition-quiz`                                                                          |

## `scripts/`

| Script              | npm script                                           | Purpose                                                                                            |
| ------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `build-prod.mjs`    | `build:prod`                                         | Builds both apps with production env from `deploy.json`, writes `_headers` and `deploy-meta.json`  |
| `deploy.mjs`        | `deploy:app`, `deploy:sandbox` (+ `worker`, `rules`) | Build then publish to Firebase / Cloudflare Pages / Workers                                        |
| `render-sounds.ts`  | `sounds`                                             | Renders MP3s from MuseScore's MS Basic SoundFont                                                   |
| `benchmark.ts`      | `bench`                                              | Runs the same prompts through several models, writes `bench/results/*.json`                        |
| `social-images.ts`  | `social-images`                                      | Draws icons and the home share image. Practice pages use painted `social/{slug}.jpg` files instead |
| `grant-credits.mjs` | (none)                                               | Grants credits to an account by hand, e.g. for a reported paid-AI limit                            |
