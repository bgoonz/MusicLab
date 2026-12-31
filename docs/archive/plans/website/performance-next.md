# Faster loading: next steps

[Remaining work](../../../plans/code/performance-next.md)

Items 1–4 shipped in `4cd2d3f`.

## 1. Small card pictures on the templates list

- **What:** serve a small copy of each `apps/web/public/social/*.jpg` to the templates list.
- **Why:** 47 pictures, 9.8 MB, about 200 KiB each at 1200×630. `TemplatesPage.tsx` shows them as cards
  roughly 300 px wide, and 84×56 in the compact view. They load lazily, but scrolling the page still fetches
  megabytes on a phone. This is likely the largest saving available.
- **Files:** `scripts/social-images.ts` or a new script, `apps/web/public/social/thumbs/`,
  `library/practice-routes.ts` (`templateImageSrc`), `library/TemplatesPage.tsx`.
- **Steps:** make 640 px WebP copies; point `templateImageSrc` at them; leave `og:image` and the practice page
  on the full jpg; add a test that every page has both files (extend `practice-art.test.ts`).
- **Risk:** low. Needs an image tool as a dev dependency, or a documented manual step; a new picture without
  a thumbnail must fail the test, not ship blank.
- **Verify:** templates page at 375 px and desktop in light and dark; network panel total; `public.spec.ts`,
  `templates.spec.ts`.
- **Size:** half a day.

## 2. Cache the pictures

- **What:** give `/social/**` the same cache rule as the PNG icons in `firebase.json`.
- **Why:** the long-cache rule covers `png|ico|svg|webmanifest` only, so every jpg is `no-cache` and is
  revalidated on each view.
- **Files:** `firebase.json`.
- **Risk:** a repainted picture can stay old for up to a day (then served stale for up to a week while it
  refreshes). That is a choice for the owner, which is why it was not made in this pass.
- **Verify:** after a deploy, `curl -sI` one picture and read `cache-control`.
- **Size:** minutes.

## 3. Load tool-frame features when a tool asks for them

- **What:** import the looper, takes and the media and video panels only for tools that declare the matching
  permission.
- **Why:** the `ToolFrame` chunk is about 88 KB raw; `looper.ts` is 24 KB of it, `MediaPanel` 11 KB and
  `takes.ts` 9 KB. Most tools, including a plain metronome, use none of them.
- **Files:** `sandbox/ToolFrame.tsx`, `sandbox/controller.ts`, `sandbox/looper.ts`, `sandbox/takes.ts`.
- **Risk:** medium. Browsers allow the microphone and audio only soon after a click, so the module must be
  loaded when the frame starts (from the manifest), never inside the click. The permission checks in
  `controller.ts` must not move.
- **Steps:** add a loader keyed on manifest permissions; create hosts once loaded; keep requests that arrive
  early queued, not refused.
- **Verify:** `looper.spec.ts`, `takes.spec.ts`, `media.spec.ts`, `sandbox.spec.ts`; Safari on a real iPhone.
- **Size:** one to two days.

## 4. Account code on demand, together with Firestore

- **What:** plan Firebase Auth's loading with the Firestore step in the mobile plan.
- **Why:** in the entry chunk, `@firebase/auth` is about 79 KB raw, plus about 25 KB of `@firebase/app` and
  `util`, for visitors who never sign in. React (about 207 KB) and zod (about 91 KB) are the other large parts.
- **Files:** `services/firebase.ts`, `services/auth.ts`, `app/services.tsx`, `main.tsx`.
- **Risk:** high. `main.tsx` waits for Auth before replacing the pre-rendered page, and sign-in on phones has
  broken before (see the mobile plan). A returning signed-in person must not flash the guest view.
- **Steps:** measure first. A possible shape: keep a "was signed in" flag on the device, and import Auth
  before first render only when it is set.
- **Verify:** guest and signed-in cold loads; Google sign-in on a real iPhone and Android phone.
- **Size:** several days. Do it after Firestore is deferred.

## Results (branch `claude/perf-next-54434d`, 5 December 2026)

Baseline on this branch's start (`2678b9f`): homepage JavaScript **327.0 KiB Brotli** (entry 188.3 KiB,
Firestore 145.9 KiB, moderation 0.6 KiB).

### 1. Small card pictures: done

- `npm run card-thumbs` (`scripts/card-thumbs.ts`) draws a 640×336 WebP of every `public/social/*.jpg` into
  `public/social/thumbs/` with Playwright's Chromium (no new dependency); it redraws only missing or older ones.
- The templates list uses `cardImageSrc` (`library/card-art.ts`), which maps the page's jpg to its thumbnail.
  `practice-routes.ts`, the practice page, `og:image` and the Templates header picture keep the full jpg.
