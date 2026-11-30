# Practice Lab roadmap

Practice Lab lets musicians turn a lesson or an idea into a custom practice tool. An AI writes a
small web app against the Practice SDK, and it runs in a locked-down sandbox. There are no preset
tool types: the SDK provides shortcuts (clock, sound, theory, notation, UI), not limits.

Signed out, everything runs locally. With the Firebase web config present, signing in moves storage
to the account. Both sit behind the same small interfaces.

This document is the single source of truth for what has been built, what comes next, and why.
It consolidates the original rewrite plan, platform ideas, SDK expansion proposals, custom tool
ideas, admin/settings planning, and the UI review into one ordered roadmap.

---

## What's done

| # | Phase | Summary |
|---|---|---|
| 1 | Sandbox + protocol | Separate-origin iframe, CSP, typed messages, watchdog, hostile-tool tests |
| 2 | SDK v0 | Clock, sound, theory, random, notation, UI components, save/load |
| 3 | Templates | 14 starter exercises rebuilt as SDK tools; every category covered |
| 4 | Generation loop | OpenRouter model picker, bring-your-own key (encrypted in browser) or server key, validation loop, auto-repair, refine, versions |
| 5 | App shell | Library, tool page, Workshop; tools and versions in IndexedDB; templates fork into your library; export/import |
| 6 | Mic and MIDI | Host-side mic and MIDI broker; `lab.mic`, `lab.midi`, `lab.score`, `<lab-tuner>`; tuner and pitch-match templates |
| 7 | Accounts and sync | Firebase Auth with Google sign-in; Firestore storage (`users/{uid}/tools`, `versions`, `progress`, `lessons`); guest → account migration; fully local without Firebase config |
| 8 | Go live | App on Firebase Hosting (Spark), sandbox on Cloudflare Pages, bring-your-own-key only, public practice pages with SEO, feedback form; Lessons feature shipped alongside |
| 9 | Today's Practice | Routines of drills with presets and results, timed player with recaps, lesson → routine, phone-friendly responsive app (all routes usable 320–430 px), all 14 templates presettable, spaced review of missed items |

---

## What's next

Each phase below is ordered by impact and dependency. Phases are roughly sequential, but smaller
items noted as "any time" can land whenever convenient.

### Phase 10 — User settings (`/settings`)

**Why now:** Every user benefits from making the app theirs. No new infrastructure; just a new
page, a settings repository, and Firestore rules.

A `/settings` page reachable from the account menu. Guests see everything except account and
data-export sections; their preferences live in localStorage.

**Sections:**

1. **Account.** Profile (read-only from Google), sign-out, delete account (batch-deletes all of
   `users/{uid}` and signs out).

2. **Practice preferences.** Stored in `users/{uid}/settings/prefs` (or localStorage for guests),
   merged with defaults on read, applied by the routine player and offered to tools.

   | Setting | Type | Default |
   |---|---|---|
   | Default tempo | number 40–300 | 120 |
   | Clef preference | treble / bass / both | treble |
   | Preferred instrument | text, max 40 | _(empty)_ |
   | Count-in bars | 0 / 1 / 2 / 4 | 1 |
   | Timer mode | count-up / count-down | count-down |
   | Sound set | from available sets | piano |

3. **AI and generation.** The OpenRouter key management (currently a modal) inlined as a section.
   Preferred model (saved so new tools default to it). Generation instructions — a short free-text
   field (max 500 chars, e.g. "I play guitar, prefer tabs, intermediate") prepended to every
   generation prompt.

4. **Appearance.** Theme upgraded to light / dark / system (the header toggle becomes a quick-cycle
   shortcut). Compact library toggle (denser list instead of cards).

5. **Data and privacy.** Export everything as JSON. Import tools from a previous export (skip
   duplicates or offer overwrite). Bulk-delete tools, lessons, or routines. Clear device data
   (guest IndexedDB and localStorage).

**Data model:** `UserSettings` interface in the protocol package. `SettingsRepository` with
`IndexedDb…` / `Firestore…` implementations, wired into `Services` the same way as tools and
progress.

---

### Phase 11 — Admin dashboard (`/admin`)

**Why now:** Before the community opens up, the owner needs visibility into how the app is being
used and a place for moderation controls to land later.

Owner-only page behind an `isAdmin()` Firestore rule (UID allowlist). The client-side route
redirects non-admins to `/`.

**Sections:**

1. **Usage overview.** Counts of users, tools, versions, lessons, routines, and sessions. New
   sign-ups and tools over 7/30 days. All via Firestore `count()` queries — no Cloud Functions.

2. **Product analytics.** Aggregated, privacy-friendly metrics:
   - Acquisition: visits by landing page and referral source.
   - Practice funnel: visit → tool opened → practice started → session completed.
   - Return use: weekly active practitioners, repeat practice within 7/30 days.
   - Generation health: starts, completions, failures, latency by model, cost estimates.
   - Minimal event schema, aggregated daily snapshots. Never log prompts, lesson text, or keys.

3. **User browser.** Paginated list sorted by last activity: UID, display name, sign-up date,
   tool count, last active. Expandable detail rows. Read-only.

4. **Deployment health.** Last deploy timestamp, sandbox ping, links to the Firebase and
   Cloudflare consoles.

5. **Moderation queue.** Built alongside phase 14 (community) — nothing to moderate until tools
   are public. Flagged tools, remove/warn/ban actions, published catalog browser.

**Data model additions:**

