# 10. Testing

What each command proves. `npm run checks` (`scripts/checks.mjs`) records a pass against the commit: typecheck, lint, the root unit tests and the Worker tests. `npm run checks -- release` adds the browser specs the changes since the last passing release can reach, or the whole suite when that can't be trusted (`scripts/checks/release-select.mjs`, [rules](../rules.md#deploying)); `npm run land` runs it once, on the commit that goes to main and live. `npm run check` is typecheck, lint, the root Vitest run and the default Playwright project. It has no separate Worker run, but the root run includes the Worker's tests.

```bash
pnpm run typecheck
scripts/heavy.sh pnpm exec vitest run --maxWorkers=4
scripts/heavy.sh pnpm exec playwright test   # workers sized to the Mac (scripts/checks/browser/e2e-workers.mjs); PW_WORKERS=n to pin
```

First-time browser setup: `pnpm exec playwright install chromium --only-shell`.

`npm run test:e2e` starts its own servers on two free ports. Playwright run directly uses 5173 (app) and 5174 (sandbox) and refuses to start if they are taken; it never reuses a running dev server. Beside another session, give it spare ports: `E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 pnpm exec playwright test --output <your own folder>`. It then builds the sandbox into `apps/sandbox/dist-e2e-<port>` (gitignored) and leaves the shared `dist` alone. Origins come from `tests/e2e/origins.ts`.

## On GitHub

`.github/workflows/checks.yml` installs pnpm (the `packageManager` version), runs `pnpm install --frozen-lockfile`, the typecheck, lint, the unit tests and the Worker tests on every push and pull request, on Ubuntu, with the Node version in `.nvmrc`, from a full clone (`fetch-depth: 0`).

The Library's "newest template" dates come from git history (`apps/web/template-added-plugin.ts`). A one-commit clone makes every template look added at the same moment, which is why the workflow fetches the full history. The unit test feeds that parser a fake log, so it does not need the history itself.

The workflow does not run browser tests; `branch-browser.yml` runs [the ones a pushed branch reaches](../proposals/operations/branch-tests-on-github.md), and decides nothing about a release. It does not run the format check until `npm run format:check` is clean. It does not run the emulator tests (`npm run test:rules`, `npm run test:tool-edit`). Those skip in a plain `npx vitest run` too.

The repository is public, so a run can be read without signing in:

```bash
curl -s "https://api.github.com/repos/bgoonz/MusicLab/actions/runs?branch=main&per_page=1"
```

`conclusion` is `success` or `failure`. The run's page is `html_url`.

Linux treats file names as case-sensitive and runs in UTC. To do that on this Mac, clone onto a case-sensitive disk image and set the timezone:

```bash
hdiutil create -size 20g -type SPARSE -fs "Case-sensitive APFS" -volname ci-check <scratch>/ci.sparseimage
hdiutil attach -nobrowse -mountpoint <scratch>/ci-vol <scratch>/ci.sparseimage
git clone --branch <branch> "/Users/bryan/Developer/Music Tool" <scratch>/ci-vol/repo
cd <scratch>/ci-vol/repo && pnpm install --frozen-lockfile && export TZ=UTC LANG=C.UTF-8 LC_ALL=C.UTF-8
pnpm run typecheck && pnpm run lint && scripts/heavy.sh pnpm exec vitest run && (cd apps/worker && pnpm exec vitest run)
hdiutil detach <scratch>/ci-vol
```

pnpm runs only the install scripts `allowBuilds` in `pnpm-workspace.yaml` allows (esbuild, workerd, re2); a new package that needs one stops the install with `ERR_PNPM_IGNORED_BUILDS` until it is listed there.

## Unit tests (Vitest)

`vitest.config.ts` includes `packages/**/*.test.ts`, `apps/**/*.test.ts`, `templates/*.test.ts`, `scripts/**/*.test.ts` and `tests/bench/*.test.ts`, in the **node** environment. There is no jsdom. Anything that needs a DOM is a Playwright test.