- `practice-art.test.ts` fails when any jpg (or any practice page's picture) has no thumbnail.
- All 47 pictures: **9,537 KiB → 1,295 KiB** (about 28 KiB each instead of about 200). Scrolling the whole
  templates list in the browser pane fetched 35 thumbnails plus the header jpg, 1,180 KiB in all.
- Checked: templates list at 375 px and desktop, light and dark, no broken pictures, no sideways scroll;
  `templates.spec.ts` and `public.spec.ts` pass apart from `public.spec.ts:28` (signed-out review button),
  which fails the same way on `2678b9f`. Homepage JavaScript is unchanged (no code on `/`).

### 2. Cache the pictures: done on the branch, the owner decides at deploy

- `firebase.json` gives `/social/**` (the jpgs and the thumbnails) the icons' rule:
  `public, max-age=86400, stale-while-revalidate=604800`. Everything else under `**` stays `no-cache`.
- The trade-off from above stands: a repainted picture can show the old one for up to a day, then be served
  stale for up to a week while it refreshes. To keep `no-cache`, drop this commit before deploying.
- Not checked live (nothing deployed). After a deploy: `curl -sI https://practicelabmusic.com/social/home.jpg`
  and `…/social/thumbs/home.webp` should both read that `cache-control`.

### 3. Tool-frame features on demand: done

- `sandbox/record-kit.ts` gathers the take recorder, the looper, their panels and the take store. `ToolFrame`
  imports it only when the manifest has `record`, as the frame starts, and creates the hosts once it loads.
  The controller gets small stand-ins whose `handle` waits for that load, so a `lab.takes` or `lab.looper`
  request that arrives early is queued, not refused. The press check (`activated`) is still read in
  `controller.ts` at the moment the request arrives; `controller.ts`, `looper.ts` and `takes.ts` are unchanged.
- `MediaPanel` and `VideoPanel` stay static. They were `React.lazy` at first, which saved about 3.8 KB Brotli
  more, but mounting them late meant a tool could drive its player before the panel existed. `media.spec.ts`
  then failed on the release branch, so they went back to static imports (`ToolFrame` renders them exactly as
  on `main`).
- Sizes (raw / Brotli): `ToolFrame` chunk **89,881 / 25,427 → 44,329 / 13,604 bytes**. A record tool also loads
  `record-kit` (46,621 / 13,810). A plain metronome now loads about 11.8 KB Brotli less. The homepage is
  unchanged (`ToolFrame` isn't on `/`).
- `media.spec.ts` is timing-sensitive under machine load: at a load average of about 50, `main` failed it in
  3 of 5 runs and this branch in 2 of 5, with different tests each time. At normal load both pass.
- Checked: `looper.spec.ts`, `takes.spec.ts`, `media.spec.ts`, `sandbox.spec.ts` (26 passed). Not checked:
  Safari on a real iPhone (record gate, first take straight after opening a tool on a slow connection).

### 4. Account code on demand: done, needs real phones before release

- Firebase Auth moved to its own chunk (`services/firebase-auth.ts`: `initializeAuth`, Google sign-in, the
  popup set-up). `services/auth.ts` keeps the types, the guest, and a new `DeferredAuthService`;
  `connectFirebase` returns `loadAuth()` instead of an Auth instance. `@firebase/app` stays in the entry
  (App Check and Google Analytics need it).
- When Auth loads: a device flag `practice-lab:signed-in` ("1" or "0") is written whenever Auth reports who is
  signed in. With "1", or on a returning device from before the flag (it has a guest id), Auth loads at once
  and `main.tsx` still waits for it before replacing the pre-rendered page. A device that never opened the app
  (no guest id) can't be signed in, so it is marked "0". With "0" the visitor is the guest at once and Auth
  loads at the first tap or key press (then sets up the popup on phones and Safari, as before), or when
  something needs it: sign in, sign out, delete account, an ID token, the emulator test sign-in.
- Firestore is unchanged and still loads at idle on the live site (visit counter). Signed-in account storage
  only loads once Auth reports a signed-in user, so Auth is always registered first for those requests.
- Sizes (Brotli): entry **188.3 → 169.4 KiB**; `firebase-auth` 20.8 KiB on demand. Homepage JavaScript for a
  new or signed-out visitor **327.0 → 308.5 KiB** (8.5 KiB over budget; Firestore is 145.8 KiB of it).
- Checked against a dev server with stand-in Firebase settings and a stored user (no network): a new device
  and a signed-out device load no Auth until the first tap; a signed-in device and a pre-flag signed-in device
  show the account from the first render (the guest view never appeared); a sign-in from another tab while
  flagged "0" shows the guest, then the account after the first tap. Unit tests cover the flag and the
  deferred service. The emulator live-lesson suite needs Java, which this Mac doesn't have, so it was not run.
- **Before release, on real devices:** Google sign-in on an iPhone (Safari) and an Android phone, both as the
  very first tap on a fresh visit (Auth and the popup now load from that tap) and after browsing; a returning
  signed-in cold load; checkout with App Check; free and paid AI; publishing; live lessons.

### Checks on the whole branch

Typecheck; 780 unit tests; 126 Worker tests; full Playwright on ports 5403/5404: 232 passed, 3 skipped,
4 failed. All four fail the same way alone and on the starting commit `2678b9f`, so they predate this branch:
`public.spec.ts:28` (signed-out review button), `calendar.spec.ts:102` and `:172` (planner, tray drag), and
`models.spec.ts:34` (model comparison select times out).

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

## Baseline, 11 December 2026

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
