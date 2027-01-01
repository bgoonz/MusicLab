# 7. Data model

Where each kind of state lives, and the shapes that more than one program has to agree on. Field-level detail lives in the TypeScript types next to each repository. This chapter is the map, plus the rules that are easy to violate.

## The repository pattern

Pages depend on interfaces. `apps/web/src/app/services.tsx` is the one place that constructs them.

| Interface | Guest | Signed in |
|---|---|---|
| `ToolRepository` | `IndexedDbToolRepository` | `FirestoreToolRepository` |
| `ProgressRepository` | `LocalProgressRepository` (localStorage) | Firestore, through an offline-first wrapper |
| `MemoryRepository` | device | Firestore for the records |
| `MemoryFileStore` | device files, either way | device files, keyed by uid |
| `LessonRepository` | IndexedDB | Firestore |
| Routines, sessions, calendar, excerpts, videos, playlists | `IndexedDbRecords` | `FirestoreRecords` |
| Score files on a lesson | IndexedDB | IndexedDB. They do not move to Firestore |
| `SettingsRepository` | localStorage | Firestore `users/{uid}/settings/prefs` |
| `CommunityRepository` | Firestore, or `DeviceCommunity` when `localStorage["practice-lab:community"]` is `"device"` | Firestore |
| `SecretStore` | this device (the encrypted OpenRouter key) | this device |
| `Analytics` | Firestore counters on the live site, otherwise nothing | the same |

Both implementations of an interface have to behave the same way. `tools.test.ts`, `data.test.ts` and `move.test.ts` exist to keep that true. A new stored type is wired into **both** sides in `services.tsx`, then into `data.ts` (export) and `move.ts` (guest → account).

Firestore writes use batches, not transactions, so they succeed offline and sync later. The exception is a read-modify-write that must not race, such as the template catalog, which uses a transaction.

IDs are opaque. An email address is never an id. Guests use a stable `guest-{uuid}` from localStorage, and every guest repository filters on it.

## Where state lives

| State | Store | Key |
|---|---|---|
| Tools and their one current version, plus older versions until Keep / Undo | IndexedDB `practice-lab` (`tools`, `versions`) or `users/{uid}/tools` | tool id |
| Per-tool JSON from `lab.save` | localStorage `practice-lab:progress:` or `users/{uid}/progress` | tool id |
| `lab.memory` items | IndexedDB `practice-lab-memory` or `users/{uid}/memory` | |
| `lab.memory` files | IndexedDB `practice-lab-memory` store `files`, on this device | |
| Lessons | `practice-lab-lessons` or `users/{uid}/lessons` | |
| Lesson score files | `practice-lab-scores`, device only | |
| Routines, sessions, calendar weeks, excerpts, videos, playlists | `practice-lab-{store}` or `users/{uid}/{collection}` | |
| Settings | `practice-lab:settings` or `users/{uid}/settings/prefs` | |
| OpenRouter key | IndexedDB `practice-lab-keys` plus ciphertext in localStorage. The CryptoKey is not extractable | |
| Takes for tools | `practice-lab-tool-takes` | |
| Your-audio takes | `practice-lab-takes` | |
| Lesson recordings kept in the browser | `practice-lab-recordings` | |
| Community, when Firebase is absent or tests force the device | `practice-lab-community` | |
| Which tools were opened recently | localStorage, per account, this device | `services/tools/recent.ts` |
| Language, theme, feature preview, move renames | localStorage prefix `practice-lab:` | |
| Free-build counts, credits, payments, handoff codes | Worker D1 | uid |
| Published tools, reviews, flags, announcements, template catalog | Firestore, world-readable as the rules allow | |

Firebase Auth persists its own session in IndexedDB. That database is Auth's, not one of the names above.

Small device-scoped values use the prefix `practice-lab:`. There is no single registry of keys. Search for the prefix before adding one.

## Tools

A `ToolRecord` is the library row: id, owner, title, the current tool file, timestamps, an optional picture, and publish fields. `ToolRecord.id` equals `tool.manifest.id`. `manifest.version` equals the stored version number. `addVersion` enforces both.