| Collection | Purpose |
|---|---|
| `admin/stats` | Rolled-up counts (Cloud Function or manual) |
| `admin/flags/{flagId}` | Reports: `toolId`, `reporterId`, `ownerId`, `reason`, `createdAt`, `status` |
| `admin/config` | Feature flags, announcement banner, maintenance mode |

**Later admin features:** daily stats rollup via Cloud Function, announcement banner, feature
flags editable from the dashboard, Spark usage alerts.

---

### Phase 12 — Practice calendar (`/calendar`)

**Why now:** Routines, sessions, lessons, and settings all exist. The calendar ties them together
into something musicians actually do — plan and track a week of practice. The AI chat gives it a
conversational entry point that lowers the barrier to building a structured plan.

#### The calendar view

A week-at-a-glance calendar (default) with a month view for the bigger picture. Each day shows
scheduled routines, completed sessions, and open time.

- **Day cards.** Each day shows its assigned routine(s) with drill count and total minutes, plus
  a quick "Start" button that opens the routine player. Completed sessions appear as a filled
  check with the recap summary (from `SessionRecord`). Days with no plan show a subtle prompt
  ("Plan this day" or "Rest day").
- **Drag to reschedule.** Move a routine to another day. If a day's load gets heavy, the calendar
  warns ("90 minutes — that's a long session") but doesn't block it.
- **Rest days.** Explicitly mark a day as rest. Rest days still show if the user practiced anyway
  (no guilt, just data).
- **Streaks and consistency.** A quiet indicator (not gamified) showing how many of the last 7/30
  days had at least one completed session. Visible on the week view, not a push notification.

#### AI practice planner (chat)

An in-app chat panel on the calendar page. Uses the user's OpenRouter key (same infrastructure as
tool generation) with a lower-cost model by default (configurable separately, like the community
tool finder).

**What the AI knows (read-only context):**

- The user's routines and their drills (from `RoutineRecord`).
- Recent session history: what was practiced, results, and missed items (from `SessionRecord`).
- Lessons and their practice plans (from lessons).
- User settings: instrument, level hint from generation instructions, default tempo.
- The current calendar: what's already scheduled and what days are open.
- Available templates and their categories.

**What the user can say:**

