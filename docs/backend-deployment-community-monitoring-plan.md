# Music Lab: backend, deployment, community and monitoring plan

Nov 29, 2026

## Summary

Build the Firebase backend your rewrite plan already has seams for, and put one new safeguard in front of public publishing. On rewrite, tools are real code running in a sandbox, so the catalog can't go public until generated code is checked automatically and the sandbox's one data leak is closed.

**Recommendations at a glance**

1. **Backend:** Firebase Auth with anonymous sign-in first, so today's guests keep their tools when they make an account. Firestore holds tools, versions and progress. The existing Hono API runs in a Cloud Function behind Auth, App Check and per-user daily limits.
2. **Deployment:** two Firebase Hosting sites (app and sandbox, kept on separate domains as the security doc requires), Functions on the Blaze plan, and GitHub Actions running the typecheck, Vitest and Playwright suites you already have. Expect close to $0 a month at small scale, plus AI.
3. **Community:** launch the searchable public catalog from your ideation notes, seeded with your first community batch, and back it with the session results and presets ideas so Today's Practice and teacher packs have data to stand on. Remix is just "copy this tool into my workshop", which the app can almost do today.
4. **Monitoring:** Sentry on the app, a per-tool count of sandbox errors (so broken published tools surface), Cloud Logging on the API, and an AI spend log built from the cost OpenRouter already reports on every generation.

**What the rewrite branch has today** (pushed Nov 29, 2026)

| Area | State |
| --- | --- |
| Layout | Monorepo: apps/web (Vite + React), apps/sandbox, apps/server (Hono); packages/protocol, generator, sdk |
| Tools | One HTML file per tool: a JSON manifest plus markup and scripts written against the Practice SDK (window.lab). Up to 256 KB; seven categories; optional microphone and MIDI permissions |
| Sandbox | Separate-site iframe with scripts only, strict CSP, typed and size-limited messages, a watchdog, and hostile-tool tests |
| SDK | Clock, sampled sound (MuseScore MS Basic, about 11 MB of MP3s), theory, notation, random, UI components, save and load, mic and MIDI events |
| AI generation | OpenRouter, default Claude Opus 5.5 at high effort; bring your own key (encrypted in the browser) or a server key; lint, auto-repair up to twice, refine, versions; usage and cost logged |
| Accounts and data | A local guest with a random ID; tools and every version in IndexedDB; progress in localStorage; export and import as .html |
| Templates | 14 working tools, also used as AI examples |
| Not built | Accounts, a real database, community publishing, moderation, billing (Stripe from main is gone), hosting, CI |

## How this plan builds on your ideation

Most of the plan agrees with your notes. The ideation adds one thing the backend must carry: practice history, routines and teacher packs, not just tools. The main differences are where the public catalog pages are rendered and how big the first catalog should be.

| Your idea | Where | Plan's take | What it means here |
| --- | --- | --- | --- |
| Searchable public catalog, one page per tool | ideas.md, priority | Agrees | The first launch step and the main growth loop |
| Keep the runner on Vite; consider Next.js for catalog pages later | ideas.md | Differs slightly | Render /tools/:slug in a Cloud Function behind the Hosting CDN, so catalog pages need no second framework |
| Measure which searches bring people in and how many start practicing | ideas.md | Extends | Google Search Console plus a "practice started" event, both in Monitoring |
| Today's Practice, review what you missed, personal benchmarks | ideas.md 1, 2, 6 | Extends | Needs session results saved per user: sessions and routines collections |
| Lesson notes to practice pack; teacher packs | ideas.md 3, 4 | Agrees, extends | A packs collection with share links; the teacher loop in Community |
| Session results event (SDK idea 11) | sdk-expansion.md | Agrees, makes it core | The one SDK change the backend depends on most; build it before routines |
| Configurable tool presets (SDK idea 12) | sdk-expansion.md | Agrees, makes it core | Presets are what packs, routines and "share a configured drill" store |
| Seeded exercise generation (SDK idea 5) | sdk-expansion.md | Agrees | A seed plus a preset fully describes a shared or assigned exercise |
| Check an exercise result with a completion code | custom-tool-ideas.md | Extends, answers your open question | A code signed by the API proves which exercise and settings ran and that the record wasn't edited; it can't prove the playing was honest, since tools run on the student's device |
| User audio, take capture, MusicXML import (SDK ideas 9, 10, Aria) | sdk-expansion.md | Agrees with keeping them host-side | Keep audio on the device; no cloud audio storage in this plan |
| Community starters inspired by musictheory.net, first batch of three | custom-tool-ideas.md | Agrees | Launch community publishing with that batch; search pages cover all 14 templates from day one |
| Firebase seams; Firestore "or Postgres" | rewrite-plan.md | Agrees, picks Firestore | Every query in this plan is per user or per tool, which Firestore handles well |
| New tool history on /new | rewrite-plan.md | Agrees | Stays local first; syncs with the rest of the library on sign-in |
| Sandbox known gaps; per-tool subdomains if needed | sandbox-security.md | Extends | Close the navigation leak before public publishing; per-tool subdomains still not needed |
| Feedback form through Formspree | ideas.md | Agrees | Enough until a Discord makes sense |