A tool has one current version. **Keep change** and **Undo** write that version with `replaces` and drop the other. Automatic repairs, hand edits and imports replace it directly. Older saved tools that still have several versions show a bar until the musician picks.

Recently deleted tools stay restorable for a while and are left out of the export.

Publishing writes `community/{publishedId}`. The id is `{first10AlnumOfOwnerId}-{toolId}`, so one person plus one tool is one document. A review id is `{toolKey}__{uid}`, so one review per person per tool is a property of the key.

### Deleting an account keeps its Community tools

Account deletion sets `ownerId` to `former-member` and `ownerName` to `Former member` on that person's community entries, and deletes their reviews. The rules allow only that update. Afterwards only an admin can delete the entry. Their comments on other people's posts keep the words and become `uid: former-member`, `name: Deleted user`; the recaps they sent and the live lessons they hosted are deleted, and in someone else's live lesson their words go and the guest seat becomes `former-member` (`SettingsPage.tsx`, `services/account/delete-account.ts`; each step is retried, and the account is kept if one still fails). Finding comments and recaps needs the collection-group indexes on `uid` in `firestore.indexes.json`. Code that treats `ownerId` as a uid checks `isFormerMember` first (`services/community/community.ts`).

## Routines, sessions, calendar

A routine is an ordered list of drills: a tool (or a template), preset settings, a goal, a duration. A `SessionRecord` is one sitting. Free play uses the same store with `routineId: ""` and `freePlay` set. Anything that means "routines this person did" calls `routineSessions()`.

Whether a day was practised is derived from sessions. It is not a flag on the calendar week. The calendar holds plans and the planner conversation for that ISO week.

Shared routines are `sharedRoutines/{shareId}`, readable by id, writable by the owner. Its `routineId` is the routine's id, or `<routineId>--<drillId>` for one drill shared on its own (`shareKey`), so each keeps its own link. Recaps live under that document.

## Lessons

A lesson is notes plus plan items, produced by accepting a `LessonDigest` from the model. Plan items can point at a tool id. Score attachments are device-only, as the table above says, and they come back from an export only when the lesson they belong to is in the file.

## Settings

`UserSettings` in `packages/protocol/src/user-settings.ts` has a `.catch(default)` on every field. A document written by an older build still loads. Do not add a field that throws when it is missing.

The preferences include practice defaults (tempo, sound, clef), beta features, language, theme, and AI choices (model, effort, whether to spend the key, the free allowance, or credits). `settingDefaultsFromPreferences()` copies tempo, clef and sound onto tool settings that use those well-known keys.

## Firestore security rules

