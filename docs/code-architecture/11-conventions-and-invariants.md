# 11. Conventions and invariants

Rules that must stay true, and the first file to open for a common change. Session rules (claims, commits, deploys) are in [rules.md](../rules.md). How to set up a machine is [setup.md](../setup.md).

## Invariants — things that must stay true

### Security

1. **The sandbox origin stays a different site from the app.** A different registrable domain, or a public-suffix host such as `*.pages.dev`. The phone's packed sandbox is a different origin from the webview as well.
2. **`run.html` is served with `documentHeaders()`**, and assets with `assetHeaders()`. Generate them from `headers.mjs`. Do not copy them into another file.
3. **The app never runs third-party or user-written script on its own origin.** Tools run in the sandbox. The encrypted OpenRouter key depends on this: anyone who can run script on the app origin can use the key.
4. **Every message across the iframe is validated with a Zod schema** before anything acts on it, in both directions.
5. **Permissions are checked on the host for every request**, not only at init. A tool that posts `input.start` itself is refused. There is a test for that.
6. **A tool never receives identity, tokens, other tools' data, or raw audio.** It receives events and JSON.

### Data

7. **`ToolRecord.id === tool.manifest.id`**, and `manifest.version` is the stored version number. `addVersion` enforces both.
8. **Both implementations of a repository interface behave the same.** `tools.test.ts`, `data.test.ts` and `move.test.ts` are what keep them honest.
9. **Whether a routine was practised is derived from sessions**, never stored on the calendar. Free-play sittings share the sessions store and are filtered out with `routineSessions()`.
10. **IDs are opaque.** An email address is never an identifier.
11. **Firestore writes use batches, not transactions**, so they work offline and sync later. A transaction is for a read-modify-write that must not race (the template catalog is one).
12. **`UserSettings` never throws on read.** Every field keeps its `.catch(default)`.

### Compatibility

13. **App Store build 1.0 cannot be forced to update.** Host ↔ sandbox messages, Worker responses that build still calls, and Firestore rules stay readable by that build. Adding a field is safe. Changing the meaning of one, or requiring a new message before a tool will run, is not.
14. **A saved tool keeps the HTML it was published with.** A new `lab.*` method does not reach copies already in the community or in someone's library. Templates can be updated in place. Saved copies offer "Update to the latest version" only when the template's `version` increases ([template updates](../features/template-updates.md)).

### Consistency pairs

These move together. Missing the second one fails silently or fails a test you were not running.

| If you change… | Also change… |
|---|---|
| `analytics.ts` `COUNTERS` | the `analytics/{day}` rules in `firestore.rules` |
| `headers.mjs` | nothing by hand. The next `build:prod` regenerates `_headers`. `headers.test.ts` checks it |
| A route that should be public | `firebase.json` rewrites, `seo.ts`, and the sitemap |
| The SDK's API | `packages/sdk/REFERENCE.md`. It is the prompt |
| Template conventions | `templates/README.md` (also the prompt) and `templates.test.ts` |
| A template's filename | `CURATED_EXAMPLES_V1`, `RETIRED_EXAMPLES`, and the bench fixtures that name it |
| `SDK_VERSION` | every template manifest. Existing saved tools will not load until they are regenerated |
| `RECOMMENDED_MODELS` | `apps/web/src/workshop/model-guide.ts` |
| A new `RequestMethod` | `messages.ts`, the SDK wrapper, `controller.ts`, and `run.ts` |
| A new page | `<Routes>` and the preload list in `App.tsx` |
| A new Worker route that App Check guards | `appCheckHeaders()` at the call site, and `services/protected-requests.test.ts` |
| A new outside origin (script, frame, fetch) | the CSP in `firebase.json` and `hosting-csp.test.ts`. For the sandbox, `headers.mjs` only |
| `app/features.ts` `UNFINISHED` paths | `HELP_HIDDEN_PATHS` in `packages/protocol/src/help.ts` |
| A musician-facing sentence | `t()`, `tn()` or `msg()`, then the catalogs (`npm test` runs `catalogs.test.ts`) |
| A new D1 table | the next migration under `apps/worker/migrations/`. Do not edit a migration that has shipped |

## Code conventions

### Comments explain why

