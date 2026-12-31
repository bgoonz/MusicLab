# Faster loading: next steps

[Completed work](../../archive/plans/website/performance-next.md)

Written 5 December 2026. Continues the [mobile performance plan](../../archive/plans/website/mobile-performance-follow-up.md), which owns the
open fallback-font LCP on `/` and loading Firestore on demand. Sizes below are from local builds with a
stand-in Firebase config.

## First visits on 29 December 2026

Both goals are met on the slowed phone profile, where the browser can hand a running tool over: every daily entry can be
played within 2.5 s of a first visit, and the homepage loads less than 300 KiB of JavaScript. Safari is faster than it
was and still over; see [what is left](#what-is-left).

### Before and after

Median milliseconds until the tool's first button works, three visits each, a new browser every time. Both versions, `main` at
`6304cf85` and this work with it merged in (`e4385d28`), were built and pre-rendered as the live site is, then opened in turn on
the evening of 29 December on a quiet Mac (1-minute load 3 to 5). The three visits to a page agreed within about 100 ms on a first
visit; Tuner's repeat visits were 822, 830 and 618.

| Practice entry               | Before, first | After, first | After, as in Safari | Before, repeat | After, repeat |
| ---------------------------- | ------------: | -----------: | ------------------: | -------------: | ------------: |
| Standard Metronome           |          5503 |         1771 |                3665 |            795 |           580 |
| Tuner and Drone, tuner       |          5556 |         1995 |                3908 |            822 |           822 |
| Tuner and Drone, drone       |          5557 |         1994 |                3911 |            830 |           621 |
| Chord Play-Along             |          5624 |         2309 |                4232 |            860 |           662 |
| Loop a Passage, online video |          5591 |         2064 |                4125 |            829 |           862 |
| Loop a Passage, my recording |          5575 |         2062 |                4140 |            819 |           848 |
| Looper Pedal                 |          5634 |         1988 |                4061 |            797 |           569 |

Downloaded before the tool can be played: 825 to 869 KiB before, 238 to 322 KiB after (522 to 606 as in Safari). The homepage's
scripts, idle loads included: 360.7 KiB before, 222.8 KiB after (212.5 before the gear and My files came in with `main`).

These were served over HTTP/1.1, before the last change to the SDK's files (below). The live site answers over HTTP/2, so two
starts were timed again that way later the same evening, with main `3a3f8cd9` merged in. First visits:

| Over HTTP/2                                   | Before | Split files for every tool | After, one file for a tool of one's own |
| --------------------------------------------- | -----: | -------------------------: | --------------------------------------: |
| Standard Metronome's practice page (4 starts) |   5310 |                       1716 |                                    1719 |
| Someone's own tool, at its own address (6)    |   5969 |                       6160 |                                    5890 |

A tool of one's own needs the whole SDK, and as some forty files that took 0.2 s longer than `main`'s one: they compress about
50 KiB worse. So the sandbox build makes both, and `run.html` picks. A tool of one's own opened again took 0.8 s before and after
(over HTTP/1.1, with the split files; not timed since). The other practice pages were not timed over HTTP/2.

"As in Safari" is Chromium without `moveBefore`, not Safari itself. No real phone was measured.

### The designs compared

The plan named two: a smaller app shell for direct links, and optional SDK code split out of the sandbox runtime. Both
were prototyped, and a third came out of the timeline. (These three were timed before the check served pre-rendered pages.)

|                                             | What a metronome visit downloads               | Metronome, first visit |
| ------------------------------------------- | ---------------------------------------------- | ---------------------: |
| Before                                      | app over 321 KiB of scripts, runtime about 330 |                   5390 |
| Split SDK and smaller shell                 | app 264, runtime 184                           |                   4570 |
| Those, with the tool started before the app | 235 in all before it plays                     |                   1780 |

The first two took 230 KiB off and won 0.8 s. The timeline showed why it was not more: everything ran in a row. The page
fetched the app, then thirty small files, then the tool's page, then its runtime. So the third design changes the order.
The pre-rendered page starts the tool itself, the app loads after it, and takes over the running frame. The other two make
that quick: it is the split that brings the runtime under what 2.5 s can carry. How each works:
[the web app](../../code-architecture/06-web-app.md#first-paint),
[the SDK](../../code-architecture/05-practice-sdk.md#parts-loaded-only-for-the-sites-own-templates).

The page's own fonts (82 KiB) also wait until the tool can be played, on a first visit only.

### What is left

- **Safari and every iPhone** can't move a running frame yet ([support](https://caniuse.com/mdn-api_element_movebefore)). The
  head start asks the browser, so it begins there by itself when Safari can. Until then the app comes first and the rest
  is bytes: 2.5 s would need 250 to 350 KiB less. zod/mini would give about 30 of them (below). Most of the rest is React,
  the router and the app's shell, which means a separate small app for practice links: a much larger job, and a second thing to
  keep right. Not worth it while Safari may solve it.
  **Test the first Safari that has `moveBefore` before trusting this:** the hand-over has only run in Chromium and Firefox,
  and there it starts by itself, on every iPhone at once. Try a first visit to a practice page on a real iPhone: Play before the
  app is there, the sound carrying on as the app takes the tool over, and `npm run test:first-visit` in a WebKit that has it.
  On 30 December 2026 no released Safari was listed as having it; WebKit was well along with it ([bug 281223](https://bugs.webkit.org/show_bug.cgi?id=281223)).
- **Song Studio has no head start.** It asks as it starts whether the app's note service is there, which only the running
  app knows. An SDK event for that would fix it.
- **Chrome keeps nothing of a tool between visits.** A sandboxed frame has an opaque origin, and Chrome's cache is split by
  origin, so a real repeat visit downloads the runtime again (the "repeat" columns use a test browser without the split
  cache). The branch `claude/performance-startup-cc93f8` has the start of a fix: the page fetches the runtime and hands it
  over. Measure with `--enable-features=SplitCacheByNetworkIsolationKey` first.

### Keeping it

`npm run checks -- release` has two stages for it, on the built and pre-rendered site: `speed` holds each page to download limits
(`npm run speed:check`, `scripts/checks/speed/speed-budget.mjs`; bytes, because they are the same on a busy Mac) and waits for the app to take each
tool over; `first-visit` checks in three browsers that a running tool goes over whole (`npm run test:first-visit`). All the
tests of the hand-over: `npm run test:layout-shift`. Times are measured by hand against 2.4 s.

## Speed as a test (11 December, task 0.9 of the [professional tool plan](../product/professional-tool.md))

Two checks fail when a budget is passed. Both use a production build with a stand-in Firebase config and refuse
every host but this machine, so nothing is contacted. The builds go into their own folders
(`apps/web/dist-e2e-speed`, `apps/sandbox/dist-e2e-speed`), so the `apps/web/dist` that deploys and other checks use
is never replaced. Run the build and the timing through `scripts/heavy.sh`.

```bash
scripts/heavy.sh npm run speed:ready   # builds the app and the sandbox, then times the daily five
npm run speed:home                      # reads that app build (apps/web/dist-e2e-speed); also prints the entry chunk alone
```

- **`npm run speed:home`** (`scripts/checks/speed/measure-home-js.mjs`): every script the homepage loads, idle loads included,
  in Brotli bytes, against a **225 KiB** budget (the goal was 300). 217.6 since 31 December, when home stopped
  loading every practice page's text for six cards (`library/templates/popular-pages.ts`). It exits 1 over the budget (`--report-only` never fails;
  `--budget-kib N` tries another). The budget is on the total, as this plan has always defined it; the entry chunk
  alone is printed beside it.
- **`npm run speed:ready`** (`scripts/checks/speed/measure-ready.ts`): time from opening a daily-five page to its first action
  being enabled (Play, Start drone, Start listening, Record, Search YouTube, Open a recording), on a Pixel 7
  screen with Lighthouse's Slow 4G (1.6 Mbps, 150 ms) and a 4x slower processor, a cold cache and a new browser
  for every run, the median of three against **2.4 s** (the goal is 2.5). Chromium runs muted (`tests/mute.ts`) and with site
  isolation off, as Chrome on a phone runs the tool's frame in the page's own process, so the slowdown covers
  the tool as well. It leaves out what a real visit also loads (reCAPTCHA, Google Analytics), so real visits are
  slower than these figures. `--runs N`, `--page <part of the path>`, `--no-build`, `--report-only`,
  `--no-throttle` (for comparison; the verdict is meaningless then).
- `--safari` starts the page as Safari does. The pages measured are pre-rendered, as visitors get them (since 29 December).

## zod/mini

`zod/mini` has the same checks with a smaller API: two real schemas written both ways came to 22.1 KB (Brotli) with `zod` and
6.4 with `zod/mini`, and gave the same answers ([measured](../../archive/plans/website/performance-next.md#measurements-zod-and-the-sandbox-bundle-nothing-changed)).
Converting all of `packages/protocol` would take about 15 KB off the app and again off the sandbox. About a week, in one pass, with
the protocol tests as the net: every message crossing the frame must stay checked.
