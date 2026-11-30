# Overnight build log (branch `overnight-build`)

Started Nov 30, 2026 from `rewrite` at `fe9f424` ("Turn on the Formspree contact and feedback
forms"). `rewrite` and `main` were not touched; `rewrite` is the rollback point.

## How each step was checked

Every commit on this branch passed `npm run typecheck`, `npm test` (Vitest) and
`npm run test:e2e` (Playwright, Chromium) before it was pushed. Two browser tests fail on
`rewrite` itself in this environment and are not counted as regressions:

- `public.spec.ts` "signed out, you can still pick a rating out of 10…" expects the Firebase web
  config (`apps/web/.env.local`), which isn't in the repository, so the app runs local-only and a
  guest can post.
- `models.spec.ts` "the model comparison shows a run's results…" needs the local API server on
  port 8787, which the Playwright config doesn't start.

## Steps

### 1. Sandbox: links and refresh tags can't leave a tool; publish checks

- `apps/sandbox/src/run.ts`: a capture listener installed before tool code runs cancels clicks on
  links to other documents (user or scripted clicks, also after a tool patches
  `Event.prototype.preventDefault` or `Element.prototype.closest`), with a console warning.
  Same-page `#` links still work. `<meta http-equiv>` and `<base>` are stripped from tool HTML.
- Tried first and dropped: cancelling every navigation with the Navigation API's `navigate`
  event. Browsers switch that API's events off in opaque-origin documents, so it never fires in
  the sandbox. Script navigation (`location.href = …`) still can't be cancelled from inside; the
  host's second-load watchdog stops it, after the request is sent. Documented in
  `docs/sandbox-security.md`.
- New lint rule `navigation`: code that sets the page's address, refresh tags and `<base>`. The AI
  generation loop gets told to remove them, like the other lint rules.
- `packages/protocol/src/publish-check.ts`: `checkPublishable` runs the lint rules plus a
  `credentials` rule (password, email, phone, one-time code or payment fields). Publishing from a
  tool page or a library card refuses a tool that fails, and says why.
- `firestore.rules`: `validPublished` repeats the credentials and navigation checks, so a direct
  Firestore write can't skip them. New `npm run test:rules` runs `tests/rules/` against the
  Firestore emulator (needs Java). **Not deployed**: rules go live only with
  `npx firebase deploy --only firestore:rules`.

### 2. SDK: seeded random and performance matching (phase 13)

- `lab.random.seeded(seed)`: same methods as `lab.random`, same sequence for the same seed
  (mulberry32 on a hashed string or number). `lab.random.makeSeed()` makes a short readable seed.
- `lab.score.performance(expected, played, { window, onTime, latency })`: every expected event
  as on time, early, late or missed, extras, a per-bar summary, and rushing/dragging, spread and
  accuracy. Built on `lab.score.timing`'s matching.
- Both documented in `packages/sdk/REFERENCE.md`, which the AI reads when it builds tools.
  Unit tests in `packages/sdk/src/random.test.ts` and `input/performance.test.ts`; a browser test
  in `tests/e2e/sdk.spec.ts` runs both inside the real sandbox.
- Test fix: `settings.spec.ts` read `lab.clock.bpm` before the tool had loaded and failed about
  half the time; it now waits for `lab`.

### 3. SDK: loops over bars, tempo ramps and practice speed (phase 13)

- `lab.clock.loop({ from, to, repeats, then, ramp })` loops a range of bars. Set before
  `start()`, the music starts at `from` after the count-in (bar numbers stay the piece's own).
  `repeats` passes then stop, or `then: "continue"` to play on; `ramp` steps the tempo each pass
  up or down to a target. `lab.clock.looping` and a `"loop"` event report the pass.
- `lab.clock.speed` (0.25–2) is a practice-speed multiplier on every written tempo, ramps
  included; `lab.clock.bpm` stays the written tempo and `effectiveBpm` is what's heard.
- Tone.js skips the first beat of a loop after it wraps; `every()`/`onBeat()` now fire that beat
  themselves (de-duplicated). The pure parts (`packages/sdk/src/loop.ts`, bar numbering from a
  loop's first bar in `position.ts`) have unit tests; `tests/e2e/sdk.spec.ts` runs the real
  audio clock in Chromium: count-in, three ramped passes and a stop; play-on and restart; speed.
