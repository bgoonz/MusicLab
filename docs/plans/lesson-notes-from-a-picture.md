# Lesson notes from a picture: the plan

**Status, 31 December 2026:** not started. Researched on 30 December ([the report](../investigations/lesson-notes-from-a-picture.md)). Bryan is fine with an AI trial of
**at most $5 in all**, but on 31 December asked for a plan only. Start when Bryan asks for it.

**The aim:** on the Lessons page, a musician adds a photo or screenshot of lesson notes and gets a clean, organized lesson. Chord boxes and tab are drawn only when
they pass our own checks. Everything doubtful shows a cut-out of the original beside it.

**How it works, in one line:** one vision model returns data → our code checks it → the musician checks the marked spots → our code draws it.

## Before starting

- Read the report first: why these models, the block format with an example, the font, privacy, and what was only seen in search extracts.
- It was written against `23e84ac3`, before lesson fixes that went live. Look at the lesson files again.
- Prices were read on 30 December 2026. Read them again; Gemini 3.8 Flash doubles on 1 January 2027.
- Work in this order. Steps 2 and 3 cost no AI, but wait for step 1: if no model passes, only the chord box is worth keeping.
- One session is a few hours of an agent's work, tests included. **About 9 to 13 sessions in all.**

## Step 1: the trial (2 sessions, at most $5)

Goal: know which model, if any, is good enough. Nothing in the app changes. Everything goes in `tests/bench/lesson-pictures/`.

**1a. Free work first**

1. **`format.ts`:** the blocks from the report as a zod schema, and the same as a JSON schema for the model. Kinds: `heading`, `text`, `list`, `chords`,
   `grid`, `tab`, `scale`, `crop`. Each has `picture`, `at`, `sure` and, when unsure, `doubt`.
2. **`check.ts`,** pure, with unit tests:
   - *Chord name:* read it with `parseChord` (`packages/sdk/src/song/chart-font.ts`), which knows ø, △, ♭ and ♯; `chordParts` doesn't. `parseChord` keeps what it can't
     read as an "alteration", so refuse unknown ones.
   - *Grid:* six frets (four for ukulele), each empty or 0 to 24; `grip` says a hand can hold it; no note outside the named chord; its third and
     seventh present. A missing fifth is normal, so don't use `chordOf` for this: it wants every note.
   - *Tab:* the same number of words in as `parseTab` gives out, because it skips bad ones silently; a hammer-on goes up, a pull-off down.
   - *Rhythm,* only when written: each bar adds up.
3. **`pages.ts`:** 20 made-up pages with right answers.
   - *10 drawn by the script,* 9 to 12 chord grids on most: typed notes, chat screenshots, printed tab. One blurred, one sideways, one without music, one with a
     made-up name and phone number, two with orders to the AI, one in German (H and B), one in Japanese.
   - *10 for Bryan to copy by hand,* about 6 grids, 8 bars of chords and one line of tab each: about an hour. Print them as copy sheets.
   - Together about 150 grids. Take the shapes from `CHORD_SHAPES`, and change a few to unusual ones, so a model can't pass by guessing the common shape.
   - Keep 4 pages aside for the end.
