# Faster loading: next steps

[Completed work](../archive/archive-performance-next.md)

Written 5 December 2026. Continues the [mobile performance plan](mobile-performance.md), which owns the
open fallback-font LCP on `/` and loading Firestore on demand. Sizes below are from local builds with a
stand-in Firebase config; re-measure before and after each step with:

```bash
VITE_FIREBASE_API_KEY=x VITE_FIREBASE_PROJECT_ID=x VITE_FIREBASE_APP_ID=x npm run build -w @practice-lab/web
```

```bash
node scripts/measure-home-js.mjs
```

Homepage JavaScript after this pass: **327 KiB Brotli**, including what loads when idle. The budget is
300 KiB. The two large pieces are the entry chunk (about 188 KiB) and Firestore (about 142 KiB).

Suggested order: 1, 2, 3, then 4.

## 5. Measure before changing: zod, and the sandbox bundle

- **zod** (`packages/protocol`, about 91 KB raw in the entry): `zod/mini` is smaller but changes the schema
  API in every protocol file. Prototype two schemas and measure before deciding. Every message crossing the
  iframe must stay validated. Size: a day to measure, about a week to convert.
- **Sandbox runtime:** `run-*.js` is about 543 KB (160 KB gzip) before a tool starts; `abcjs` (509 KB) already
  loads separately. A source-map report of `run-*.js` should come first: see what Tone and the `lab-*` elements
  cost, and whether elements can register lazily without changing what a tool can call synchronously.
  `lab-standalone.js` (1.18 MB) is fetched only on export and can stay.

## Measurements: zod and the sandbox bundle (nothing changed)

Measured from source maps of local builds (`--sourcemap`), attributing minified bytes to their sources.
`packages/protocol` was not touched: another session has it in flight.

**zod.** In the homepage entry chunk (639 KB raw), zod is **91.2 KB raw (14.3%)**; react-dom is 206.6 KB,
react-router 38.5 KB. In the sandbox, zod is 90.9 KB of the 131.8 KB `src-*.js` chunk (33.7 KB Brotli) that
`run.html` preloads. Prototype (outside the repo, bundled with Rolldown, minified): the two YouTube schemas
and the input schema, written once with `zod` and once with `zod/mini` (`.check(z.length(…), z.refine(…))`,
`z.optional(…)`). Classic **92.8 KB raw / 22.1 KB Brotli**, mini **22.8 KB / 6.4 KB**. Both gave the same
answers on five valid and invalid requests, and `z.config({ jitless: true })` exists in mini. Converting all
of `packages/protocol` (and the app's other `zod` imports) should save roughly 65–70 KB raw, about 15 KB
Brotli, on the homepage and again when a tool starts. Recommendation: worth the week, done in one pass once
nobody else is in `packages/protocol`, with the protocol tests as the safety net.

Also found: `packages/protocol/src/guide.ts` (the SDK guide text) is 17.4 KB raw in the homepage entry. Moving
it behind the pages that show it is a smaller, safer step than zod.

**Sandbox runtime.** `run-*.js` is **542.8 KB raw / 136.5 KB Brotli**:

| Part                                                      |      Raw | Share |
| --------------------------------------------------------- | -------: | ----: |
| Tone                                                      | 137.4 KB | 25.3% |
| standardized-audio-context (Tone's) and automation-events | 102.3 KB | 18.8% |
| `@tonaljs/*` (voicing, chord, key, chart, scale…)         |  73.4 KB | 13.5% |
| `packages/sdk` own code                                   | 121.2 KB | 22.3% |
| of which `ui/elements` (`lab-*`)                          |  49.5 KB |  9.1% |

Largest elements: `staff-input` 8.5 KB, `score` 6.6, `lanes` 5.3, `tuner` 4.1, `keyboard` 4.0,
`note-highway` 3.8. Reading: Tone and its audio-context shim are nearly half the runtime, but `lab.sound` and
`lab.clock` are called synchronously by tools, so deferring them would change the SDK's contract. Registering
`lab-*` elements lazily saves at most about 50 KB raw and risks a tool reading an element's properties before
it upgrades; not worth it alone. The cheapest real saving for the sandbox is the zod conversion above (about
68 KB raw from `src-*.js`). `lab-standalone.js` stays as it is.
