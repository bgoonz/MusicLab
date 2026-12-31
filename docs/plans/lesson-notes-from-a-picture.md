# Lesson notes from a picture: how to build it

**Status, 31 December 2026:** not started, and nothing starts before Bryan's word. This page is the detail for whoever builds it: files, traps and when each
step is done. **[The report](../investigations/lesson-notes-from-a-picture.md) decides:** Bryan's answers, the block format, the costs, the order and the
risks are there and aren't repeated here. If the two differ, follow the report. File names were checked against `d15d2c6c`.

**In one line:** one vision model returns data → our code checks it → the musician checks the marked spots → our code draws it.

The steps have the report's numbers. Each is its own branch; steps 3 and 4 wait for a model to pass step 2.

## Step 1: format, checks and test set (no AI)

In `tests/bench/lesson-pictures/`, so the app doesn't change:

| File | What |
|---|---|
| `format.ts` | The blocks in zod, and the same as a JSON schema for the model |
| `check.ts` | The checks below, pure, with unit tests |
| `pages.ts` | The made-up pages with their right answers, the script that draws ten of them, and copy sheets to print for the handwritten ones |
| `score.ts` | The report's measures for each model, and a page showing each picture beside what was read |
| `run.ts` | `--dry` with a pretend model, `--model`, `--pages`, `--cap-usd` |

**The checks:**

- **Chord name:** `chordParts` (`chords/voicings.ts`) must know it. German H is asked about, not guessed.
- **Grid:** the right number of strings, each empty or 0 to 24; `grip` (`chords/fretting.ts`) says a hand can hold it; no note outside the named chord; third and seventh
  present. Not `chordOf`: a normal D7 without its fifth gets no name from it.
- **Tab:** as many words in as `parseTab` (`ui/tab-model.ts`) gives out, as it skips bad ones silently. A hammer-on goes up, a pull-off down.
- **Rhythm,** only when written: each bar adds up.
- **A failed check makes the block doubtful,** whatever the model said.

**The pages:** take shapes from `CHORD_SHAPES`, and change a few to unusual ones, so that a model can't pass by guessing the common shape. Test the scorer with a pretend
model that makes one mistake of each kind.

**The spending stop,** built before any key exists:

- $5 is for the whole trial, not one run. Keep the total in a file under `bench/results/` (git-ignored), read it at every start, and stop at $4.50.
- Before each call add the most it could cost. A call whose cost never arrives counts at its most.
- **`capChat` (`scripts/bench-plan.ts`) counts only text, not pictures.** Add 5,000 tokens a picture, or it lets through more than it says.
- At most 8,000 tokens of answer. No automatic second try: a bad answer is a result.

**The Worker:** send a picture of 2,000 px and about 900 KB through a local Worker and write down the processor time. Too much? Measure 1,600 px too.

**Done when:** `--dry` runs all the pages, a bad answer of every kind is caught, and the Worker's number is in the report. Lands with `none`.

## Step 2: the trial (at most $5)

1. **Before:** Bryan's notes in the main checkout's `scratch/`, names covered; the key with its own $5 limit, which Bryan makes and pastes; Bryan's "go".
2. Read the prices again. Gemini 3.8 Flash doubled on 1 January.
3. Send `provider: { zdr: true }` and `response_format` by wrapping the `fetch` option of `createOpenRouterModel`; the live client changes only in step 5.
4. Run one picture with each model and compare the real cost with the report's guess. Answers much longer? Read fewer pictures, never raise the limit.
5. Round 1, score, drop the two weakest. Round 2. The ten kept aside come last, once.

| Result | Then |
|---|---|
| Haiku passes | Use it: 20 times cheaper, and free pictures stop being a risk |
| Two pass | The one with fewer wrong diagrams, then the cheaper |
| Text and chord names pass, diagrams don't | Build it with every diagram as a cut-out. Leave out step 3 |
| None passes | Write the numbers in the report and stop |

**Done when:** the scores, the money spent and the chosen model are in the report. Nothing of Bryan's notes is in git.

## Step 3: the chord box

- A pure drawing in `packages/sdk/src/chords/`: strings, frets, dots, open and muted marks, the fret number up the neck, fingers from `grip`. Guitar and ukulele, light and
  dark, numbers in the plain font.