## Backend architecture

The recommendation is to fill in the seams in docs/rewrite-plan.md with Firebase adapters, and add only what community publishing needs. The app already talks to AuthService, ToolRepository, ProgressRepository and ToolGenerator, so the pages shouldn't change.

```mermaid
flowchart LR
  web["apps/web (Vite + React)<br/>Firebase Hosting site 1"]
  sandbox["apps/sandbox iframe<br/>Firebase Hosting site 2, separate domain"]
  auth["Firebase Auth + App Check"]
  fs[("Firestore")]
  api["apps/server (Hono)<br/>Cloud Function"]
  or["OpenRouter"]
  check["Playwright checker<br/>Cloud Run job"]
  gcs[("Cloud Storage<br/>share images")]
  web --> auth
  web -- "security rules" --> fs
  web -- "postMessage" --> sandbox
  web -- "generate, publish, report" --> api
  api --> or
  api --> fs
  api --> check
  api --> gcs
```

The app reads and writes Firestore directly under security rules; only AI generation and publishing go through the API, which holds the server key.

### Auth

- **Firebase Auth, anonymous first.** Every visitor gets an anonymous Firebase user instead of the local guest ID. When they sign in with Google, Apple or an email link, link the account so their tools stay with them.
- **Migrate local tools on first sign-in.** Read the IndexedDB tools and versions and write them to Firestore under the new user. Keep IndexedDB as an offline cache.
- **Keep IDs opaque**, as the plan says. Public pages show a handle the user picks, never an email.

### Data model (Firestore)

| Collection | Holds | Notes |
| --- | --- | --- |
| users/{uid} | handle, display name, avatar, role (member, trusted, moderator, admin), created\_at | Role drives publish rights |
| users/{uid}/tools/{toolId} | the ToolRecord fields that exist today | Private library, owner-only rules |
| users/{uid}/tools/{toolId}/versions/{n} | the ToolVersionRecord (manifest, html, kind, label, usage), plus the tool's settings schema once presets exist | Tool HTML is capped at 256 KB, under Firestore's 1 MiB document limit |
| users/{uid}/progress/{toolId} | what the tool saved with lab.save (100 KB cap) | Replaces localStorage |
| users/{uid}/sessions/{id} | one finished session: tool, version, preset, seed, duration, reps, named measurements | From the session results idea; feeds history, missed-item review and benchmarks |
| users/{uid}/routines/{id} | Today's Practice: ordered drills with minutes and a preset each | ideas.md item 1 |
| users/{uid}/history/{id} | New tool history entries | Synced from IndexedDB on sign-in |
| packs/{packId} | a teacher's pack: drills (public tool version + preset + seed + goal), owner, share token | Opens without sign-in; saving progress needs an account |
| packs/{packId}/recaps/{uid} | a student's recap and signed completion codes | Only written when the student chooses to send it |
| publicTools/{slug} | a frozen copy of one version: manifest, html, author uid and handle, basedOn, status, counts | Separate from the private copy, so editing your tool never changes the public one until you republish |
| publicTools/{slug}/events | daily rollups of plays, practice starts, remixes | Feeds trending and creator stats |
| reports/{id} | tool slug, reporter, reason, status, moderator | Moderation queue |
| generations/{id} | uid, model, tokens, cost, duration, outcome, key source (server or own) | AI cost tracking and per-user limits |

Firestore security rules do most of the authorization: owners read and write their own library; anyone reads published public tools; only the API writes publicTools and generations.

### AI generation API

The Hono app in apps/server becomes a Cloud Function, as the plan says. Before it holds a server key:

1. **Verify the Firebase ID token and the App Check token** on every request.
2. **Per-user limits:** for example a few server-key generations a day for anonymous users and more for signed-in ones, counted in the generations collection. Bring-your-own-key users skip the limit, since their requests go straight to OpenRouter.
3. **A cheaper default model for the server key.** Opus 5.5 at high effort is a good default for people paying with their own key. For free server-key builds, start with a cheaper model and offer Opus as the upgrade.
4. **A monthly spend ceiling** on the server key, checked before each call (main had this; bring it back), plus OpenRouter's own key spending limit as a backstop.
5. **Write every generation's usage** to the generations collection. The server already logs model, tokens and cost; store it instead of only printing it.

### Publishing pipeline

On rewrite a tool is real code, so publishing needs more checks than main's text-only moderation.

1. **Validate:** parse the tool file, check the manifest schema and run lintToolHtml (both exist).
2. **Run it headless:** load the tool in the real sandbox with Playwright in a Cloud Run job, play it for a few seconds, and reject it on load errors, runaway CPU or a watchdog kill. The hostile-tool tests show how.
3. **Screen the text:** title, description, instructions and visible strings through a moderation model.
4. **Flag risky patterns for a human:** password or email inputs, forms, or code that sets location. Those are how a tool could fake a sign-in box and use the known navigation leak to send what someone types.
5. **Queue or publish:** new creators go to a review queue; trusted creators publish straight away. Store the frozen copy in publicTools.

Close or narrow the navigation leak from docs/sandbox-security.md before the public catalog opens, because published tools are the first time strangers' code runs on other people's screens.

### Storage and files

| Data | Where |
| --- | --- |
| Tools, versions, progress, public catalog | Firestore |
| Sound library (about 11 MB of MP3s) | The sandbox Hosting site, with long immutable cache headers |
| Share images for public tool pages | Cloud Storage, made when a tool is published |
| Exported .html tool files | Generated in the browser, as today |

### Billing

The rewrite dropped main's Stripe credits. Don't rebuild them until people want more than the free allowance. When they do, main's design (prepaid credits, a signed Stripe webhook, reserve before the call and settle after) is still the right one, and it maps onto a Firestore transaction. A teacher subscription is the likelier business later.

### API surface

Most reads and writes go straight from the app to Firestore under security rules. The API stays small.

| Route | Purpose | Auth |
| --- | --- | --- |
| GET /api/status, /api/models | Exists today | Public |
| POST /api/generate | Exists today; add token checks and limits | Firebase user + App Check |
| POST /api/publish | Run the publishing pipeline for one version | Signed-in user |
| POST /api/report | Report a public tool | Signed-in user |
| POST /api/admin/review | Approve or reject a queued tool | Moderator |
| POST /api/sessions/sign, POST /api/results/verify | Sign a finished session as a completion code; let a teacher check one | Student; teacher |
| /tools/:slug, /practice/:need | Catalog and practice-need pages, rendered by a Function and cached by Hosting's CDN | Public |
| /p/:packId | Open a teacher's practice pack | Public link |

## Deployment

Recommendation: Firebase, as the rewrite plan already assumes. It gives you anonymous Auth, App Check and two Hosting sites without building any of them, and everything that matters fits inside its no-cost allowances at small scale. Cloudflare is the fallback if the sound library's bandwidth ever gets expensive.

### Options compared

| Option | Fit with rewrite | Main catch |
| --- | --- | --- |
| **Firebase: Hosting x2, Functions, Firestore, Auth, App Check** | The plan's seams are written for it; Hono runs in a Cloud Function | Functions need the pay-as-you-go Blaze plan; Hosting bandwidth past 360 MB a day is billed |
| Cloudflare: Workers, D1 or KV, two Pages sites | Hono runs on Workers unchanged; no egress fees | You build auth and abuse protection yourself |
| Vercel or Netlify plus Supabase | Fine for a Vite app | A third set of seams; Postgres instead of documents |

### Environments

| Environment | Trigger | Notes |
| --- | --- | --- |
| Local | npm run dev, plus the Firebase emulators for Auth and Firestore | Tests run against emulators, never real data |
| Preview | Every pull request | Hosting preview channels for both sites; a test OpenRouter key with a tiny limit |
| Production | Merge to main or a tag | A separate Firebase project, so preview mistakes can't touch real users |

Two Firebase projects (staging and production) is enough. Generate firebase.json headers from apps/sandbox/headers.mjs in the build, as the security doc says, and keep the sandbox on its own web.app site so it never shares a registrable domain with the app.

### CI/CD (GitHub Actions)

The repo has no workflow yet, but it already has the checks.

