# 11. Conventions and invariants

## Invariants — things that must stay true

### Security

1. **The sandbox origin must never be same-site with the app.** Different registrable domain, or a
   public-suffix host like `*.pages.dev` / `*.web.app`.
2. **`run.html` must be served with exactly `documentHeaders()`**, and assets with
   `assetHeaders()`. Generate them from `headers.mjs`; never copy them by hand.
3. **The app must never run third-party or user-provided script on its own origin.** Tools run in
   the sandbox, always. The encrypted OpenRouter key depends on this.
4. **Every message crossing the iframe is validated with a zod schema** before anything acts on
   it, in both directions.
5. **Permissions are re-checked on the host for every request**, not just at init. A tool that
   skips the SDK and posts `input.start` itself must still be refused (there is a test).
6. **A tool never receives user identity, tokens, other tools' data, or raw audio.** The documented
   navigation leak is bounded by exactly this.

### Data

7. **`ToolRecord.id === tool.manifest.id`**, and `manifest.version` always equals the stored
   version number. `addVersion` enforces both.
8. **Both repository implementations of an interface must behave identically.** `tools.test.ts`,
   `data.test.ts` and `move.test.ts` exist to keep them honest.
9. **Whether a routine was practiced is derived from sessions**, never stored on the calendar.
10. **IDs are opaque.** Never use an email address as an identifier.
11. **Firestore writes use batches, not transactions**, so they work offline and sync later.
12. **`UserSettings` must never throw on read.** Every field keeps its `.catch(default)`.

### Consistency pairs

These must change together, or something breaks silently:

| If you change…                              | Also change…                                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| `analytics.ts` `COUNTERS`                   | the `analytics/{day}` rules in `firestore.rules`                                       |
| `headers.mjs`                               | nothing by hand — but re-run `build:prod` so `_headers` is regenerated                 |
| A route that should be public               | `firebase.json` rewrites, and probably `seo.ts` + the sitemap                          |
| `packages/sdk`'s API surface                | `packages/sdk/REFERENCE.md` (it _is_ the prompt)                                       |
| Template conventions                        | `templates/README.md` (also the prompt) and `templates.test.ts`                        |
| `SDK_VERSION`                               | every template manifest, and expect existing tools to need regenerating                |
| `RECOMMENDED_MODELS`                        | `apps/web/src/workshop/model-guide.ts`                                                 |
| A new `RequestMethod`                       | `messages.ts`, `run.ts`, `controller.ts`, and the SDK wrapper                          |
| A new page                                  | `<Routes>` **and** `LAZY_PAGES` in `App.tsx`                                           |
| A new Worker request that App Check guards  | spread `await appCheckHeaders()`, and list it in `services/protected-requests.test.ts` |
| A new outside origin (script, frame, fetch) | the CSP in `firebase.json` and `apps/web/hosting-csp.test.ts`                          |
| `app/features.ts` `UNFINISHED` paths        | `HELP_HIDDEN_PATHS` in `protocol/src/help.ts`                                          |

## Code conventions

### Comments explain _why_

The codebase is unusually well commented, and the comments are almost all rationale, not
description:

```ts
// Emptying on every watch rebuild would briefly 404 the running sandbox.
emptyOutDir: !process.argv.includes("--watch"),

// Stored as JSON text: Firestore can't hold nested arrays (like a drum pattern).
await setDoc(ref, { json: JSON.stringify(data), updatedAt: serverTimestamp() });

// Batches hold up to 500 writes.
for (let i = 0; i < versions.docs.length; i += 450) { … }
```

Follow this. A comment restating the code is noise; a comment recording the constraint that
shaped the code is the most valuable thing in the file.

### Prose is written for musicians

User-facing strings — and these docs — are plain English with no jargon: "The tool stopped
responding for over 4 seconds and was stopped", "Bringing back: minor 6th ascending", "Other new
users have used up this month's free AI budget." Even error messages suggest the next action.
Keep that register.

### Page text lives in `messages.ts`

