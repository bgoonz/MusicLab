# 18 December 2026: Note Reader's staff keeps one height on phones

Branch `claude/zealous-austin-7d3457`. Fixes the layout jump in Note Reader's Intervals mode (and
`tests/e2e/phone-fit.spec.ts:112` failing about 1 run in 15; 2 of 15 before the change).

- **Cause**: the staff's height follows its notes (ledger lines, sharps above the staff), 124 px up to about 150, so
  the answer buttons moved between questions and the page sometimes ran past the first screen.
- **Fix** (`templates/note-reader.html`, v10 to v11, intervals `fitPhone`): on a phone the staff draws at scale 1.25
  (was 1.6) and gets `min-height: 124px`. Every note pair the three clefs can ask (up to a 15th, with sharps and
  flats, no key signature) was drawn at 375 and 320 px: the tallest is 123 px, so 124 covers all. The grand staff
  (scale 1.1) is always 193.7 px; it reserves 194. Desktop is unchanged. Touch targets stay 44 px.
- **Checked** (headless, silent): phone-fit:112 30 of 30 in WebKit and 30 of 30 in Chromium (a temporary copy
  with the browser changed); `npm run e2e:changed` 204 passed (merge-note-reader and the whole phone-fit file).
- **Not fixed, not this task**: at 320 px wide the whole tool still runs about 80 px past the first screen (phone-fit
  tests the 393 px iPhone 15 Pro only).
- The gotcha bullet about this in `docs/gotchas/phones.md` is removed.

**Live** 18 Dec 19:56 UTC in the orchestrator's combined release `e6d658d6` (sandbox, Worker, app); golden path 21/21.