1. **On pull request:** npm ci, npm run typecheck, npm test, then npm run test:e2e with Playwright's Chromium (the hostile-tool sandbox tests are the most important ones to keep green). Deploy both sites to a preview channel and comment the URLs.
2. **On merge:** deploy Hosting, Functions and Firestore rules and indexes to production, then run a short smoke test (load the app, open one template, run one generation with a mocked model).
3. **Rules tests:** add Firestore security-rules tests in the emulator before the first real user, since rules are most of the authorization.
4. **Secrets:** the OpenRouter server key lives in Cloud Secret Manager via Functions secrets, never in the repo or the web build.

### Cost at small scale

| Item | No-cost allowance | Past it |
| --- | --- | --- |
| Hosting (both sites) | 10 GB stored, 360 MB transferred a day | $0.026 per GB stored, $0.15 per GB transferred |
| Cloud Functions (Blaze) | 2M invocations a month | $0.40 per million |
| Firestore | 50K reads, 20K writes, 20K deletes a day; 1 GiB stored | Google Cloud pricing |
| Auth | 50K monthly active users | Google Cloud pricing |
| App Check | No cost, subject to provider quotas | — |
| Sentry, PostHog, uptime checker | Free tiers | — |
| OpenRouter (server key) | None | What you allow through the per-user limits and the monthly ceiling |

A hobby launch should cost a domain plus AI. The sound library is the one line to watch: at 360 MB a day of free transfer, a few hundred new players a day who each load several instruments would start incurring cents. If that grows, serve the samples from a CDN with free egress, which means updating the sandbox CSP's connect-src.

## Community

Recommendation: start narrow with guitarists and bassists who take lessons, plus the teachers who give them, and grow through search and shared tool links rather than ads. Your ideation notes already pick the right first move: a public catalog with one searchable page per tool.

### Who it's for

