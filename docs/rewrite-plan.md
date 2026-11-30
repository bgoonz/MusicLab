# Practice Lab rewrite plan

Practice Lab lets musicians turn a lesson or an idea into a custom practice tool. An AI writes
a small web app against the Practice SDK, and it runs in a locked-down sandbox. There are no
preset tool types: the SDK provides shortcuts (clock, sound, theory, notation, UI), not limits.

Signed out, everything runs locally. With the Firebase web config present, signing in moves storage
to the account. Both sit behind the same small interfaces.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | Sandbox + protocol: separate-origin iframe, CSP, typed messages, watchdog, hostile-tool tests | ✅ done |
| 2 | SDK v0: clock, sound, theory, random, notation, UI components, save/load | ✅ done |
| 3 | Templates: rebuild the old presets and starter exercises as SDK tools (also AI examples). 12 templates in `templates/`, every category covered | ✅ done |
| 4 | Generation loop on OpenRouter: model picker, bring-your-own key (encrypted in the browser) or server key, validation loop, auto-repair on load errors, refine, versions | ✅ done |
| 5 | App shell: library, tool page (`/t/:id`), workshop (`/t/:id/edit`, `/new`); tools and every version saved in IndexedDB; templates fork into your own copy; export/import | ✅ done |
| 6 | Mic and MIDI: the app listens for tools that declare it and forwards pitch, attacks and MIDI notes (never audio); `lab.mic`, `lab.midi`, `lab.score`, `<lab-tuner>`; tuner and pitch-match templates | ✅ done |

## Roadmap after the rewrite

Ordered by the ideation docs ([platform ideas](ideation/ideas.md), [SDK expansion](ideation/sdk-expansion.md),
[custom tool ideas](ideation/custom-tool-ideas.md), [admin and settings](ideation/admin-and-settings.md),
[UI improvements](ideation/ui-improvements.md)): get found through search, give returning
musicians a routine that works on the phone on their music stand, let them make the app theirs,
then deepen the drills and open up sharing.

| # | Phase | Status |
|---|---|---|
| 7 | Accounts and sync on Firebase (project `practice-lab-dev-9d0aa3`, Firestore in nam5) | built; Google sign-in on, signed-in sync not yet checked end to end |
| 8 | Go live and get found, all on free plans: app on Firebase Hosting (Spark), sandbox and sounds on Cloudflare Pages, bring-your-own-key only, public search-indexable pages for every built-in tool, feedback form | live at practice-lab-dev-9d0aa3.web.app (sandbox on practice-lab-sandbox.pages.dev); feedback form and analytics wait for their ids |
| 9 | Today's Practice: routines, recaps, lesson → routine, a phone-friendly app, every template presettable, review what you missed | 9.1–9.4 built; benchmarks later |
| 10 | Settings and feedback: `/settings` for preferences, AI key/model/instructions, theme and data controls; a user feedback form delivered through Formspree to `bryan.guner@gmail.com` | next |
| 11 | Admin dashboard (`/admin`, owner only): usage stats, privacy-friendly product analytics, user browser, moderation, deployment health | |
| 12 | Practice calendar (`/calendar`): week-at-a-glance with scheduled routines, completed sessions, streaks; AI chat planner to plan the week, suggest drills from recent misses and lessons, create routines | |
| 13 | Deeper drills: SDK loops/ranges, backing parts, per-bar performance matching, seeded exercises, score playhead; template upgrades built on them | |
| 14 | Community and teachers: modify tools from any open-tool surface, publish/remix, AI categorization and discovery, community library with a lower-cost AI tool finder, moderation, starter catalog, shareable configured drills and practice packs | |
| 15 | Musician profiles and community hub: public profile pages, rich-text blog posts with YouTube embeds and practice plan blocks, social links, discover page with traffic + rating ranking, likes, ratings, comments, SEO for public pages (pre-rendering, meta and Open Graph, JSON-LD, sitemap) | |
| 16 | Your own audio: practice against a local recording (loop, slow down), record takes and compare; score excerpts later | |
| 17 | Billing for the server key only (bring-your-own-key stays free) | later |
| 18 | About page: product overview and Claude-created video demo, developer architecture guide, user guides, and security and data-retention notes | planned |
| 19 | Credit launch and payments: seed first users with sponsored credits, then let users buy generation credits through Stripe with transparent modest markup; fund OpenRouter usage from the platform account | planned; final phase |

