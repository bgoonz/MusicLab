# Faster loading: next steps

[Completed work](../archive/plans/performance-next.md)

Written 5 December 2026. Continues the [mobile performance plan](../archive/plans/mobile-performance-follow-up.md), which owns the
open fallback-font LCP on `/` and loading Firestore on demand. Sizes below are from local builds with a
stand-in Firebase config.

## First visits on 29 December 2026

Both goals are met on the slowed phone profile, where the browser can hand a running tool over: every daily entry can be
played within 2.5 s of a first visit, and the homepage loads less than 300 KiB of JavaScript. Safari is faster than it
was and still over; see [what is left](#what-is-left).

### Before and after

Median milliseconds until the tool's first button works, three visits each, a new browser every time. Both versions were
built and measured one after the other on 29 December (`a13b895e` before, `7d99a767` after), pre-rendered as the live site
is. The Mac was busy (1-minute load 15 for the first runs, 5 to 8 for the rest). Runs of one page agreed within about
150 ms at every load, so the difference is not noise.

| Practice entry | Before, first | After, first | After, as in Safari | Before, repeat | After, repeat |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standard Metronome | 5552 | 1783 | SAFARI1 | 946 | 653 |
| Tuner and Drone, tuner | 5565 | 2002 | SAFARI2 | 994 | 814 |
| Tuner and Drone, drone | 5597 | 2028 | SAFARI3 | 1012 | 795 |
| Chord Play-Along | 5739 | 2257 | SAFARI4 | 1056 | 773 |
| Loop a Passage, online video | 5652 | 2089 | SAFARI5 | 936 | 781 |
| Loop a Passage, my recording | 5597 | 2090 | SAFARI6 | 986 | 1080 |
| Looper Pedal | 5687 | 2022 | SAFARI7 | 920 | 599 |

Downloaded before the tool can be played: 819 to 863 KiB before, 235 to 309 KiB after. The homepage's scripts, idle loads
included: 360.7 KiB before, 212.4 KiB after (its entry 203.7 and 166.1).

"As in Safari" is Chromium without `moveBefore`, not Safari itself. No real phone was measured.

### The designs compared

The plan named two: a smaller app shell for direct links, and optional SDK code split out of the sandbox runtime. Both
were prototyped, and a third came out of the timeline.

| | What a metronome visit downloads | Metronome, first visit |
| --- | --- | ---: |
| Before | app 321 KiB of scripts, runtime about 330 | 5390 |
| Split SDK and smaller shell | app 264, runtime 184 | 4570 |
| Those, with the tool started before the app | 235 in all before it plays | 1780 |

The first two took 230 KiB off and won 0.8 s. The timeline showed why it was not more: everything ran in a row. The page
fetched the app, then thirty small files, then the tool's page, then its runtime. So the third design changes the order.
The pre-rendered page starts the tool itself, the app loads after it, and takes over the running frame. The other two make
that quick: it is the split that brings the runtime under what 2.5 s can carry. How each works:
[the web app](../code-architecture/06-web-app.md#first-paint),
[the SDK](../code-architecture/05-practice-sdk.md#parts-loaded-only-for-the-tools-that-name-them).

The page's own fonts (82 KiB) also wait until the tool can be played, on a first visit only.

### What is left

- **Safari and every iPhone** can't move a running frame yet ([support](https://caniuse.com/mdn-api_element_movebefore)). The
  head start asks the browser, so it begins there by itself when Safari can. Until then the app comes first and the rest
  is bytes: 2.5 s would need about 250 KiB less. zod/mini would give about 30 of them (below). Most of the rest is React,
  the router and the app's shell, which means a separate small app for practice links, weeks of work and a second thing to
  keep right. Not worth it while Safari may solve it.
- **Song Studio has no head start.** It asks as it starts whether the app's note service is there, which only the running
  app knows. An SDK event for that would fix it.
- **Chrome keeps nothing of a tool between visits.** A sandboxed frame has an opaque origin, and Chrome's cache is split by
  origin, so a real repeat visit downloads the runtime again (the "repeat" columns use a test browser without the split
  cache). The branch `claude/performance-startup-cc93f8` has the start of a fix: the page fetches the runtime and hands it
  over. Measure with `--enable-features=SplitCacheByNetworkIsolationKey` first.

### Keeping it

`npm run checks -- release` holds the built site to download limits (`npm run speed:check`, `scripts/speed-budget.mjs`): bytes,
because they are the same on a busy Mac. Times are still measured by hand.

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
- `--safari` starts the page as Safari does. The pages measured are pre-rendered, as visitors get them (since 29 December).

## zod/mini

`zod/mini` has the same checks with a smaller API: two real schemas written both ways came to 22.1 KB (Brotli) with `zod` and
6.4 with `zod/mini`, and gave the same answers ([measured](../archive/plans/performance-next.md#measurements-zod-and-the-sandbox-bundle-nothing-changed)).
Converting all of `packages/protocol` would take about 15 KB off the app and again off the sandbox. About a week, in one pass, with
the protocol tests as the net: every message crossing the frame must stay checked.