- The spoken version comes from the same data as the drawing, so they can't differ.

**Done when:** unit tests cover open, barre, high-neck and four-string shapes, and it is readable at phone width. Parts: `sandbox,app`.

## Step 4: blocks in a lesson

- **The format** moves from the bench to `packages/protocol/src/lesson.ts`; the checks go where both the browser and the Worker can load them.
- **`apps/web/src/services/lessons.ts`:** an optional `blocks`. `notes` and `transcript` are made from it. When `notes` no longer matches, the text wins and the blocks go.
- **`applyDigest` replaces `notes`.** Add a version for lessons with blocks that changes only plan, summary and topics, and use it for "Redo with AI" too.
- **`LessonPage.tsx`:** draw every kind; Edit works block by block. Chord boxes are drawn in the page; tab goes in the frame, as `ScoreFrame.tsx` does it.
- **The look:** Shantell Sans, loaded only on these lessons, with the plain switch always in view.
- **`firestore.rules`:** a limit on `blocks`, with the `firestore-rules-review` skill. Firestore can't hold a list directly inside a list.
- Check what tools, search and the planner get from such a lesson: the text, never the raw blocks.

**Done when:** the report's example looks right on a computer, a phone and offline in the iPhone app; an old lesson is unchanged; an edit made in an older version survives.
Parts: rules first, then `app`.

## Step 5: read a picture

- **`models/openrouter.ts`:** two optional fields, `response_format` and `provider`. Requests that don't use them stay exactly as they are; a test holds that.
- **`assistants/lesson-picture.ts`:** the prompt, the checks, one more try with the problems named. The prompt says: write what is there, don't complete or correct it, say
  when unsure, replace private people's names and numbers, keep composers and song titles. `LESSON_MATERIAL_RULE` grows to cover pictures.
- **"Nothing readable here" is a normal answer,** not a failure: failures count towards the daily pause.
- **The Worker:** its own route in `routes/ai.ts` with its own body limit, fixed model and $0.20 hold, one picture a request, nothing kept or logged of the picture.
- **Own key:** the same reader runs in the browser, and the picture never reaches the Worker.

**Done when:** tests with a pretend model cover a good answer, a bad one, a second try, a refusal, a cancel, a lost connection and an order hidden in a picture, on both
paths. Parts: `worker,app`, the Worker first.

## Step 6: add and check

- **`NewLessonPage.tsx`:** "Add pictures" beside the text box: paste, drop, choose, camera. Give `workshop/prompt-images.ts` its limits as settings; the tool builder keeps its own.
- Read one after another, showing which. One that fails keeps the others, with Try again on that one.
- **The check step:** marked spots first, each with its cut-out, the doubt in words, "Looks right" and "Draw it" with a small string-by-string editor. The mark is words and an
  icon, not only color.
- Cut-outs are 15% wider than the model says; one press opens the whole picture.
- **Originals:** in the browser's own storage, not in My files. Say so when they are added, and offer a download. Deleted with the lesson, also when it was deleted elsewhere.

**Done when:** browser tests cover paste, drop, two pictures, a failed one, correcting a grid, saving with a mark left, and all of it by keyboard. Bryan tries the camera on
the iPhone's website ([test-later](../test-later.md)). Part: `app`.

## Step 7: privacy words, then staff

- Bryan's yes to the exact words, then the words and the staff switch in one landing.
- Bryan sets the OpenRouter account to "ZDR only", or the words say that some services may keep a request to stop abuse.
- Before it: read the three terms the report lists as unchecked.

**Done when:** Bryan has read five pages of real notes with it and says it helps.

## Step 8: three free, then everyone

- First ask Bryan whether "three" means lessons or pictures (the report's risk 3).
- The migration takes the next free number; `0026` was the last on `main` on 31 December. **Bryan's yes to it.**
- Five languages. Count reads, marks and corrections, never what was written; look after two weeks, and at the shared $30 every day of the first.
- **Going back:** the switch turns reading off; lessons already made keep working, as drawing them needs no AI.

## Stop and ask Bryan

More than $5, Cloudflare's paid plan, the privacy words, the migration, and switching it on for everyone.
