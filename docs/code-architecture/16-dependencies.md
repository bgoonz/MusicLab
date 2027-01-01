# 16. Dependencies

A new package has to remove more than it adds on a path a musician waits for, and it has to do a job this app does not already do. Reviewed 17 December 2026. No new package met that test.

The stack itself is the table in [Overview](01-overview.md#stack). This chapter is the test for the next addition, and the record of what was turned down.

## The budget

`npm run speed:home` counts every script the homepage loads, idle work included, in Brotli, against **300 KiB**. On 11 December the total was **358.5 KiB**: the entry chunk 202.4 KiB, and Firestore, loaded when the browser is idle, about 142.4 KiB. The same day's ready-time check had the daily-five pages at about 5.5 s on a throttled phone and about 0.2 s with the throttle off. The wait is the bytes. Method and tables: [Faster loading](../plans/code/performance-next.md).

Measured again on 17 December, commit `936987e3` ([the table](../archive/plans/website/performance-next.md#measurements-17-december-2026)). The homepage total is **372.7 KiB**, **72.7 KiB** over the budget. The entry is 216.0 KiB Brotli. The idle Firestore chunk is 142.6 KiB, the same as on 11 December. The sandbox file `run-*.js` went from 136.5 KiB Brotli to **226.5 KiB**. That growth is the SDK's own code in the runtime (392 KiB raw, from 121 KB), not Tone.

## What already does the usual jobs

| Job | What does it | Where |
|---|---|---|
| Practice data | Repository interfaces. IndexedDB for a guest, Firestore for an account. Both have to behave the same | [Data model](07-data-model.md), `apps/web/src/app/services.tsx` |
| Offline reads and writes | Firestore's persistent local cache. The phone uses the single-tab cache | `localCacheFor` in `apps/web/src/services/firebase.ts` |
| A page's read | `useLoad` / `pageRead`: loading, a slow notice, a plain-language failure, Retry | `apps/web/src/app/load.tsx` |
| Worker HTTP | `workerFetch`. Callers keep their own status words. Generation is a stream | `apps/web/src/services/worker-request.ts` |
| Long-lived UI state | Five providers, rebuilt when the person signs in or out: services, settings, theme, AI, the live-lesson dock | [Web app](06-web-app.md#provider-stack) |
| Shapes that cross a boundary | Zod 4, `jitless` | `packages/protocol` |
| Tables | `DataGrid` (AG Grid), in its own chunk | `apps/web/src/ui/DataGrid.tsx` |
| Calendar dates | Local `YYYY-MM-DD` keys and ISO week ids | `apps/web/src/services/practice/calendar/calendar.ts` |
| Community list | Card projection, capped at 200 | `LIST_LIMIT` in `apps/web/src/services/community/community.ts` |
| Ordering a routine | The platform's own drag events | `apps/web/src/practice/RoutinesSection.tsx` |
| Staff-doc HTML | An allowlist sanitizer. Unknown tags such as `<lesson title>` stay visible as placeholders | `sanitizeHtml` in `apps/web/src/admin/docs/docs.ts` |

## Considered on 17 December 2026

Published sizes are Bundlephobia's gzip of the package entry, in bytes, fetched that day. They are not this app's Brotli graph. A real import can be smaller after tree-shaking. They are the cost of taking the library, and none of them delete code that is already shipping.

| Package | Version | Gzip bytes | Why it stays out |
|---|---|---:|---|
| Zustand | 5.1.0 | 491 | Half a kilobyte, and nothing to own. Practice data is in the repositories. The five providers exist so they can be rebuilt on sign-in |
| SWR | 2.5.1 | 5,711 | A request cache. Reads here are repository calls, then IndexedDB or Firestore |
| TanStack Virtual | 3.15.2 | 12,895 | The community list stops at 200 cards. Admin tables already virtualize inside the lazy grid chunk |
| TanStack Query | 5.108.7 | 13,542 | A second cache in front of Firestore's persistent cache. Refetching when the window focuses would add reads and race the offline batches. `useLoad` already has the loading, failure and Retry behaviour |
| React Hook Form | 7.93.0 | 16,862 | Settings and records save through the repositories and the Zod schemas. No large submit-time form is on the measured path |
| TanStack DB (`@tanstack/react-db`) | 0.5.12 | 110,945 | A client database on top of Query, including its own query engine. Eager collections wait for more data than the first screen needs. App Store build 1.0 has to keep reading the same Firestore documents |

Also looked at, and left out for the same kind of reason:

- **TanStack Router.** The app is on React Router 8. A replacement is a migration, and the router is already a small part of the entry (38.5 KB raw on 11 December, beside 206.6 KB of react-dom).
- **date-fns, or a Temporal polyfill.** The calendar's date helpers are a short tested module.
- **A drag-and-drop kit.** Routines already use the platform's drag events.
- **DOMPurify.** The staff sanitizer is tested and keeps the placeholder behaviour. `marked` is on that admin path only.
- **ky, ofetch, or the Hono client in the web bundle.** Hono is already the Worker and the local API. `workerFetch` is a short function, and the streamed generation calls do not fit a typed JSON client.
- **Workbox or Serwist.** A service worker was left for later with the sound-cache work ([professionalization pass 3](../plans/product/professionalization-pass-3.md), S-5). It can also keep serving a bundle from before the last deploy. A missing chunk already reloads the page once (`apps/web/src/app/chunk-recovery.ts`).
- **The React Compiler.** On other apps in 2026 it cut re-render time and raised JavaScript by a few percent, with slower builds. This app's ready time does not move when the processor is left alone.
- **Valibot or ArkType.** A second schema migration. The size cut that was measured is `zod/mini`, below.
- **A sync engine** (PowerSync, RxDB, Electric, Convex, and the like). That replaces Firestore, the security rules, the guest store, and the documents build 1.0 still reads.
- **Essentia.js.** Still a licence question ([E10](../human-tasks.md#e10)), not a package to add.

## Cuts that are already measured

These are changes to code that ships. They are not new packages.

**Page-tip text, then `sideEffects`.** `App.tsx` renders `PageTip` on every page. `PageTip` imports `apps/web/src/app/frame/tour.ts`, which re-exports from `@practice-lab/protocol`. That package's entry is `export *` from every schema module plus `guide.ts` and `glossary.ts`, and `package.json` sets no `sideEffects`. The names the shell uses (`tipFor`, `workflowsFor`) live in `guide.ts`. On 17 December `guide.ts` was still 17.0 KiB raw in the homepage entry, and 13.9 KiB raw of the sandbox chunk `run.html` preloads. The generator (prompts and the client) was 54.3 KiB raw of the entry. English compresses well, so neither closes the homepage gap by itself. Task C1 tries `"sideEffects": ["./src/zod-config.ts"]` on protocol and `false` on the generator, and keeps the field only if the entry shrinks and the tests pass.

**`zod/mini`.** The 11 December prototype estimated about 15 KB Brotli off the homepage and about the same again off the sandbox preload, with every iframe message still validated. On 17 December classic Zod was still 89.1 KiB raw of the homepage entry and 88.8 KiB raw of the preloaded sandbox chunk. That estimate was not re-run. Deferred 16 December ([E13](../human-tasks.md#e13)). It is one pass over `packages/protocol`, with the protocol tests as the net, and the app and sandbox ship together. Refactor plan C2 waits on the template-reduction round and the AI-build work.

C0, the remeasure, is the 17 December table. C1 is the `sideEffects` trial. C2 is `zod/mini` when that week is wanted. The sandbox growth since 11 December is the SDK inside `run-*.js`, which is task C3. Tone and `lab.sound` stay where they are. Deferring them would change what a tool can call on its first line.

## What stays on purpose

These earn their place because a tool or a boundary needs them. Removing one is a product change, not a cleanup.

| Package | Why it is here |
|---|---|
| React 19, React Router, Vite | The app |
| Firebase Auth and Firestore | Accounts and synced practice data. The web config is public; rules and the ID token are the boundary |
| `idb` | The guest stores |
| Zod | Every message across the iframe, and the shared records |
| Hono | The Worker and the local API. The website bundle does not include it |
| Tone, `tonal`, `abcjs`, OpenSheetMusicDisplay | The sandbox runtime. On 17 December Tone was 143 KiB raw of `run-*.js` and the audio-context shim 100 KiB. The SDK's own code in that file was 392 KiB. Tools call `lab.sound` and `lab.clock` synchronously |
| alphaTab, Basic Pitch, `ts-fsrs` | Tab, pitch, and spaced repetition inside tools |
| AG Grid | Admin tables and the billing history. Lazy, so it stays off the homepage budget |
| Capacitor 9 | The phone shell |
| `jose` | The Worker checks ID tokens |
| Fontsource | The three faces, so the first paint does not wait on a third-party font host |
