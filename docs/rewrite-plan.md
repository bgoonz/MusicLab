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
| 4 | Generation loop: AI writes manifest + code → checks → runs in preview → errors go back to the model for up to 2 fixes; refinement chat; versions | next |
| 5 | App shell: library, create, run (`/t/:id`), edit; IndexedDB storage; tool export/import | |
| 6 | Mic and MIDI: permission-gated input, pitch and onset detection, scoring | |

Later, not now: Firebase Auth, a real database, community publishing with moderation and
remixes, duplicate detection, practice plans, billing.

## Firebase seams

| Concern | Now (local) | Later (Firebase) |
|---|---|---|
| Auth | `AuthService` with a local guest user (phase 5) | Firebase Auth adapter |
| Tool storage | `ToolRepository` on IndexedDB (phase 5) | Firestore (or Postgres) adapter |
| Progress | `ProgressRepository` on localStorage (`apps/web/src/services/progress.ts`) | same interface, remote adapter |
| AI endpoint | `server/` handlers on a local Node server (phase 4) | the same handlers as Cloud Functions |
| Hosting | two local servers: app + sandbox | two Firebase Hosting sites; sandbox headers generated from `apps/sandbox/headers.mjs` |

User IDs are opaque random strings, never emails.
