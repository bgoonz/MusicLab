> Finished 16 December 2026. Moved from `docs/plans/`. Merged at `1f2b7378`. Every swept page is under 0.1 in Chromium. Not a task list.

# Layout shift under 0.1 (package E1)

Professionalization pass 3, package E1 ([report](../../../plans/product/professionalization-pass-3.md#speed)): pages visibly jumped while
they loaded. Merged at `1f2b7378` (app only: no sandbox, Worker, rules or message changes).

**Done means:** Chromium cumulative layout shift (CLS) under 0.1 on the 22 pages the live-site sweep measured, a test
that fails above it, and no change to how phones (320 and 390 px) or the iPhone app look.

## How it is measured

- `tests/e2e/layout-shift.spec.ts`: each page in headless, muted Chromium at 1440 × 900, signed out. A
  `PerformanceObserver` records `layout-shift` entries from the first paint; the score is Chromium's CLS (the
  largest burst of shifts less than 1 s apart, at most 5 s long), read 3 s after `load`. Shifts inside the tool's
  own frame are the tool's and don't count; the frame changing size does.
- The community runs from this device (as in `community.spec.ts`) with six seeded tools. Its reads are held back
  800 ms, like Firestore on the live site; the Worker's price offer answers after 600 ms.
- **It runs two ways.** In the ordinary e2e suite (`npx playwright test`) against the dev server. And with
  `npm run test:layout-shift` (through `scripts/heavy.sh`) against the site as visitors get it: built,
  pre-rendered and served like the hosting (`scripts/layout-shift-site.mjs`, `playwright.layout-shift.config.ts`,
  ports 5491/5492). **Only the second sees the pre-rendered pages**, which caused most of the live jumps; the dev
  server never showed them (Pricing measured 0.0002 there against 0.43 live).
- `LAYOUT_SHIFT_REPORT=1` prints each page's number and what moved.
- **WebKit isn't measured.** It has no `layout-shift` entries: the sweep's WebKit "0" everywhere meant "not
  measured", not "no shift". Don't rely on a WebKit number. Firefox has none either.
- The sweep's tuning-drone page became a mode of the tuner in template reduction round 3; its slot is
  `/practice/metronome-with-silent-bars`.

## Before and after

Before: the live site on 15 December (`d53e42c4`), measured the same way with analytics blocked, which matches the
sweep's 12 December numbers. After: this branch on the built-site run, then on the dev server (the guard's
ordinary run). Limit 0.1.

| Page                                   | Live before | Built site, after | Dev server, after |
| -------------------------------------- | ----------: | ----------------: | ----------------: |
| /                                      |      0.0207 |            0.0195 |            0.0199 |
| /templates                             |      0.0000 |            0.0000 |            0.0002 |
| /community                             |  **0.8022** |            0.0007 |            0.0007 |
| /community/(a tool)                    |  **0.1892** |            0.0654 |            0.0653 |
| /tools                                 |      0.0002 |            0.0005 |            0.0003 |
| /new                                   |      0.0039 |            0.0077 |            0.0078 |
| /settings                              |      0.0027 |            0.0000 |            0.0026 |
| /settings#billing                      |      0.0001 |            0.0001 |            0.0000 |
| /pricing                               |  **0.4646** |            0.0043 |            0.0002 |
| /about                                 |      0.0377 |            0.0001 |            0.0280 |
| /guides                                |  **0.3643** |            0.0042 |            0.0042 |
| /guides/build-a-tool                   |      0.0058 |            0.0058 |            0.0058 |
| /feedback                              |      0.0002 |            0.0002 |            0.0000 |
| /privacy                               |      0.0014 |            0.0014 |            0.0014 |
| /this-page-does-not-exist              |      0.0002 |            0.0004 |            0.0004 |
| /practice/online-metronome             |  **0.2723** |            0.0017 |            0.0022 |
| /practice/chromatic-tuner              |  **0.4031** |            0.0000 |            0.0000 |
| /practice/metronome-with-silent-bars   |  **0.2627** |            0.0000 |            0.0000 |
| /practice/chord-progression-play-along |  **0.2702** |            0.0000 |            0.0000 |
| /practice/online-looper-pedal          |  **0.2560** |            0.0000 |            0.0000 |
| /practice/guitar-tab-riff-trainer      |  **0.6170** |            0.0001 |            0.0001 |
| /practice/loop-tiktok-instagram-video  |  **0.3219** |            0.0000 |            0.0000 |

The live community list and community tool are real ones; the tests use seeded ones on the device. Numbers vary a
little between runs (the home page between 0.019 and 0.025).

## What caused it, and the fixes

1. **Pre-rendered pages lacked their own CSS (most of it).** Each page's styles come with its lazily loaded code, so
   the pre-rendered HTML was drawn with the shared stylesheet only. The app loads the page's code (and its CSS)
   before it draws, and the CSS arriving rearranged the page: a tool box 99 px tall became 600 px and pushed the
   text below off screen; Pricing's plans and Guides' steps jumped into place. **Fix:** `prerender-snapshots.ts`
   records the stylesheets each page loaded and `fillShell` links them in its head (`pageStyles` in
   `prerender.ts`). Vite finds them already there and doesn't add them twice.
2. **Late fonts.** On the home page the text moved when the fonts swapped in (0.025 → 0.057 on some loads). **Fix:**
   pre-rendered pages preload the font files they use (`fontPreloads`), so they usually arrive with the CSS.
3. **The tool frame changing height.** A tool reports a short height for a frame while it builds its page, then its
   real one, so the text under the frame came into view and went again. **Fix** (`sandbox/ToolFrame.tsx`): the frame
   grows at once but shrinks only once the tool's reports hold for 400 ms; and it remembers each tool's last
   height at that width (`sandbox/frame-height.ts`, this device only), so a second visit opens at the right size.
   First visits keep the default height, which ends at the bottom of the screen, so a taller tool doesn't move
   anything in view.
4. **Pages that read something before starting the tool** (a tool's saved passage, as on Tab Riff Trainer, or a
   score still moving into the account after signing in) showed a one-line "Loading the tool…", then the frame. **Fix:** `ToolFrameWaiting`, the frame's own
   starting look (its bar and placeholder at the frame's height), in its place.
5. **Community drew a one-line "Loading…", then the whole list.** **Fix:** six card sketches the size of real cards
   while the list loads (`SketchCards` in `ui/Sketch.tsx`, styles `.ui-sketch-line` in `global.css`). It keeps the
   words "Loading…" in a status line, which the pre-render waits for.

## Left, and for other packages

- **Community tool page (0.065).** Most of what's left is its empty `<main>` while the tool is read, and the footer
  moving when the page fills in. That page's loading state, time limit and Retry are package A1 (finding C5); this
  branch only swapped its "Loading the tool…" line for `ToolFrameWaiting`.
- **Community scores arrive after the list.** A rated card's corner grows by about 18 px when its score arrives.
  Reserving that room on every card left a visible gap on phones, where most tools are unrated, so it was left out;
  the tests had no ratings to show it.
- **B1** (one loading/failed/retry pattern) can reuse `SketchCards` and `ToolFrameWaiting`; both are plain and
  hidden from screen readers, with a status line beside them.
- **Phones.** Not measurable in WebKit. Screenshots at 320 and 390 px of the metronome and Tab Riff pages match the
  live site; the Community sketch fills the same space as the cards.