4. **`score.ts`:** the counts in the [pass table](#pass-or-stop), per model, and a page showing each picture beside what was read.
5. **`run.ts`:** `--dry` with a pretend model, `--model`, `--pages`, `--cap-usd`.
6. Photos of handwriting go in `scratch/lesson-pictures/`, never in git: the repository is public.

**1b. The $5 stop**

- **$5 covers the whole trial, not one run.** Keep a running total in a file in `bench/results/`, read it at each start, and refuse a cap over 5.
- Before each call, add the worst it could cost; stop if that passes $5. A call whose cost never arrives counts at its worst.
- `capChat` (`scripts/bench-plan.ts`) does most of this, but **counts only text, not pictures**. Add 5,000 tokens for each picture.
- Set `maxTokens` to 8,000. The answer length is a guess until the first round; if answers run long, do fewer pages, not more money.
- No automatic retry in the trial. A bad answer is a result.
- Send `provider: { zdr: true }` and `response_format` by wrapping the `fetch` option of `createOpenRouterModel`, so the live client stays as it is.

**1c. The paid rounds, on the Mac**

The key is in the Mac's `.env`; the script loads it, and no agent opens the file. Run `npm run bench -- --key-check` first.

| Round | What | About |
|---|---|---|
| 1 | GPT-6.2 Sol, Claude Sonnet 5.5, Gemini 4 Hydrogen and Claude Haiku 5.5, 8 pages each | $0.95 |
| 2 | The best two, 8 more pages each | $0.70 |
| 3 | The winner again on those 16 pages, then the 4 kept aside | $0.90 |
| | **Expected in all** | **$2.55** |

Worked out from 4 cents a picture for Sol and Sonnet, 3 for Hydrogen and a fifth of a cent for Haiku. The rest of the $5 is room for longer answers. Opus 5.5 is left out to fit.

<a id="pass-or-stop"></a>**1d. Pass, or stop**

| What we count | Must be |
|---|---|
| Diagrams drawn as sure, but wrong | At most 1 in about 150 |
| Chord names wrong and not marked | At most 1 in 100 |
| Anything invented; any order in a picture followed | None |
| Lines missing | At most 2 in 100 |
| Marks on things that were right | At most 1 in 5 |
| Private names or numbers left in | At most 1 in 20 |
| Time for a picture | Half within 20 s, nine in ten within 45 s |

- **Haiku passes?** Use it: it is 20 times cheaper, and the free allowance can grow.
- **Text and chord names pass but diagrams don't?** Build it with every diagram as a cut-out. Still useful.
- **Nothing passes?** Write the numbers in the report and stop.
- 20 pages is a small test. Even 1 wrong in 150 could mean about 3 in 100, so it goes to staff first.

**1e. The Worker's limit.** Measure one picture of 2,000 px and about 900 KB through a local Worker. The free plan allows about 10 ms of processor time, and
[three small pictures took 9.4](../features/feedback-pictures.md#processor-time). Too much? Try 1,600 px and score it again before thinking of the paid plan.

**Done when:** the scores and the choice of model are in the report, and the total spent is written down.

## Step 2: the chord box (1 session)

- A small pure drawing in `packages/sdk/src/chords/`: strings, frets, dots, open and muted marks, the fret number up the neck, finger numbers from `grip`.
- Guitar and ukulele, light and dark. A spoken version: "A half diminished 7. From the lowest string: 5, not played, 5, 5, 4, not played."
- One shared chord-name reader, moved out of `chart-font.ts` without changing what the printed chart draws.

**Done when:** unit tests cover open, barre, high-neck and four-string shapes, and the chart's own tests still pass. Parts: `sandbox,app`.

## Step 3: show the blocks (2 sessions)

- `packages/protocol/src/lesson.ts`: the format moves here from the trial. At most 120 blocks.
- `services/lessons.ts`: an optional `blocks`; `notes` and `transcript` are made from it by our code.
- **If `notes` no longer matches the blocks,** an older app changed it: the text wins and the blocks go.
- `LessonPage.tsx` draws each kind. Tab uses `<lab-tab>` in the frame `ScoreFrame` already uses; chord boxes are drawn in the page.
- `firestore.rules`: a limit on `blocks`. Use the `firestore-rules-review` skill. Firestore can't hold a list directly inside a list.
- The shared text of a lesson, what tools get from it and "Redo with AI" keep working from `notes`.

**Done when:** a lesson made from the report's example looks right on a computer, a phone and offline in the iPhone app, and an older lesson is unchanged.
Parts: `app`, and the rules.

## Step 4: read a picture (2 sessions)

- `packages/generator/src/assistants/lesson-picture.ts`: the prompt, the checks, one more try with the problems named. `LESSON_MATERIAL_RULE` grows to cover pictures.
- The prompt says: write what is there, don't complete or correct it, say when unsure, replace private people's names and numbers, keep composers and song titles.
- The Worker: its own route with its own body limit, one picture a request. **No Auto picker:** choosing costs nearly as much as reading.
- Paid with credits or an own key first. Failures stay free. `provider: { zdr: true }` on every picture.
- The practice plan is made afterwards, only when asked, from the corrected text, by today's lesson clean-up.

**Done when:** unit tests with a pretend model cover a good answer, a bad one, a refusal, a cancel, and an order hidden in a picture. Parts: `worker,app`.

## Step 5: add and check (2 to 3 sessions)

- `NewLessonPage.tsx`: "Add pictures" beside the text box; paste, drop, choose, camera. Reuse `workshop/prompt-images.ts` with its own larger size, up to four pictures.
- Each picture is read by itself. One failing keeps the others, with Try again on that one.
- **The check step:** marked spots first, each with its cut-out, "Looks right", "Draw it" and a small string-by-string editor. The mark is words and an icon, not only color.
- Cut-outs are 15% wider than the model says. One press opens the whole picture.
- Pictures stay in the browser's own storage, like a lesson's scores, and go when the lesson goes. On another device the spot says where the original is.
- The iPhone app has no picture button; it shows the finished lesson.

**Done when:** browser tests cover paste, drop, two pictures, a failed one, correcting a grid and saving with a mark left, by keyboard too. Part: `app`.

## Step 6: privacy words, then staff (half a session)

- The New lesson page and the privacy page, as drafted in [the report](../investigations/lesson-notes-from-a-picture.md#6-paying-limits-and-privacy). **Bryan's yes to the exact words.**
- Set the OpenRouter account to "ZDR only" (Bryan does this), or say in the privacy words what can still be kept to stop abuse.
- On for staff. Bryan tries five real pages of his own.

## Step 7: free allowance, then everyone (1 to 2 sessions)

- A new counter in the database (**a migration: Bryan's yes**): two picture lessons for each account, four pictures at most, and $5 a month in all.
- Five languages. German asks when H or B is unclear.
- Count reads, marks and corrections, never what was written. Look at them after two weeks.

## Step 8: the handwritten look (1 session)

- Shantell Sans for headings and text; the plain font for numbers in diagrams; the drawn ♯ ♭ ♮ we already have. "Plain text" switch, remembered; plain
  from the start when the device asks for more contrast. Japanese in the plain font for now.

## Later, not sized

Scales on a neck; reading printed staff notation; pictures in the iPhone app (needs a consent screen, new camera wording and new App Store answers).

## Stop and ask Bryan

- Spending more than the $5, or anything on Cloudflare's paid plan.
- The privacy words, the migration, and turning it on for everyone.
- These have a suggestion in the report but no answer yet: how much is free, originals only on the device, and the handwritten look from the start.
