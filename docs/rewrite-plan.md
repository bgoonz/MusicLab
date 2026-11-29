# Practice Lab rewrite plan

Practice Lab lets musicians turn a lesson or an idea into a custom practice tool. An AI writes
a small web app against the Practice SDK, and it runs in a locked-down sandbox. There are no
preset tool types: the SDK provides shortcuts (clock, sound, theory, notation, UI), not limits.

Everything runs locally for now. Anything that will later be Firebase sits behind a small
interface, so switching means swapping an adapter, not rewriting.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | Sandbox + protocol: separate-origin iframe, CSP, typed messages, watchdog, hostile-tool tests | ✅ done |
| 2 | SDK v0: clock, sound, theory, random, notation, UI components, save/load | ✅ done |
| 3 | Templates: rebuild the old presets and starter exercises as SDK tools (also AI examples). 12 templates in `templates/`, every category covered | ✅ done |
| 4 | Generation loop on OpenRouter: model picker, bring-your-own key (encrypted in the browser) or server key, validation loop, auto-repair on load errors, refine, versions | ✅ done |
| 5 | App shell: library, tool page (`/t/:id`), workshop (`/t/:id/edit`, `/new`); tools and every version saved in IndexedDB; templates fork into your own copy; export/import | ✅ done |
| 6 | Mic and MIDI: the app listens for tools that declare it and forwards pitch, attacks and MIDI notes (never audio); `lab.mic`, `lab.midi`, `lab.score`, `<lab-tuner>`; tuner and pitch-match templates | ✅ done |

Later, not now: Firebase Auth, a real database, community publishing with moderation and
remixes, duplicate detection, practice plans, billing.

## Planned Workshop feature — New tool history

Add a **History** panel on `/new` so users can find recently created tools, resume a draft, or reuse an earlier prompt without leaving the Workshop.

- **Show recent builds and drafts.** List entries newest first with a tool title or prompt excerpt, date, and status such as Draft, Built, Failed, or Canceled.
- **Continue or reuse.** Open a successful build in its existing Workshop editor. Restore a draft or failed attempt into the New tool form for editing. Offer **Use prompt again** to start a fresh draft without changing the earlier tool. Restoring an entry waits for the user to press Build.
- **Save history locally.** Give each draft one entry and update it as its status changes. Store entries per owner in IndexedDB and link successful builds to their existing tool IDs. Keep version history in the existing editor and provide a way to remove history entries independently of saved tools.
- **Verify the flow.** Check that entries survive a reload, reopening a successful build shows its existing versions, and restoring a failed or canceled attempt preserves the prompt without starting a generation request.

## Firebase seams

| Concern | Now (local) | Later (Firebase) |
|---|---|---|
| Auth | `AuthService` → `LocalAuthService`, a guest with a stable random id (`apps/web/src/services/auth.ts`) | Firebase Auth adapter |
| Tool storage | `ToolRepository` → `IndexedDbToolRepository`, tools and versions per owner (`apps/web/src/services/tools.ts`) | Firestore (or Postgres) adapter |
| Progress | `ProgressRepository` on localStorage (`apps/web/src/services/progress.ts`) | same interface, remote adapter |
| AI endpoint | `ToolGenerator` interface: in-browser with the user's key, or `apps/server` (a Hono app, `app.fetch`) with the server's key | the same Hono app mounted in a Cloud Function; add Firebase Auth + App Check and per-user limits before exposing a server key |
| Hosting | two local servers: app + sandbox | two Firebase Hosting sites; sandbox headers generated from `apps/sandbox/headers.mjs`; the app site rewrites every path to `/index.html` so routes like `/t/:id` load |

User IDs are opaque random strings, never emails.

All implementations are chosen in one place, `apps/web/src/app/services.tsx` (`createLocalServices`), so moving to Firebase means writing new adapters and changing that one function.
