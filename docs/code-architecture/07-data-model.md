# 7. Data model

## The repository pattern

Every page depends on an _interface_, never a database. `apps/web/src/app/services.tsx` is the only
file that chooses implementations:

```
                       guest (no account)              signed in
tools        IndexedDbToolRepository          FirestoreToolRepository
progress     LocalProgressRepository          FirestoreProgressRepository
lessons      IndexedDbLessonRepository        FirestoreLessonRepository
routines     IndexedDbRecords<Routine>        FirestoreRecords<Routine>
sessions     IndexedDbRecords<Session>        FirestoreRecords<Session>
calendar     IndexedDbRecords<CalendarWeek>   FirestoreRecords<CalendarWeek>
excerpts     IndexedDbRecords<Excerpt>        FirestoreRecords<Excerpt>
videos       IndexedDbRecords<SavedVideo>     FirestoreRecords<SavedVideo>
playlists    IndexedDbRecords<VideoPlaylist>  FirestoreRecords<VideoPlaylist>
settings     LocalSettingsRepository          FirestoreSettingsRepository
community    DeviceCommunity                  FirestoreCommunity   (platform-level, not per user)
analytics    NoAnalytics                      FirestoreAnalytics   (live site only)
```

`services.device` always holds the **guest** implementations, even when signed in, so the Library
can find and migrate leftover guest data.

## Where every piece of state lives