Pages keep their words out of JSX, in a `messages.ts` beside the page (`legal/messages.ts`,
`guides/messages.ts`), or `<Page>.messages.ts` where a folder holds several pages
(`app/Credits.messages.ts`, `app/SettingsPage.messages.ts`). Text that depends on a value is a
function there, such as `pack: (credits) => ...`. Formatted text is drawn with `<RichText blocks>`
or `<Text>` from `app/RichText.tsx`. A block is a paragraph string, `{ h2 }`, `{ ul }` or `{ ol }`; inside strings use
`**bold**`, `*emphasis*`, `` `code` `` and `[label](/path)` (paths starting with `/` become in-app links).
`app/rich-text.test.ts` fails on unmatched markup in those files.

### Naming

- Interfaces are plain nouns (`ToolRepository`, `Analytics`, `SecretStore`); implementations say
  where they live (`IndexedDbToolRepository`, `FirestoreRecords`, `LocalProgressRepository`,
  `NoAnalytics`).
- Private class fields use `#name`, not `private`.
- Files: `PascalCase.tsx` for components, `kebab-or-lowercase.ts` for modules,
  `Component.module.css` beside its component.
- Schemas are `XxxSchema`; the inferred type is `Xxx`.

### Patterns

- **Pure functions in their own modules** when the logic is worth testing (`position.ts`,
  `calendar.ts` date maths, `planner.ts` context building, `calibration.ts`).
- **Discriminated unions over booleans** for state: `Subject`, `SandboxStatus`, `SandboxEvent`,
  `Loaded`, `PlannerAction`, `BeginResult`.
- **Interfaces with injected dependencies** at every boundary (`ChatModel`, `D1Database`,
  `LabHost`, `AppDeps`, `FreeAppDeps`) — which is why so much can be unit-tested in Node.
- **Rate-limit and cap everything that crosses a boundary**, in both directions.
- `data-testid` on anything a test touches.

## Where to make common changes

| Task                      | Start here                                                                                                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add an SDK API            | `packages/sdk/src/…`, export from `index.ts`, document in `REFERENCE.md`, show it in a template                                                                              |
| Add a `<lab-*>` component | a new `ui/elements/<name>.ts` factory, register it in `defineComponents` (`ui/components.ts`), style in `ui/styles.ts`, document in REFERENCE.md                             |
| Add a tool permission     | `PERMISSIONS` in `manifest.ts` → `REQUEST_METHODS` + schema in `messages.ts` → handler in `controller.ts` → SDK wrapper → badge in `PermissionBadges.tsx`                    |
| Add a template            | `templates/<id>.html` (id must match the filename); `npm test` and `npm run test:e2e` check it; add a row to `templates/README.md`                                           |
| Add a public SEO page     | `apps/web/src/library/seo.ts`, a `firebase.json` rewrite, and a painted `apps/web/public/social/{slug}.jpg`. `npm run social-images` refreshes icons and the home image only |
| Add a setting field type  | `SettingFieldSchema` + `resolveSetting` in `protocol/src/settings.ts`, then `practice/SettingsForm.tsx`                                                                      |
| Add a stored record type  | an interface extending `OwnedRecord` in `services/`, wire it into `services.tsx` (**both** guest and cloud), then `data.ts` export/import and `move.ts` migration            |
| Add an analytics counter  | `COUNTERS` in `analytics.ts` **and** `firestore.rules`                                                                                                                       |
| Change the AI's behaviour | `packages/generator/src/prompt.ts`, or the documents it embeds (`REFERENCE.md`, `templates/README.md`)                                                                       |
| Change free-AI limits     | `apps/worker/wrangler.toml` `[vars]`, then redeploy the Worker                                                                                                               |
| Change the sandbox's CSP  | `apps/sandbox/headers.mjs` only; `headers.test.ts` will tell you what you broke                                                                                              |

## Working rules for this repository

The session rules (what to read, what not to open, how to commit and deploy) are in
[`docs/rules.md`](../rules.md). Setting up a machine is [`docs/setup.md`](../setup.md).

## Known loose ends

Accurate as of commit `a5b015a`:

- **`app/` and `dist/` at the repository root** are leftovers from an unrelated earlier project.
  Untracked by git, unreferenced by any build, safe to delete.
- **`firebase-debug 2.log`** at the root is a stray log file. (`firebase.json`'s `ignore` list
  already excludes `** [0-9]*` patterns from deploys, so it is not published.)
- **Signed-in Firestore paths are not covered by the e2e suite.** It runs as a guest.
- Open work is tracked in the [session handoff](../session-handoff.md) and the ranked [proposals](../proposals/README.md).
