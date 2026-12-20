# Test trim (20 December 2026)

Bryan asked whether every test earns its time. This page has what the suite costs, what research says to cut,
what was cut on `claude/trim-tests`, and the next cuts, which wait until the template refactor lands.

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
| [10-testing.md](../code-architecture/10-testing.md#adding-a-test-which-kind-and-where) and [rules.md](../rules.md): a short "which kind of test, and where" | So the suite doesn't grow back the same way | |

Together that is about 5 to 6 minutes of browser test time (about 3 minutes of wall time on two workers), the
unit run's longest file down from 87 s to about 40 s, and the three timeouts gone.

## Next, once the template refactor is merged

All of these were found by four reading passes, one per quarter of the specs. **I checked the ones marked
✓ myself.** The others are the readers' claims, and some of their "duplicates" turned out not to be (see the
next section), so check each before cutting.

1. **Song Studio, about 200 to 300 s** (`song-studio.spec.ts`; the stems session is working there). Eight tests
   each transcribe a song from scratch. The phone and tall-screen layout tests (:449, :483) and the timing-fix
   and tapping tests (:337, :376) can continue from the song that "one press opens a song" (:50) has already
   transcribed. The two separated-song tests (:606, :731) share one setup. The 26.887 s long-song case is the
   window arithmetic that `model-pieces.test.ts` covers.
2. **One phone sweep, about 100 s** ✓. `phone-fit.spec.ts` checks each template's height on a phone, and
   `iphone.spec.ts` opens every template again for its width, with a 1.5 s wait each. Do one pass that checks
   both. `narrow-320`, `mobile.spec.ts`'s 360 px pass and the per-tool "fits a phone" tests in `friction-*`,
   `merge-*` and `u1-*` then go.
3. **One template sweep, about 60 to 90 s.** `templates.spec.ts:33` (every template loads without console
   errors) and `usability.spec.ts:183` (every template, two sizes) open the same pages. Put the console check
   into the usability sweep. Consider running the desktop size only for the daily five.
4. **The work-round specs.** Fold `merge-*`, `u1/u2/u4-*`, `ux-batch-*`, `friction-*`, `quick-wins` and
   `looper-bug-hunt` into the spec that owns each tool. Merge the tests that open the same page for one fact
   each, and delete their "first screen" checks, which the sweep covers. The readers listed about 80 such
   tests, worth maybe 5 minutes in all.
5. **Push-downs with an existing unit test:** `friction-rhythm.spec.ts:710` (polyrhythm count and Speed up, in
   `polyrhythm-trainer.test.ts`), `friction-media.spec.ts:511` (`[` and `]`, in `video-loop-practice.test.ts`),
   the seven "old address opens X" tests in `merge-round-2/3` (`legacy-links.test.ts`), and
   `admin-panel.spec.ts:22` (`home.test.ts`).
6. **The flaky ones by count** (see the timings): `settings.spec.ts:20`, `first-practice.spec.ts` on phones,
   `friction-rhythm`'s polyrhythm tests, and `u1-quick-fixes`' Customize tests. Fix them or merge them away
   rather than rerunning them. A full pass is what makes every release short.

## Checked and kept

- **`looper-overdub.spec.ts`:** the overdub tests look alike but each covers its own case: overdubbing a stopped
  loop or a playing one, cancelling with a press or with Undo, with or without headphones. The looper is core.
- **`admin-docs.spec.ts`:** the unit tests cover the parsing, but these tests cover the page's Back and Forward,
  search, pictures and the copied link.
- **`mobile.spec.ts`'s 360 px pass:** Android's common width is narrower than the iPhone SE sweep's. It goes
  only once item 2 checks at 360 px.
- **The rest of the readers' KEEP list:** the sandbox boundary tests, `polyrhythm-clap` (the only real clap
  scoring test), the offline, recovery and resume tests, and the microphone permission tests.
