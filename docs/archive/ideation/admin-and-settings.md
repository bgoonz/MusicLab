# Admin dashboard and user settings

> **Sorted by area (2 December 2026):** open items from this doc are in [proposals](../../proposals/README.md) (admin and operations, and practice planning), with current status. This doc is kept as written.

Planning doc for two new areas of Practice Lab: an **admin dashboard** (owner-only) and a **settings page** (all users). Neither exists today; each section below lays out what it covers, how it fits into the current architecture, and what to build first.

---

## Admin dashboard (`/admin`)

A private page for the app owner (you) to understand how Practice Lab is being used, moderate content, and manage the deployment. Only accessible to a hardcoded admin UID (or a list of them checked in Firestore rules).

### What it shows

#### Usage overview

- **Registered accounts.** Total signed-in users (count of `users/` documents). New sign-ups over the last 7 and 30 days.
- **Tools created.** Total tools and versions across all users. Breakdown: AI-generated vs. forked-from-template. New tools this week.
- **Practice activity.** Total sessions completed (from `users/{uid}/sessions`). Active users who practiced in the last 7 days.
- **Lessons.** Total lessons saved. Lessons created this week.
- **Routines.** Routines created, sessions played. Average drills per routine.
- **Generation usage.** If a server key is ever added: generations this billing period, cost estimate, and remaining budget.

All stats are read-only Firestore queries. No Cloud Functions needed if the admin page runs these queries client-side under an admin rule. For heavier analytics later, a scheduled Cloud Function can roll up daily snapshots into an `admin/stats` document.

#### Product analytics

Give the admin panel a dedicated analytics view so product decisions can be based on how people
actually find and use Practice Lab. Keep metrics aggregated and privacy-friendly; do not expose raw
prompts, lesson text, or identifiable browsing histories in charts.

- **Acquisition and discovery.** Visits by landing page and referral/source, and which search queries,
  categories, and built-in or community tools lead to opens.
- **Practice funnel.** Page visit → tool opened → practice started → session completed. Show drop-off
  between steps and compare useful time ranges such as 7 and 30 days.
- **Return use.** Weekly active practitioners, repeat practice within 7/30 days, and routine starts
  and completions.
- **Community health.** Published tools, opens, remixes, reports and removals; surface engagement by
  category to reveal where the catalog is useful or thin.
- **Generation health.** Starts, completions, failures, and latency by model, plus cost estimates when
  a server key is used. Never log user prompts or API keys as analytics events.
- **Filters and definitions.** Let the admin choose a time range and document each metric's event and
  denominator so comparisons remain interpretable. Use privacy-friendly analytics for page-level
  acquisition; aggregate app events before showing them in the admin panel.

Keep analytics separate from the Firestore inventory counts above: use an explicit, minimal event
schema and aggregated daily snapshots for trends rather than scanning private user content. Respect
the privacy notice and retention policy, and include an analytics opt-out if the selected provider
supports it.

#### User list

- Paginated list of users sorted by last activity.
- Each row: UID (truncated), display name, sign-up date, tool count, last active.
- Expand a row to see that user's tools (title, version count, last edited) and lessons.
- **No editing of user data.** This is read-only; moderation actions are separate.

#### Content moderation (phase 11+)

Needed once community publishing exists. Until then, every tool is private to its owner.

- **Flagged tools.** Queue of tools reported by users, with the report reason, the tool HTML (rendered in the sandbox for safety), and the publisher.
- **Actions:** remove from catalog (the owner keeps it privately), warn the user (a Firestore flag they see on next load), or ban the user from publishing.
- **Published catalog.** Browse or search all published tools. Bulk-remove spam.

#### Deployment health

- Current hosting status: last deploy timestamp (read from a `deploy-meta.json` or a Firestore doc written at deploy time).
- Firestore usage: reads/writes/deletes today vs. Spark plan limits (manual check link to the Firebase console until a Cloud Function can pull quota).
- Sandbox origin: a quick fetch to `practice-lab-sandbox.pages.dev` to confirm it responds.

### Access control