- "Plan my week" — the AI proposes a 5–7 day schedule drawing from existing routines, lessons,
  and review needs. It balances variety (don't do the same drill every day) and spaced review
  (bring back intervals you missed on Monday by Thursday).
- "I have a recital in three weeks, the piece is in Bb minor with fast arpeggios" — the AI builds
  a progressive plan that ramps tempo and focuses on the hard parts, creating or suggesting
  routines with the right tools and settings.
- "I only have 15 minutes tomorrow" — the AI picks the highest-value drills and schedules a short
  routine.
- "Move my ear training to weekends" — the AI adjusts the existing plan.
- "What should I work on?" — the AI looks at recent misses, session gaps, and lesson plans and
  recommends what to practice today.

**What the AI can do (actions the user confirms):**

- Schedule an existing routine on a specific day.
- Create a new routine from suggested drills and settings, then schedule it.
- Adjust drill settings in a scheduled routine (e.g. raise the tempo after a good week).
- Generate a new practice tool (handed off to the Workshop generation flow) if no existing tool
  fits what the plan calls for.

Every AI action is a proposal the user sees and approves before it touches their data. The chat
shows a structured preview card for each proposed change ("Add *Interval Ear Training* to
Thursday, 5 min, focus on minor 6ths") with Accept / Edit / Skip.

#### Tying into existing features

| Feature | How the calendar uses it |
|---|---|
| **Routines** (phase 9) | The atomic unit of a scheduled day. The calendar assigns routines to days and launches the routine player. |
| **Sessions** (phase 9) | Completed sessions fill in the calendar retroactively. Recaps and missed items feed the AI planner's suggestions. |
| **Review** (phase 9) | The AI planner reads missed items across recent sessions and schedules review drills on upcoming days, respecting spaced-review timing. |
| **Lessons** (phase 8) | A lesson's practice plan can seed a week: the AI maps each plan item to a routine drill and spreads them across days. |
| **Settings** (phase 10) | Instrument, tempo defaults, and generation instructions give the AI planner context without asking the user to repeat themselves. |
| **Templates** | The planner knows every template's category and settings schema, so it can suggest drills the user hasn't tried yet. |

#### Data model

Stored at `users/{uid}/calendar/{weekId}` (e.g. `2026-W49`). One document per week.

```typescript
interface CalendarWeek {
  id: string;                    // "2026-W49"
  ownerId: string;
  days: Record<string, CalendarDay>;  // keys: "mon", "tue", …, "sun"
  chatHistory?: ChatMessage[];   // the planning conversation for this week (max 50 messages)
  updatedAt: Timestamp;
}

interface CalendarDay {
  slots: CalendarSlot[];         // ordered routines for this day
  rest: boolean;                 // explicitly marked as a rest day
  notes: string;                 // free-text note (max 500 chars)
}

interface CalendarSlot {
  routineId: string;
  sessionId?: string;            // filled in once practiced
  status: "planned" | "done" | "skipped";
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;                  // max 2000 chars
  actions?: ProposedAction[];    // structured proposals shown as cards
  timestamp: Timestamp;
}
```

Firestore rule:

```
match /users/{uid}/calendar/{weekId} {
  allow read, delete: if isOwner(uid);
  allow create, update: if isOwner(uid)
    && request.resource.data.id == weekId
    && request.resource.data.ownerId == uid
    && request.resource.data.days.size() <= 7;
}
```

Chat history is stored in the week document so it doesn't need a separate collection. Capped at
50 messages per week — old weeks' chat history can be trimmed on read.

#### Implementation order

1. **Calendar data and UI shell.** The week view at `/calendar`, day cards, the ability to assign
   existing routines to days manually, and a "Start" shortcut to the routine player.
2. **Session integration.** Completed sessions appear on the calendar. Streaks and consistency
   tracking.
3. **AI chat panel.** The chat interface, context assembly (read the user's routines, recent
   sessions, lessons, settings), and the propose-then-confirm action flow.
4. **Smart planning.** "Plan my week", progressive plans toward goals, spaced-review scheduling,
   time-aware suggestions.
5. **Month view and history.** A month-level overview showing practice density. Scroll back to
   see past weeks.

#### AI cost and model choice

The planner chat uses a separate model configuration from tool creation — a lower-cost
conversational model is fine since it's doing scheduling and recommendation, not code generation.
The model is configurable in settings (phase 10) alongside the creation model and tool-finder
model. The AI reads structured data (routines, sessions, settings), not raw HTML or tool code, so
context windows stay small and calls stay cheap.

---

### Phase 13 — Deeper drills (SDK expansion + template upgrades)

**Why now:** The routines infrastructure exists. Musicians need richer exercises before the
community catalog has enough to browse.

**Status (2026-11-30): done.** SDK additions and template upgrades are built: performance matching
(`lab.score.match`) with microphone latency calibration (Settings → Practice), ranges and loops
(`lab.clock.setRange`), backing parts and a band (`lab.parts`, `lab.band`), `<lab-score>` with
playhead, timing marks and measure anchors, seeded random, reusable patterns (`lab.patterns`),
instrument voicings (`lab.voicings`), tempo maps and practice speed. Templates: loop the hard part,
through the keys and practice speed (Chord Play-Along), the band drops out (Groove Pads),
one-take sight-reading and hear your timing (Rhythm Reading), and new Trade Fours and Chord
Voicing Lab. Score excerpts: MusicXML (.musicxml/.mxl) import in the app, a part (or piano hand)
and bars chosen per tool, stored with the user's data, given to tools as `lab.excerpt` and read in
one take in Rhythm Reading. **Phase 13 is done.**

#### SDK additions

| Capability | What it enables |
|---|---|
| **Musical ranges and loops** | Schedule, repeat, jump to ranges by bar/beat; count-in, repeat count, tempo changes at loop boundaries. Chord Play-Along and sight-reading share loop behavior. |
| **Backing parts** | Chord, bass, drum, click on the same clock with per-part mute/solo/volume; changes land on a downbeat. |
| **Performance matching** | Compare expected events with timestamped input. Early/late offsets, misses, extras, per-bar summary. Configurable timing windows and latency offsets. |
| **Interactive score** | Measure selection, note highlighting, playhead following the clock. Score positions linked to timing results. |
| **Seeded random** | Optional seed for reproducible exercises — benchmarks, assignments, shareable drills. |
| **Reusable patterns** | Rhythm, drum, comping patterns as beat-relative events. Transpose, retempo, call-and-response. |
| **Instrument voicings** | Guitar shapes, keyboard inversions, range constraints, nearby-voicing suggestions across chord changes. |
| **Tempo maps** | Practice-speed multiplier (70% scales every written tempo); show effective BPM per bar. |

#### Template upgrades

| Upgrade | Based on |
|---|---|
| **Loop the hard part** | Select bars in Chord Play-Along, count-in, repeat, ramp to performance tempo |
| **The band drops out** | Groove Pads: mute everything, keep playing, hear alignment when it returns |
| **Take it through the keys** | Enter a progression once, cycle through selected keys |
| **One-take sight-reading** | Fresh passage, scan period, count-in, beat keeps moving through mistakes |
| **Hear your timing** | Replay taps layered over the target rhythm |
| **Trade fours** | Alternate with a virtual bandmate, echo or answer phrases |
| **Chord voicing lab** | Explore shapes for the same changes across instruments |

#### Aria-inspired additions

- **Score excerpts as drill input.** Host-side MusicXML import giving tools a passage as timed
  notes. Reuse the same excerpt across sight-reading, rhythm, and play-along drills.
- **Tempo maps with practice-speed multiplier.** 70% playback scales every written tempo; pair
  with musical ranges for repeatable ramps on tempo-changing passages.
- **Measure anchors.** Measure identifiers for annotations, loop boundaries, and feedback. Anchors
  stay attached as the view resizes.

**Starting point:** Musical ranges and loops + performance matching first (Chord Play-Along and
Rhythm Reading are concrete test cases). Configurable presets are already built, so routines can
reopen upgraded drills with intended settings.

---

### Phase 14 — Community and teachers

**Why now:** The drills are rich enough to share. This is the phase that turns Practice Lab from
a personal tool into a platform.

#### Modify from anywhere

A "Modify" action on every tool surface (built-in, personal, community, shared). Opens the
Workshop with the current version and a prompt. On save: replace or keep both. Community tools
fork into the user's library — never overwrite the publisher's version.

#### AI categorization and discovery

- **Infer category.** AI suggests a category during creation or modification. Same vocabulary in
  personal and community libraries.
- **Conversational tool finder.** Describe what you want to improve; get relevant published tools
  with explanations. Uses a separate, lower-cost OpenRouter model from tool creation — configurable
  independently so discovery traffic doesn't incur creation costs.

#### Community library

A dedicated catalog page with search and filters: category, skill/goal, instrument, difficulty,
popularity/freshness. Descriptive public tool pages with open and remix actions.

- **Publish and remix.** Publish a chosen version with a preview of what will be public. Anyone can
  open; signed-in users remix into their library. AI content check on publish; report and takedown.
- **Before generating:** show relevant published tools so users can open, remix, or continue
  creating their own.

#### Starter catalog (musictheory.net-inspired)

| Family | Modes |
|---|---|
| Staff recognition | Name a note, key signature, interval, scale, or chord |
| Staff construction | Place a note, build an interval/scale/chord |
| Keyboard recognition | Name or find notes, intervals, scales, chords on the keys |
| Fretboard recognition | Identify marked notes, intervals, scales, chord shapes |
| Ear training | Match a heard note, name it, identify intervals/scales/chords |

**Calculators and utilities:** accidental helper, interval/scale/chord builders, Roman numeral
decoder, twelve-tone matrix, tap-to-tempo, printable staff paper, quick piano.

**First batch:** Staff note recognition, keyboard note finding (both directions), interval ear
training from existing templates. Then staff construction and Roman numeral decoder.

#### Teacher workflows

- **Share a configured drill.** Teachers choose settings, share a link that opens the preset.
  Builds on practice packs.
- **Check an exercise result.** Students get a shareable completion code; teachers verify the
  exercise, settings, and result.

#### Generation default

New tool creation defaults to medium reasoning effort. The effort is adjustable in the model
picker and settings. The community tool finder uses its own lower-cost model regardless.

---

### Phase 15 — Musician profiles and community hub

**Why now:** Phase 14 gives musicians a catalog of shared tools. This phase gives them a presence
— a place to show who they are, share what they know, and find each other. It turns Practice Lab
from a tool library into a community where musicians connect.

#### Public profile pages (`/u/:username`)

Every signed-in user gets a public profile. The page teaches itself — first-time visitors see
inline prompts explaining each section ("Add your instruments so other musicians can find you",
"Link your YouTube or Instagram so students can find you outside Practice Lab").

**Profile sections:**

- **Identity.** Display name, profile photo (from Google sign-in, or upload a replacement), a
  short bio (max 500 chars), instruments played (multi-select from a standard list + free text),
  skill level (beginner / intermediate / advanced / professional), and location (optional, city
  level — never precise).
- **Social links.** YouTube channel, Instagram, TikTok, SoundCloud, Bandcamp, Twitter/X, personal
  website, and a catch-all "other" field. Each renders as a recognizable icon link. YouTube and
  SoundCloud links can preview inline on the profile.
- **Published tools.** A grid of the user's public tools (from the phase 14 community catalog),
  sorted by popularity. Each card shows title, category, open count, and a star rating. Visitors
  can open or remix directly from the profile.
- **Blog posts.** The user's posts (see below), newest first. Pinned posts stay at the top.
- **Practice stats (optional).** The user chooses what to share: streak length, total sessions,
  favorite categories. Private by default — opt-in per stat.

**Choosing a username.** On first visit to profile setup, the user picks a unique username
(lowercase letters, digits, hyphens, 3–30 chars). It becomes their public URL. Changeable later
with a cooldown (once per 30 days). Stored at `usernames/{username}` → `uid` for uniqueness, and
in the user's profile doc.

#### Blog posts

Rich-text posts where musicians share practice plans, insights, resources, and tips. Every post
lives on the author's profile and appears in the community discover feed.

**Editor:**

- **Rich text with a block editor.** Use a lightweight block-based editor (Tiptap on ProseMirror,
  or Lexical). Blocks: heading, paragraph, bulleted/numbered list, blockquote, code block, image
  (upload to Firebase Storage or a free-tier CDN), horizontal rule.
- **YouTube embeds.** Paste a YouTube URL anywhere in the editor and it auto-converts to an
  embedded player. Same for other oEmbed-compatible sources (SoundCloud, Spotify, Vimeo). The
  embed is an iframe rendered on the client — no server-side fetching needed.
- **Practice plan blocks.** A special block type that renders as a styled practice plan card — the
  same format as a Lesson's practice plan. Readers can open linked tools directly from the plan
  or fork the whole plan into a routine on their calendar.
- **Tool embeds.** Drag a published tool into a post to embed a playable preview card. Readers
  can open or remix without leaving the post.
- **Self-documenting.** The empty editor shows placeholder blocks with examples: "Write a heading",
  "Paste a YouTube link to embed it", "Add a practice plan from your lessons". A first-post
  wizard walks through the block types with a sample post the user can edit or discard.

**Post data model:**

```
users/{uid}/posts/{postId}
  id, ownerId, title (max 120), slug (URL-friendly, unique per user),
  body: string (serialized editor JSON, max 200k),
  excerpt: string (auto-generated, max 300 chars, for cards),
  tags: string[] (max 10, from a suggested vocabulary + free text),
  coverImage?: string (upload URL),
  linkedTools: string[] (tool IDs embedded in the post),
  linkedRoutines: string[] (routine IDs in practice plan blocks),
  status: "draft" | "published",
  publishedAt?: Timestamp,
  updatedAt: Timestamp,
  views: number, likes: number, rating: number
```

**Interactions:**

- **Likes.** Signed-in users can like a post (one per user per post). Stored as a subcollection
  `posts/{postId}/likes/{uid}` for uniqueness.
- **Star ratings.** For published tools and posts — 1 to 5 stars, one rating per user. Stored
  similarly. The aggregate (average + count) lives on the parent doc for fast reads.
- **Comments.** Threaded comments under posts. Keep it simple: text only (max 1000 chars), one
  level of nesting (replies to a top-level comment). Author can delete their own; post author can
  hide any. Moderation from the admin dashboard (phase 11).

#### Discover page (`/discover`)

The hub where musicians find each other, interesting posts, and popular tools. This replaces or
extends the community library from phase 14 into a full social discover experience.

**Sections:**

- **Featured.** Editable from the admin dashboard — hand-pick posts, tools, or profiles to
  highlight. Rotates weekly or on admin action.
- **Trending.** Posts and tools ranked by a combined score of recent traffic (views in the last
  7 days) and ratings (average stars weighted by count). The formula:
  `score = (views_7d × 0.4) + (avg_rating × rating_count × 0.6)`, normalized and decayed so
  stale content drops off. Recalculated daily (a Cloud Function or a client-side query with
  Firestore composite indexes).
- **New.** Recently published posts and tools, chronological.
- **Top musicians.** Profiles ranked by the same traffic + ratings formula applied to their
  published tools and posts combined. Shows name, photo, instruments, top tool, and follower
  count (if following is added later).
- **By category.** Filter everything by instrument, skill area, or tag.
- **Search.** Full-text search across post titles, excerpts, tags, tool titles, and profile bios.
  Start with Firestore array-contains on tags + prefix queries on titles; graduate to Algolia or
  Typesense if the catalog outgrows that.

**Ranking algorithm — detail:**

The discover page should feel alive and reward both quality and engagement, not just age. The
ranking is transparent (users can see "Trending: based on views and ratings this week") and
doesn't use opaque recommendation algorithms.

- **Traffic signal.** Unique views in the last 7 days. Stored as a daily counter doc
  (`admin/traffic/{contentType}/{contentId}/daily/{date}`) incremented on view. A weekly rollup
  sums the last 7 days.
- **Quality signal.** Average star rating × number of ratings. This means a 4.5 with 20 ratings
  beats a 5.0 with 1 rating.
- **Decay.** Content older than 30 days with declining traffic loses ranking weight. Evergreen
  content (steady traffic) stays visible.
- **Boost.** Admin-featured content gets a temporary boost. New users' first published tool or
  post gets a small initial visibility boost to encourage participation.

#### Profile data model

```
users/{uid}/profile
  username, displayName, photoUrl, bio (max 500),
  instruments: string[] (max 10),
  level: "beginner" | "intermediate" | "advanced" | "professional",
  location?: string (max 60),
  links: { youtube?, instagram?, tiktok?, soundcloud?, bandcamp?,
           twitter?, website?, other?: string } (each max 200),
  publicStats: { streak?, totalSessions?, favoriteCategories? },
  createdAt, updatedAt

usernames/{username}
  uid (for uniqueness lookup)
```

Firestore rules:

```
match /users/{uid}/profile {
  allow read;  // public
  allow write: if isOwner(uid)
    && request.resource.data.username is string
    && request.resource.data.username.size() >= 3
    && request.resource.data.username.size() <= 30
    && request.resource.data.bio.size() <= 500;
}

match /users/{uid}/posts/{postId} {
  allow read: if resource.data.status == "published" || isOwner(uid);
  allow create, update: if isOwner(uid)
    && request.resource.data.ownerId == uid
    && request.resource.data.title.size() <= 120
    && request.resource.data.body.size() <= 200000
    && request.resource.data.tags.size() <= 10;
  allow delete: if isOwner(uid);
}

match /usernames/{username} {
  allow read;
  allow create: if request.auth != null
    && request.resource.data.uid == request.auth.uid;
  allow delete: if request.auth != null
    && resource.data.uid == request.auth.uid;
}
```

#### SEO optimization

Phase 15 introduces the largest set of public, indexable pages in the app. SEO work ships
alongside this phase so that content is discoverable from day one, not retro-fitted later.

**Server-side rendering / pre-rendering.**
The app is a React SPA today (Vite). Full SSR (e.g. a Vite SSR build on Cloudflare Workers or
a Cloud Function) is ideal but heavy. Start with **static pre-rendering** at build time for the
pages whose content is known at deploy:

- `/about` (phase 18, but the route shell can land earlier)
- `/discover` — the trending/new/category landing
- `/u/:username` — public profiles
- `/u/:username/:postSlug` — individual blog posts
- Published tool pages (`/practice/:slug`)

Use a pre-render plugin (e.g. `vite-plugin-ssr`, `@preact/preset-vite`, or a headless-Chrome
build step) or, when traffic justifies it, move to on-demand ISR on Cloudflare Workers / a Cloud
Function with a cache TTL.

**Meta tags and structured data.**

- **Dynamic `<title>` and `<meta description>`** for every public route. For the SPA, inject them
  via `react-helmet-async` (or the framework equivalent) so the pre-renderer captures them.
- **Open Graph and Twitter Card tags** on profiles, posts, and tools so links shared on social
  media render a rich preview (title, description, image/thumbnail).
- **JSON-LD structured data:**
  - `Person` on profile pages (name, url, sameAs for social links).
  - `BlogPosting` on blog posts (headline, author, datePublished, image).
  - `SoftwareApplication` or `WebApplication` on the main landing.
  - `BreadcrumbList` for category and discover navigation.

**Sitemap and robots.**

- Auto-generate `sitemap.xml` at build time (or via a Cloud Function for dynamic content). Include
  all public profiles, published posts, published tools, and category pages. Set `<lastmod>` from
  Firestore `updatedAt`.
- `robots.txt` allowing all public routes, disallowing `/admin`, `/settings`, draft post URLs, and
  sandbox origins.

**Performance and Core Web Vitals.**

- Pre-rendered pages should hit Lighthouse 90+ on mobile. Lazy-load below-fold images, blog
  embeds, and tool preview cards. Inline critical CSS for the above-fold shell.
- Use `<link rel="canonical">` on every public page to avoid duplicate-content issues between the
  Firebase Hosting domain and any custom domain added later.

**Crawl budget and indexing.**

- Canonical URLs on all paginated discover/category pages (`?page=2` → `rel="next"/"prev"`).
- `noindex` on user-specific pages (settings, calendar, routine player) via meta robots tag.
- If the community grows large, paginated sitemaps (one per content type) with a sitemap index.

#### Implementation order

1. **Profile data and page shell.** Username registration, profile editing, public profile page
   at `/u/:username` with identity, instruments, social links, and published tools.
2. **Blog editor and posts.** The block editor, YouTube/oEmbed auto-embeds, drafts, publishing.
   Practice plan blocks and tool embeds.
3. **Interactions.** Likes, star ratings, comments with moderation hooks.
4. **Discover page.** The `/discover` route with trending, new, top musicians, category filters,
   and search.
5. **Ranking and traffic.** View counting, the ranking formula, daily rollups, admin-featured
   content.
6. **SEO layer.** Pre-rendering for public routes, meta tags and Open Graph, JSON-LD structured
   data, sitemap generation, robots.txt, canonical URLs.
7. **Self-documentation.** First-visit prompts on the profile, the first-post wizard, and
   contextual help throughout.

---

### Phase 16 — Your own audio

**Why now:** After the community and SDK are mature, let musicians bring their own recordings.

New host capabilities (same broker pattern as mic/MIDI):

- **Local audio playback.** Open a file, give the tool a scoped handle: seek, loop,
  pitch-preserving slowdown, waveform peaks for a region selector.
- **Take capture.** Host-managed recording session with count-in, play back against a reference at
  the same musical offset. Tools control take selection and annotations; audio stays out of JSON
  state.
- **Score excerpts.** MusicXML import after the audio handle is proven.

**New tools:** "Practice with your own audio" (loop a section of a recording with slowdown, save
loop points). "Record, listen, retry" (two takes against the same backing track, switch between
them, annotate).

---

### Phase 17 — Billing

**Why now:** Only after real usage exists. Bring-your-own-key stays free forever.

Server-key generations only: prepaid credits or a subscription. App Check + per-user rate limits
before exposing a server key. The Hono API on Cloudflare Workers (free plan) or as a Cloud
Function on Blaze.

---

### Phase 18 — About page

A public `/about` page:

- Product overview with an embedded video demo.
- **For developers:** architecture (web app, sandbox, SDK, local-first + Firebase sync, user-key
  generation flow).
- User guides for main workflows.
- Security boundaries and data retention in plain language, with links to sandbox security notes
  and privacy/provider policies. What's local vs. account, what goes to AI providers, how to
  delete data.

---

### Phase 19 — Generation credits and payments

The final phase, after usage patterns and generation costs are understood.

- **Launch credits.** First users during a launch window receive a limited, clearly explained
  credit grant funded by Practice Lab.
- **Credit packages via Stripe Checkout.** Award credits only after a verified webhook; idempotent
  handling; auditable ledger for grants, purchases, usage, refunds, adjustments.
- **Platform-funded OpenRouter.** Paid generations route through the server key. Meter actual model
  usage against each user's credit balance. Stripe payment funds the platform's OpenRouter spend
  — not direct token purchases.
- **Pricing.** Credit value covers OpenRouter usage + a modest, disclosed margin + payment costs.
  Show price, included credits, and charging model before checkout. Revisit from real data.
- **Safety.** Per-user balances and generation limits server-side. Reserve/debit around generation,
  reconcile actual usage, prevent double-spending. Spending alerts and a hard platform budget.
- **Groundwork earlier:** design the credit ledger, usage metering interface, server-only key
  boundary, and billing state model before launch. Keep Stripe and live charging off until this
  phase is enabled.

---

## Standing items (land any time)

### Visual styling refactor

Use **GPT-2.5 Sunburst** for the visual styling refactor: the app's styles
(`apps/web/src/styles.css`) and the SDK's base styles for tools (`packages/sdk/src/ui/styles.ts`).
See `docs/ideation/ui-improvements.md` for what to address. Keep the mobile behavior covered by
`tests/e2e/mobile.spec.ts` passing.

### Workshop: new tool history

A History panel on `/new` with generation that survives navigation.

- **Show recent builds and drafts.** Newest first with title/prompt excerpt, date, status (Draft,
  Built, Failed, Canceled).
- **Background generation.** Keep generation state in an app-level service, not Workshop component
  lifecycle. Route changes don't abort in-progress builds. On success, persist the tool and show a
  completion notification with a link, reachable from any route.
- **Continue or reuse.** Open a successful build in its editor. Restore a draft/failed attempt into
  the form. "Use prompt again" starts fresh without touching the earlier tool.
- **History stored locally.** Per-owner in IndexedDB, linked to tool IDs for successful builds.
  Removable independently of saved tools.

### My Repertoire

Once routines exist: a practice page per piece with section names, target tempos, notes, and
shortcuts into drills. Open a piece and jump to the bridge loop or the rhythm exercise for its
ending.

### Personal benchmarks

Repeat the same short assessment every few weeks. Compare takes under identical conditions.
Track timing spread at a fixed tempo or note-reading speed over a fixed range.

### Follow the music by ear

Hear a phrase, tap its rhythm, find the notes on a keyboard or fretboard. Slower replay and
first-note hints. A chord version asks where a progression resolves.

### Play your instrument and get feedback

Play a short line on a MIDI keyboard — see which notes landed early or late. Sing against a drone
— see sharp/flat tendencies. Builds on the mic and MIDI broker.

### Practice-speed percentage presets

50%, 70%, 85%, and original-speed for score-based drills. Show resulting BPM, remember the speed
per piece, with count-in and click controls.

### Tempo ramp to performance speed

Extend "loop the hard part" with a start speed, target speed, and estimated time to target. Keep
repeating at the target until the player stops.

### Play your part with the ensemble

Solo the bass in Chord Play-Along to hear its line, then mute it and take over. Later: same idea
with imported score parts.

---

## Future ideas

A running list of larger features worth exploring. These don't have a phase number or build order
yet — they're here so the thinking isn't lost.

### Live video lessons

A portal inside Practice Lab where teachers give live video lessons and everything that happens in
the lesson flows back into the student's practice workflow automatically.

**The lesson session:**

- **WebRTC video call.** Teacher and student connect in a video room hosted within the app. Use a
  lightweight WebRTC library (e.g. simple-peer or the browser's raw RTCPeerConnection API with a
  minimal signaling server on Cloudflare Workers or a Firebase Realtime Database channel) rather
  than a paid video service. One-to-one calls only to start — group lessons later.
- **Live transcript.** Run the browser's built-in `SpeechRecognition` API (Web Speech API) on the
  teacher's audio stream during the call. It's free, requires no external service, and works in
  Chrome, Edge, and Safari. Fall back gracefully when unavailable (show a note; the teacher or
  student can paste notes manually). The raw transcript is noisy, so after the call ends, the
  existing AI cleanup pipeline (the same one Lessons already uses) organizes it into structured
  notes and a practice plan.
- **Screen/tool sharing.** The teacher can share their screen or open a Practice Lab tool inside
  the call so both see it. If the tool is running in the student's sandbox, the teacher can
  demonstrate settings and the student sees changes live.

**After the lesson ends:**

- **Auto-create a lesson.** The cleaned-up transcript and practice plan are saved as a new Lesson
  on the student's `/lessons` page — the same data shape that already exists (`users/{uid}/lessons`).
  The student reviews and edits before it's final, just like a pasted lesson today.
- **Prompt to add a routine.** Once the lesson is saved, the app offers to turn its practice plan
  into a routine and schedule it on the practice calendar (phase 12). The same lesson → routine
  flow that already exists, with the calendar integration on top.
- **Recording (optional).** Offer to record the call locally (MediaRecorder API, saved as a webm
  to the student's device or to cloud storage if available). The recording is private to the
  student — the teacher doesn't get automatic access. This ties into phase 16 (your own audio)
  once that lands: the student could loop and slow down a passage the teacher demonstrated.

**Teacher side:**

- **Teacher accounts.** A teacher role (a flag on the user's profile or a separate Firestore
  collection) that unlocks the lesson portal, scheduling, and student management.
- **Scheduling.** Teachers set available time slots; students book from a list. Calendar
  integration (at minimum a shareable link; later, Google Calendar sync).
- **Student list.** Teachers see their students, upcoming and past lessons, and can review what
  practice plans were assigned.
- **Paid feature.** Teachers pay a subscription or per-lesson fee to use the portal. This is a
  revenue stream for Practice Lab, not a payment between teacher and student (though that could
  come later). Billing infrastructure from phase 19 (Stripe) handles this. Free tier: a limited
  number of lessons per month so teachers can try it.

**Transcript approach — why the browser's Speech API:**

- Free — no per-minute transcription cost, no API key, no third-party dependency.
- Runs client-side in real time, so there's nothing to deploy or scale.
- Accuracy is decent for conversational English; music-specific terms will be noisy, but the AI
  cleanup step already handles messy input (that's what it does for pasted lesson notes today).
- Limitations: only works in browsers that support it (Chrome and Edge are reliable; Firefox has
  no support). For browsers without it, the fallback is manual notes or a post-lesson paste.
- If quality or browser coverage becomes a problem later, Whisper.cpp compiled to WASM is a
  heavier but still free-at-runtime option that runs entirely in the browser.

**Data model sketch:**

```
users/{uid}/video-lessons/{lessonId}
  teacherId, studentId, scheduledAt, startedAt, endedAt,
  status: "scheduled" | "in-progress" | "completed" | "canceled",
  rawTranscript: string (max 120k),
  lessonId?: string (link to the generated Lesson doc after cleanup),
  recordingPath?: string (local or cloud storage reference)
```

**Dependencies:** Accounts (phase 7 ✅), Lessons (phase 8 ✅), practice calendar (phase 12),
billing (phase 17/19). The video call and transcript pieces are independent of the SDK and
sandbox, so prototyping can start early.

### Practice room (live chat)

A casual chatroom where musicians who are practicing at the same time can talk to each other.
The goal is to make solo practice feel less solitary — like sharing a practice room at a music
school.

**How it works:**

- **One global room to start.** A single live chatroom at `/practice-room` (or a persistent
  panel accessible from any route). No topic channels or private rooms yet — keep it simple and
  let one room build density. Split into rooms (by instrument, skill area, or time zone) only
  once there are enough concurrent users to sustain them.
- **Presence-driven.** The room shows who's here now, what they're practicing (pulled from an
  active routine session or the tool they have open), and how long they've been at it. Seeing
  "Alex — Interval Ear Training — 12 min" next to a chat message makes the room feel alive and
  gives people something to talk about.
- **Text chat.** Real-time messages (max 500 chars). Lightweight markdown for bold and links.
  No file uploads or images to start — keeps moderation simple.
- **Practice prompts.** When the room is quiet, the system posts gentle conversation starters
  based on what people are working on: "Two of you are practicing intervals right now — what's
  your nemesis interval?" or "Anyone else working on rhythm today?" These are pre-written
  templates filled from presence data, not AI-generated.
- **Accountability nudges (optional).** Users can opt into a "practice buddy" mode where the
  room announces when they start and finish a session: "Sam just started a 20-minute routine."
  Lightweight social accountability without gamification.

**Moderation:**

- Rate limit: max 1 message per 2 seconds per user, max 200 chars in display name.
- Basic word filter on send (a small blocklist, not AI). Flagged messages are hidden and queued
  for the admin dashboard (phase 11).
- Report button on each message. Repeated reports from different users auto-hide the message.
- Admin can mute or ban a user from chat (a flag in their profile doc) from the admin dashboard.

**Technical approach:**

- **Firebase Realtime Database** for the chat — it's built for exactly this (low-latency sync,
  presence, automatic cleanup). Firestore is wrong for high-frequency chat writes. RTDB is on
  the Spark free plan with limits (100 simultaneous connections, 1 GB stored, 10 GB/month
  transfer) which is fine for an early community.
- **Presence** via RTDB's `onDisconnect()` — the server removes the user's entry when their
  connection drops, so the "who's here" list is always accurate.
- **Message retention.** Keep only the last 200 messages (or the last 24 hours, whichever is
  smaller). A client-side listener trims old messages, or a lightweight Cloud Function if on
  Blaze. Chat is ephemeral — it's a live room, not a forum.
- **No separate server.** RTDB handles pub/sub natively; the client writes messages and listens
  for new ones. Presence is built in. No WebSocket server to deploy or scale.

**Data model sketch:**

```
// Firebase Realtime Database (not Firestore)
practice-room/
  messages/
    {pushId}: { uid, displayName, text, tool?, routine?, timestamp }
  presence/
    {uid}: { displayName, photoUrl?, currentTool?, routineTitle?, joinedAt }
```

**Later:**

- Topic rooms (by instrument, genre, or "beginners welcome").
- Voice chat (WebRTC, same infrastructure as the video lessons idea).
- Shared practice sessions — two people practice the same tool simultaneously and compare
  results at the end.
- Integration with profiles (phase 15): click a chatter's name to see their profile.

**Dependencies:** Accounts (phase 7 ✅), Firebase Realtime Database (add to the Firebase project,
free on Spark). Benefits from profiles (phase 15) for richer identity, but works without them.

---

## Architecture seams

| Concern | Now | Future |
|---|---|---|
| Auth | `AuthService` → `LocalAuthService` / `FirebaseAuthService` | ✅ in place |
| Tool storage | `ToolRepository` → `IndexedDbToolRepository` / `FirestoreToolRepository` | ✅ in place |
| Progress | `ProgressRepository` → localStorage / `FirestoreProgressRepository` | ✅ in place |
| Settings | _(phase 10)_ `SettingsRepository` → `IndexedDb…` / `Firestore…` | Same pattern |
| AI endpoint | User's key in-browser, or `apps/server` Hono app with server key | Later: Hono on Cloudflare Workers or Cloud Function with Auth + App Check + per-user limits |
| Hosting | App on Firebase Hosting (SPA rewrite); sandbox + sounds on Cloudflare Pages | Stable |

User IDs are opaque random strings, never emails. All implementations chosen in one place:
`apps/web/src/app/services.tsx`.

---

## Security model (summary)

Full details in [sandbox-security.md](sandbox-security.md).

- Sandbox on a separate site (own process with site isolation).
- `sandbox="allow-scripts"` iframe, no `allow-same-origin` — opaque origin, no cookies/storage.
- CSP: `default-src 'none'`, `connect-src` limited to `/sounds/`. No eval.
- Host-side protocol: zod-validated messages, size-limited saves (100 KB), rate-limited (10/s).
- Watchdogs: 4 s silence → iframe removed; second `load` → immediate removal.
- API keys encrypted in browser storage, never exposed to the sandbox.
- Mic/MIDI: host opens devices, forwards only musical events (pitch, attacks, MIDI notes).

---

## Open questions

1. **Admin UID list.** Hardcoded in Firestore rules (simplest, requires a rules deploy to change)
   or in an `admin/acl` document that rules read with `get()` (changeable from the admin page, one
   extra read per auth check)?

2. **Settings migration.** Schema supplies defaults; use `Partial<UserSettings>` everywhere and
   merge with defaults on read so old docs never break.

3. **Guest settings scope.** Show everything except account and data-export. Store in localStorage.

4. **Firestore reads for admin stats.** Aggregate queries (`count()`) cost one read per 1,000
   documents. Fine on Spark for now; switch to a counters document if the user base grows.

5. **Analytics provider.** Use privacy-friendly analytics (e.g. Plausible, or a minimal custom
   event layer). Include an opt-out if the provider supports it. Keep analytics separate from the
   Firestore inventory and respect the retention policy.

6. **Score import format.** MusicXML is the natural starting point, but compressed MusicXML
   (`.mxl`) and ABC might also be worth supporting eventually.

---

## Source documents

This roadmap was consolidated from:

- `docs/rewrite-plan.md` — the original phased plan and architecture
- `docs/ideation/ideas.md` — platform-level feature ideas
- `docs/ideation/sdk-expansion.md` — SDK API proposals
- `docs/ideation/custom-tool-ideas.md` — new exercises and community starters
- `docs/ideation/admin-and-settings.md` — admin dashboard and user settings planning
- `docs/ideation/ui-improvements.md` — mobile responsiveness review
- `docs/sandbox-security.md` — security model (unchanged, referenced by summary above)
