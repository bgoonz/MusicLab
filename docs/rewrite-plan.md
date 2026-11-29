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
| 6 | Mic and MIDI: permission-gated input, pitch and onset detection, scoring | |

Later, not now: Firebase Auth, a real database, community publishing with moderation and
remixes, duplicate detection, practice plans, billing.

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
