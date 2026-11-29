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
| 9 | Today's Practice: routines, recaps, lesson → routine, a phone-friendly app, every template presettable, review what you missed | 9.1 built; 9.2–9.4 in progress |
| 10 | Your settings (`/settings`): practice preferences, AI key/model/instructions, light/dark/system theme, export, import and delete your data, delete account | |
| 11 | Admin dashboard (`/admin`, owner only): usage stats, user browser, deployment health | |
| 12 | Deeper drills: SDK loops/ranges, backing parts, per-bar performance matching, seeded exercises, score playhead; template upgrades built on them | |
| 13 | Community and teachers: publish and remix, moderation (with the admin moderation queue), musictheory.net-style starter catalog, shareable configured drills and practice packs | |
| 14 | Your own audio: practice against a local recording (loop, slow down), record takes and compare; score excerpts later | |
| 15 | Billing for the server key only (bring-your-own-key stays free) | later |
| 16 | About page: product overview and Claude-created video demo, developer architecture guide, user guides, and security and data-retention notes | planned |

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
2. **Phone-friendly app.** The ui-improvements review, done across every route: a compact header
   with a menu on narrow screens, the Library prompt stacked with room for its text, shelf headings
   that flow, one-column cards, and the routine player, lessons, tool page and Workshop usable at
   320–430 px (timer and drill controls reachable, tool frame sized to the screen, 44 px touch
   targets). Screenshots at 320/390/768/1440 before and after.
3. **Every template in routines.** Settings and results for the other nine templates (chord and
   scale ear training, groove pads, intonation drone, keyboard and fretboard finders, note reader,
   pitch match, tuner).
4. **Review what you missed.** A tool can declare a text setting with the key `review`. When a
   drill is set to review, the player fills it with what that drill missed in recent sessions, and
   the tool asks those items more often (intervals, chord qualities, scales, notes). The recap shows
   what came back and whether it was right this time.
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

**11. Admin dashboard.** ([admin-and-settings.md](ideation/admin-and-settings.md), phase B)
Owner-only `/admin` behind an `isAdmin()` rule: counts of users, tools, lessons, routines and
sessions (Firestore `count()` queries, no Cloud Functions), a read-only user browser, and deployment
health (last deploy, sandbox ping, console links). The moderation queue comes with community
publishing; rolled-up stats, announcements and feature flags later.

**12. Deeper drills.** (sdk-expansion 1–7, custom-tool-ideas)
- SDK: musical ranges and loops (with count-in, repeats and tempo changes at the loop boundary),
  backing parts with mute/solo/volume, per-bar performance matching built on `lab.score.timing`,
  seeded random for reproducible exercises, an interactive score playhead, reusable rhythm/comping
  patterns, instrument voicings, and a tempo map with a practice-speed multiplier.
- Template upgrades first: **loop the hard part** in Chord Play-Along (with a tempo ramp to
  performance speed), the band drops out, take it through the keys, one-take sight-reading, hear
  your timing (replay your taps over the target), trade fours, chord voicing lab.

**13. Community and teachers.** (custom-tool-ideas "community starters" and "teacher workflows")
- Publish a version to a public catalog; anyone can open it, signed-in users can remix it into
  their library. AI check of the text on publish, report button, takedown.
- Seed the catalog with starters modelled on musictheory.net: first staff note recognition,
  keyboard note finding in both directions and interval ear training (from existing templates),
  then staff construction and a Roman numeral decoder; calculators like interval, scale and chord
  builders.
- Teachers share a configured drill or practice pack by link; students can choose to send a recap.
- Before generating, show published tools similar to the request.

**14. Your own audio.** (sdk-expansion 9–10, custom-tool-ideas 10–11, Aria proposals)
New host capabilities, like the mic broker: open a local recording and give the tool a scoped
playback handle (seek, loop, pitch-preserving slowdown, waveform peaks); record takes against a
count-in and compare them. MusicXML excerpts as drill input after that.

**15. Billing.** Only for generations on the server's key; prepaid credits or a subscription once
usage is real.

**16. About page.** Add a public `/about` page that helps musicians and developers understand
Practice Lab and how it handles their data.
- Include a short product overview and an embedded video demo created with Claude.
- Add a **For developers** section describing the architecture: the web app, isolated tool sandbox,
  Practice SDK, local-first storage and optional Firebase sync, and the user-key generation flow.
- Provide user guides for the main workflows, including building a tool, practicing with it, managing
  saved tools, and using lessons.
- Explain the security boundaries and data-retention behavior in plain language, with links to the
  detailed sandbox security notes and relevant privacy or provider policies. Document what is stored
  locally versus in an account, what is sent to AI providers, and how users can remove their data.

## Planned Workshop feature — New tool history

Add a **History** panel on `/new` so users can find recently created tools, resume a draft, or reuse an earlier prompt without leaving the Workshop.

- **Show recent builds and drafts.** List entries newest first with a tool title or prompt excerpt, date, and status such as Draft, Built, Failed, or Canceled.
- **Continue or reuse.** Open a successful build in its existing Workshop editor. Restore a draft or failed attempt into the New tool form for editing. Offer **Use prompt again** to start a fresh draft without changing the earlier tool. Restoring an entry waits for the user to press Build.
- **Save history locally.** Give each draft one entry and update it as its status changes. Store entries per owner in IndexedDB and link successful builds to their existing tool IDs. Keep version history in the existing editor and provide a way to remove history entries independently of saved tools.
- **Verify the flow.** Check that entries survive a reload, reopening a successful build shows its existing versions, and restoring a failed or canceled attempt preserves the prompt without starting a generation request.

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