| Data                       | Guest                                                               | Account                                                      | Notes                                                                                                        |
| -------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Tools + versions           | IndexedDB `practice-lab`                                            | `users/{uid}/tools/{id}` + `/versions/{vid}`                 | One version per tool (plus an AI change waiting for Keep or Undo)                                            |
| Tool progress (`lab.save`) | `localStorage["practice-lab:progress:{toolId}"]`                    | `users/{uid}/progress/{toolId}`                              | Firestore stores it as a **JSON string**                                                                     |
| Lessons                    | IndexedDB `practice-lab-lessons`                                    | `users/{uid}/lessons/{id}`                                   |                                                                                                              |
| Routines                   | IndexedDB `practice-lab-routines`                                   | `users/{uid}/routines/{id}`                                  |                                                                                                              |
| Sessions                   | IndexedDB `practice-lab-sessions`                                   | `users/{uid}/sessions/{id}`                                  |                                                                                                              |
| Calendar weeks             | IndexedDB `practice-lab-calendar`                                   | `users/{uid}/calendar/{2026-W49}`                            | Includes that week's planner chat                                                                            |
| Score excerpts             | IndexedDB `practice-lab-excerpts`                                   | `users/{uid}/excerpts/{id}`                                  |                                                                                                              |
| Saved YouTube videos       | IndexedDB `practice-lab-videos`                                     | `users/{uid}/videos/{youtube-id}`                            | Id is `youtube-{videoId}`, so saving twice is one record                                                     |
| Video playlists            | IndexedDB `practice-lab-playlists`                                  | `users/{uid}/playlists/{id}`                                 | Ordered; ≤ 100 videos each                                                                                   |
| Tool takes (`lab.takes`)   | IndexedDB `practice-lab-tool-takes`                                 | —                                                            | The audio never leaves the device, signed in or not                                                          |
| Recording markers          | `localStorage["practice-lab:markers"]`                              | —                                                            | Keyed by the file (name·size·length) or the video, not by the tool; last 200 recordings                      |
| Looper layers              | memory only                                                         | —                                                            | They go when the tool closes                                                                                 |
| User settings              | `localStorage["practice-lab:settings"]`                             | `users/{uid}/settings/prefs`                                 | First account read falls back to the device's                                                                |
| Account profile            | —                                                                   | `users/{uid}`                                                | Name + timestamps only, for the admin dashboard                                                              |
| Published tools            | IndexedDB `practice-lab-community`                                  | `community/{id}`                                             | Anyone can read                                                                                              |
| Ratings                    | same DB, `reviews` store                                            | `reviews/{toolKey__uid}`                                     | One per person per tool                                                                                      |
| Reports                    | same DB, `reports` store                                            | `reports/{auto}`                                             | Admin-only read                                                                                              |
| Daily counters             | —                                                                   | `analytics/{YYYY-MM-DD}`                                     | Increment-only, admin-only read                                                                              |
| OpenRouter key             | `localStorage["practice-lab:secret:openrouter"]`, AES-GCM encrypted | —                                                            | The key never leaves the device                                                                              |
| Microphone latency         | `localStorage["practice-lab:mic-latency"]`                          | —                                                            | Belongs to the device, not the account                                                                       |
| Guest identity             | `localStorage["practice-lab:guest-id"]`                             | —                                                            | `guest-{uuid}`                                                                                               |
| Recently opened tools      | `localStorage["practice-lab:recent:{userId}"]`                      | —                                                            | Last 30, for "Continue"                                                                                      |
| Feature previews           | `localStorage["practice-lab:features"]`                             | —                                                            | Unfinished features switched on for this device                                                              |
| Free-AI usage              | —                                                                   | Cloudflare **D1** (`free_users`, `free_budget`, `free_runs`) | Keyed by Firebase uid                                                                                        |
| Feedback rate limits       | —                                                                   | Cloudflare D1 (`feedback_sends`)                             | A hash of the IP, never the IP                                                                               |
| Feedback for credits       | —                                                                   | Cloudflare D1 (`reward_feedback`)                            | Keyed by Firebase uid; staff award credits from it                                                           |
| Welcome email sent         | —                                                                   | Cloudflare D1 (`welcome_emails`, `worker_settings`)          | One row per uid, claimed before sending; no email address ([welcome-email.md](../features/welcome-email.md)) |
| Promotion banner           | `localStorage["practice-lab:promotion-dismissed"]`                  | Firestore `announcements/promotion`                          | Admins write it                                                                                              |
| Hidden/deleted templates   | `localStorage["practice-lab:template-status"]` (last copy seen)     | Firestore `templateCatalog/status`                           | Anyone reads; admins write ([below](#template-catalog-status))                                               |

### All localStorage keys

`practice-lab:` + `guest-id` · `settings` · `theme` (legacy) · `ai-settings` (legacy) ·
`progress:{toolId}` · `secret:{name}` · `mic-latency` · `community` · `workshop-code` ·
`excerpt-for:{toolKey}` · `move-renames:{uid}` · `profile-touched:{uid}` · `recent:{userId}` ·
`bench-setups` · `features` · `help` · `build-history` · `announcement-dismissed` · `sidebar-more` ·
`sign-in-nudge` · `mic-timing-later` · `live-lesson` · `relay` · `relay-request` · `paid-limit` ·
`markers` · `admin-chat` · `admin-chat-model` · `changelog-seen` · `gap-click-measurement` · `template-status`, plus
`visit-counted`, `live-session` and `reloaded-for-chunk` in sessionStorage.

To find them all: `grep -rhno 'practice-lab:[a-z-]*' apps/web/src | sort -u`.

## Core record shapes

### Tools

```ts
interface ToolRecord {
  id: string; // the manifest id — the primary key everywhere
  ownerId: string;
  title;
  description;
  category; // denormalised from the *current* version
  createdAt;
  updatedAt: number;
  currentVersionId: string;
  versionCount: number;
  basedOn?: string; // the template or tool this was copied from
  thumbnail?: { image: string; versionId: string; takenAt: number };
  // card picture of an AI-built version: JPEG data: URL, 800 × 420, ≤ 400,000 chars
  deletedAt?: number; // in Recently deleted since then (soft delete); purged 30 days later
}

interface ToolVersionRecord {
  id: string;
  toolId: string;
  number: number; // 1, 2, 3… in save order
  label: string; // "Built: a metronome that…", "Fixed errors", "Edited by hand"
  kind: "created" | "changed" | "repaired" | "edited" | "imported" | "copied";
  tool: Tool; // the complete manifest + html
  createdAt: number;
  usage?: GenerateUsage; // tokens and cost, when AI made it
  replaces?: string; // an AI change waiting for Keep or Undo: the version it would replace
}
```

Rules both implementations enforce identically:

- **One version per tool** (Bryan, 7 December). An AI change to a saved tool (Change this tool, Fix with AI)
  is saved with `replaces` and the Workshop asks **Keep change** / **Undo**; both call `keepOnly`, which
  deletes every other version (Keep keeps the change, Undo the version it replaced) and drops a card
  picture of a deleted version. Automatic fixes and hand edits made while a change waits join it; with
  nothing waiting, they, a new build's automatic fixes, and an import over an existing tool replace the
  version outright. `versionCount` and the version `number` keep counting up (Community compares the
  published version with `versionCount`). Tools saved earlier with several versions show the bar too
  (`reviewBase` falls back to the newest other version). Moving a guest's tools and restoring a backup
  still copy every version they're given.

- **Recently deleted** (Bryan, 8 December). Deleting a tool (its page, the Workshop, a library card, its
  Community page or card; all through `tool/useDeleteTool.tsx`, behind one confirm) calls `trash`, which
  sets `deletedAt` and keeps the version and saved progress. `list`, `get` and `current` leave deleted
  tools out, so they vanish from the library, routines, lesson plans and pickers; `get(id, { includeDeleted:
true })` and `versions` still see them. `listDeleted` feeds the Recently deleted section on `/tools`
  (`library/RecentlyDeleted.tsx`); `restore` removes `deletedAt`; `remove` deletes for good ("Delete now").
  `addVersion` keeps `deletedAt`, so a save never brings a deleted tool back by itself. `purgeExpired`
  removes tools deleted 30 or more days ago, with their progress, when the library (`/` or `/tools`)
  loads: there is no server job, and guests' tools live only in the browser. Firestore can't query for a
  missing field, so its `list` filters on the client. The tool rules have no field allowlist, so
  `deletedAt` needed no rules change.
- **Deleting a published tool always unpublishes it**, and the dialog says so ("Delete and unpublish"):
  one choice with one outcome, rather than a public entry whose original sits in the bin. Restoring doesn't
  republish; ratings stay attached in case the musician publishes again.
- **Deleted tools elsewhere:** an export leaves them out, with their progress (it's the library as it is);
  an import or a tool file whose id is a deleted tool's comes in as a copy and leaves the deleted one alone;
  moving a guest's tools into an account moves deleted ones too, still deleted with their original
  `deletedAt`; Delete all tools (and deleting the account's data) removes them too.

- `addVersion` rewrites `tool.manifest.version` to the new version number — the manifest and the
  record can never disagree.
- `setCurrent` also copies that version's title/description/category onto the `ToolRecord`, so
  showing an older version shows its title in the library too.
- IndexedDB uses a real transaction; Firestore uses a **batch**, not a transaction, so writes still
  work offline and sync later.
- Firestore deletes versions in chunks of 450 (the batch limit is 500).
- `addVersion` keeps the existing `thumbnail` (a newer version shows the last picture until it gets
  its own); `setThumbnail` writes only that field. Pictures are taken only of AI versions
  (`wantsThumbnail`), so template copies and hand edits keep the category label on their card.
- A published tool's `community/{id}` entry carries `image` (the same data: URL) when the publisher's
  picture is of the published version; republishing that version without one keeps it. The Worker serves
  it as a real file at `/community-image/{id}.jpg` (`apps/worker/src/community-image.ts`, reading only the
  `image` field through Firestore's REST API, cached a day), which the community page uses as its
  `og:image` and the pre-rendered page also puts in its structured data. The rules cap both fields at
  400,000 characters.

### Deleting an account keeps its Community tools

Bryan, 9 December: a person's published tools outlive their account. Account deletion
(`deleteEverything` → `CommunityRepository.removeAllBy`) changes each of their `community/{id}` entries'
`ownerId` to `former-member` and `ownerName` to `Former member` (`FORMER_OWNER_ID` / `FORMER_OWNER_NAME`
in `services/community.ts`) and changes nothing else: title, tags, picture, `updatedAt` and the ratings
others gave it stay. The reviews the person wrote are deleted (a review's id holds the writer's uid, so it
can't be kept anonymously). The rules allow exactly that one update by the owner, banned or not; after it
nobody owns the entry, so only an admin can delete it (Admin › Published, which hides Warn and Ban for
it). The entry's id keeps its first-10-characters-of-the-uid prefix, so its `/community/{id}` link keeps
working. Community's same-owner, same-title de-duplication skips former members.

### Routines and sessions

```ts
interface Drill {
  id: string;
  source: { kind: "template"; file: string } | { kind: "tool"; id: string };
  title: string; // snapshot, shown if the tool is gone
  minutes: number;
  settings: SettingValues | null; // presets for the tool's declared settings
  goal: string;
  review?: boolean; // bring back recent misses (missing means yes)
}

interface SessionRecord extends OwnedRecord {
  routineId;
  routineTitle;
  startedAt;
  endedAt: number;
  drills: DrillOutcome[]; // { plannedMinutes, seconds, skipped, result, reviewed }
  pickUp: string; // "where to pick up next time"
}
```

`dueReview()` (`services/review.ts`) replays every session _of that tool, from any routine_, with
FSRS (`spacedReview` from `packages/sdk/src/spaced.ts`, on `ts-fsrs`): each session's report is one review,
a missed item is due again straight away, an item reported right waits whole days that grow as it keeps
coming back right. The box (1–5) groups items by wait: up to 2 days, a week, a month, longer. The items due now, lowest box first, become
`lab.review` (with `reviewItems` in the init message giving each one's box and due date). Nothing
extra is stored. A tool that has never reported `correctItems` gets `recentMissed()` as before: the
most-missed items of its last 5 sessions.

### Calendar

```ts
interface CalendarWeek extends OwnedRecord {
  id: string;                               // ISO week: "2026-W49"
  days: Record<"mon"|…|"sun", { slots: { routineId }[]; rest: boolean; note: string }>;
  chat: PlannerChatMessage[];               // that week's planner conversation + action outcomes
}
```

**Nothing records whether a planned routine was practiced.** That is derived from the sessions, so
the plan and the history can never contradict each other.

### Lessons

```ts
interface LessonRecord {
  id, ownerId, title, lessonDate /* YYYY-MM-DD */, summary, topics[],
  notes: string,        // light Markdown, AI-written or the raw paste
  transcript: string,   // what was pasted, kept so the notes can be redone
  plan: PlanItem[],     // { title, details, minutes, toolIdea, template, toolId, done }
  cleaned: boolean, usage, createdAt, updatedAt
}
```

### Settings

`UserSettings` uses `.catch(default)` on **every field**, so a document written by an older
version — or a corrupted one — still loads; only the bad fields fall back.
`parseUserSettings(raw)` never throws.

- **Practice**: `defaultTempo`, `clef`, `sound`, `instrument`, `timerMode`
- **AI**: `preferredModel`, `plannerModel`, `effort`, `generationInstructions`
- **Appearance**: `theme`, `compactLibrary`

`settingDefaultsFromPreferences()` maps the first three onto the well-known setting keys `bpm`,
`clef` and `sound` — that is how a musician's usual tempo reaches any tool that has a tempo
setting, without either side knowing about the other.

## Firestore security rules

`firestore.rules` is the real access-control boundary, and
[12 — Authentication and authorization](12-authentication-and-authorization.md#2-authorization-in-firestore)
walks through it in full, including live lessons, shared routines and usernames. Summary:

| Path                        | Read                                                       | Write                                                                                                                              |
| --------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `users/{uid}/**`            | owner, or admin (collection-group reads for the dashboard) | owner only                                                                                                                         |
| `users/{uid}` (profile)     | owner or admin                                             | owner, **and** only the 5 allowed keys with type checks                                                                            |
| `community/{id}`            | anyone                                                     | the publisher; a former member's entry: admin delete only                                                                          |
| `reviews/{toolKey__uid}`    | anyone                                                     | that reviewer                                                                                                                      |
| `reports/{id}`              | admin                                                      | anyone may create                                                                                                                  |
| `underReview/{publishedId}` | anyone                                                     | a signed-in, unbanned account may create (first report); admin deletes ([search-and-indexing](../features/search-and-indexing.md)) |
| `analytics/{YYYY-MM-DD}`    | admin                                                      | anyone may increment, but only known counters, each with a per-write maximum                                                       |
| `admin/{docId}`             | admin                                                      | admin; `admin/config.adminEmails` capped at 50                                                                                     |
| `bench/{runId}/**`          | admin                                                      | admin; a result's tool HTML capped at 256 KB                                                                                       |
| `templateCatalog/status`    | anyone                                                     | admin; only `hidden`, `deleted` (lists ≤ 200) and `updatedAt`                                                                      |

`isAdmin()` requires a verified email that is either the owner's or listed in
`admin/config.adminEmails`. `useIsAdmin()` in the app just tries to read `admin/config` — the rules
are the only authority.

The analytics rules mirror `COUNTERS` in `apps/web/src/services/analytics.ts` exactly. **If you add
a counter, you must add it in both places** or the write is rejected.

Indexes (`firestore.indexes.json`): `reviews` by `(toolKey, updatedAt desc)` and
`(toolKey, rating)`; `reports` by `(status, createdAt desc)`; plus collection-group overrides on
`tools.createdAt` for the admin dashboard.

## Template catalog status

Admins hide or delete built-in templates on the live site without a deploy (decided 9 December 2026,
Bryan: "make all templates hide-able or deletable for a logged in admin"). One Firestore document,
`templateCatalog/status`: `{ hidden: string[], deleted: string[], updatedAt }`, file names without
`.html`. The shared reader is `templates/catalog-status.ts`.

- **Hidden:** left out of the Templates page, its search, the Library's "already does this"
  suggestion, popular and related practice links, the routine drill picker, the planner's template
  list and the AI builder's examples (browser and Worker), for everyone but admins, who see it marked
  Hidden. Its own pages still open from a link, marked noindex; the next app build leaves it out of
  `sitemap.xml` and `llms.txt`.
- **Deleted:** the same, admins included, except in Admin → Messages → Templates, where it can be
  restored. Its pages (`/practice/<slug>`, `/templates/<file>`, `/templates/<file>/edit`) send people
  to `/templates` at run time (`library/TemplateGate.tsx`), the run-time version of `firebase.json`'s
  301s; the next app build stops pre-rendering it.
- **Either way the HTML stays:** routines, saved copies and shared links load the template as before.
  Removing a file for good is still a code change (`REMOVED_TEMPLATES`, plus 301s in `firebase.json`),
  and `templates/feature-flags.ts` still filters at build time before any of this.
- **Who reads it:** the app follows the document live (`library/template-status.ts`,
  `library/useTemplateStatus.ts`; a template's own page opens it straight away, lists after startup)
  and caches the last copy in localStorage. The Worker reads it over Firestore's public REST address
  (no key) and keeps it a minute per instance (`apps/worker/src/template-status.ts`); if the read fails
  it keeps its last copy, or every template. The build reads it the same way
  (`apps/web/prerender-snapshots.ts`, project from `.firebaserc`).
- **Who writes it:** admins only (`isAdmin()` in `firestore.rules`), through
  `setTemplateState()` (a transaction), from the Hide/Delete buttons on each template card and page
  or the admin list. Each change goes in the admin audit log ("Hid / Deleted / Restored a template").

**Why Firestore, not D1:** "admin" is a Firestore idea here: `isAdmin()` is the owner's or a listed
email in `admin/config`, and the app already answers "am I an admin?" by reading Firestore. D1 is
guarded by the Worker's `STAFF_UIDS`, a different list, so D1 would need new staff-only write routes
and a second admin check that could disagree. The app already reads admin-written public documents
this way (`flags/public`, `announcements/*`) and live updates come free with `onSnapshot`; the Worker
only needs to read, which Firestore's REST API allows for a public document with no credentials
(as `community-image.ts` already does).

## Cloudflare D1 (free AI and paid credits)

```sql
free_users (uid PK, builds, repairs, assists, failures, busy_until, created_at)
free_budget (period PK, spent_micro, reserved_micro)      -- period = "launch" or "YYYY-MM"
free_runs  (id PK, uid, period, kind, reserved_micro, started_at,
            finished_at, ok, cost_micro, title, error, model, output_hash)
feedback_sends (sender, sent_at)                          -- sender = truncated SHA-256 of the IP
```

Money is stored in **micro-dollars** (integers), never floats. Concurrency is handled with
conditional `UPDATE`s rather than transactions:

```sql
UPDATE free_users SET busy_until = ?
 WHERE uid = ? AND busy_until < ? AND failures < ? AND builds < ?
-- changes === 1  → you took the slot;  0 → someone else did, or you're out
```

The same technique reserves budget (`WHERE spent + reserved + ? <= cap`). Runs that never settle
(the Worker was stopped mid-stream) are reclaimed by `reclaimStale()` after 15 minutes and charged
their full reservation.

Paid credits (phases 17 and 19, migrations `0005`–`0011`) add `credit_accounts`, `credit_entries`
(the ledger), `credit_holds`, `refund_requests`, `credit_shortfalls`, `stripe_checkouts`,
`stripe_events`, `payment_locks` and `turn_requests`. Migration `0013` adds `reward_feedback` (feedback
that can earn credits; an award is a `grant` with ref `feedback:<id>`, see `apps/worker/src/reward-feedback.ts`). Migration `0016` adds `welcome_emails` (one row per account that got, or was meant to get, the welcome email) and `worker_settings` (switches staff flip on the admin page, e.g. `welcome_email` on/off). The rules are in the header of `apps/worker/src/ledger.ts`:
holds, settles and refunds are single D1 batches with conditional writes, so reserved credit never
exceeds the balance. Credits are shown to people as credits (1 per cent a pack costs), never as
dollars; see [credits.md](../features/credits.md).

## The export format

`services/data.ts` defines one portable JSON document:

```ts
{
  format: "practice-lab-export",
  version: 1,
  exportedAt: ISO string,
  tools: [{ record, versions[] }],
  progress: [{ toolId, data }],
  lessons[], routines[], sessions[],
  calendar?[], excerpts?[], videos?[], playlists?[],   // optional: older exports lack them
  settings: UserSettings | null,
}
```

Tools in Recently deleted aren't exported. Import rules: a tool whose id is taken (a deleted tool's too)
comes in as a **copy** with a new id, and every reference to
it (progress, lesson plan items, drill sources) is rewritten through the rename map. Lessons,
routines, sessions and weeks that already exist are skipped rather than overwritten.

## Identity

- Guests get a stable `guest-{uuid}` in localStorage. All guest records carry it as `ownerId`, and
  every guest repository filters by it.
- Signed-in users are identified by their Firebase `uid`. **IDs are opaque; an email address is
  never used as an identifier.**
- Published tools get `{first10AlnumOfOwnerId}-{toolId}`, so one publisher plus one tool is always
  the same document.
- Reviews get `{toolKey}__{uid}`, which makes "one review per person per tool" a property of the
  key rather than a rule to enforce.
