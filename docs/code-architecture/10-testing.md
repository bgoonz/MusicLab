# 10. Testing

```bash
npm run typecheck     # tsc --noEmit over the whole monorepo
scripts/heavy.sh npx vitest run --maxWorkers=4
scripts/heavy.sh npx playwright test --workers=2
```

First-time e2e setup: `npx playwright install chromium --only-shell`.

Playwright reuses dev servers already running on 5173 (app) and 5174 (sandbox). To run beside another
session's servers, give it spare ports: `E2E_APP_PORT=5273 E2E_SANDBOX_PORT=5274 npx playwright test
--output <your own folder>`. It then starts its own pair, building the sandbox into
`apps/sandbox/dist-e2e-<port>` (ignored by git) so the shared `dist` is left alone. Tests take the
origins from `tests/e2e/origins.ts`, never a hard-coded port.

## On GitHub

`.github/workflows/checks.yml` runs `npm ci`, the typecheck, lint, the unit tests and the Worker tests on every
push and pull request, on Ubuntu with the Node version in `.nvmrc`, from a clone with the whole history (the
Library's template dates come from git, and `template-added.test.ts` fails in a one-commit clone). No browser
tests, and no format check until `npm run format:check` passes (phone app plan W1). Sessions don't push, so a
run follows each push Bryan asks for. The repository is public, so a session can read the latest run without signing in:
`curl -s "https://api.github.com/repos/bgoonz/MusicLab/actions/runs?branch=main&per_page=1"` (its
`conclusion` is `success` or `failure`; the run's page is `html_url`). The emulator tests (`npm run test:rules`,
`npm run test:tool-edit`) skip there, as they do in a plain `npx vitest run`.

Linux tells file names apart by case and runs in UTC. To run the checks that way on the Mac, clone the branch
onto a case-sensitive disk image and run them with `TZ=UTC LANG=C.UTF-8`:

```bash
hdiutil create -size 20g -type SPARSE -fs "Case-sensitive APFS" -volname ci-check <scratch>/ci.sparseimage
hdiutil attach -nobrowse -mountpoint <scratch>/ci-vol <scratch>/ci.sparseimage
git clone --branch <branch> "/Users/bryan/Documents/Music Tool" <scratch>/ci-vol/repo
cd <scratch>/ci-vol/repo && npm ci && export TZ=UTC LANG=C.UTF-8 LC_ALL=C.UTF-8
npm run typecheck && npm run lint && scripts/heavy.sh npx vitest run && (cd apps/worker && npx vitest run)
hdiutil detach <scratch>/ci-vol   # then delete the image
```

## Unit tests (Vitest)

`vitest.config.ts` includes `packages/**/*.test.ts`, `apps/**/*.test.ts` `templates/*.test.ts` and `scripts/*.test.ts`, in the **node** environment — there is no jsdom. Anything needing a DOM is
tested through Playwright instead.

Run the Worker suite separately in `apps/worker` with `../../scripts/heavy.sh npx vitest run`. The table names representative tests.

| Area | Files | What they pin down |
|---|---|---|
| Protocol | `protocol.test.ts`, `settings.test.ts`, `user-settings.test.ts` | Tool file round-trips, manifest validation, setting resolution, settings defaulting |
| SDK (pure) | `position`, `patterns`, `voicings`, `excerpt`, `charts`, `bass`, `tuning`, `activity`, `input/*`, `ui/*-layout`, `ui/staff-input-model` | Bar/beat maths, patterns, voice leading, MusicXML→ABC, pitch and scoring, tuning, activity reports, element layout |
| Generator | `generator`, `lesson`, `planner`, `help` | The retry loop, extraction, digest and planner parsing — all with a **fake `ChatModel`**, never a network call |
| Web services | `tools`, `data`, `move`, `lessons`, `routines`, `drill-timer`, `calendar`, `community`, `analytics`, `auth`, `app-check`, `protected-requests` and more | Versioning, export/import, migration, review selection, the drill timer, App Check on demand and on every guarded request |
| Web features | `excerpts/musicxml`, `lessons/transcript`, `library/seo`, `library/templates`, `help/snapshot`, `app/sign-in-error`, `app/tour`, `hosting-csp` | Parsing, SEO copy, manifests-first templates, the page outline, sign-in wording, tips, the CSP |
| Sandbox | `apps/sandbox/headers.test.ts` | The CSP and the generated Cloudflare `_headers` file |
| Worker | `app`, `store`, `ledger`, `stripe`, `upstream`, `moderation`, `codes`, `feedback` | Free and paid accounting (on `node:sqlite` standing in for D1), payments, issue formatting, rate limits |
| Templates | `templates/templates.test.ts` | The template contract (below) |

Two patterns worth copying:

- **`fake-indexeddb`** lets the IndexedDB repositories be tested in Node exactly as they run in
  the browser.
- **`node:sqlite`** stands in for Cloudflare D1, because `FreeStore` only depends on a tiny
  `D1Database` interface. The concurrency logic is tested for real, without Miniflare.

## The template contract (`templates/templates.test.ts`)

A unit suite plus `templates.spec.ts`, because templates are *three* things at once: the starter
tools users see, the AI's examples, and the SDK's integration tests. The suite asserts for each of
the browser specs:

- the manifest parses, and its `id` matches the file name;
- no lint rule fires (no network, storage, dialogs, `eval`, external resources, `AudioContext`);
- declared `settings` are coherent, and the tool reads `lab.settings` when `preset` is true;
- `lab.result(...)` is reported;
- quizzes that set `"review": true` actually consult `lab.review`.

This is why the AI's examples can never teach a pattern the sandbox would block.

## Browser tests (Playwright)

`playwright.config.ts` launches Chromium with:

```
--autoplay-policy=no-user-gesture-required   so audio can start without a click
--site-per-process                           so sandbox isolation is real in tests
--use-fake-ui-for-media-stream               no permission prompt
--use-fake-device-for-media-stream
--use-file-for-fake-audio-capture=<generated A4 bursts>
```

The config **synthesises a WAV file at startup**: 4 seconds of A4 (440 Hz) in 0.3 s bursts with
0.2 s gaps. A tool listening to the microphone should therefore hear "A4, in tune" and an attack
every half second — which makes the tuner, pitch-match and rhythm-timing tests deterministic.

Two `webServer` entries start the sandbox (built, then served with real headers) and the web app,
reusing already-running dev servers outside CI.

| Spec | Covers |
|---|---|
| `sandbox.spec.ts` | **The security boundary.** Hostile tools attempt fetch (app, external, the sandbox outside `/sounds/`, and a `/sounds/../` escape), XHR, WebSocket, remote images, cookies, localStorage, IndexedDB, reading the parent DOM or URL, top-level navigation, popups, WebRTC and oversized saves. Also checks samples load, self-navigation is caught, infinite loops are killed, errors are reported and storage works. |
| `templates.spec.ts` | Every template loads with no errors or warnings, plus interaction tests for the interesting ones |
| `generate.spec.ts` | The Workshop's generation and repair flows |
| `library.spec.ts`, `today.spec.ts`, `calendar.spec.ts` | Library, routines, calendar and drag-and-drop |
| `lessons.spec.ts`, `excerpts.spec.ts` | Lesson cleanup and MusicXML import |
| `media.spec.ts`, `notation.spec.ts` | Video and media players; staff input, tab, note highway, lanes |
| `guidance.spec.ts`, `help.spec.ts`, `resume.spec.ts` | Page tips and Guides, page help, finding your way back |
| `input.spec.ts`, `timing.spec.ts` | Microphone/MIDI permission handling and timing accuracy |
| `community.spec.ts`, `settings.spec.ts`, `feedback.spec.ts`, `models.spec.ts` | Those features |
| `public.spec.ts`, `about.spec.ts` | Public pages and metadata |
| `mobile.spec.ts` | 390 px layout, including landscape |

`tests/e2e/helpers.ts` provides `toolFile(id, html, extra)` to build a tool file inline,
`runTool(page, source)` to paste and run it in a fresh Workshop, and locators for the status,
console and tool iframe.

Notes from experience:

- Drag tests use real mouse moves; Playwright's `dragTo` sometimes fails to start an HTML drag.
- The community tests set `localStorage["practice-lab:community"] = "device"` so they never touch
  Firestore.
- Without Firebase configured the app runs fully local. In a worktree without `apps/web/.env.local`,
  `models.spec.ts` and the "posting asks you to sign in" test in `public.spec.ts` fail, because they need it.
- Mic timing tests can fail when many run at once; rerun them alone before blaming a change.

## What is deliberately not tested

- Tone.js scheduling accuracy beyond what `timing.spec.ts` measures — that is the library's job.
- Signed-in Firestore paths: the e2e suite runs as a guest, so a signed-in save (the calendar, for
  example) is not covered here.
- Real OpenRouter calls. Generator tests always use a fake `ChatModel`; `npm run bench -- --dry`
  does the same for the benchmark.