| Group | What they want | What brings them back |
| --- | --- | --- |
| Students between lessons (first) | Turn a lesson's notes into something to practice tonight | Their library, Today's Practice, the teacher's pack |
| Private teachers (second) | Make a drill once, send it to every student | Practice packs, seeing who practiced (with the student's consent) |
| Self-taught players | A good free ear trainer, tuner or chord drill found through search | A catalog worth browsing, trending tools |
| Creators (from the above) | Credit and an audience for tools they made | Profile page, play and remix counts |

### Launch plan

1. **Seed the catalog** before anyone sees it: search pages for all 14 templates, then the first community batch from your notes (staff note recognition, keyboard note finding both ways, interval ear training), with staff construction and the Roman numeral decoder next. Fewer, polished tools beat a big empty-feeling shelf.
2. **Publish search pages first**, as ideas.md says: one page per tool, titled for the need ("interval ear training", "metronome with silent bars"), playable without an account, with a sitemap and share previews.
3. **Private beta** with 10 to 20 people you know: your teacher, bandmates, teachers they know. Watch them build a tool from real lesson notes.
4. **Communities where players ask for practice help:** r/Guitar, r/Bass, r/musictheory, r/jazzguitar, r/WeAreTheMusicMakers, guitar and teacher Discords. Post a useful tool, not an announcement, and follow each subreddit's self-promotion rules.
5. **Short videos:** 20 to 40 second clips of "paste your lesson notes, get a practice tool" on YouTube Shorts, Instagram and TikTok. The mic tools (tuner, pitch match) demo especially well.
6. **Builder audiences** once it's stable: Show HN and Product Hunt, framed around AI-written tools that run in a locked-down sandbox. The security doc and hostile-tool tests are a good story there.
7. **Teacher outreach:** a "for teachers" page and direct messages to 20 teachers offering a generous free allowance.

### Creator incentives

- Public creator profiles with play and remix counts.
- More free server-key generations for creators whose tools get played.
- "Staff picks" and "trending" shelves on the catalog.
- Trusted-creator status (a few approved tools, no upheld reports) that skips the review queue.
- Credit on every remix, through the basedOn link that tool records already have.
- Later: teachers sell premium practice packs, with a revenue share.

### Moderation for published tools

Published tools are code, so moderation is mostly automatic checks before publish (see the publishing pipeline in Backend) plus people afterward.

- A report button on every public tool; a few reports hide it until a moderator looks.
- A small admin page: queue, approve, reject with a reason, ban a creator.
- Rate limits on publishing for new accounts.
- A short community guideline page and a takedown contact.
- A rule that no tool may ask for a password or personal details, with any input field like that flagged for review.

### Growth loops

1. **Share loop:** every public tool has a link that plays without sign-in and ends with "Make your own from your lesson notes". The .html export already lets people pass tools around; add a link back to Music Lab in exported files.
2. **Teacher loop:** a teacher builds a practice pack (ideas.md, item 4) and sends one link; students sign in to save progress. Each teacher brings their students.
3. **Remix loop:** "Remix" on every public tool copies it into your workshop, the way templates fork today, and credits the original.
4. **Search loop:** each public tool and practice need gets its own indexable page, measured by which queries bring people in and how many start practicing.

### Where people talk

The feedback form your ideas doc mentions is enough at first. Start a Discord server once there are about 50 active users, with channels for tool requests, feedback and showing off, and send a monthly email of new and trending tools.

## Monitoring

Recommendation: a handful of free tools plus one admin page you build yourself. Two signals are specific to this app: AI spend on the server key, and tools that break inside the sandbox.

| Need | Tool | What to set up |
| --- | --- | --- |
| App errors | Sentry (@sentry/react) on apps/web | Release tagging from CI, source maps, the opaque user ID on events (never an email) |
| Tool errors | Your own: the host already receives every tool's console and load errors | Count errors per public tool and version, store daily totals; a tool that starts throwing gets flagged or unpublished. Never send the tool's own data to Sentry |
| API logs | Cloud Logging for the Cloud Function | Turn today's console line into structured JSON: route, uid, model, tokens, cost, duration, outcome |
| Uptime | Better Stack or UptimeRobot free tier | Checks every few minutes on the app, the sandbox's run.html and /api/status |
| AI cost | An admin page on the generations collection, plus OpenRouter's own activity page | Spend per day, per user and per model; repairs per generation; failure rate; server key versus own key |
| Product analytics | PostHog free tier on the app only, never inside the sandbox | Funnel: visit, open a tool, first generation, first save, sign-in, first publish, first remix |
| Search discovery | Google Search Console | Which queries and catalog pages bring people in, paired with a practice-started event, as ideas.md asks |
| Practice outcomes | Your own, from the sessions collection | Sessions finished, practice minutes and returning practicers; the best sign the product works |

### Alerts

| Alert | Threshold | Channel |
| --- | --- | --- |
| Server-key AI spend | 80% and 100% of the monthly ceiling | Email and phone push |
| One user burning generations | Over their daily limit, or many repairs in a row | Email; the limit stops them automatically |
| Error spike | Sentry: a new issue, or 10x the hourly baseline | Email |
| Broken public tool | A tool's load-error rate above a set share of plays | Email; hide it automatically past a higher threshold |
| Sandbox escape attempt | The host refuses a message or removes a frame for navigating | Log it per tool; email on any public tool |
| Site down | 2 failed uptime checks in a row | Phone push |
| Moderation queue | More than 20 items or older than 48 hours | Email |

Route everything to one place you actually read: email plus push from the uptime tool, and a Discord or Slack channel once a second person helps.

### What to track weekly

- Weekly practice sessions finished and practice minutes, then active players and creators
- Plays per active user, and share-link plays from people who aren't signed in
- Visitor to first generation, and first generation to a saved tool
- AI cost per generation and per saved tool, and how often auto-repair was needed
- New public tools, reports, and time to review

## Open questions

- [ ] Firebase as planned, or Cloudflare? This doc recommends Firebase for the built-in Auth and App Check.
- [ ] How many free server-key generations per user per day, and on which model? That sets your worst-case monthly AI bill.
- [ ] Who is it for first: students practicing between lessons, or teachers making packs for students? It changes the launch channels.
- [ ] How will you close the sandbox's navigation leak before the public catalog opens?
- [ ] Do you want to review new creators' tools yourself at first, or recruit two or three volunteer moderators from early users?
- [ ] When do you bring billing back, and as credits, a teacher subscription, or both?
- [ ] Build the session results and presets SDK ideas before Today's Practice and teacher packs? This plan assumes yes, since both depend on them.
- [ ] Render catalog pages in a Cloud Function, or adopt Next.js for them as ideas.md suggests?

## Sources

Code: the rewrite branch of bgoonz/MusicLab at commit 62dc048 (README, docs/rewrite-plan.md, docs/sandbox-security.md, docs/ideation, apps and packages), read Nov 29, 2026.

Prices as read on Nov 29, 2026:

- [Firebase pricing](https://firebase.google.com/pricing)
- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