```ts
// Emptying on every watch rebuild would briefly 404 the running sandbox.
emptyOutDir: !process.argv.includes("--watch"),

// Stored as JSON text: Firestore can't hold nested arrays (like a drum pattern).
await setDoc(ref, { json: JSON.stringify(data), updatedAt: serverTimestamp() });
```

A comment that restates the next line is noise. A comment that records the constraint is the useful kind.

### Prose is written for musicians

User-facing strings are plain English: what happened, and what to do next. These docs use the same register. "The tool stopped responding and was closed" rather than a status-code essay.

### Page text is English inside `t()`

Write the English at the point of use:

```ts
t("Save");
t("Saved {name}", { name });
tn(count, "{count} tool", "{count} tools");
msg("Library"); // a constant, shown later with t()
```

Longer pages keep a `messages.ts` and pass it through `localize()`. Markup inside a string (`**bold**`, `[label](/path)`) is drawn with `<Text>` or `<RichText>`. The catalogs and the rules are in [Languages](15-languages.md).

### Naming

- Interfaces are nouns (`ToolRepository`, `SecretStore`). Implementations say where they live (`IndexedDbToolRepository`, `FirestoreRecords`, `NoAnalytics`).
- Private class fields use `#name`.
- Components are `PascalCase.tsx`. Modules are `kebab-case.ts` or a short lowercase name. Styles are `Component.module.css` beside the component.
- Schemas are `XxxSchema`. The inferred type is `Xxx`.

### Patterns

- **Pure functions in their own modules** when the logic is worth a unit test (`position.ts`, `calendar.ts`, `planner.ts`).
- **Discriminated unions** for state (`SandboxStatus`, `PlannerAction`, `BeginResult`), not a cluster of booleans.
- **Dependencies injected** at each boundary (`ChatModel`, `D1Database`, `LabHost`). That is why so much of this runs under Vitest in Node.
- **Cap anything that crosses a boundary**, in both directions: bytes, messages per second, money, list lengths.
- `data-testid` on anything a test touches.

## Where to make common changes

| Task | Start here |
|---|---|
| Add an SDK method | `packages/sdk/src/…`, export it from `index.ts`, document it in `REFERENCE.md`, show it in a template |
| Add a `<lab-*>` element | `ui/elements/<name>.ts`, register it in `ui/components.ts`, style it in `ui/styles.ts`, document it in `REFERENCE.md` |
| Add a permission | `PERMISSIONS` in `manifest.ts`, the request schema in `messages.ts`, the handler in `controller.ts`, the SDK wrapper, the badge in `tool/PermissionBadges.tsx` |
| Add a template | `templates/<id>.html` with the same id. Row in `templates/README.md`. Public page, SEO copy and a picture: the checklist in [gotchas](../gotchas/app-sdk-tools.md) |
| Add a public page | `library/seo.ts`, a `firebase.json` rewrite, a share image |
| Add a setting field type | `SettingFieldSchema` in `protocol/src/settings.ts`, then the routine form that renders it |
| Add a stored record | An `OwnedRecord` in `services/`, both implementations in `services.tsx`, then `data.ts` and `move.ts` |
| Add an analytics counter | `COUNTERS` and `firestore.rules` |
| Change the AI's behavior | `packages/generator/src/prompt.ts` or `lean-prompt.ts`, or the documents they embed |
| Change free-AI limits | `apps/worker/wrangler.toml` `[vars]`, then redeploy the Worker |
| Change the sandbox CSP | `apps/sandbox/headers.mjs` only |
| Change a visible sentence | [Languages](15-languages.md) |
| Change the phone shell | [Phone app](14-phone-app.md) and `apps/mobile/README.md` |
| Add a dependency | [Dependencies](16-dependencies.md). The homepage script budget is already over |

## Known gaps

These are true on purpose, or true until someone does the work. They are not leftovers to delete.

- **Signed-in Firestore is not covered by the default Playwright project.** That suite runs as a guest. Rules are covered by `npm run test:rules` against the emulator.
- **Android sign-in is not built.** iOS has the native Apple and Google plugin. Android does not.
- **Discover, Your audio, and page help** ship behind flags that default off (`app/features.ts`).
- **The pre-rendered HTML is English.** The in-app catalogs translate after JavaScript loads. Hosting is not configured to serve a per-language HTML file.

Open product work is in [status.md](../archive/records/status-2026-12-19.md) and [proposals](../proposals/README.md).
