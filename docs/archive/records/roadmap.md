# Practice Lab roadmap (archived 6 December 2026)

> **Archived, not maintained.** The roadmap's phase table was last updated on 3 December 2026 and its
> last edit of any kind was 5 December. Since then the [session handoff](../../../HANDOFF.md) has
> tracked what is live and the open tasks, and the [proposals](../../proposals/README.md) have held what's
> proposed and ranked. Every open item below is also in one of those, in
> [security work still open](../../security/remaining.md), or in the [Capacitor plan](../../plans/phone-apps/capacitor-app.md).
> Phase numbers stay as stable references, which is why other docs still link here.

Practice Lab turns a lesson or an idea into a custom music practice tool. The tool is a small web app built against the Practice SDK and run in an isolated sandbox. Musicians can practice as guests, then sign in to sync their work when they want it on another device.

**Phase 21 (security audit): the release blocker and every high-priority finding are fixed as of 1 December; some medium-priority items are fixed and the rest are open. The easy leftovers from a 4 December pass are in the repo; [what's still open](../../security/remaining.md) lists the rest.**

The 1 December branches are on `main`. [Pending work](pending-work-branches.md) records what each one did and the numbered decisions. Which 3 December release first carried each task is in [autonomous tasks](autonomous-tasks.md#where-each-task-stands).

This roadmap covers the original rewrite and the work that followed. Phase numbers are stable references. A phase can have shipped features and open work at the same time. Paragraphs that start "Merged 1 December (`branch`)" describe work built on that branch and landed on `main` through `put-together`.

**Merged is not deployed, and deployed is not tried.** What is on the live site, and what nobody has checked, is in the [session handoff](../../../HANDOFF.md). This file does not track deploy commits.

## Phases

| #   | Phase                                                                                         | Status                                                                                                     | Main outcome                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | [Sandbox and protocol](#phase-1--sandbox-and-protocol)                                        | Shipped                                                                                                    | Run generated tools behind a separate-site boundary.                                                                                 |
| 2   | [Practice SDK](#phase-2--practice-sdk)                                                        | Shipped                                                                                                    | Give tool authors shared music, UI, and persistence APIs.                                                                            |
| 3   | [Starter templates](#phase-3--starter-templates)                                              | Shipped                                                                                                    | Provide ready-to-play exercises and examples for generation.                                                                         |
| 4   | [AI generation and revision](#phase-4--ai-generation-and-revision)                            | Shipped                                                                                                    | Build, refine, validate, and repair tools in the Workshop.                                                                           |
| 5   | [Library and Workshop](#phase-5--library-and-workshop)                                        | Shipped                                                                                                    | Open, edit, version, import, and export tools locally.                                                                               |
| 6   | [Microphone and MIDI](#phase-6--microphone-and-midi)                                          | Shipped                                                                                                    | Give tools pitch, attack, and MIDI events for interactive practice.                                                                  |
| 7   | [Accounts and sync](#phase-7--accounts-and-sync)                                              | Shipped                                                                                                    | Keep guest practice local and sync account data through Firebase.                                                                    |
| 8   | [Launch, search, and lessons](#phase-8--launch-search-and-lessons)                            | Shipped                                                                                                    | Put playable tools on the web and turn lesson notes into practice plans.                                                             |
| 9   | [Routines and practice recaps](#phase-9--routines-and-practice-recaps)                        | Shipped                                                                                                    | Practice a timed sequence of drills, review misses, and pick up where you left off.                                                  |
| 10  | [Settings and feedback](#phase-10--settings-and-feedback)                                     | Shipped                                                                                                    | Manage practice defaults, AI, appearance, and data in one place.                                                                     |
| 11  | [Admin dashboard](#phase-11--admin-dashboard)                                                 | Shipped                                                                                                    | See usage, inspect accounts, moderate reports, and check deployments.                                                                |
| 12  | [Practice calendar and planner](#phase-12--practice-calendar-and-planner)                     | Shipped                                                                                                    | Schedule routines and review sessions in week and month views.                                                                       |
| 13  | [Deeper drills and practice media](#phase-13--deeper-drills-and-practice-media)               | Shipped                                                                                                    | Add precise musical practice tools, score excerpts, and YouTube passage practice.                                                    |
| 14  | [Community and teachers](#phase-14--community-and-teachers)                                   | Partially shipped                                                                                          | Build on publishing and remixing with deeper discovery and teacher sharing.                                                          |
| 15  | [Musician profiles and Discover](#phase-15--musician-profiles-and-discover)                   | Built, hidden (`profiles` flag); part of the posts audit item is open, and it hasn't been tried end to end | Give musicians public profiles, posts, and a way to discover each other.                                                             |
| 16  | [Personal recordings and takes](#phase-16--personal-recordings-and-takes)                     | First slice built, hidden (`audio` flag) until the saved audio library exists                              | Practice with a local recording and compare aligned takes.                                                                           |
| 17  | [Billing groundwork](#phase-17--billing-groundwork)                                           | Shipped                                                                                                    | Extend the quota-backed generation service with a paid usage ledger.                                                                 |
| 18  | [About and guides](#phase-18--about-and-guides)                                               | Shipped                                                                                                    | Expand the public About page into a demo and a guide for users and developers.                                                       |
| 19  | [Generation credits and payments](#phase-19--generation-credits-and-payments)                 | Live 2 December; memberships open                                                                          | Build on sponsored usage with purchasable OpenRouter generation credits.                                                             |
| 20  | [Practice-first polish and accessibility](#phase-20--practice-first-polish-and-accessibility) | Done                                                                                                       | Fix what the 30 November hands-on audit found: resume practice fast, and make every tool work by keyboard, screen reader, and phone. |
| 21  | [Security audit fixes](#phase-21--security-audit-fixes)                                       | Blocker and high-priority done; medium partly done                                                         | Fix what the 1 December security audit found. What's left is [security work still open](../../security/remaining.md).                   |
| 22  | [Search discoverability](#phase-22--search-discoverability)                                   | Code deployed; indexing and outreach pending                                                               | Make the site findable by its name and by what its tools do, now that Google has indexed it.                                         |
| 23  | [Mobile apps](#phase-23--mobile-apps)                                                         | Planned (3 December); nothing built                                                                        | iOS and Android apps from the same code, built to pass App Review's rules for AI-made mini apps.                                     |

## Phase details

### Phase 1 — Sandbox and protocol

Generated and imported tools run in an opaque-origin iframe on a separate site. A validated message protocol limits what tools can request from the host, and the content policy blocks tool networking beyond the bundled sound library. A watchdog stops unresponsive tools or tools that navigate their own frame. Browser tests exercise the boundary. See the [sandbox security model](../../security/sandbox-security.md) for the guarantees, known gaps, and deploy checks.

### Phase 2 — Practice SDK

The manifest and `lab` APIs give tools a shared clock, instrument sounds, music theory, notation, random helpers, UI components, and per-tool JSON storage. Authors can compose their own interactions from these building blocks. The [SDK reference](../../../packages/sdk/REFERENCE.md) defines the API and is also used to teach the generator.

### Phase 3 — Starter templates

The [built-in templates](../../../templates/README.md) cover the main practice categories, from metronomes and ear training to rhythm, sight-reading, theory, and play-along. They open directly in the Library, can be forked into a personal tool, provide patterns for AI generation, and serve as integration tests for the SDK. Each template declares settings and reports session results so it can participate in routines.

### Phase 4 — AI generation and revision

The Workshop uses OpenRouter to turn a musician’s request or lesson notes into a tool file. The generation loop validates the manifest and tool code, can repair load errors, and keeps versions when a musician revises a tool. The model picker includes benchmarked choices and adjustable reasoning effort, with medium as the default. The app supports encrypted bring-your-own-key generation, limited hosted free usage, and a local Hono API for development. See phases [17](#phase-17--billing-groundwork) and [19](#phase-19--generation-credits-and-payments) for hosted usage and payments.

### Phase 5 — Library and Workshop

The Library opens saved tools and templates. Tool pages at `/t/:id` run the selected version, while `/new` and `/t/:id/edit` expose the Workshop, its editor, and runtime feedback. Guest tools and their versions live in IndexedDB. Users can fork templates and import or export tool files. The [Workshop history backlog](#workshop-history-and-background-builds) covers builds that continue across navigation.

### Phase 6 — Microphone and MIDI

Tools declare their input needs in the manifest. The host asks for permission, shows when input is active, and forwards pitch, note attacks, timing, and MIDI events. Microphone audio stays with the host. The tuner, pitch-match, and Note Reader templates show these APIs in use. Phase 13 adds latency calibration and more detailed scoring.

### Phase 7 — Accounts and sync

Google sign-in switches guest repositories to offline-capable Firestore implementations. Tool copies, immutable versions, saved progress, and lessons live under `users/{uid}`. The guest-to-account move preserves versions and progress. Firestore rules scope private records to their owner. The app can run locally without Firebase configuration. [Setup](../../setup.md) covers a new machine and the checks.

### Phase 8 — Launch, search, and lessons

The web app is on Firebase Hosting, with the tool sandbox and sound assets served from Cloudflare Pages. The live app and public practice catalog are available at [practicelabmusic.com](https://practicelabmusic.com/). Firebase serves pre-rendered practice pages with descriptive URLs, related exercises, share metadata, and a sitemap. Personal routes use `noindex` and missing pages return a real 404. The [search and indexing runbook](../../features/operations/search-and-indexing.md) covers verification, community pages, and checks after release.

Lessons accepts pasted notes or transcript files, keeps the original, and uses AI to produce editable notes and a practice plan. A plan item can open an existing exercise or send its context to the Workshop to build one. A lesson’s plan can also become a routine in phase 9. Feedback, aggregate usage counts, and Google Analytics are configured for the live web app.

### Phase 9 — Routines and practice recaps

A routine is an ordered set of drills, each with a tool, time target, goal, and preset settings. The timed player captures practice results and produces a recap with a note on where to pick up next time. Users can start from a short warm-up, make a routine from scratch, or turn a lesson’s plan into one. Routine and session records are stored independently.

Tools use `lab.settings` and `lab.result(...)` to participate. Quizzes can opt in to `lab.review`, which brings back recent misses and reports how those items went. The original Today view now lives in the calendar and `/today` redirects there. The responsive shell, routine controls, Library, and Workshop support practice on a phone or tablet. Personal benchmarks remain a separate [backlog item](#repertoire-and-practice-benchmarks).

### Phase 10 — Settings and feedback

`/settings` brings together practice defaults, timer display, microphone calibration, theme, compact Library layout, data controls, and AI preferences. Users can choose their model and effort, manage their OpenRouter key, and give the generator instrument and experience context. Routine presets take precedence over practice defaults. Preferences sync to the account for signed-in users and stay in browser storage for guests.

Data controls include export, import, bulk deletion, clearing guest data, and deleting an account. **Done (branch `phase-10-settings`):** section links include the new Delete area; bulk deletion and account deletion live there behind a modal confirmation dialog (Cancel focused first, typing DELETE for the account) instead of the native prompts; each section says when its settings apply; microphone timing says it's saved per device and has a Reset button. The Formspree feedback form is linked from the footer and the account menu, lets users add an optional reply address, and stays open for another message after sending. Messages from the feedback page (never the email) also become GitHub issues labelled `feedback` through the Worker's rate-limited `POST /feedback`, so requests form a work queue. That needs the `GITHUB_TOKEN` Worker secret. See the [settings and admin design notes](../ideation/admin-and-settings.md) for background.

### Phase 11 — Admin dashboard

The owner-only `/admin` route shows Firestore inventory counts, aggregate product analytics, a read-only user browser, moderation reports, model comparisons, and deployment health. The daily usage counters cover acquisition, tool opens, routines, finished practice, and generation starts, failures, timing, and cost. Keep prompts, lesson content, and keys out of analytics. Google Analytics provides separate web reporting.

The current moderation queue can dismiss reports and unpublish reported tools. **Merged 1 December (`phase-11-admin`):** publisher warnings and bans (`moderation/{uid}`; a ban blocks publishing and reviews in the rules, and the publish panel tells the publisher), a site-wide announcement banner edited from the admin page (`announcements/current`), section links with readable names including the new Announcement section, and destructive moderation buttons restyled as secondary. Follow-up on the same branch: configurable feature flags (`flags/public`, edited on the admin page, read with `useFlag`) and a free-AI budget line in Deployment health (`GET /free/budget`) that warns past 80% and 95% of the period's cap. Richer retention or community reporting remains a follow-up. Revisit precomputed rollups if aggregate reads become expensive.

**Merged 1 December (`feature/admin-services`):** a Services section on the admin page listing every outside service and tool Practice Lab uses (Firebase Hosting, Authentication and Firestore, Google Cloud billing, Cloudflare Pages, Workers, D1 and Realtime, OpenRouter, Google Analytics, Search Console, Rich Results and PageSpeed, Cloudflare Web Analytics, Formspree, GitHub, Stripe, YouTube embeds, the MuseScore SoundFont, the main libraries, and the build and test tools), each with what it's for, links to its dashboards for this project, and whether this build has it set up; the sandbox and Worker are checked live. The list lives in `apps/web/src/admin/services.ts`. **4 December:** Reddit Ads is on that list (account `k4qec00ld4x1`); the [exposure plan](../plans/reaching-musicians/exposure-plan.md#reddit-ads-account) has the dashboard link. Adding the link does not approve spend.

### Phase 12 — Practice calendar and planner

The calendar combines weekly schedules, month views, rest days, notes, and recent practice. Musicians can add or move routines by dragging or choosing a date. Past dates reject new assignments. Completed practice comes from session records, which keeps recaps and calendar history in agreement. Calendar weeks and their planner conversations are stored under `users/{uid}/calendar/{weekId}` when signed in.

The planner works from routines, recent practice and misses, lessons, preferences, the calendar, and available tools. It can propose schedule edits, new routines, drill changes, rest days, and a Workshop handoff for a missing tool. The musician reviews and accepts each change. The planner has its own model choice and can use hosted free assists or a user-supplied OpenRouter key.

**Done on branch `phase-12-calendar` (from the 30 November audit).** An entry whose routine was deleted shows "Routine no longer available" with Replace (keeps its place) and Remove. An Agenda view lists the week chronologically with a Today button and is the default on narrow screens. New routine asks for a name first and saves nothing until it has one.

### Phase 13 — Deeper drills and practice media

- **Musical playback.** The clock supports ranges, repeats, count-ins, tempo ramps, written tempo maps, and practice-speed scaling. Reusable patterns, instrument voicings, and independently controlled backing parts let templates play and adapt real musical material.
- **Scoring and notation.** Performance matching reports offsets, misses, extra inputs, and per-bar results. Latency calibration improves microphone timing. The interactive score supports measure selection, playhead highlighting, and anchors for feedback. Seeded exercises can reproduce the same material.
- **Imported scores.** The host accepts MusicXML and compressed `.mxl` files, lets the musician select a part and range, and exposes that passage to opted-in tools. Rhythm Reading can practice an imported excerpt.
- **YouTube practice.** Tools can offer a video in a separate player that connects to YouTube after the musician chooses to load it. The starter tool saves the video and passage per user, and the player supports fractional start and end points, marking by position, repeat, resizing, and YouTube’s supported playback speeds. The web and sandbox updates are live. A follow-up deployment of the updated free-build generator that failed at the time has been superseded by later Worker releases (the log's latest is from `f82dc53`).

These capabilities ship in Chord Play-Along, Groove Pads, Rhythm Reading, Trade Fours, Chord Voicing Lab, and YouTube Passage Practice. The [SDK proposals](../ideation/sdk-expansion.md) and [tool ideas](../ideation/custom-tool-ideas.md) explain the use cases behind them.

### Phase 14 — Community and teachers

**Shipped.** Users can publish a selected tool version, replace the published version, or unpublish it. The community catalog has search, category filtering, and new or top-rated sorting. Visitors can open a public tool or add a copy to their library to edit. Public tools have ratings out of 10 with optional reviews. Reporting and admin takedown are available.

**Remaining** (the original list; what has since been built is marked).

- Make Modify available everywhere a tool opens, including configured and shared views. Start from the active version, keep the publisher’s copy intact, and let the musician replace their own copy or keep both.
- Built 1 December: the publisher reviews the AI-suggested category, instrument and level filters, and matching published tools are offered before a new generation. Open: a skill-goal filter and the conversational finder with an independently configurable, lower-cost model.
- Built 1 December: an advisory publish-time AI check. Open: extend moderation as usage grows, and the person's decision on mandatory moderation (phase 21). Seed the catalog with original staff, keyboard, fretboard, and ear-training exercises. Start with note recognition, keyboard identification in both directions, and intervals. Follow with staff construction and a Roman numeral decoder, then notation and theory utilities.
- Done (30 November audit): Report opens a form with reason categories, optional details, what happens next, and Cancel. Community cards show creator, version, and how many ratings the score is from; Top rated pulls averages towards 6/10 by three imaginary ratings, so one 10/10 doesn't outrank many 9s. The tool page separates "Edit your original" (your own tool) from "Add a copy to my library", and opens your existing copy if you have one. Search, category, and sort are kept in the address, so going back keeps them.
- **Merged 1 December (`phase-14-teacher-sharing`):** teachers share a routine (a pack of drills with exact settings, minutes and goals, plus a note) by link at `/shared/:id`; students add a copy (published community tools are copied into their library) and choose on the recap whether to send it back; the teacher sees received recaps on the same page. Follow-up on the same branch: sharing just one drill from the share panel; publishers confirm the AI's category and can tag an instrument and level, with matching Community filters; the Library shows published tools that match a build request before building; and a new Roman Numeral Decoder template. Left open by that branch: Modify everywhere and an AI-powered conversational finder. Completion codes (signed time spent) and the publish-time check were built later the same day (decisions 7 and 8); whether the codes' `PRACTICE_CODE_SECRET` is set on the Worker isn't recorded.

### Phase 15 — Musician profiles and Discover

**Merged 1 December (`phase-15-profiles`, first slice):** editable public profiles at `/u/:username` with atomic username reservation (`usernames/{name}` + `publicProfiles/{uid}` in one transaction, enforced by the rules), bio, instruments, level, city, links and a shelf of published tools; `/profile` to edit; `/discover` lists recently updated profiles with search and an instrument filter. Follow-up on the same branch: posts (`/posts/new`, `/posts/:id`, drafts and published, plain text with a YouTube link and attached published tools), likes, one-level comments removable by their author or the post's author, recent posts on Discover, and deleting the public profile, username and posts with the account. Later on 1 December, the 10-point post ratings replaced likes on the page and a 30-day username cooldown was added (decisions 4 and 6). Not yet: trending ranking (waiting for traffic) and pre-rendered profile pages with structured data.

Start with editable public profiles at `/u/:username`. Give musicians a unique username, bio, instruments, skill level, optional city, social links, and a shelf of published tools. Keep practice stats private unless the musician chooses to share them. Reserve usernames atomically and plan a cooldown for changes.

Add draft and published posts on each profile using a block editor. Support rich text, media links including YouTube, published tool cards, and practice-plan blocks that readers can open as a drill or copy into a routine. Add likes, post ratings, and short threaded comments with owner and admin moderation. Decide how post ratings should relate to the tool catalog’s existing 10-point scale.

Create `/discover` with featured content, recent posts and tools, top musicians, trending, and filters or search across profiles, posts, and tools. Rank trending content using recent unique views, ratings weighted by count, and time decay. Consider limited boosts for featured content and a first publication. Keep the ranking explainable and start with indexed search before adding a separate search service.

**Implementation details to carry forward.**

- Separate public profile fields from private account records. Keep the username reservation and profile update in one transaction. Enforce owner-only writes.
- Keep structured editor data and linked tool and routine IDs in a post record. Allow public reads of published posts and owner-only reads of drafts. Keep likes and ratings unique per user and limit comments to one level of replies.
- Count unique views by day for a seven-day ranking window. Set weights after checking how traffic and rating volume affect the order. Build profiles, posts, and moderation first, then add discovery and ranking.

Ship public discovery alongside public profiles and posts. Extend the existing pre-renderer, sitemap, canonical URLs, and share previews. Add `Person` and `BlogPosting` structured data, keep drafts and personal pages out of search, and lazy-load media and tool previews. Start with static rendering and evaluate on-demand rendering when catalog size or update frequency warrants it.

### Phase 16 — Personal recordings and takes

**Merged 1 December (`phase-16-recordings-takes`, first slice, host-side):** `/audio` ("Your audio") opens a local file that never leaves the device, draws its waveform, loops an A–B section, slows it with pitch preserved, and saves named sections with notes. _Record, listen, retry_ counts in, plays the reference from the loop start while recording the microphone, saves each take with where it started and at what speed (and the device's measured mic latency), and switches between the reference and takes at the same musical point, optionally with the reference underneath. Follow-up: `lab.audio` gives sandboxed tools a scoped handle to a recording the musician opens in the app's own player panel (offer, play, pause, seek, range, loop, pitch-preserving speed, state, waveform peaks), behind a new `"audio"` permission; the file never reaches the tool. Documented in the SDK reference. Since then `lab.media` has taken over from `lab.audio` (2 December), and markers and named loops saved on the device were added (3 December, deployed in `a2f6250`).

Let the host open a musician-selected local audio file and give the tool a scoped playback handle with seeking, repeat, waveform peaks, and pitch-preserving slowdown. Save loop points and notes without embedding audio in the tool’s JSON state.

**Hidden until finished (decided 1 December):** `/audio` is behind the `audio` feature flag (`app/features.ts`) and isn't in the menu or tips. Before switching it on, build a **saved audio library**: a musician adds a recording once and it stays in their library (on the device, and synced to their account when signed in). Every tool that uses audio picks from that library through `lab.audio` (the host shows the library in its picker, with "open a new file" as one option) instead of asking for the file again. The file still never enters the sandbox; tools get only the playback handle. Saved sections, loop points and takes belong to the recording, so they follow it into any tool.

Add host-managed take capture with a count-in and an alignment to the reference track. A musician should be able to switch between takes at the same musical point and annotate what improved. First tools are **Practice with your own audio** and **Record, listen, retry**. Score excerpts already shipped in phase 13 and can become another reference for this work.

### Phase 17 — Billing groundwork

The Cloudflare Worker already serves authenticated free builds and assists. D1 tracks quotas, model tiers, repairs, request outcomes, and project spending. The server-side OpenRouter key and budget controls are the foundation for paid usage.

**Merged 1 December (`phase-17-credit-ledger`):** the credit ledger (`credit_accounts`, `credit_entries`, `credit_holds`), reservation and reconciliation rules, exactly-once settlement, free failed requests, hold expiry, and a read-only `GET /free/credits`; see [credits](../../features/app/credits.md). Evaluate App Check and abuse controls before expanding paid capacity. Bring-your-own-key generation stays available without a Practice Lab purchase.

### Phase 18 — About and guides

**Merged 1 December (`phase-18-guides`):** `/guides` with walkthroughs for building a tool, practicing with routines and the calendar, saving and sharing, and turning a lesson into a routine; a "Where your data goes" guide (device, account, AI provider, public, inside tools, removing it); and a developer guide (repository, running it, tools and the sandbox, storage, AI). About links to them, its data section now mentions free hosted AI, and the footer links Guides. Follow-up: the guides are pre-rendered with `TechArticle` structured data, listed in the sitemap, and served with the public shell. The embedded product demo followed the same day: a working Interval Ear Trainer on About (decision 2).

The public `/about` page already explains the product, links to the main workflows and privacy policy, and includes a contact form. The original plan was an embedded product demo, walkthroughs for building, practicing, saving tools, and turning lessons into routines, plus a developer guide covering the app, sandbox, SDK, local storage, Firebase sync, and OpenRouter. Explain what is stored locally, what is synced, what goes to a provider, and how users can remove their data.

### Phase 19 — Generation credits and payments

> ⚠️ **Free AI is capped at $15 for December (launch window) and $15 a month after that, on its own key; paid AI has its own key ($300 total, expires 31 May 2027).**
> See [credits.md](../../features/app/credits.md#free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026).

Limited sponsored builds and assists let signed-in users try the hosted models. Prepaid credit packs went on sale on 2 December. The design: use Stripe Checkout and award credits only after a verified, idempotently handled webhook. Record grants, purchases, usage, adjustments, and refunds in an auditable ledger.

**Merged 1 December (`phase-19-payments`, built on `phase-17-credit-ledger`; live since 2 December):** credit packs sold through Stripe Checkout (`POST /free/checkout`); a signature-verified, idempotent webhook (`POST /stripe/webhook`) adds purchases once per payment intent and takes back fully refunded credit; once the free allowance is used up, requests run on credit with a hold and are charged their real cost (nothing on failure); Settings shows the balance, packs with the price-versus-usage difference explained, and the ledger. `BILLING_LIVE`, `CREDIT_PACKS` and `PAID_HOLD_USD` in wrangler.toml, Stripe secrets via `wrangler secret put`. Follow-up: partial refunds (proportional, exactly once per refund state) and a low-credit notice in Settings. The Terms now cover credits and refunds, and charging was switched on 2 December with the person's approval; tax-inclusive pack prices followed on 3 December (`f82dc53`, deployed; the sandbox invoice PDF and refund for that change are unverified). Open: memberships, watching the first real purchases, and the OpenRouter safeguards in the [session handoff](status-2026-12-19.md#open-tasks).

Paid requests use the platform’s OpenRouter account. Reserve funds or credits before a generation, reconcile actual usage on completion, and protect against retries and concurrent double spending. Show balances and purchase history, explain failed-generation and refund handling, and disclose prices, payment costs, and the service margin before checkout. Set spending alerts and a hard budget, and publish clear terms for sponsored and purchased credits.

The [competition and monetization plan](../../plans/reaching-musicians/competition-and-monetization.md) compares similar products and proposes plans, prices, margins, and a rollout order built on this ledger.

### Phase 20 — Practice-first polish and accessibility

An AI-driven hands-on audit (30 November 2026) checked all 17 templates, the custom tools, and the signed-in pages on desktop and at 390 px. Most of its findings hold up against the code. This phase collects the ones that change how practice feels; findings that belong to a feature area are listed under phases 12, 14, 10, and 11.

**Instruments and templates (start here).**

- Done: guitar strings are numbered the standard way (high E is string 1). The fretboard no longer names the note in a quiz's marked position for screen readers. Fretboards and piano keyboards are one Tab stop with arrow-key movement, and Enter or Space now plays a fret or key (before, only a pointer could).
- Done: fretboards have inlays on the neck at frets 3, 5, 7, 9, 12 (double), 15, 17, 19, 21, and 24, in the shared component, so every template and generated tool has them. Every slider is named with its unit for screen readers.
- Done: results reach screen readers through a polite status line, either the template's own result text (`role="status"`) or the new `lab.announce()`. That covers scored answers, microphone and permission errors, finished timers, rhythm takes, scored trades, and new best holds, and never individual beats. Ear-trainer answers stay on screen until Next. Right and wrong answer buttons show ✓ and ✗ and are read as "Correct" or "Wrong".
- Done: Intonation Drone says Start drone / Stop drone and shows the note, octave, and frequency. Pitch Match plays the reference note and shows its name without a microphone; only the matching needs one. Chord Voicing Lab spells out each chord's tones and the shape, string by string or key by key. Trade Fours marks count-in, the bandmate's turn, and yours with different borders, fills, and symbols, not just color. Interval Ear gets a "Choose your own…" set; the chord and scale trainers already let you pick.
- Done: BPM, bar, streak, and timer readouts use tabular digits, so numbers don't jitter as they change.

**Find and resume.**

- Done: the Library opens with "Pick up where you left off": Continue (the last tool opened on this device) and today's planned routines with a Start link, above the build prompt. A first visit with no tools gets "Or browse ready-made templates". The free-AI note is one line ("Free AI: 9 of 12 tool builds left") with "How free AI works" underneath.
- Done: Library search across your tools and templates; each card says when you last practiced it on this device and where it came from (Template copy, From Community). Tools with the same title also show the day each was made. Publish, change and export moved into a ⋯ menu on the card.
- Done: the Library prompt is labelled by its question ("What do you want to practice?"); the example text starts with "For example:".

**Workspace on a phone.**

- Done: on phones the exercise comes first, then the tool's actions (Customize with AI), then the rest. Instructions fold into a "How to practice" disclosure on every tool page.
- Done: fretboards and pad grids scroll only inside themselves and fade the edge that has more to see. On touch screens, tool buttons, transport, checkboxes and pads are at least 44 px, with more space between neighbouring buttons.
- Already in place: the header's account button has an accessible name ("Account: …") and an expanded state.

**Before you start a tool.** Done: every tool page lists what the tool uses and what is shared, in one line each (microphone: only pitch, timing and level reach the tool, never audio; MIDI: notes stay on this device; YouTube: nothing loads until you choose a video). In the Workshop, the main action is Build tool on an empty workspace and Change this tool on an existing one (with "Build a new tool instead" beside it). Model and Effort sit under Advanced, whose summary names the model and effort in use, and the line under the bar says which key or free allowance the next request uses.

**Not taken, or already covered.** The generated-tool contract and preview-before-save already exist in the Workshop's validation and repair loop; the workshop history backlog covers interrupted builds. Funnel analytics already exist in the admin dashboard; widen them only when there is traffic to measure. Teacher workflows are in phase 14. Manual device passes (iOS and Android audio, Bluetooth and MIDI disconnects, screen readers) stay a release checklist rather than code work.

### Phase 21 — Security audit fixes

The [1 December security audit](../../security/audit-2026-12-01.md) reviewed the repository at `30bb90e` (source and configuration, not the deployed services). Work through it in this order; each item links to the audit's finding, which names the files and how to verify the fix. What is still open, including the 4 December public review (GitHub issue 18) and the source pass that day, is [security work still open](../../security/remaining.md).

**1. Release blocker (before any deploy)**

- [x] **Firestore rules don't compile.** Fixed and compiled with `firebase deploy --only firestore:rules --dry-run`.
- [x] **Rules compile check on deploy:** `scripts/deploy.mjs app` and `rules` compile the rules first and stop if they fail.
- [ ] **Rules authorization tests** (who can read and write what) need the Firestore emulator, which needs Java.

**2. High priority**

- [x] **Community tools share progress storage with your own tools.** Key a tool's saved progress by where it came from (the library record, or the publication for community previews), not by the manifest id a publisher chooses.
- [x] **Live lesson links.** Anyone signed in can read a room by id, and an extra guest can take an empty seat in an ended room. Use expiring invitations, participant-only reads of signaling and history, and an atomic claim of an open room.
- [x] **Live transcription and AI cleanup need their own opt-in**, explained before they start; recording needs a notice each participant acknowledges.
- [x] **Credit holds and refunds** must be single atomic steps that keep reserved credit ≤ balance (D1 batch with conditional writes).
- [x] **Stripe refunds and disputes**: record events durably, reconcile by payment, track unrecovered amounts, handle disputes. Keep `BILLING_LIVE` off until done.
- [x] **Paid AI upstream cost**: server-side model and effort limits, a per-request cost cap across repair calls, per-account and service-wide concurrency, and an OpenRouter key spending limit.

**3. Medium priority**

- [ ] Publishing check is advisory only; make publication go through a trusted path if moderation is mandatory, with atomic rate and cost reservations.
- [x] Free AI reservations can double count; make the run record the single source of truth.
- [x] TURN relay: reserve the daily slot and the credit in one step (failed attempts don't count), validate the credential before charging, an idempotency key, and a service-wide daily cap (`TURN_SERVICE_DAILY_HOURS`). Task 32 (`1de93f1`), deployed 3 December in `a2f6250` after migration `0011`; not checked with a real relay call.
- [ ] TURN relay: tie issuance to an active lesson. Coded in `fa59b15` (the caller's token, Firestore's rules). Not in the Worker deployed from `5823a1f`. Not checked with a real relay call. The relay secrets are still unset.
- [ ] 30-day live-lesson retention. In the repository's rules since `ca89c2e` (1 December): rooms, transcript lines and signals must carry an expiry no more than 31 days past the server's time (which rules version is released wasn't checked). Open: turning on TTL (the person; [session handoff](status-2026-12-19.md#open-tasks)), including for subcollections because TTL doesn't cascade, and cleaning up what TTL doesn't reach.
- [ ] Account deletion: reauthenticate first, then a durable job covering live rooms, shared routines, recaps, comments and likes.
- [ ] Posts, comments and likes. The repository's rules now allow new comments and likes only on a published post (`ca89c2e`). Profile links must be https (4 December). Open: take author names from the profile (profiles stay hidden until this is fixed).
- [x] Feedback endpoint: atomic rate limits (one statement checks and records; task 32, deployed in `a2f6250`).
- [x] Feedback: a message that looks like a key or token is not posted, and private page paths are left off the issue (4 December). Security reports use the About form (`security.txt`), which is not published.
- [ ] Feedback: review an ordinary message before it becomes a public issue. The person's decision. Send feedback still publishes those messages.
- [x] Tool microphone and MIDI start: require a user action for first use, dedupe starts, release devices that arrive after the tool closes.
- [x] Sandbox: a host-side message budget for every message type; share private data with public tools only by choice.
- [ ] Admin access: separate roles, audit logs, fresh sign-in for sensitive actions; enforce App Check where abuse spends money.
- [x] Imports: size, entry and depth limits for MusicXML and ZIP; validate a whole account restore before writing anything.

**4. Hardening**

- [x] A report-only CSP for the app in `firebase.json`, checked by `apps/web/hosting-csp.test.ts`; `wrangler` pinned at 4.170.0 in `apps/worker`. Deployed with the site on 3 December (`46fd41e`); the header was on the live site on 4 December. Enforce the CSP once the live console shows no reports.
- [x] HSTS (180 days, no preload) and the camera allowed only on `/live`, in `firebase.json` as of 4 December.
- [x] Completion codes are described as a signed time report (the practice page, the share panel, Guides, and the code map), not as proof someone practiced.
- [ ] Analytics counters can still be incremented by anyone, within the per-write caps. Keep the local API on loopback and off public tunnels (it already binds to `127.0.0.1`).
- [x] Dependency advisories: no high ones left (3 December). `overrides` lift `@grpc/grpc-js` to 1.14.7, `tar` to 8 and miniflare's `ws` to 8.23. 14 moderate remain inside `firebase-tools` (the deploy CLI), where npm's only fix is a downgrade.

Follow the audit's [verification order](../../security/audit-2026-12-01.md#verification-order) when signing these off.

### Phase 22 — Search discoverability

See the [exposure plan](../plans/reaching-musicians/exposure-plan.md) for paid ads, outreach and how to measure first practice.

**Where it stands (checked 2 December).** Google has indexed the site: `site:practicelabmusic.com` lists the home page, About, Privacy, Community and the practice pages. The technical setup is sound: `robots.txt` allows everything and names the sitemap, every page has a canonical URL (the `web.app` address points back to practicelabmusic.com), practice pages are pre-rendered with their title and heading, and the home page has `WebSite`, `Organization` and `WebApplication` structured data. Search Console has the sitemap (read 30 November, 32 pages; it now lists 41), and its Page indexing report was still processing.

**Why it's hard to find.** The site went live around 29–30 November and new sites take weeks to rank. At least six other music products are called "Practice Lab" (an iPhone app, a YouTube looper, practicelab.pro and others), so searches for "practicelabmusic" or even "practicelabmusic.com" show them first, and the site only calls itself "Practice Lab". Nothing links to it yet. For a topic search such as "metronome with silent bars online" it isn't on the first page, behind long-established metronome sites.

**1. A distinct name (code)**

- [x] Use **Practice Lab Music** in the home page title, `og:site_name`, and `WebSite` and `Organization` structured data. Set "Practice Lab" and "practicelabmusic.com" as alternate names.
- [x] End each practice page's title with "· Practice Lab Music". Keep branded titles concise without changing the headings on the exercise pages.
- [x] Pre-render `/templates`, include it in the sitemap, and use the configured canonical host when JavaScript runs.
- [x] Verify live titles, canonical URLs and structured data after deployment.
- [ ] Run a `site:` search a week or two after deployment.

**2. Search Console (in the browser; ask before submitting)**

- [ ] Resubmit `/sitemap.xml` so Google reads the current URLs.
- [ ] URL Inspection → Request indexing for the home page and the most useful practice pages (metronome with silent bars, rhythm reading, ear training, tuning drone).
- [ ] Once processing finishes, read Page indexing and fix whatever it reports as "Crawled – currently not indexed" or "Discovered – not indexed". Check Performance for the queries people already find the site with.

**3. The `www` address (done 3 December)**

- [x] `www.practicelabmusic.com` had no DNS record at all (Cloudflare answered NXDOMAIN). It now answers with a
      301 to the same path and query on `https://practicelabmusic.com`, from a separate Cloudflare Worker,
      `practice-lab-www-redirect` ([infra/www-redirect](../../../infra/www-redirect/README.md)), attached as a custom
      domain, which made Cloudflare create the `www` record and certificate. (Firebase Hosting's domain redirect
      would also work, but the Wrangler login can't edit DNS and the Worker route needed no console steps.) As a
      redirect, `www` needs no allowlist entries (`deploy.json`, the Worker's `APP_ORIGINS`, CSP, Firebase Auth,
      reCAPTCHA).

**4. Links and mentions**

- [x] Link to the free practice tools from the repository README.
- [ ] Link the site from the GitHub repository description and any YouTube or social profiles.
- [ ] Share specific tools where musicians ask for them (Reddit communities for an instrument or music theory, practice forums), and consider a Product Hunt launch. One useful tool per post, not the whole site.
- [x] Add a guide on practicing with a metronome that drops out, linked from the playable tool and Guides. Use this approach for more tools as search data comes in.

**5. Showing up in AI answers (code and the person; added 3 December)**

A Google AI answer for "practice lab music" (checked by the person, 2 December) listed three other "Practice Lab" products and an iPhone app, but not this site, even though the regular results showed it. Possible contributors include the name clash and limited coverage outside the site. Beyond items 1–4:

- [x] Lead the home title and meta description with AI-built music practice tools and the Practice Lab Music name.
- [x] Expand the home `WebApplication` data with the core features. Describe the free tools, limited free AI and optional paid credits.
- [x] Add `FAQPage` data to About and Guides using the same questions and answers as the visible pages.
- [x] Give the main Guides sections question-style headings and put a short answer beneath each.
- [x] Verify live `robots.txt` allows crawling and names the canonical sitemap.
- [ ] If the site moves behind Cloudflare, review its bot rules for the crawlers the site wants to allow.
- [x] Add the site to Bing Webmaster Tools. On 5 December the imported sitemap showed Success with 70 URLs discovered. The [Bing runbook](../../features/operations/search-and-indexing.md#bing-webmaster-tools) records the live crawl checks, links and reporting routine.
- [ ] Set up IndexNow after a Hosting release can serve its ownership file. Review Bing indexing and citation reports as data arrives. [Bing runbook](../../features/operations/search-and-indexing.md#bing-guideline-checks)
- [ ] Outside mentions (the person): short YouTube walkthroughs of single tools, listings in music-education and AI-tool directories, and relevant posts in instrument and theory communities where the rules permit (item 4).
- [ ] Every few weeks, ask Google's AI mode, ChatGPT and Perplexity "practice lab music" and a feature question ("AI that builds music practice tools") and note whether the site appears.

**Done when** searching "practicelabmusic" or "Practice Lab Music" shows the site first, Search Console reports the sitemap's pages as indexed, and at least a few practice pages show up for their own topic searches.

### Phase 23 — Mobile apps

**Planned 3 December; research and plan only.** The [mobile app plan](../plans/phone-apps/mobile-app.md) (with its [research notes](../plans/phone-apps/mobile-app-research.md)) recommends wrapping the existing app with Capacitor for both stores rather than a React Native rewrite, building around App Store guideline 4.7 (HTML5 mini apps) because Apple froze AI app builders under 2.5.2 in March 2026, launching without in-app purchases and adding store billing in v1.1, and adding Sign in with Apple, an AI consent screen, user blocking and age labels on the website first.

- [ ] The person decides the plan's [open questions](../plans/phone-apps/mobile-app.md#decisions-to-make) and opens the developer accounts.
- [ ] Spike: the six questions in the plan's [technical design](../plans/phone-apps/mobile-app.md#the-sandbox-and-origins), on real devices.
- [ ] Website groundwork, app v1, beta (Google's 12 testers for 14 days), submission, launch, then store purchases: the plan's [phases](../plans/phone-apps/mobile-app.md#phases).

**Done when** both stores have approved the app and the first week's installs and first practices are reviewed.

### No AI mode

**Merged 1 December (`feature/no-ai-mode`):** a Settings → AI switch, **No AI**, saved with the other preferences. It hides every AI feature: the Library's build prompt (replaced by a pointer to ready-made tools), New tool in the header, the Workshop's AI bar and Fix with AI (hand-editing stays), lesson cleanup (Save lesson instead), Build a tool for this on lesson plans, the calendar planner, free-AI notices and the rest of the AI settings. Labels become Edit and Customize. Nothing is sent to an AI provider while it's on.

## Backlog and future ideas

### Workshop history and background builds

**Merged 1 December (`backlog-workshop-history`):** every build, change and fix is recorded on this device per account (status, prompt excerpt, model, date, the saved tool). `/history` lists them with Open the tool, Use this prompt again and Remove (removing never deletes the tool), and runs cut off by closing the tab show as failed. Builds already kept running after leaving the Workshop; now a notice on any page says when one finished there. Follow-up: failed builds and changes can be tried again from the history (a change reopens its tool with the request filled in), and an e2e test leaves the Workshop mid-build and checks the notice and that exactly one version was saved. Still to do: restoring a failed draft's partial output, which needs the generator to stream partial text.

Keep new builds running when the musician changes routes. Store per-owner drafts and build history locally, with status, prompt excerpt, date, and links to saved results. On success, save the tool once and show a notification from any page. Let users restore a failed or canceled draft, reuse its prompt, or remove its history without deleting a saved tool. Verify that navigation, retries, and notifications never create duplicate versions.

### Repertoire and practice benchmarks

Removed on 1 December: the `backlog-repertoire` slice was built, then dropped from the product. Benchmarks for pieces could come back later as part of tools themselves.

### Design and accessibility

Phase 20 holds the current accessibility work. Keep both themes and the app and SDK layouts working at phone, tablet, and desktop widths. Check headers, the Library prompt, dialogs, and tool frames with long content, keyboard focus, touch targets, and mobile overflow. Use the screenshots and checklist in [UI improvements](../ideation/ui-improvements.md) when revisiting these surfaces. Keep the mobile browser tests passing.

### Live video lessons

**Built (merged 1 December, `feature/live-lessons`):** one-to-one video lessons at `/live` with opt-in transcripts, recording with a notice, and a paid relay; see [live lessons](../../features/app/live-lessons.md). Open: the two-account test on the live site, 30-day deletion (TTL), the relay secrets, and screen or tool sharing. Group lessons: not now (decision 17). The original idea:

Explore a one-to-one lesson room with video, screen or tool sharing, optional recording, and a lesson draft students can review afterward. Try browser transcription where practical and provide a manual notes fallback. Reuse the existing AI lesson cleanup and calendar to turn a lesson into a scheduled routine. Teacher scheduling, student lists, and paid portal access can build on profiles, sharing, and billing. Decide how consent, recordings, and transcripts are handled before storing them.

### Live practice room

Explore one opt-in room with presence, short text chat, and what members are practicing. Start with ephemeral messages and basic rate limits, reporting, and moderator controls. Firebase Realtime Database is a candidate for presence and disconnect handling. Set an explicit retention limit and give moderators mute and ban controls before opening it. Add topic rooms, shared sessions, or voice chat only if the single room has enough activity. Keep practice announcements optional.

## Architecture and supporting docs

- The [docs index](../../../README.md) lists every document by purpose.
- [README](../../../README.md) and [setup](../../setup.md) cover a new machine and publishing; [code architecture](../../code-architecture/README.md) explains how the code fits together. The [docs index](../../../README.md) lists the rest.
- [Security audit, 1 December 2026](../../security/audit-2026-12-01.md): findings and verification order (phase 21).
- How individual features work: [credits](../../features/app/credits.md), [live lessons](../../features/app/live-lessons.md).
- [Sandbox security](../../security/sandbox-security.md) is the source for isolation, input permissions, and production headers. The web host selects local and Firebase repositories in `apps/web/src/app/services.tsx`. User IDs are opaque.
- [Search and indexing](../../features/operations/search-and-indexing.md) is the runbook for public pages, Search Console, assets, and deploy verification.
- [Platform ideas](../ideation/ideas.md), [SDK expansion](../ideation/sdk-expansion.md), [custom tool ideas](../ideation/custom-tool-ideas.md), [admin and settings](../ideation/admin-and-settings.md), and [UI improvements](../ideation/ui-improvements.md) retain the original proposals and design context. Use the phase table above for current status.
