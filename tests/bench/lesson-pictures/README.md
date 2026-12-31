# Lesson notes from a picture: the test set and its scoring

Step 1 of [the plan](../../../docs/investigations/lesson-notes-from-a-picture.md#build-plan). No AI is asked and nothing here costs money.
Every page, name and number is made up. **Real people's notes never go in this folder: the repository is public.**

```bash
npx tsx tests/bench/lesson-pictures/trial.ts
```

That scores the saved stand-in answers, which were written by hand with typical mistakes in them. They say nothing about any model.

## The four pieces

| Piece        | Where                                                                                                                    | To replace it                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| The format   | `packages/protocol/src/ai/lesson-picture.ts`                                                                             | Then `units.ts`, `checks.ts` and the answers in `pages.ts` |
| Our checks   | `packages/sdk/src/lesson-picture/`                                                                                       | Only `run.ts` calls them                                   |
| The test set | `pages.ts` (what is on each page), `draw.ts`, `pictures/`                                                                | Any `<name>.jpg` with a `<name>.json` like the ones there  |
| The scoring  | `score.ts` (counts, knows no format), `units.ts` (cuts a reading into single things), `targets.ts` (what is good enough) | `run.ts` joins them                                        |

`trial.ts` prints, `ask.ts` is the only place a model would be asked, and `worker-cost/` measures the Worker.

## Changing a page

Change it in `pages.ts`, then draw it again. The right answer is written beside the picture, with every block's place measured in the drawing.

```bash
npx tsx tests/bench/lesson-pictures/draw.ts smudged
```

In Claude's cloud put `CHROMIUM=/opt/pw-browsers/chromium` in front. A test fails when a page and its right answer no longer agree.

The fonts are Patrick Hand, Caveat and Kalam (`fonts/`, each with its licence, OFL 1.1), and Petaluma Script from the packages for ♭ and ø.

## How it counts

- One thing at a time: a chord name, a bar line, a line of text, a whole grid, a whole tab line.
- **WRONG UNSAID** is the one that matters: wrong or invented, with no mark. A reader that is certain about something nobody can read
  counts there too, even when it guesses what was meant.
- Everything is counted twice: by the reader's own word, and with our checks' marks added. The difference is what the checks are worth.
- A diagram that isn't read but cut out of the picture is "as picture": safe, not right.
- Chord names count as written: H7 answered as B7 is wrong. Capitals, commas and the kind of flat sign don't matter.
- One tab line split in two by a reader counts as one wrong and one invented.

## Asking a real model

Not possible yet, on purpose. `ask.ts` refuses without `--yes-spend-money` and a `--limit` of at most $5, refuses a question that could
go past the limit, and has no reader connected. Step 2 connects one, when Bryan says go. A key with its own $5 limit is the second lock.
