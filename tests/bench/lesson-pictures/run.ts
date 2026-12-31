/** Scores one page or a whole set of saved answers: format, our checks and the scoring joined, and nothing else. */
import { LessonReadingSchema } from "../../../packages/protocol/src/ai/lesson-picture";
import {
  checkReading,
  needsALook,
  type Problem,
} from "../../../packages/sdk/src/lesson-picture/checks";
import { rightAnswer, type SavedAnswer } from "./files";
import type { RightAnswer } from "./pages";
import { addScores, score, type Score } from "./score";
import { textsOf, unitsOf } from "./units";

export interface PageScore {
  /** The answer didn't fit the format, so nothing in it could be used. */
  unusable: boolean;
  /** Counting only the doubts the reader gave itself. */
  own: Score;
  /** Counting our checks' marks too: what a musician would see. */
  checked: Score;
  problems: Problem[];
}

export function scorePage(right: RightAnswer, answer: unknown): PageScore {
  const want = unitsOf(right.reading);
  const parsed = LessonReadingSchema.safeParse(answer);
  if (!parsed.success) {
    const nothing = score(want, [], right.mustNot);
    return { unusable: true, own: nothing, checked: nothing, problems: [] };
  }
  const reading = parsed.data;
  const problems = checkReading(reading);
  const texts = textsOf(reading);
  const own = score(want, unitsOf(reading), right.mustNot, texts);
  const checked = score(
    want,
    unitsOf(reading, (block, i) => needsALook(block, problems[i]!)),
    right.mustNot,
    texts,
  );
  return { unusable: false, own, checked, problems: problems.flat() };
}

export interface SetScore {
  pages: { name: string; score: PageScore }[];
  /** Pages without a saved answer. Not counted as wrong, but said. */
  unanswered: string[];
  own: Score;
  checked: Score;
  seconds: number[];
  usd: number;
}

export function scoreSet(
  names: readonly string[],
  answerFor: (name: string) => SavedAnswer | null,
): SetScore {
  const pages: SetScore["pages"] = [];
  const unanswered: string[] = [];
  const seconds: number[] = [];
  let usd = 0;
  for (const name of names) {
    const answer = answerFor(name);
    if (!answer) {
      unanswered.push(name);
      continue;
    }
    seconds.push(answer.seconds);
    usd += answer.usd;
    pages.push({ name, score: scorePage(rightAnswer(name), answer.reading) });
  }
  return {
    pages,
    unanswered,
    own: addScores(pages.map((p) => p.score.own)),
    checked: addScores(pages.map((p) => p.score.checked)),
    seconds: seconds.sort((a, b) => a - b),
    usd,
  };
}
