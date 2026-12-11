# Faster loading: next steps

[Completed work](../archive/archive-performance-next.md)

Written 5 December 2026. Continues the [mobile performance plan](mobile-performance.md), which owns the
open fallback-font LCP on `/` and loading Firestore on demand. Sizes below are from local builds with a
stand-in Firebase config.

## Speed as a test (11 December, task 0.9 of the [professional tool plan](professional-tool.md))

Two checks fail when a budget is passed. Both use a production build with a stand-in Firebase config and refuse
every host but this machine, so nothing is contacted. The builds go into their own folders
(`apps/web/dist-e2e-speed`, `apps/sandbox/dist-e2e-speed`), so the `apps/web/dist` that deploys and other checks use
is never replaced. Run the build and the timing through `scripts/heavy.sh`.

```bash
scripts/heavy.sh npm run speed:ready   # builds the app and the sandbox, then times the daily five
npm run speed:home                      # reads that app build (apps/web/dist-e2e-speed); also prints the entry chunk alone
```

- **`npm run speed:home`** (`scripts/measure-home-js.mjs`): every script the homepage loads, idle loads included,
  in Brotli bytes, against the **300 KiB** budget. It exits 1 over the budget (`--report-only` never fails;
  `--budget-kib N` tries another). The budget is on the total, as this plan has always defined it; the entry chunk
  alone is printed beside it.
- **`npm run speed:ready`** (`scripts/measure-ready.ts`): time from opening a daily-five page to its first action
  being enabled (Play, Start drone, Start listening, Record, Search YouTube, Open a recording), on a Pixel 7
  screen with Lighthouse's Slow 4G (1.6 Mbps, 150 ms) and a 4x slower processor, a cold cache and a new browser
  for every run, the median of three against **2.5 s**. Chromium runs muted (`tests/mute.ts`) and with site
  isolation off, as Chrome on a phone runs the tool's frame in the page's own process, so the slowdown covers
  the tool as well. It leaves out what a real visit also loads (reCAPTCHA, Google Analytics), so real visits are
  slower than these figures. `--runs N`, `--page <part of the path>`, `--no-build`, `--report-only`,
  `--no-throttle` (for comparison; the verdict is meaningless then).
- Neither is in `scripts/deploy.mjs` yet: both fail today, which would stop every deploy. Wire them in when
  task 2.5 (meet the speed budget) brings them under, or into the golden-path check (0.6).

**Today (11 December, `main` `7b000e8e` plus this branch, one Mac, so read it as a baseline, not as a phone):**

| Check                                      | Result          | Budget  |
| ------------------------------------------ | --------------- | ------- |
| Homepage JavaScript, everything it loads   | **358.5 KiB**   | 300 KiB |
| of which the entry chunk                   | 202.4 KiB       |         |
| of which Firestore (loaded when idle)      | about 142.4 KiB |         |
| Standard Metronome ready                   | 5,514 ms        | 2,500   |
| Chromatic Tuner ready                      | 5,493 ms        | 2,500   |
| Intonation Drone ready                     | 5,537 ms        | 2,500   |
| Chord Play-Along ready                     | 5,657 ms        | 2,500   |
| Video Loop Practice ready (Search YouTube) | 5,486 ms        | 2,500   |
| Transcribe by Ear ready (Open a recording) | 5,510 ms        | 2,500   |
| Looper Pedal ready (Record)                | 5,702 ms        | 2,500   |

The seven pages sit within 220 ms of each other, so the time is the shared start-up, not the tool: a page moves
about **900 KiB** over the wire (Brotli) before its button works, which is about 4.4 s of Slow 4G by itself.
The same load with no slowdown is ready in about 0.2 s, so it is bytes and the slow processor, not logic.
First paint on the Looper page was 2.8 s. To reach 2.5 s a daily-five page needs to move about 400 KiB or less
before it is ready: the app's entry (202 KiB) and the sandbox's runtime together are already past that. Where the
bytes go (the entry, `run-*.js`, the sound samples a tool loads first) is task 2.5's first step; it should be
measured with this script before and after. Not measured: sound within 0.5 s of the press (that belongs to the
golden-path check, 0.6), a warm cache, a real phone, and the pre-rendered pages' paint (the build used here
has no pre-render step).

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