Done alongside phase 8: **Lessons** (`/lessons`). Paste a lesson transcript or notes; AI cleans it
up into organized notes and a practice plan whose items open a fitting template or build a linked
tool. Saved per account like tools (`users/{uid}/lessons`). Phase 9's practice packs build on it.

Small, any time: the Workshop **New tool history** panel (below) and **My Repertoire** pages once
routines exist.

**7. Accounts and sync.** Real Firebase, no emulators:
- Signed out, everything works as before: a local guest with tools in IndexedDB. Practicing never
  needs an account.
- Signing in with Google switches the app to Firestore (offline-capable): `users/{uid}/tools/{toolId}`,
  its `versions`, and `users/{uid}/progress/{toolId}`. `firestore.rules` limits each user to their
  own subtree, with size limits; versions are write-once.
- After signing in, tools made on the device can be moved into the account in one step (every
  version, the selected version and saved progress).
- Firebase is used only when `apps/web/.env.local` holds the web config; without it the app is
  fully local.

**8. Go live and get found.** (ideas.md: "Help musicians find Practice Lab through search")

Everything stays on free plans that stop rather than bill: nothing in this phase can charge money.
- The app, Google sign-in and Firestore on Firebase's **Spark** plan, with the app on Firebase Hosting
  (SPA rewrite to `/index.html`). Spark has no Cloud Functions, so the deployed app has no API server.
- The sandbox and its sound library on **Cloudflare Pages** (free, no bandwidth charges), on its own
  domain, with the CSP and CORS headers generated from `apps/sandbox/headers.mjs` into a `_headers`
  file. This also keeps the ~10 MB of sounds off Spark Hosting's 360 MB/day transfer limit.
- Generation only with the user's own OpenRouter key (the in-app guide explains how to get one and set
  a spending limit on it). `apps/server` stays for local development.
- One pre-rendered page per built-in tool at a descriptive URL ("interval ear training",
  "metronome with silent bars", "rhythm reading practice"): what it trains, a short example, related
  exercises by skill, share previews, sitemap, and the tool itself, playable without an account.
  Stay on Vite and pre-render at build time; revisit Next.js only if published community tools need
  many server-rendered pages.
- Measure which queries and pages bring visitors and how many start practicing (privacy-friendly
  analytics), to decide which pages to add next.
- Feedback form (Formspree) so users can send feedback straight to the maintainer.
- Later, only if the app should pay for generations: the Hono API on Cloudflare Workers (free plan) or
  as a Cloud Function on Blaze, the server key only for signed-in users, behind App Check with a daily
  quota and a budget alert.

**9. Today's Practice.** (ideas.md 1–3, sdk-expansion 11–12, ui-improvements.md)
Musicians practice with a phone or tablet on the music stand, so routines have to work there first.
1. ✅ **Routines and recaps.** Tools declare presettable `settings` and report `lab.result(...)`.
   Routines of drills (tool + settings + minutes + goal) on `/today`, a timed player, a recap with
   "where to pick up next time", recent practice, a 10-minute starter, routines from a lesson's plan.
   Five templates take part (intervals, gap click, rhythm reading, chord play-along, practice timer).
2. ✅ **Phone-friendly app.** The ui-improvements review, done across every route: a compact header
   with a menu on narrow screens, the Library prompt stacked with room for its text, shelf headings
   that flow, one-column cards, and the routine player, lessons, tool page and Workshop usable at
   320–430 px (timer and drill controls reachable, tool frame sized to the screen, 44 px touch
   targets). Screenshots at 320/390/768/1440 before and after.
3. ✅ **Every template in routines.** Settings and results for the other nine templates (chord and
   scale ear training, groove pads, intonation drone, keyboard and fretboard finders, note reader,
   pitch match, tuner).
