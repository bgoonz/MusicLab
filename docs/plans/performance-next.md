# Faster loading: next steps

[Completed work](../archive/plans/performance-next.md)

Written 5 December 2026. Continues the [mobile performance plan](../archive/plans/mobile-performance-follow-up.md), which owns the
open fallback-font LCP on `/` and loading Firestore on demand. Sizes below are from local builds with a
stand-in Firebase config.

## Practice startup on 19 December 2026

The web release `ebb83871` includes startup work from `82665112`. First visits improved on all seven
entry points. The 2.5 s cold-start and 300 KiB homepage goals remain open.

### What a musician waits for

The table gives median milliseconds over three visits per entry point. Each cold visit used a new browser
context. Each repeat visit opened the same address in a new tab with the HTTP cache primed. Tests used
local production builds, a stand-in Firebase configuration and the slowed Pixel 7 profile below.
They exclude live third-party services and service workers.

- **Before** used `078f582b`. **Startup** used the startup changes on `912c5131`, before the later merges.
  Across these builds, the first action became available 705–857 ms sooner. Completed transfers through
  that action fell from 911–950 KiB to 726–765 KiB.
- **Released** used the exact web release revision, including other changes. Machine load varied between
  runs. Use the startup comparison to assess this change in isolation.

| Practice entry | Before cold | Startup cold | Released cold | Released repeat |
| --- | ---: | ---: | ---: | ---: |
| Standard Metronome | 5905 | 5146 | 4948 | 758 |
| Tuner and Drone, tuner | 5955 | 5198 | 4978 | 844 |
| Tuner and Drone, drone | 5957 | 5234 | 5006 | 868 |
| Chord Play-Along | 6046 | 5341 | 5037 | 884 |
| Loop a Passage, online video | 6025 | 5228 | 5029 | 849 |
| Loop a Passage, my recording | 6087 | 5230 | 5093 | 850 |
| Looper Pedal | 6196 | 5385 | 5208 | 809 |

The repeat-visit cache already worked well. Alternating the two comparison builds in six passes gave
medians of 976 ms before and 972 ms after across 21 visits each. Both transferred about 5 KiB per visit.
There was no clear repeat-visit speedup.

### What changed

- The bundler can drop unused generator and protocol code. The protocol package retains Zod's
  `jitless` configuration for the sandbox content security policy. The homepage entry went from
  223.7 to 194.5 KiB Brotli. Including idle scripts, the homepage went from 380.9 to 351.2 KiB.
  The released build measured 194.9 KiB for the entry and 351.6 KiB overall.
- On a direct guest visit, the tool loads before ratings, live catalog updates and idle work compete
  for bandwidth. Cached visibility applies immediately. Background requests resume when the frame
  runs, fails or the visitor leaves, with a six-second fallback. Signed-in and native startup keep their
  previous scheduling.
- Standard Metronome loads only the selected sampled click, including both woodblocks for accents.
  Browser tests check the files requested and that playback starts on the first press.
- The Library reads the owner's tools once for active tools, the deleted count and expiry cleanup.
  Recently deleted also reuses its first read. A failed purge fetches the remaining records again.

### Reproduce the comparison

```bash
scripts/heavy.sh npm run speed:ready -- --transfer-only
scripts/heavy.sh npm run speed:ready -- --no-build --warm
npm run speed:home -- --report-only
```

The local hosts mirror immutable asset and sound caching. Use `--trace` to list resource completions.
`--transfer-only` fails if any first action never becomes ready or a run exceeds 820 KiB cold or
32 KiB warm. These limits catch a returning Firestore download or a broken cache. The default time
check still enforces 2.5 seconds.

### What still blocks 2.5 seconds

The slowed connection can deliver at most 512 KiB in 2.5 seconds, even before allowing for latency
and CPU work. The release transferred 728–767 KiB cold and 5 KiB on repeat visits. Cutting at least
216–255 KiB per cold visit will take more than deferring samples.

With the timing server's Brotli quality 6, the app entry (218,756 bytes) and sandbox runtime
(273,797 bytes) alone use 481 KiB. This compression setting differs from the homepage check above,
which uses the default Brotli quality. The runtime source map attributes about 18 KiB of uncompressed
code to the PDF writer, 14 KiB to hints and 10 KiB to the randomizer. Even removing all three would
leave most of the gap. Compare a smaller shell for direct practice links with a split of optional SDK
code. Test first-press sound and indirect SDK calls before choosing either approach. For the homepage,
investigate the 142 KiB idle Firestore download while keeping announcements and catalog changes current.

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

**Earlier baseline (11 December, `main` `7b000e8e` plus this branch, one Mac, so read it as a baseline, not as a phone):**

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

