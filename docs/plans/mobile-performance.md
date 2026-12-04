# Practice Lab mobile performance plan

Make the homepage stay visible through startup, and let visitors start a built-in drill without loading the AI and billing services. Start with the public visitor path on `/`, then verify the same changes on `/templates` and `/practice/metronome-with-silent-bars`, the destination in the [exposure plan](exposure-plan.md).

## Mobile baseline

Both runs used Lighthouse 13.6.0, an emulated Moto G Power, a cold load, and simulated Slow 4G. PageSpeed showed no Chrome UX Report field data in either run. The supplied report predates the 10:34 a.m. Eastern deployment of `f7f75a5`. The repeat was captured afterward. [Supplied report](https://pagespeed.web.dev/analysis/https-practicelabmusic-com/829bpx8ezjp1js5l8h73bk?utm_source=search_console&form_factor=mobile&hl=en) · [Repeat report](https://pagespeed.web.dev/analysis/https-practicelabmusic-com/dbqi2m2vwijnvecyjjulgg?form_factor=mobile) · [Deployment metadata](https://practicelabmusic.com/deploy-meta.json)

| Mobile lab metric | Supplied, Dec 3 at 10:22 a.m. | Repeat, Dec 3 at 10:48 a.m. | Proposed release target |
|---|---:|---:|---:|
| Lighthouse performance | 56 | 62 | ≥90 |
| Largest Contentful Paint (LCP) | 10.2 s | 7.3 s | ≤2.5 s |
| Total Blocking Time (TBT) | 430 ms | 490 ms | ≤200 ms |
| Cumulative Layout Shift (CLS) | 0.182 | 0 | ≤0.10 |
| First Contentful Paint (FCP) | 0.9 s | 0.9 s | ≤1.2 s |
| Speed Index | 2.3 s | 4.1 s | Track against the baseline |

Both reports identify the hero description (`p#hero-help`) as the LCP element. Their LCP breakdown tables show 0.91 s and 1.31 s of observed render delay, much shorter than the simulated headline metrics. Record a trace with throttling applied during load to identify when the hero paints, disappears, or repaints. Both runs also show an App Check token-exchange 403. The earlier run logged Firestore timeouts and flagged three web fonts alongside its layout shift. Treat the font shift as an intermittent issue to reproduce. [Lighthouse explanation of the LCP breakdown](https://github.com/GoogleChrome/lighthouse/issues/16947) · [Chrome guidance on LCP](https://web.dev/articles/optimize-lcp)

## First implementation and local results

Sections 1–3 first shipped on 3 December in `46fd41e`. The initial branch,
`claude/mobile-performance-12aa5f`, was measured on local
production builds (`scripts/build-prod.mjs app` with the public Firebase web config), before = `e896684`,
after = the branch. Headless Chromium, Moto G4 profile, fresh signed-out context, no interaction.
Lighthouse on the live site and real phones come after a deploy.

| Local production build | Before | After |
|---|---:|---:|
| Entry JavaScript, brotli (gzip / raw) | 466.5 KiB (566 / 1,913) | **304.5 KiB** (360 / 1,197) |
| Entry CSS, brotli | 18.7 KiB | 8.1 KiB |
| Requests from a cold visit to `/` (8 s, no interaction) | 24 | 10 |
| reCAPTCHA, App Check, Auth iframe, gapi, Auth `getProjectConfig`, OpenRouter models | all 6 | **none** |
| Left after the page has loaded (idle) | | `/free/offer`, `deploy-meta.json`, 2 Firestore listens (announcement, flags) |

With throttling applied in the browser (150 ms RTT, 1.6 Mbps down, 4× CPU; not Lighthouse's
simulated throttling, so compare before with after, not with PageSpeed):

| Throttled, cold, signed out | Before | After |
|---|---:|---:|
| `/`: app first renders | 10.8 s | 7.0 s |
| `/`: hero on screen | 0.3–10.9 s, gone 10.9–11.5 s, back at 11.5 s | from 0.3 s, never gone |
| `/`: LCP (`p#hero-help`) | 11.4 s | 7.0 s |
| `/templates`: LCP | 1.4 s | 0.8 s |
| `/practice/metronome-with-silent-bars`: LCP | 11.4 s | 0.8 s |

**Why the hero vanished:** `getAuth()` sets up the sign-in popup, and on phones and Safari Firebase
loads Google's iframe *before* it reports who's signed in; `ServicesProvider` renders nothing until
then, and `createRoot` had already emptied `#root`. Now Auth uses `initializeAuth()` without the
popup, and `main.tsx` keeps the pre-rendered page until Auth (read from the device) and the landing
page's code are ready.

**Why `/` still has a 7 s LCP:** the pre-rendered hero first paints in the fallback font
(44,304 px²); when React replaces it, the new element paints in Inter (47,088 px²), and Chrome counts
the larger paint as a new LCP. Two ways out, not done here: match the fallback font's metrics to
Inter (section 2's "Match fallback font metrics"; the new paint must be no larger than the first),
or hydrate the snapshot instead of replacing it (tried: it fails on the first mismatch, the Library's
"Your tools" state, and React then re-renders the whole root).

**Budget:** 304.5 KiB is 4.5 KiB over the 300 KiB first-visit budget. Firestore is now 45% of the
entry: `@firebase/firestore` 349 KiB, its regex engine `re2js` 146 KiB (only used by pipeline
queries, which the app doesn't use) and the webchannel 48 KiB, raw. Loading Firestore on demand is
the next step; `services.db` is used directly in about 20 files, so it's its own change.

What changed, by section:

1. App Check starts inside `appCheckHeaders()`: one shared start, one retry of a failed start or
   token, a 15 s cap, and a fresh start on the next request after a failure. Pages that lead to a
   checked request warm it (`useWarmAppCheck`: AI usage line, Plan & billing, the publish form, page
   help). Auth restores from IndexedDB without the iframe; the popup resolver is passed at sign-in and
   reauthentication, and on phones and Safari it's set up at the first tap or key press while signed
   out. The model list loads with a model picker (`useModels`); `/free/offer` with something that
   shows it (`useFreeOffer`), after load on the home page. Google Analytics, the visit counter's
   write, the deploy check and the announcement and flag listeners wait until the page has loaded and
   the browser is idle (`afterStartup`); the visit is still counted from the landing address and
   written on `pagehide` if the visit ends sooner.
2. `main.tsx` renders once Auth is ready and the landing page's code and template are loaded
   (capped at 4 s), so the snapshot is replaced by the same page. Every pre-rendered page's text is
   unchanged.
3. Lazy routes: everything except Library and Templates, preloaded on landing. Template manifests
   come from a `?lab-manifest` import; each template's HTML is its own chunk. The SDK reference,
   templates README and all template HTML for in-browser generation load with the first request
   that uses your own key. Page help, the key dialog and the sign-in card load when opened.

Checks: typecheck; 468 unit tests (20 new: App Check start, retry, timeout and warm-up; every
Worker request that needs App Check sends the header: free and paid AI, checkout, refunds,
publishing, page help, completion codes, the relay; templates; popup browsers). Full Playwright on
5293/5294: 175 passed, 2 skipped, 4 failed; two pass on a rerun (play-along timing under load) and
two fail the same way on `e896684` in a checkout without `apps/web/.env.local` (they need Firebase).
On the production build: direct loads of lazy pages, client navigation, template search, the
practice page and About demo, "Sign in to post", and the sign-in popup opening on desktop and on a
phone profile.

**Only a deploy can prove:** a real App Check token from reCAPTCHA on `practicelabmusic.com`
(localhost isn't an allowed key domain) and the Worker accepting it for free and paid AI, checkout,
publishing, page help, completion codes and the relay; Google sign-in completing, and on iOS Safari
and Android Chrome the popup not being blocked; returning signed-in sessions and reauthentication
before account deletion; Lighthouse and the LCP and TBT on real phones.

## Follow-up for the homepage and Firestore

The homepage description uses the system UI font so the pre-rendered and interactive text have the same
metrics. Firestore loads when a feature needs the database. Account startup waits for the signed-in
repositories, guest catalog and ratings requests load Firestore as needed, and the existing announcement,
feature flag and analytics work waits until the page is on screen. A normal idle visit can still download
the Firestore chunk after the first render.

| Local production build | Before follow-up | After follow-up |
|---|---:|---:|
| Homepage entry JavaScript, Brotli | 308.8 KiB | 174.8 KiB |
| Homepage LCP, one cold throttled comparison | 2.61 s | 0.52 s |

The comparison used a pre-rendered homepage on localhost, synthetic Firebase config, an emulated
Moto G4, 150 ms RTT, 1.6 Mbps down and 4× CPU throttling. The original run recorded a second, larger
paint of the hero description. The revised run recorded the description as LCP on the initial paint.
With web fonts delayed at 360, 390 and 430 px, the hero stayed visible and CLS was zero. With idle work
paused, the homepage made no Firestore SDK request and opening Community loaded it once. A returning
account fixture also loaded Firestore once and made requests under the account's own document path.

The separate Firestore SDK chunk is 142.5 KiB Brotli. The entry is below 300 KiB, and the sum of the
entry and the idle SDK download exceeds the original full first-visit budget. Confirm the live transfer
window, LCP and TBT after deployment, and finish real-device audio and sign-in checks.

## 4 December local cold-visit measurement

A fresh signed-out visit to `/` fetched four first-party JavaScript files through eight seconds after load, including idle callbacks. The homepage needs the practice URL for each template card. The revised entry ships that lookup and loads the full descriptions, examples and related-tool copy with the practice page. The same route table supplies the pre-renderer.

| Requested JavaScript (Brotli bytes) | Parent build (`de93f39`) | Revised build |
|---|---:|---:|
| Entry | 180,795 | 176,247 |
| Firebase Analytics | 6,247 | 6,242 |
| Moderation | 635 | 633 |
| Full Firestore SDK | 145,850 | 145,903 |
| **Total** | **333,527 (325.7 KiB)** | **329,025 (321.3 KiB)** |

The reduction was **4.4 KiB**, leaving **21.3 KiB** above the 300 KiB budget. The flags and announcement listeners and the visit-counter flush independently need Firestore on an idle homepage. Moving only the counter would still load the SDK. These measurements include the optional Analytics module with a measurement ID configured.

To reproduce in a clean checkout with Playwright Chromium available, run from the project root:

```sh
npm ci
VITE_FIREBASE_API_KEY=fake VITE_FIREBASE_PROJECT_ID=demo-test VITE_FIREBASE_APP_ID=fake VITE_FIREBASE_MEASUREMENT_ID=G-TEST VITE_SITE_URL=https://test.invalid npm run build -w @practice-lab/web -- --manifest
node scripts/measure-home-js.mjs
```

The harness serves the production assets from disk at a synthetic HTTPS origin, rejects external requests, and adds Node's default Brotli-compressed size for each distinct requested script. This estimates the hosted body bytes. It excludes HTTP headers, third-party payloads and real Firebase responses. Localhost alone disables production counters and would miss part of the idle path.

Cold Chromium traces of the client-rendered builds at 390 × 844 and 4× CPU slowdown showed the same final text LCP candidates before and after: the homepage hero description, the Templates introduction and a muted paragraph on the silent-bar page. Local request interception prevents interpreting those timings as hosted network results. Lighthouse was unavailable; three-run medians, release-snapshot paint timing, TBT, real-device audio, account restoration/sign-in and hosted first-practice attribution remain open. No deployment or live-account validation was performed.

On the three routes, the client-rendered headings, titles, descriptions, canonical URLs and all main-content links matched the parent build (13, 42 and 7 links respectively). Typecheck passed, as did 610 root tests and 96 Worker tests. The public, Library, templates, mobile, generation and Settings Playwright files passed 107 of 112 on the first run. Two rhythm checks passed on serial retry. The remaining guest review-button label, YouTube fractional start time and rhythm one-take passage-number failures also reproduced on the parent checkout.

## 1. Move account and AI work off the public startup path

- **Initialize App Check when a protected feature needs it.** reCAPTCHA transferred about 704 KiB of JavaScript and used about 1.0–1.4 seconds of CPU in each run. `connectFirebase()` starts it for every visitor today. Make the existing `appCheckHeaders()` path initialize it once on demand, with a shared promise for concurrent callers and a retry path for transient failures. Request or warm the token when someone enters a protected flow and await it before calling the Worker. Keep Worker verification in place. Confirm the Firebase enforcement settings before changing initialization order and verify valid requests on a production-like build, since the lab run got a 403. [Firebase initialization](../../apps/web/src/services/firebase.ts) · [App Check client](../../apps/web/src/services/app-check.ts) · [Project App Check setup](../features/credits.md#decided-1-december-2026)
- **Restore the account without opening the popup iframe.** Use `initializeAuth()` with the existing persistence behavior and pass the popup resolver when signing in or reauthenticating. The repeat measured about 93 KiB for the Firebase Auth iframe script. Keep the sign-in click responsive and check popup behavior on mobile Safari as well as Android Chrome. [Auth service](../../apps/web/src/services/auth.ts) · [Firebase Auth guidance](https://firebase.google.com/docs/auth/web/custom-dependencies#platform-specific_considerations)
- **Start requests where their results are used.** Fetch the model catalog when a model picker first needs it and fetch `/free/offer` when its offer UI opens. On a cold home visit, the original report fetched roughly 84 KiB of OpenRouter model data. Schedule analytics startup and deployment polling after the public content is visible. Check that delayed analytics still captures the landing source for short visits, then trace any remaining Firestore activity back to its caller. [AI provider](../../apps/web/src/app/ai.tsx) · [Product counters](../../apps/web/src/services/analytics.ts) · [Update banner](../../apps/web/src/app/UpdateBanner.tsx)

**Verify** that a fresh signed-out visit to `/` makes zero reCAPTCHA, App Check token exchange, Auth popup iframe, and OpenRouter model-list requests before interaction. On a protected action, check that a valid token is attached and that expected token failures are recoverable. Cover Google sign-in, returning sessions, account reauthentication, cloud sync, free and paid AI, checkout, publishing, completion codes, and the live-lesson relay in suitable test environments.

## 2. Keep the pre-rendered hero visible through startup

The production snapshot includes the homepage hero inside `#root`. The browser entry uses `createRoot()`, and `ServicesProvider` renders nothing until Auth is ready. That sequence can replace the pre-rendered hero with an empty root. Record a cold-load filmstrip with Auth deliberately delayed and inspect the LCP element timeline. If it reproduces, keep the public page mounted and gate only the personal Library and account actions. Reuse the public markup and its styles across the snapshot and live view, and preserve the hero's dimensions while local data and account state resolve. Check 360–430 px widths with fonts disabled and throttled. Match fallback font metrics and reserve space for any late content that moves the hero. Preload a single critical WOFF2 only if the trace shows an improvement. [Snapshot build](../../apps/web/prerender-snapshots.ts) · [React entry](../../apps/web/src/main.tsx) · [Services provider](../../apps/web/src/app/services.tsx) · [Library styles](../../apps/web/src/library/LibraryPage.module.css) · [Chrome guidance on CLS](https://web.dev/articles/optimize-cls)

**Verify** that the headline, description, and navigation stay visible with delayed Auth, that public links are present with JavaScript disabled, and that signed-in users see the correct tools without a flash of the guest Library. Confirm the AI-off preference, dark mode, prompt input, and keyboard focus on reload.

## 3. Ship less JavaScript and CSS on the first visit

The repeat transferred about 459 KiB in the main JavaScript file. Lighthouse estimated about 250 KiB of it went unused during startup. Split the heavy non-home routes first, beginning with Admin, Settings and billing, Workshop, live lessons, and Calendar. Use the production bundle graph to find shared imports that pull those features back into the entry. Separate template metadata used for cards and search from raw HTML and tool parsing, which need to load only for the selected template. Keep common layout styles with the app shell and let route styles follow their chunks. Set an initial budget of **300 KiB transferred for all first-party JavaScript on a cold homepage visit before interaction**, then tighten it against measured builds. Firebase Hosting already gives hashed `/assets/` a one-year immutable cache, and the repeat's 81 KiB cache opportunity came from the third-party Auth iframe. [Routes](../../apps/web/src/app/App.tsx) · [Template loader](../../apps/web/src/library/templates.ts) · [Firebase Hosting config](../../firebase.json)

**Verify** direct links, back navigation, and template search/import on a production build. On the silent-bar metronome, measure when the controls become usable and time from the first tap to audible playback. Check Android Chrome and iOS Safari so deferred loading preserves the first-tap audio gesture.

## Release checks

1. Before editing, capture three cold Lighthouse runs and one browser trace with applied throttling on `/`, `/templates`, and the silent-bar metronome. Record the deployment SHA, medians, LCP candidate, long tasks, layout shifts, and requests before interaction. Reuse the same settings after each change and after deployment. Compare the repeat audit's bundle and TBT with the new build alongside the release targets.
2. On a production build, cover fresh guest, returning guest, and returning signed-in sessions. Run the relevant public, Library, template, mobile, sign-in, generation, and Settings checks. Verify the first practice and its attribution from a tagged link. Preserve the existing canonical URLs, page metadata, and public links.
3. Once Search Console or PageSpeed has sufficient field data, track mobile 75th-percentile LCP ≤2.5 s, INP ≤200 ms, and CLS ≤0.10. Use the trace and repeated lab measurements for release checks while field data accumulates. [PageSpeed field and lab data](https://developers.google.com/speed/docs/insights/v5/about) · [Core Web Vitals thresholds](https://web.dev/articles/vitals)