4. ✅ **Review what you missed.** A tool declares `"review": true`; the player gives it `lab.review`,
   the items that tool missed most in its last five sessions, and the tool asks them about half the
   time (intervals, chord qualities, scales, staff notes, keyboard notes, fretboard positions, sung
   notes). The player shows what it brings back; the recap says whether they were still tricky.
   On by default per drill, with a switch in the routine editor.
5. Later: **personal benchmarks**, a fixed assessment repeated every few weeks and compared.

**10. Your settings.** ([admin-and-settings.md](ideation/admin-and-settings.md), phase A)
A `/settings` page from the account menu (guests get everything except account and data export):
- Practice preferences (default tempo, clef, instrument, count-in, timer counting up or down, sound),
  stored in `users/{uid}/settings/prefs` or localStorage, merged with defaults on read, and applied
  as defaults by the routine player and offered to tools.
- AI: the OpenRouter key section inline, the preferred model, and generation instructions ("I play
  guitar, intermediate") added to every generation.
- Appearance: light, dark or follow the system; a compact library list.
- Data: export everything as JSON, import tools, delete tools, lessons or routines in bulk, clear
  device data, and delete the account (all of `users/{uid}`).
- Add a clearly reachable **Send feedback** form in this phase, using Formspree to deliver messages
  directly to `bryan.guner@gmail.com`. Include a message field and optional reply email, submission
  state and error feedback, and a link to the form from the app shell. Configure the Formspree form
  endpoint after confirming the recipient address with Formspree; keep credentials out of source
  control and avoid collecting unnecessary personal data.

**11. Admin dashboard.** ([admin-and-settings.md](ideation/admin-and-settings.md), phase B)
Owner-only `/admin` behind an `isAdmin()` rule: counts of users, tools, lessons, routines and
sessions (Firestore `count()` queries, no Cloud Functions); aggregated product analytics for
acquisition, tool discovery, practice conversion, return use, community engagement and generation
health; a read-only user browser; and deployment health (last deploy, sandbox ping, console links).
The moderation queue comes with community publishing. Analytics should use a minimal event schema
and aggregated snapshots, respect the privacy and retention policy, and never include user prompts,
lesson content, or API keys. Announcements and feature flags can come later.

**12. Practice calendar.** ([roadmap.md](roadmap.md), phase 12)
A `/calendar` page with a week-at-a-glance view: scheduled routines, completed sessions, rest days,
and a consistency streak. An AI chat panel lets users plan their week conversationally — "Plan my
week", "I have a recital in three weeks", "I only have 15 minutes tomorrow." The planner reads
existing routines, recent sessions (results and missed items), lessons, and user settings to propose
a schedule. It can assign existing routines, create new ones, and adjust drill settings. Every
action is a proposal the user confirms before it touches data. Uses a lower-cost model (not the
creation model). Calendar weeks stored at `users/{uid}/calendar/{weekId}`.

**13. Deeper drills.** (sdk-expansion 1–7, custom-tool-ideas)
- SDK: musical ranges and loops (with count-in, repeats and tempo changes at the loop boundary),
  backing parts with mute/solo/volume, per-bar performance matching built on `lab.score.timing`,
  seeded random for reproducible exercises, an interactive score playhead, reusable rhythm/comping
  patterns, instrument voicings, and a tempo map with a practice-speed multiplier.
- Template upgrades first: **loop the hard part** in Chord Play-Along (with a tempo ramp to
  performance speed), the band drops out, take it through the keys, one-take sight-reading, hear
  your timing (replay your taps over the target), trade fours, chord voicing lab.

**14. Community and teachers.** (custom-tool-ideas "community starters" and "teacher workflows")
- **Modify from anywhere a tool is open.** Show a Modify option on every tool view, including built-in
  templates, saved tools, community tools and configured/shared tools. Open the tool in the Workshop
  with the current version and a prompt describing the requested change. On completion, let the user
  replace the current tool/version or keep both as a separate copy; preserve the original when they
  choose to keep both. Respect ownership: a community tool is forked into the user's library before
  edits, never silently changed for its publisher or other users.
- **Assign a category with AI.** When creating or significantly modifying a tool, infer its best-fit
  category from its purpose and content. Show the proposed category in the Workshop so the user can
  change it before saving. Use the same category vocabulary in personal tools and community discovery.
- **Publish and discover.** Let a user publish a chosen version to the community library, with a clear
  preview of what will be public and an option to unpublish later. Anyone can open a published tool;
  signed-in users can modify/remix it into their own library. Run an AI content check on publish and
  provide report and takedown flows.
- **Community library.** Add a dedicated browse page with search and useful filters, including AI
  assigned category, skill or practice goal, instrument, difficulty, and popularity or freshness.
  Provide descriptive public tool pages and links that make community tools easy to share and
  rediscover. Seed the catalog with starter tools modelled on musictheory.net.
- **AI tool finder.** Add a conversational search on the community library that turns a musician's
  goal into relevant published tools, explains why each result fits, and links directly to open or
  remix it. Give this assistant a separate OpenRouter model configuration from tool creation and use
  a substantially lower-cost model suitable for search and recommendation; do not use the creation
  model for these queries. Keep the selected model easy to change if quality or pricing changes.
- Seed the catalog with starters modelled on musictheory.net: first staff note recognition,
  keyboard note finding in both directions and interval ear training (from existing templates),
  then staff construction and a Roman numeral decoder; calculators like interval, scale and chord
  builders.
- Teachers share a configured drill or practice pack by link; students can choose to send a recap.
- Before generating a new tool, show relevant published tools so users can open, remix, or continue
  creating their own.

**Generation default.** Set new tool creation's default reasoning effort to **medium**. Keep the
effort selectable in the model picker and settings; existing explicit user preferences should remain
respected. The community tool-finder assistant uses its separate lower-cost model regardless of the
tool-creation effort setting.

**15. Musician profiles and community hub.** ([roadmap.md](roadmap.md), phase 15)
Public profile pages at `/u/:username` with bio, instruments, social links, published tools, and
blog posts. A block-based rich-text editor for posts (Tiptap or Lexical) with auto YouTube embeds,
practice plan blocks, and tool embeds. Likes, star ratings, and threaded comments. A `/discover`
page ranks profiles, posts, and tools by a transparent combination of recent traffic and ratings.
Admin-featured content gets a boost; new users' first post gets initial visibility.

**16. Your own audio.** (sdk-expansion 9–10, custom-tool-ideas 10–11, Aria proposals)
New host capabilities, like the mic broker: open a local recording and give the tool a scoped
playback handle (seek, loop, pitch-preserving slowdown, waveform peaks); record takes against a
count-in and compare them. MusicXML excerpts as drill input after that.

**17. Billing.** Only for generations on the server's key; prepaid credits or a subscription once
usage is real.

**18. About page.** Add a public `/about` page that helps musicians and developers understand
Practice Lab and how it handles their data.
- Include a short product overview and an embedded video demo created with Claude.
- Add a **For developers** section describing the architecture: the web app, isolated tool sandbox,
  Practice SDK, local-first storage and optional Firebase sync, and the user-key generation flow.
- Provide user guides for the main workflows, including building a tool, practicing with it, managing
  saved tools, and using lessons.
- Explain the security boundaries and data-retention behavior in plain language, with links to the
  detailed sandbox security notes and relevant privacy or provider policies. Document what is stored
  locally versus in an account, what is sent to AI providers, and how users can remove their data.

**19. Generation credits and payments.** Final phase, after usage, pricing, and generation costs are
understood. First users who visit during the launch period receive a limited, clearly explained
credit grant funded by Practice Lab so they can try tool creation without paying. After that initial
period, users can buy additional generation credits on the website.
- Sell credit packages through Stripe Checkout. Award credits only after a verified Stripe payment
  webhook; make webhook handling idempotent and keep an auditable ledger for grants, purchases,
  usage, refunds, and adjustments.
- Route paid generations through the server-side OpenRouter key. Maintain a platform-funded
  OpenRouter balance and meter actual model usage against each user's internal credit balance. The
  Stripe payment funds the platform's OpenRouter spend; it is not a direct purchase of separately
  earmarked OpenRouter tokens for each customer.
- Set package prices so the credit value covers expected OpenRouter usage plus a modest, clearly
  disclosed service margin and payment costs. Show the price, included generation-credit value, and
  how usage is charged before checkout. Revisit pricing from real usage and provider costs.
- Enforce per-user balances and generation limits on the server. Reserve or debit credits safely
  around generation, reconcile actual provider usage afterward, and prevent retries, concurrent
  requests, or client edits from double-spending. Keep bring-your-own-key generation available
  without a Practice Lab credit purchase.
- Provide purchase history, remaining balance, refund and failed-generation handling, support links,
  and clear terms for expiration or non-expiration of purchased and launch-granted credits. Set
  spending alerts and a hard platform budget so paid demand cannot create unbounded OpenRouter spend.
- **Ready the groundwork earlier:** design the credit ledger, usage metering interface, server-only
  key boundary, and billing state model before launch. Keep Stripe checkout and live charging off
  until the final phase is deliberately enabled.

## Planned Workshop feature — New tool history

Add a **History** panel on `/new` and make generation independent of the currently visible route. If a user starts a tool build and navigates elsewhere in the app while it is processing, keep the request running; when it finishes, save the new tool to the user's library and notify them with a direct link to open it. Do not require the user to return to `/new` to complete or save the build.

- **Show recent builds and drafts.** List entries newest first with a tool title or prompt excerpt, date, and status such as Draft, Built, Failed, or Canceled.
- **Continue builds across navigation.** Keep generation state in an app-level service/store rather than a Workshop component lifecycle. Route changes must not abort an in-progress generation. On success, persist the tool and its initial version through the active repository (local IndexedDB for guests or Firestore for signed-in users), mark history Built, and retain the resulting tool ID.
- **Notify with a link.** Show a completion notification from any route, with an action that opens the newly created tool. Keep the completion in History until dismissed or opened, so the user can still find it if the notification disappears while navigating.
- **Handle failure and duplicate actions.** If generation fails, retain the prompt and failure status in History with a way to retry. Prevent navigation, repeated renders, or notification handling from saving the same result twice.
- **Continue or reuse.** Open a successful build in its existing Workshop editor. Restore a draft or failed attempt into the New tool form for editing. Offer **Use prompt again** to start a fresh draft without changing the earlier tool. Restoring an entry waits for the user to press Build.
- **Save history locally.** Give each draft one entry and update it as its status changes. Store entries per owner in IndexedDB and link successful builds to their existing tool IDs. Keep version history in the existing editor and provide a way to remove history entries independently of saved tools.
- **Verify the flow.** Start a build, navigate to several routes before it completes, and confirm it finishes, is saved exactly once, and produces a notification whose link opens the new tool. Also verify entries survive a reload, successful builds open their existing versions, and restoring a failed or canceled attempt preserves its prompt without starting a generation request.

## Seams

| Concern | Now (local) | Later (Firebase) |
|---|---|---|
| Auth | `AuthService` → `LocalAuthService` / `FirebaseAuthService` (Google sign-in; the local guest while signed out) | ✅ in place |
| Tool storage | `ToolRepository` → `IndexedDbToolRepository` (guest) / `FirestoreToolRepository` (signed in) | ✅ in place |
| Progress | `ProgressRepository` → localStorage (guest) / `FirestoreProgressRepository` (signed in) | ✅ in place |
| AI endpoint | `ToolGenerator` interface: in-browser with the user's key, or `apps/server` (a Hono app, `app.fetch`) with the server's key | deployed: the user's key only. Later, the same Hono app on Cloudflare Workers or a Cloud Function, with Firebase Auth + App Check and per-user limits before exposing a server key |
| Hosting | two local servers: app + sandbox | the app on Firebase Hosting (rewrites every path to `/index.html` so routes like `/t/:id` load); the sandbox and sounds on Cloudflare Pages with a `_headers` file generated from `apps/sandbox/headers.mjs` |

User IDs are opaque random strings, never emails.

All implementations are chosen in one place, `apps/web/src/app/services.tsx` (`createPlatform` and `ServicesProvider`).