`firestore.rules` is the access-control boundary for account data. [Authentication](12-authentication-and-authorization.md#2-authorization-in-firestore) walks through it. The shape:

| Path | Who |
|---|---|
| `users/{uid}/**` | The owner. Admins may read via collection-group queries for the dashboard |
| `community/{id}`, `reviews/{id}` | Anyone may read. The publisher or the reviewer may write, unless banned |
| `reports/{id}`, `underReview/{id}` | Signed-in create. Admin reads and resolves |
| `analytics/{day}` | Anyone may increment a known counter, with a cap per write. Admin reads |
| `flags/public`, `announcements/*`, `templateCatalog/status` | Anyone may read. Admin writes |
| `liveLessons/{roomId}` | Host and guest, with an expiry |
| `sharedRoutines/{shareId}` | Get by id. Owner writes |
| `publicProfiles`, `posts`, `usernames` | The public profile feature. Writes are the owner's, with stamp rules |
| `admin/**`, `bench/**`, `adminLog/**` | Admin |
| everything else | Denied |

`isAdmin()` is a verified email equal to the owner's, or listed in `admin/config.adminEmails` (capped). The admin UI discovers this by trying to read `admin/config`. The rules are the authority.

Adding an analytics counter means editing `COUNTERS` in `services/analytics/analytics.ts` and the matching rule. A write of an unknown counter is rejected.

## Template catalog status

Admins hide or delete a built-in template on the live site without a deploy. One document, `templateCatalog/status`: `{ hidden, deleted, updatedAt }`, file names without `.html`. The shared reader is `templates/catalog-status.ts`.

- **Hidden:** left out of the Templates page, search, suggestions, the routine picker, the planner's list and the AI builder's examples, for everyone except admins, who see it marked Hidden. Its own page still opens from a link and is marked noindex. The next app build leaves it out of the sitemap.
- **Deleted:** the same, admins included, except in Admin → Messages → Templates, where it can be restored. Its pages redirect to `/templates` at runtime (`library/templates/TemplateGate.tsx`).
- **The HTML stays either way.** Routines, saved copies and shared links still load the file. Removing a template from the repository is a code change (`REMOVED_TEMPLATES`, plus the redirects in `firebase.json`).

The app listens to the document (`library/templates/template-status.ts`) and caches the last copy in localStorage. The Worker reads it through Firestore's public REST API and keeps it for about a minute per isolate (`apps/worker/src/ai/template-status.ts`). The production build reads it the same way when it prerenders. Admins write it through `setTemplateState()`, and the change is written to the admin audit log.

The catalog lives in Firestore, not D1, because "admin" here is `isAdmin()` in the rules. D1 is guarded by the Worker's `STAFF_UIDS`, a different list. A second admin check would be free to disagree.

## Cloudflare D1

The Worker database `practice-lab-free`. Schema history is `apps/worker/migrations/`, `0001` through `0025`. Money is integer micro-dollars. Conditional `UPDATE`s take a slot; two requests cannot both see "one left" and both succeed.

| Tables | Role |
|---|---|
| `free_users`, `free_budget`, `free_runs` | The free allowance: builds, repairs, assists, the shared spend cap, one busy run per account |
| `notes_uses` | One row per ticket to Song Studio's notes service, counted for its limits: the account, or keyed hashes of the browser and network, when, and how it ended. Nothing about the song. The separation service has its own, `stems_uses` (and `stems_tickets` before it) |
| `credit_accounts`, `credit_entries`, `credit_holds` | The paid ledger. Rules in the header of `ledger.ts` and in [credits](../features/app/credits.md) |
| `stripe_checkouts`, `stripe_events`, `payment_locks`, `refund_requests`, `credit_shortfalls` | Checkout, webhooks, refunds |
| `turn_requests` | The paid relay for live lessons |
| `reward_feedback` | Feedback that can earn credits |
| `welcome_emails`, `worker_settings` | The one welcome email, and staff switches |
| `build_calls` | Per-call usage of a build, without the tool's source |
| `run_results` | What each hosted AI request made (the tool, the lesson notes, the plan), so the app can collect it. Rows go after a day (the daily cron), except a finished build no app has saved yet, which waits up to 30 days (`keep`, `seen_at`). All go at once when the account is deleted |
| `pool_runs`, `pool_stop` | The monthly pool of free builds: each run's cost and keyed hashes of who it was for (35 days), and when Anthropic refused the key |
| `feedback_sends` | Rate limit for GitHub issue reports |
| `moderation_uses` | Checks per account a day for `POST /free/moderate`; rows go after a day |
| `sign_in_handoffs` | One-time app → website sign-in codes |

`0012` added `free_users.busy_run` so an account has one hosted build at a time. `0020` added the handoff table. Read the migration you are touching. The prose above will lag a new migration; the SQL file will not.

## The export format

`services/data.ts` writes one JSON document, `format: "practice-lab-export"`, `version: 1`:

```ts
{
  format, version, exportedAt,
  tools: [{ record, versions }],
  progress, lessons, routines, sessions,
  calendar?, excerpts?, videos?, playlists?, memory?, scores?,
  settings,
}
```

Tools in Recently deleted are omitted. Memory entries are included without their files. A separate zip (`services/files/device-files.ts`) carries the device blobs when the musician exports those. Importing a tool whose id is taken creates a copy with a new id and rewrites references. Lessons, routines, sessions and weeks that already exist are skipped.

## Identity

- Guest: `guest-{uuid}` in localStorage, stored as `ownerId` and filtered on.
- Account: Firebase `uid`.
- Published tool: `{owner prefix}-{toolId}`.
- Review: `{toolKey}__{uid}`.
- Former member: the sentinel `former-member`, which is not a uid.
