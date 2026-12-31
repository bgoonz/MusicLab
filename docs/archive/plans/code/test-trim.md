# Test trim (20 December 2026)

> **Archived 29 December 2026.** Finished. Which tests to write now is in [testing](../../../code-architecture/10-testing.md#adding-a-test-which-kind-and-where).

Bryan asked whether every test earns its time. This page has what the suite costs, what research says to cut,
what was cut on `claude/trim-tests` and, after the template refactor, on `claude/laughing-cartwright-31e72a`, and what is left.

## What the suite costs

- **Browser suite (`tests/e2e`):** 160 spec files, about 830 `test()` calls, more than 1,700 test runs once
  the per-template loops expand. One full run takes 33 minutes (median of the recorded runs, two workers). It
  **passed 3 of 24 recorded full runs.** That matters more than its length: a release can run only the specs
  a change reaches after a full pass in the last 24 hours (`scripts/release-select.mjs`), so every flaky test
  pushes releases back onto the 33-minute path.
- **Unit tests (vitest):** 400 files and 3,921 tests, about 400 CPU-seconds, about 90 s on the wall with 4
  workers. They passed 71 of 92 recorded runs. In the 20 December timing run, three exhaustive loops
  (`hints.test.ts`, `randomizer.test.ts`) timed out at vitest's 5 seconds under load.
- **Where the time goes, browser:** `song-studio.spec.ts` is 17% of the suite on its own: 33 test runs of 20 to
  160 s, eight of them each transcribing a song from scratch. The two listening benches (latency and clock)
  were another 7%, and `listening-latency` was the flakiest file (9 failures in 113 runs). After them come the
  per-template sweeps: `templates`, `usability`, `phone-fit` and `iphone`, each opening every template.
- **Where the time goes, unit:** 45% of the unit CPU time was 110 bench tests in `tests/bench`. The chord
  bench's Basic Pitch pass took 85 s and the tuner bench 87 s. Both "measure, don't judge": they fail only
  when the bench itself breaks. After them comes `hints.test.ts` at 77 s.

Timings come from the Playwright logs in the agents' scratch folders (1,770 distinct tests seen) and one
`vitest --reporter=json` run, both on a loaded Mac, so read them as relative costs.

## What the research says

- **Judge a test by cost against protection.** Khorikov's four pillars are protection against regressions,
  resistance to refactoring, fast feedback and maintainability. A test that breaks when only the code's shape
  changed is a net cost ([summary](https://notesbylex.com/four-pillars-of-good-unit-tests)). Kent Beck's
  [Test Desiderata](https://medium.com/@kentbeck_7670/test-desiderata-94150638a4b3) makes the same point.
- **Big tests are where flakiness lives.** Google measured about 0.5% flaky small tests and 14% flaky large ones
  ([Where do our flaky tests come from?](https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html)).
- **Change-detector tests** that restate the implementation (exact copy, CSS values, element counts) cost more
  than they catch ([Testing on the Toilet](https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html)).
  Playwright's [best practices](https://playwright.dev/docs/best-practices) say the same for browser tests:
  test what a user sees and does.
- **Push checks down.** Logic belongs in fast unit tests, and browser tests are for what only a browser can
  show ([the practical test pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)). Kent C. Dodds
  argues for more integration and fewer mocks ([Write tests](https://kentcdodds.com/blog/write-tests)). Both camps
  want fewer implementation-tied tests.
- **Deleting a narrow test loses precision:** when the broader test fails, it points less exactly at the bug.
  So delete only true duplicates ([Composable tests](https://newsletter.kentbeck.com/p/composable-tests)).
- **AI-written tests:** a study of 86,000 test patches from coding agents found that their assertions often
  encode what the code does rather than what it should do ([arXiv 2603.13724](https://arxiv.org/html/2603.13724)).
  Another found that agents writing few tests resolved tasks about as well as those writing many
  ([arXiv 2602.07900](https://arxiv.org/html/2602.07900)). The counterweight is that tests are how an agent checks
  its own work ([Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices)).
  So cut the tests that guard nothing, not the guardrails.

This suite shows the agent pattern. Specs are named after the work round that added them (`merge-round-2`,
`u1-quick-fixes`, `ux-batch-2`, `friction-*`, `looper-bug-hunt`). The same "first screen shows Start, fits a
phone" check appears in about 15 files, and many tests open a page to check one small fact.

## Done on `claude/trim-tests`

Only files that no open branch changes. The template refactor (`claude/template-refactor-511756`) rewrites 49
spec files, so the cuts in those files wait (next section).

| Change | Why | Saved (on a loaded Mac) |
|---|---|---|
| `listening-latency`: the suite runs `wired` and `bluetooth-250`, not all five outputs | Same code path; most of the bench's failures; `npm run listen:latency` still runs all five | about 150 s of test time |
| `listening-clock`: the suite runs `slowed + hidden` only, one run per tool, not three | It judges nothing in the suite, it only shows the bench works; `npm run listen:clock` runs all three | about 130 s |
| Chord bench short run: Basic Pitch hears 3 chords on piano, not 18 clips | Shows the path works and leaks no tensors; `npm run listen:chords` is the measurement | 86 s → 19 s |
| Tuner bench short run: every third instrument, every 14th semitone | Same, `npm run listen:tuner` measures | 87 s → 40 s |
| `hints.test.ts`: each answer's numeral worked out once per key, not once per pair; diatonic pairs in the 10 keys hardest to spell, not all 30; 60 s budgets for the two that timed out | The loop's own comment says hints are built the same way in every key | 77 s → 35 s, no timeouts |
| `randomizer.test.ts`: 10 seeds a setting, not 30 (2,000 rolls), 30 s budget | Timed out under load | 5 s → 3.5 s, no timeout |
| `forgiveness.spec.ts`: Undo message waits on `page.clock`, not 8.6 real seconds; deleted "a tool deleted from Your tools comes back after Undo" | The deleted test was the test above it minus its reload check | about 15 s |
| `community.spec.ts`: deleted "a Community tool page whose read fails says why and retries" | `b1-load-fail.spec.ts` checks the failed read; the test above it checks Retry bringing the tool back | about 5 s |
| `free-play.spec.ts`: deleted "a few seconds of trying a tool is not practice" | It passes when nothing happens; `free-play.test.ts` "saves nothing under the minimum" tests the rule | about 3 s |
| `looper.spec.ts`: deleted "Looper Pedal fits a 390 px phone" | `iphone.spec.ts` checks every practice tool, the looper included, at 375 px | about 3 s |
| `looper-round2.spec.ts`: deleted "two ways to loop" (counts radio buttons) | Change detector | about 4 s |
| `looper-bug-hunt.spec.ts`: deleted "G: the hints say the first loop stops" | Hint wording; `looper-overdub.spec.ts` "after the first layer everything stops" covers the behavior | about 8 s |
| [10-testing.md](../../../code-architecture/10-testing.md#adding-a-test-which-kind-and-where) and [rules.md](../../../rules.md): a short "which kind of test, and where" | So the suite doesn't grow back the same way | |

Together that is about 5 to 6 minutes of browser test time (about 3 minutes of wall time on two workers), the
unit run's longest file down from 87 s to about 40 s, and the three timeouts gone.

## Done on `claude/laughing-cartwright-31e72a` (round 2, after the template refactor)

The browser suite went from 1,179 tests in 162 files to 1,052 in 151 (`playwright test --list`), and about 70
page loads inside the folded specs became one load shared by two or three facts. Every moved `expect` was
checked against the old files by script; the ones not found are the drops below.

| Change | Why |
|---|---|
| **One phone sweep.** `phone-fit.spec.ts`'s every-template test now also checks that neither the page nor the tool scrolls sideways at 393 and at 360 px, and that WebKit logs no ResizeObserver loop error; its merged-modes test checks sideways too and gained Key Signatures' Write | `iphone.spec.ts`'s per-template loop (one more load of every practice page, 1.5 s wait each) went; `iphone.spec.ts` now checks each app page at 375 and 360 px, `/practice/interval-ear-training` included |
| Deleted `narrow-320.spec.ts`, `mobile.spec.ts`'s 360 px pass, and the per-tool "fits a phone" tests and checks in the `friction-*`, `merge-*` and `u1-*` specs | The sweep checks 360 px. Kept where a tool's own state isn't the sweep's: the drone's Advanced open, measuring on, Video Loop Practice's Saved card, the finder neck at 390 px, the looper's hidden shortcuts, Chord Play-Along's one-row bar at 320 px |
| **One template sweep.** `usability.spec.ts`'s every-template test fails on any error or warning from the tool while it loads (an init script in the tool's frame, `TOOL_PROBLEMS`); `templates.spec.ts`'s own every-template loop went | Same page loads; checked with a probe that a warning, an error, a throw and a rejection in the frame are all caught |
| **The work-round specs are gone.** 25 files (`friction-*` ×9, `merge-*` ×10, `u1/u2/u4-*`, `ux-batch-2/3`, `quick-wins`, `looper-bug-hunt`) moved into the spec named for each tool or page: new `chord-play-along`, `chord-change-minute`, `tab-riff-trainer`, `interval-ear`, `note-reader`, `gap-click-ramp`, `trade-fours`, `polyrhythm-trainer`, `groove-pads`, `rhythm-reading`, `video-loop-practice`, `chromatic-tuner`, `practice-randomizer`, `sing-back` and `components` specs; the rest into `looper`, `media`, `score-player`, `sight-reading-listen`, `shapes-and-ear`, `staff-reading`, `templates`, `legacy-links`, `input`, `phone-fit`, `tool-navigation`, `settings`, `resume`, `b1-load-fail`, `library`, `today` and `community` | Tests that opened the same page in the same state for one fact each are one test now |
| Dropped from moved tests: Start-in-view at 1280x800 in a tool's default mode, and default-state sideways checks | `usability.spec.ts` and the phone sweep |
| Dropped duplicates, each checked: `friction-reading`'s finder first screen (same page and facts as `merge-round-2`'s "old address opens Find notes", now one test); `friction-intonation`'s Drone redirect (the Tuner/Drone link test opens the same address); `merge-round-3`'s My recording address (folded into `media.spec.ts`'s, one load); `u2`'s card Publish (its form checks went into `community.spec.ts`'s); `u4`'s Paste code step (`library.spec.ts`); `u1`'s Settings on a phone (it only checked an element was attached); `u2`'s Share copy step (`settings-link.spec.ts` copies the link) | |
| **Push-downs:** the polyrhythm count line's exact strings (`polyrhythm-trainer.test.ts` "says the count a teacher would"); the exact first tempo of Rhythm Reading (`default-tempo.test.ts`); the admin Home's worst-first order (`admin/home.test.ts`), and the admin Home test folded into the change-log test, which opens the same page. `[` and `]` in Video Loop Practice already checked only the wiring | The unit tests check the logic; the browser tests keep the wiring |
| The "old address opens X" tests in `merge-round-2/3` were kept | They don't open old addresses: they open the new one with an old routine's settings, and check the tool reads `lab.settings` into a mode. `legacy-links.test.ts` checks the redirect table only |

Found on the way (not fixed here; product code was out of scope). The first four were fixed or explained on
20 December 2026, `claude/trim-tool-bugs` (HANDOFF.md):

- **Rhythm Reading's tool runs 1 px wider than a 360 px screen in WebKit.** Listed in `phone-fit.spec.ts`'s
  `STILL_TOO_WIDE_AT_360`, which can only shrink.
- **Chord Play-Along: a 3/4 ready-made picked after the band has played and stopped leaves the clock in 4/4.**
  The merged test picks ready-mades before Play, as the original did.
- **Timing Trainer: leaving a drill while it plays, then changing meter and tempo, logs six "Cannot set
  properties of null (setting 'hidden')" errors** (line 212 of the tool). The console check stays where the
  original test had it, before those steps.
- **Video Loop Practice logs a ResizeObserver loop error** after a video link, then My recording and back.
- **The drone's measuring test** (`chromatic-tuner.spec.ts`, "measuring, the drone's one Start runs the
  microphone and the drone together") fails about one run in six: the listening sign stays after Measure my
  notes is cleared while playing. It did the same in `friction-intonation.spec.ts`.

## Next

1. **Song Studio, about 200 to 300 s** (`song-studio.spec.ts`). Not done: the stems stack
   (`claude/muscriptor-local`, not merged) rewrites that file (+684 −65 lines), and no session for it was
   running to ask. Do it after that stack merges. Eight tests each transcribe a song from scratch. The phone and
   tall-screen layout tests and the timing-fix and tapping tests can continue from the song that "one press opens
   a song" has already transcribed. The two separated-song tests share one setup. The 26.887 s long-song case is
   the window arithmetic that `model-pieces.test.ts` covers.
2. **The desktop size only for the daily five** in `usability.spec.ts`'s phone pass (considered, not done: its
   375 px pass is the only check that Start doesn't move on a phone).
3. **The flaky ones by count:** `settings.spec.ts:20`, `first-practice.spec.ts` on phones, the polyrhythm tests
   (now `polyrhythm-trainer.spec.ts`), the Customize tests (now in `tool-navigation.spec.ts`) and the drone's
   measuring test above, and `usability.spec.ts`'s "a built-in template's Save saves on one press" (its download
   never comes about one run in four, on `main` too). Fix them or merge them away rather than rerunning them. A full pass is what makes every
   release short.
4. **Logic still tested only in a browser**, worth a unit test: the sing-back cents and level rule, the note
   reader's race stars, the empty staff counting right for C major in Key Signatures' Write, and Video Loop
   Practice's search links.

## Checked and kept

- **`looper-overdub.spec.ts`:** the overdub tests look alike but each covers its own case: overdubbing a stopped
  loop or a playing one, cancelling with a press or with Undo, with or without headphones. The looper is core.
- **`admin-docs.spec.ts`:** the unit tests cover the parsing, but these tests cover the page's Back and Forward,
  search, pictures and the copied link.
- **The rest of the readers' KEEP list:** the sandbox boundary tests, `polyrhythm-clap` (the only real clap
  scoring test), the offline, recovery and resume tests, and the microphone permission tests.
