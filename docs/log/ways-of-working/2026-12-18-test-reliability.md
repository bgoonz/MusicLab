# 18 December 2026: the tests that failed under load, by root cause

Every release on 17 December reran the same failing tests alone. This finds the cause of each and fixes that,
with no added retries and no deleted tests. Branch `claude/elegant-wilbur-c002e3`.

**Live** in sandbox and Worker `2a8b008f` (merge `cd37f837`, 17:32 UTC; golden path 21/21). `npm run checks`
passed on `cd37f837`.

## Causes and fixes

| Test | Cause | Fix |
| --- | --- | --- |
| `templates.spec.ts:356` Ear Trainer ("did not change its state") | The test, not the template. Chromium routes a click into the cross-origin tool frame by the last frame it drew; the "Choose your own" list had just grown the frame, and under load the click went to the old picture. It failed on some full runs, not all (it passed in today's baseline). | Press Space on the box, then check it is unchecked. |
| `friction-rhythm:318` groove pads, `:538` rhythm reading calibrate | Same: the trace shows Playwright scrolled the app page and clicked at the pad's final position, but the screencast after the click still shows the page unscrolled. | `.press("Enter")`. |
| `looper-overdub:469`, `polyrhythm-clap:158`, `friction-chords:212`, `friction-intonation:234` | Same (a `<summary>` opening, then a click; Play after the frame grew). polyrhythm's click was already retried in `toPass()` and still failed. | Keys; the retry is gone. |
| Delete-restore "deleting a published tool from its Community page" | ⋯ was pressed 50 ms after View in community, on the tool page that was leaving (both pages share the menu); Delete was detached and the click waited out the helper's 20 s retry. | Wait for the Community page (`communityPage`), then one press; the retry is gone. |
| `community.spec.ts` "reporting uses a form…" (:308, now :312) | The same shared menu, after Back. Already fixed on 17 Dec in `81bfe96a`; every failure found predates it. | None needed; 10 of 10 under load today. |
| `flashcards-webkit` keys deck (`:27`) | A product bug in the example quiz: the C♯ major and C♭ major key cards drew wrong answers from keys within two accidentals, and only two exist, so they showed three answers. The test failed whenever one came first. | `packages/generator/examples/spaced-repetition-quiz.html` widens those two to three accidentals. |
| `hands-free:213` "?" lists the keys | A product race in the SDK: Escape closes the `<dialog>` at once, its `close` event a task later; "?" in between reopened the same dialog, and the late handler then removed it. A quick hand saw the same. | `keys-overlay.ts` tidies only its own dialog, and only if still shut; a new check in the spec closes and reopens in one task (fails on the old code). |
| `score-stave-isolate:233` (new today) | Same click into the frame, Show all staves right after a stave was isolated. | `.press("Enter")` (both such clicks in the file). |
| `u1-quick-fixes` "Customize … not a bright button" | `toHaveCount(0)` straight after `goto` passed only before the page drew; the page's one `.primary` is the rating form's Post review. | Wait for `tool-bar`, then check the bar and the Customize item. |
| `looper-echo.test.ts` (5 s timeouts) | 70% of each test was the fixture's direct circular convolution of a 13,000-tap room (a billion multiplications). | An FFT convolution: same numbers to 0.1 dB in every printed line, the file 16 s → 5 s. |
| `tests/bench/tuner.test.ts` ruler (5 timeouts in yesterday's logs) | The reference spectrum took a complex FFT of real input and recomputed its window per call. | A half-size real FFT and a cached window: same pitches to 4e-13 cents, 2× faster; it also takes the bench's `LONG` budget like its two siblings (3.5 s at a load average of 24). |

Not fixed here:

- `phone-fit:112` note-reader in intervals: not load. The staff's height follows the question (124 px, or 132 px
  for A♯5), so it fails about 1 run in 15 alone. A note-reader layout change and a sandbox release; proposed as
  its own task ([phones gotcha](../../gotchas/phones.md)).
- `listening-latency:381`: a real-time bench (visual drift in ms/min). Load changes the real drift, so it can
  only pass under load by loosening its limit. It belongs in a quiet run (`npm run listen:latency`).

## Proof

- Baseline full suite on the unfixed branch (spare ports, `scripts/heavy.sh`): 1095 passed, 4 failed
  (friction-rhythm 318 and 538, hands-free 213, listening-latency 381).
- Beside a second full suite on the fixed branch, every fixed browser test 10 times
  (`--repeat-each=10`, 13 tests, the four flashcards decks): 170 of 170 passed; score-stave-isolate's file
  10 times: 50 of 50.
- The fixed branch's full suite: 1098 passed, 7 skipped, 1 failed (score-stave-isolate, then fixed above).
- `looper-echo.test.ts` and the tuner bench, 10 runs beside both suites (load average 20–25): 120 of 120;
  slowest default-budget test 3.5 s (the ruler, now on `LONG`), looper-echo under 1.6 s.
- The new keys-list check fails on the old `keys-overlay.ts` ("Received: undefined") and passes on the fix.

Gotchas: [testing](../../gotchas/testing.md) (clicks into the tool's frame, the shared ⋯ menu, `toHaveCount(0)`
after `goto`, CPU-heavy unit tests), [phones](../../gotchas/phones.md) (note-reader).