## Measurements: 17 December 2026

Same method as 11 December, on `936987e3`. Production builds with hidden source maps, into
`apps/web/dist-e2e-speed` and `apps/sandbox/dist-e2e-speed`, stand-in Firebase config, nothing contacted.
`node scripts/measure-home-js.mjs --report-only` counted Brotli. Source maps attribute minified bytes to
the file that produced them (a column past the end of a line is ignored; about 4% of the homepage entry
and 10% of `run-*.js` had no mapping). December's writeup says KB; both columns here are KiB
(bytes ÷ 1024), which is what `measure-home-js` prints. The commit after this one, `5857c8e6`, only changes the phone
build's dictionaries, so these website and sandbox figures still describe it.

| | 11 December | 17 December |
|---|---:|---:|
| Homepage JavaScript, everything it loads | 358.5 KiB | **372.7 KiB** |
| over the 300 KiB budget | 58.5 KiB | **72.7 KiB** |
| entry chunk, Brotli | 202.4 KiB | **216.0 KiB** |
| entry chunk, raw | 639 KiB | **816.7 KiB** |
| Firestore chunk, loaded when idle | about 142.4 KiB | **142.6 KiB** |
| `run-*.js`, raw | 542.8 KiB | **864.3 KiB** |
| `run-*.js`, Brotli | 136.5 KiB | **226.5 KiB** |
| preloaded `src-*.js`, raw | 131.8 KiB | **138.0 KiB** |
| preloaded `src-*.js`, Brotli | 33.7 KiB | **35.4 KiB** |

The homepage's extra 14 KiB Brotli is the entry. Firestore did not move. Raw entry bytes rose much more
than Brotli, so the new code compresses well. What is in the entry now, raw:

| Part | Raw | Share |
|---|---:|---:|
| App source | 223.1 KiB | 27.3% |
| react-dom | 201.9 KiB | 24.7% |
| zod | 89.1 KiB | 10.9% |
| Template manifests | 75.2 KiB | 9.2% |
| `packages/generator` | 54.3 KiB | 6.6% |
| Protocol, other than `guide.ts` | 40.3 KiB | 4.9% |
| react-router | 38.2 KiB | 4.7% |
| Unmapped | 33.7 KiB | 4.1% |
| Firebase (the small part that is not the idle chunk) | 25.8 KiB | 3.2% |
| `guide.ts` | 17.0 KiB | 2.1% |
| react | 8.0 KiB | 1.0% |

Zod, react-dom, react-router and `guide.ts` are the same size they were on 11 December, within a few
kilobytes. `guide.ts` is also 13.9 KiB raw of the preloaded `src-*.js`. The generator in the entry is the
client and the prompts (`lean-prompt.ts`, `generate.ts`, `openrouter.ts`, and the smaller modules). Zod in
`src-*.js` is 88.8 KiB raw of 138.0, against 90.9 of 131.8 on 11 December. The `zod/mini` estimate (about
15 KB Brotli on the homepage and again on the preload) was not re-run. The raw cost it would cut has not
shrunk.

`run-*.js` is the change that a musician would feel. Tone and the audio-context shim did not grow. The
SDK's own code did.

| Part of `run-*.js` | 11 December | 17 December |
|---|---:|---:|
| SDK, other than `lab-*` elements | 71.7 KiB | **309.2 KiB** |
| `lab-*` elements | 49.5 KiB | **83.0 KiB** |
| Tone | 137.4 KiB | **143.1 KiB** |
| standardized-audio-context | (with automation-events, 102.3 KiB) | **94.6 KiB** |
| automation-events | included above | **5.4 KiB** |
| `@tonaljs` | 73.4 KiB | **105.1 KiB** |
| `ts-fsrs` and `@open-spaced-repetition/srs-kit` | not separated | **25.8 KiB** |
| Unmapped | | **88.2 KiB** |

`abcjs` is still its own chunk (497.3 KiB raw, 121.9 KiB Brotli) and `run.html` does not preload it.
OpenSheetMusicDisplay is 1,439.7 KiB raw (300.0 KiB Brotli), also not preloaded. The largest SDK files
inside `run-*.js` are `pdf.ts` (17.7 KiB), `hints.ts` (14.3), `sound.ts` (12.3), `parts.ts` (12.1),
`sheet.ts` (10.5) and `randomizer.ts` (10.2). Task C3, loading the rare parts only when the tool's source
names them, is where this growth sits. Task C1 (`sideEffects`) is aimed at the generator and `guide.ts`
in the homepage entry, which are not what made `run-*.js` heavier.