The Worker suite is a second Vitest project: `cd apps/worker && pnpm exec vitest run`. `npm run checks` runs it. The root config's `apps/**` pattern picks up the same Worker tests, so they run in both.

| Area | What it pins down |
|---|---|
| Protocol | Tool-file round-trip, manifest, settings, user settings defaulting |
| SDK, pure modules | Bar and beat maths, patterns, voicings, charts, tuning, scoring, element layout |
| Generator | The retry loop, extraction, lesson digest, planner and help, always with a fake `ChatModel` |
| Web services | Both repository implementations, export and import, guest → account move, the drill timer, App Check on the routes that require it |
| Sandbox headers | `apps/sandbox/headers.test.ts`: CSP, `frame-ancestors`, the offline header map |
| Worker | Accounting, the ledger, Stripe signatures, moderation, completion codes, handoff, on an in-memory D1 (`node:sqlite`) |
| Templates | The contract below |
| i18n | Every `t()` / `msg()` string has a catalog entry, and the catalogs have no extras (`i18n/catalogs.test.ts`) |
| Hosting CSP | `firebase.json` matches `deploy.json` |

Two patterns worth copying:

- **`fake-indexeddb`** runs the IndexedDB repositories in Node the same way they run in the browser.
- **`node:sqlite`** stands in for D1. `FreeStore` and the ledger depend on a small database interface, so the conditional updates are tested for real, without Miniflare.

## The template contract (`templates/templates.test.ts`)

Templates are three things at once: the tools people open, the AI's examples, and the SDK's integration tests. For each HTML file the suite checks:

- the manifest parses, and `id` matches the filename;
- `lintToolHtml` is clean (no network, storage, dialogs, `eval`, external resources, or a new `AudioContext`);
- declared settings are coherent, and a presettable tool reads `lab.settings`;
- the tool reports `lab.result`;
- a tool with `"review": true` actually consults `lab.review`.

`usability.spec.ts` then loads every template in a browser and fails on any error or warning from the tool. A pattern that passes the unit contract and throws at runtime still fails there.

## Browser tests (Playwright)

| Config | Folder | What it is |
|---|---|---|
| `playwright.config.ts` | `tests/e2e` | Chromium against the local app and sandbox. Fake microphone. Blocks live Firestore DNS |
| `playwright.app.config.ts` | `tests/app` | The native web bundle in WebKit at iPhone size, with a fake Capacitor bridge |
| `playwright.live.config.ts` | `tests/live` | Live lessons, a teacher's links and recaps, and account data against the Auth and Firestore emulators |
| `playwright.acceptance.config.ts` | `tests/acceptance` | The acceptance corpus |
| `playwright.funnel.config.ts` | `tests/funnel` | The signup and pricing funnel, with a mock Worker |
| `playwright.layout-shift.config.ts` | `tests/e2e` layout-shift specs | Shift measured against a prerendered, hosting-shaped site |

The default config launches Chromium with autoplay allowed, site-per-process (so sandbox isolation is real), and a fake microphone. At startup it synthesises a WAV of A4 in short bursts. A tuner or a pitch-match test can expect "A4, in tune" and an attack on a steady cadence.

The e2e folder is large. The specs that define a boundary, as opposed to one template's behavior:

| Spec | Covers |
|---|---|
| `sandbox.spec.ts` | Hostile tools: fetch, storage, parent DOM, navigation, popups, WebRTC, oversized saves, and the watchdog |
| `usability.spec.ts` | Every template loads cleanly at 1280x800 and 375x812: no errors or warnings, one bright button, Start on the first screen, nothing moves on Start |
| `phone-fit.spec.ts` | The phone sweep: every template fits one iPhone screen in WebKit, with no sideways scrolling at 393 or 360 px, and keeps every desktop control |
| `generate.spec.ts` | The Workshop's generate and repair flows |
| `sign-in-handoff.spec.ts` | The app → website code |
| `community.spec.ts` | Publishing and ratings. Sets `practice-lab:community` to `device` so it never touches live Firestore |
| `free-play.spec.ts`, `calendar.spec.ts`, `lessons.spec.ts` | Practice time, the planner's page, lessons |
| `looper.spec.ts` and the other `looper-*.spec.ts` | The looper's record, overdub, seam and background behavior |
| `iphone.spec.ts`, `mobile.spec.ts` | App pages on small phones (375 and 360 px), the phone header, sheets |
| `<tool>.spec.ts` (`chord-play-along`, `gap-click-ramp`, `interval-ear`, …) | One tool's own behavior; a tool's tests go in the spec named for it |

`tests/e2e/helpers.ts` builds a tool file inline (`toolFile`), runs it in a fresh Workshop (`runTool`), and finds the tool iframe.

Notes from the suite:

- Drag tests use real mouse moves. Playwright's `dragTo` sometimes does not start an HTML drag.
- Without `apps/web/.env.local`, specs that need Firebase (`models.spec.ts`, and the signed-in branch of `public.spec.ts`) fail. The rest of the suite runs as a guest.
- A microphone stop immediately after a start can be lost when tests share a browser. The [app gotcha](../gotchas/app-sdk-tools.md) describes it. Rerun the spec alone before blaming a change.
- `npm run golden-path` hits the live site. It is not part of `npm test`.

## Adding a test: which kind, and where

The suite grew to 160 browser specs, mostly one per work round, and a full run takes over half an hour on a
busy Mac. A flaky test costs more than its own minutes, because the release can skip the full run only
after a recent full pass. Before you add a test ([the 20 December trim](../archive/plans/code/test-trim.md) has the
reasoning):

- **Logic goes in a unit test:** scoring, formatting, parsing, address mappings, defaults. Use a browser spec
  only for what needs a browser: the tool frame's boundary, sound and microphone wiring, saving and reloading,
  navigation, a whole journey.
- **Add to the spec that owns the feature,** named for the feature. Grep `tests/e2e` for the template or page
  first. If a test already opens that page, add your assertions to it, since each page load costs seconds. Don't
  start a file named after a work round (`merge-*`, `u1-*`, `ux-batch-*`).
- **Fit checks belong in the sweeps.** `phone-fit` (height and width, 393 and 360 px) and `usability` (first screen, console) already open every template, and `iphone` every app page, so a
  per-tool "fits a phone" or "first screen shows Start" test repeats them.
- **Don't assert exact wording, CSS values or element counts** unless that is the feature (an accessible name,
  a price). Those tests fail on every copy edit and catch no bugs.
- **Don't use fixed waits:** `page.clock` for the page's timers, `expect.poll` or a web-first assertion for state.
  A browser test that passes when nothing happens ("nothing was saved") proves little. Put it in a unit test.
- **Keep heavy unit loops under 5 seconds.** Work each item out once, not once per pair, and sample the hard
  cases rather than every case. Above that, give the test its own timeout, as its siblings have.

## Listening benches

`tests/bench/` holds the tuner, tap and chord benches. `npm run listen:tuner`, `listen:tap` and `listen:clock` are the long ones. They are not part of `npm test`. What they measure is in [listening bench](../features/tools/listening-bench.md). The short runs inside the suites only show that a bench still works: the clock bench runs one condition per tool and the latency bench two outputs. Don't add cases there; add them to the full runs.

## What is deliberately not tested here

- Tone.js's sample-accurate scheduling, beyond what `timing.spec.ts` and the listening benches measure.
- Signed-in Firestore from Playwright. The default e2e project runs as a guest. Rules are tested against the emulator (`npm run test:rules`).
- Real OpenRouter calls. Generator tests use a fake `ChatModel`. `npm run bench` is the opt-in that spends a key.
