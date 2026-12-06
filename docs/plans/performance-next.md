# Faster loading: next steps

**Status, 6 December 2026: in progress.** Items 1–4 are done and live (released in `4cd2d3f`). Item 5 (`zod/mini`, Tone's share of the sandbox bundle) was measured only and is still open.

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

## 5. Measure before changing: zod, and the sandbox bundle

- **zod** (`packages/protocol`, about 91 KB raw in the entry): `zod/mini` is smaller but changes the schema
  API in every protocol file. Prototype two schemas and measure before deciding. Every message crossing the
  iframe must stay validated. Size: a day to measure, about a week to convert.
- **Sandbox runtime:** `run-*.js` is about 543 KB (160 KB gzip) before a tool starts; `abcjs` (509 KB) already
  loads separately. A source-map report of `run-*.js` should come first: see what Tone and the `lab-*` elements
  cost, and whether elements can register lazily without changing what a tool can call synchronously.
  `lab-standalone.js` (1.18 MB) is fetched only on export and can stay.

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

### 5. Measurements: zod and the sandbox bundle (nothing changed)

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

| Part | Raw | Share |
| --- | ---: | ---: |
| Tone | 137.4 KB | 25.3% |
| standardized-audio-context (Tone's) and automation-events | 102.3 KB | 18.8% |
| `@tonaljs/*` (voicing, chord, key, chart, scale…) | 73.4 KB | 13.5% |
| `packages/sdk` own code | 121.2 KB | 22.3% |
| of which `ui/elements` (`lab-*`) | 49.5 KB | 9.1% |

Largest elements: `staff-input` 8.5 KB, `score` 6.6, `lanes` 5.3, `tuner` 4.1, `keyboard` 4.0,
`note-highway` 3.8. Reading: Tone and its audio-context shim are nearly half the runtime, but `lab.sound` and
`lab.clock` are called synchronously by tools, so deferring them would change the SDK's contract. Registering
`lab-*` elements lazily saves at most about 50 KB raw and risks a tool reading an element's properties before
it upgrades; not worth it alone. The cheapest real saving for the sandbox is the zod conversion above (about
68 KB raw from `src-*.js`). `lab-standalone.js` stays as it is.

### Checks on the whole branch

Typecheck; 780 unit tests; 126 Worker tests; full Playwright on ports 5403/5404: 232 passed, 3 skipped,
4 failed. All four fail the same way alone and on the starting commit `2678b9f`, so they predate this branch:
`public.spec.ts:28` (signed-out review button), `calendar.spec.ts:102` and `:172` (planner, tray drag), and
`models.spec.ts:34` (model comparison select times out).