```
// firestore.rules addition
function isAdmin() {
  return request.auth != null
    && request.auth.uid in ['<your-uid>'];
}

match /users/{uid}/{document=**} {
  allow read: if isOwner(uid) || isAdmin();
}

match /admin/{document=**} {
  allow read, write: if isAdmin();
}
```

The admin page checks `isAdmin()` on the client side too (compare `user.id` against a config list) and redirects non-admins to `/`.

### Data model additions

| Collection             | Document       | Purpose                                                                      |
| ---------------------- | -------------- | ---------------------------------------------------------------------------- |
| `admin/stats`          | Single doc     | Rolled-up counts updated by a Cloud Function or manually from the admin page |
| `admin/flags/{flagId}` | One per report | `{ toolId, reporterId, ownerId, reason, createdAt, status }`                 |
| `admin/config`         | Single doc     | Feature flags, announcement banner text, maintenance mode                    |

---

## User settings (`/settings`)

A page every signed-in user can reach from their account menu. Guests see a prompt to sign in. Organized in sections with a sidebar or tab strip on wider screens, stacked on mobile.

### Sections

#### 1. Account

- **Profile.** Display name and photo (read-only, from Google; note that Practice Lab doesn't store a separate profile). Email shown but not editable.
- **Sign out.** Same as the header button, but here for completeness.
- **Delete account.** Deletes all Firestore data under `users/{uid}` (tools, versions, progress, lessons, routines, sessions) and signs out. A confirmation dialog explains what will be lost. The deletion runs as a batch delete from the client (or a callable Cloud Function when available). IndexedDB guest data is left alone since it's on the device.

#### 2. Practice preferences

Settings that affect how the app behaves day-to-day. Stored in `users/{uid}/settings` (a single Firestore doc) with sensible defaults when absent.

| Setting                | Type                          | Default    | Notes                                               |
| ---------------------- | ----------------------------- | ---------- | --------------------------------------------------- |
| Default tempo          | number (40–300)               | 120        | Pre-fills tempo in tools and routines               |
| Clef preference        | select: treble / bass / both  | treble     | Tools that show notation use this unless overridden |
| Preferred instrument   | text (max 40)                 | _(empty)_  | Shown in AI prompts so generated tools match        |
| Count-in bars          | select: 0 / 1 / 2 / 4         | 1          | Before a timed exercise starts                      |
| Session timer behavior | select: count-up / count-down | count-down | For routine drills                                  |
| Sound set              | select from available sets    | "piano"    | Default instrument sound for tools                  |

#### 3. AI and generation

- **OpenRouter key.** The existing `KeySettings` modal content, but inlined as a settings section instead of a popup. Same save/test/remove flow.
- **Preferred model.** The model picker from the Workshop, saved here so new tools default to it.
- **Generation instructions.** A short free-text field (max 500 chars) prepended to every generation prompt, e.g. "I play guitar, prefer tabs over standard notation, and I'm an intermediate player." Stored in the settings doc.

#### 4. Appearance

- **Theme.** Light / Dark / System. Currently a toggle in the header; this gives a third "follow system" option that reacts to `prefers-color-scheme` changes. The header toggle becomes a quick shortcut that cycles through these.
- **Compact library.** Boolean. When on, the library shows a denser list instead of cards.

#### 5. Data and privacy

- **Export all data.** Downloads a JSON file of every tool (with all versions), lesson, routine, session, and progress record. Runs client-side: reads all collections under `users/{uid}`, bundles them, and triggers a download.
- **Import tools.** Upload a previously exported JSON file and merge tools into the account (skip duplicates by ID, offer to overwrite or keep both).
- **Delete all tools / lessons / routines.** Targeted bulk delete with confirmation, for people who want to clear one area without deleting their account.
- **Clear device data.** Wipe the guest IndexedDB and localStorage (for someone who signed in and migrated everything).

#### 6. Notifications (future)

Placeholder section, hidden until there's something to notify about.

- **Practice reminders.** A daily push notification or email reminder at a chosen time. Requires a service worker for web push.
- **Weekly summary.** An email with what you practiced, your streaks, and what to review. Requires Cloud Functions + an email service.

### Data model

```typescript
// In packages/protocol/src/settings.ts or a new user-settings.ts

interface UserSettings {
  // Practice
  defaultTempo: number; // 40–300, default 120
  clef: "treble" | "bass" | "both";
  instrument: string; // max 40 chars
  countIn: 0 | 1 | 2 | 4;
  timerMode: "count-up" | "count-down";
  soundSet: string;

  // AI
  preferredModel: string; // OpenRouter model ID
  generationInstructions: string; // max 500 chars

  // Appearance
  theme: "light" | "dark" | "system";
  compactLibrary: boolean;
}
```

Stored at `users/{uid}/settings/prefs` in Firestore (signed in) or `localStorage` key `practice-lab:settings` (guest). The `Services` interface gets a new `settings: SettingsRepository` with `get()` and `save(partial)` methods, following the same `IndexedDb…` / `Firestore…` pattern as tools and progress.

Firestore rule:

```
match /users/{uid}/settings/{doc} {
  allow read, write: if isOwner(uid)
    && request.resource.data.keys().size() <= 20;
}
```

---

## Implementation order

### Phase A — User settings (do first)

Directly useful to every user. No new infrastructure.

1. **Settings schema and repository.** Add `UserSettings` to the protocol package, `SettingsRepository` interface, `IndexedDbSettingsRepository` and `FirestoreSettingsRepository` implementations, wire into `Services`.
2. **Settings page shell.** Route at `/settings`, linked from the account menu dropdown. Tab/section layout. Account section with sign-out and delete-account.
3. **Practice preferences section.** Form bound to the settings repo. Apply defaults in the sandbox controller and routine player.
4. **AI section.** Move `KeySettings` content here (keep the modal as a shortcut from the Workshop). Add preferred model and generation instructions.
5. **Appearance section.** Upgrade the theme toggle to a three-way (light/dark/system). Add compact library toggle.
6. **Data section.** Export and import. Bulk delete.

### Phase B — Admin dashboard (after settings, before or alongside community)

1. **Admin access rule.** Add `isAdmin()` to Firestore rules. Add an admin check to the client router.
2. **Stats overview.** A single page at `/admin` with live Firestore aggregate queries for user, tool, lesson, routine, and session counts. No Cloud Functions yet — just `getCountFromServer` or collection-group queries.
3. **Product analytics.** Add aggregated acquisition, discovery, practice conversion, return-use, community, and generation-health views. Define events and privacy/retention limits before wiring a provider; avoid collecting prompts, lesson content, or API keys.
4. **User browser.** Paginated user list with expandable detail rows.
5. **Moderation queue.** Build alongside [community publishing](../records/roadmap.md#phase-14--community-and-teachers) so public tools can be reported and removed.
6. **Deployment health panel.** Ping checks and links to the Firebase and Cloudflare consoles.

### Phase C — Deeper admin features (later)

- Rolled-up daily stats via a scheduled Cloud Function (or Firestore `increment` on a counters doc).
- Announcement banner (admin writes text in `/admin`, all users see it).
- Feature flags (toggle features from the admin page instead of env vars).
- Usage alerts (email when daily Firestore reads approach the Spark limit).

---

## Open questions

1. **Admin UID list — where to keep it?** Options: hardcoded in Firestore rules (simplest, requires a rules deploy to change), or in an `admin/acl` doc that rules read with a `get()` (one extra read per auth check but changeable from the admin page).
2. **Settings migration.** When a new setting is added, the schema should supply defaults so old docs don't break. Use `Partial<UserSettings>` everywhere and merge with defaults on read.
3. **Guest settings.** Should guests get the full settings page or a subset? Recommendation: show everything except account and data-export (which need an account). Store in localStorage.
4. **Firestore reads for admin stats.** Aggregate queries (`count()`) are supported in Firestore but each counts as one read per 1,000 documents. On the Spark plan, that's fine for now. If the user base grows, switch to a counters doc.
