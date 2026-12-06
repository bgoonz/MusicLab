# Shared code still to fold together

**Status, 6 December 2026: in progress.** Items 1–6 are done and live (released in `4cd2d3f`). Still open: item 7 (repeated pieces in templates) and moving `services/publish-check.ts` onto `workerFetch` (item 6).

Written 5 December 2026, after the [codebase survey](../history/plans/codebase-survey.md). Each item is a place where two
copies of one rule can drift apart. Items 1–4 and 6 come from the 4 December
reusability audit (`reusability-audit.md`, not committed when this was written), checked again against
`c5fbbf0`.

## 1. One raw microphone, and one worklet loader

- **Why:** the "no voice processing" constraints are written in `sandbox/input.ts`, `sandbox/looper.ts`,
  `audio/AudioPracticePage.tsx`, `services/record-input.ts` (`inputConstraints`) and `live/useCall.ts`. The
  "can't use the microphone here" sentence appears with two spellings (a lower-case "this" in
  `record-input.ts` and in one of the looper's copies). `input.ts` and `looper.ts` both load a worklet from a
  source string through a blob URL.
- **Steps:** add a host helper beside `record-input.ts` for the constraints, the missing-`getUserMedia`
  message, stopping tracks and `addWorklet(context, source)`. Live lessons add `sampleRate` and
  `channelCount` themselves. Keep the processors separate.
- **Risk:** medium. Real audio behaviour; the tests use a fake microphone. Unifying the message changes text
  a tool may show.
- **Verify:** `input.spec.ts`, `looper.spec.ts`, `takes.spec.ts`, `timing.spec.ts`, then headphones on a real
  device. **Size:** one day.

## 2. One peak function

- **Why:** `services/takes.ts` `waveformPeaks`, `sandbox/looper.ts` `layerPeaks` and `sandbox/takes.ts`
  `trimPeaks` each bucket loudness. They differ: bucket edges are whole samples in one and fractional in the
  others, and two round to three decimals.
- **Steps:** write tests that pin each current output first; then share the loop with the edge and rounding
  rules as arguments, or decide they should stay separate.
- **Risk:** low to medium (stored waveforms would look slightly different if edges change). **Size:** half a day.

## 3. Lessons on the generic record stores

- **Why:** `LessonRecord` already has `id`, `ownerId` and `updatedAt`. `IndexedDbLessonRepository`
  (`services/lessons.ts`) and `FirestoreLessonRepository` (`services/firestore.ts`) repeat
  `IndexedDbRecords` and `FirestoreRecords`; only the newest-first sort is particular to lessons.
- **Risk:** medium. This is people's stored data: keep the same IndexedDB database, store name and Firestore
  path, or lessons disappear. Check whether the generic `save` changes `updatedAt` differently.
- **Verify:** `data.test.ts`, `move.test.ts`, `lessons.spec.ts`, and by hand while signed in (the e2e suite
  runs as a guest). **Size:** half a day.

## 4. One markdown splitter, one link rule per caller

- **Why:** `app/rich-text.ts`, `help/Answer.tsx` and `admin/answer-blocks.ts` each split paragraphs, lists,
  bold and links.
- **Steps:** share the splitter; pass the link policy in. Page help must keep refusing off-site links,
  because a community tool can plant text there. `[[show:N]]` stays with help only.
- **Risk:** medium, security-relevant. Write the link tests for all three before moving anything.
- **Verify:** `rich-text.test.ts`, `help.spec.ts`, admin answer tests. **Size:** one day.

## 5. One list of secret patterns

- **Why:** the ten credential patterns are copied in `app/public-feedback.ts` and
  `apps/worker/src/feedback.ts`. Adding a pattern to one only would leave a gap in the other.
- **Steps:** move `SECRET_PATTERNS` and `messageHasSecret` to `packages/protocol`; both import it. Keep both
  existing test files.
- **Risk:** low, but it is a security gate: deploy the Worker and the app from the same commit.
- **Verify:** web and Worker unit tests, `feedback.spec.ts`. **Size:** an hour.

## 6. One JSON request to the Worker

- **Why:** apart from the streaming `postStream`, plain requests are built by hand in `app/Credits.tsx`,
  `services/help.ts`, `services/billing.ts`, `services/publish-check.ts`, `services/completion-codes.ts`,
  `services/admin-chat.ts`, `admin/AdminPage.tsx` and `live/useIceServers.ts`.
- **Steps:** grow `completion-codes.ts`'s private `post` into one helper with an explicit App Check option.
  Move one caller per commit.
- **Risk:** high enough to be careful: money and App Check. `services/protected-requests.test.ts` must keep
  listing every checked request, and error messages people see must not change.
- **Verify:** that test, Worker tests, a staff purchase only when the owner says so. **Size:** one to two days.

## 7. Repeated pieces in templates

- **Why:** ten templates repeat the score-panel style, six the score, streak and best-streak block, nine a
  space-bar tap handler.
- **Steps:** an SDK element (`<lab-score>`) and a tap helper, documented in `REFERENCE.md`, then templates one
  at a time.
- **Risk:** medium. `REFERENCE.md` and the templates are the AI's prompt, so output changes; a new element
  needs a sandbox deploy before templates that use it go live.
- **Verify:** `templates.test.ts`, `templates.spec.ts`, `npm run bench` (spends money: ask first).
  **Size:** several days.
