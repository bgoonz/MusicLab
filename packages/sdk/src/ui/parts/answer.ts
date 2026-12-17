/**
 * The answer wording every tool uses (the interaction standard's "Answers" line, U3 stage A):
 * "Correct", "Not quite. It's X.", a finished run's result, then "Again". `lab.answer` in a tool.
 */
import { announce } from "../announce";

/** The words themselves, for a tool that builds its own line. */
export const ANSWER_WORDS = Object.freeze({
  correct: "Correct",
  notQuite: "Not quite.",
  next: "Next",
  again: "Again",
});

function clean(answer: unknown): string {
  if (answer === null || answer === undefined) return "";
  return String(answer)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!]+$/, "");
}

/** "Correct", or "Not quite. It's X." (just "Not quite." with no answer to name). */
export function answerText(correct: boolean, answer?: unknown): string {
  if (correct) return ANSWER_WORDS.correct;
  const named = clean(answer);
  return named
    ? `${ANSWER_WORDS.notQuite} It's ${named}.`
    : ANSWER_WORDS.notQuite;
}

/** A finished run: "8 of 10 correct." */
export function resultText(right: number, total: number): string {
  const r = Math.max(0, Math.round(Number(right) || 0));
  const t = Math.max(r, Math.round(Number(total) || 0));
  return `${r} of ${t} correct.`;
}

/**
 * Show an answer in a feedback line (`.lab-feedback`): the words, coloured good or bad, and said to
 * screen readers. Returns the words.
 */
export function showAnswer(
  element: Element | null | undefined,
  correct: boolean,
  answer?: unknown,
): string {
  const text = answerText(correct, answer);
  if (element) {
    element.textContent = text;
    element.classList.toggle("lab-good", !!correct);
    element.classList.toggle("lab-bad", !correct);
  }
  announce(text);
  return text;
}

/** `lab.answer`. */
export function createAnswer() {
  return Object.freeze({
    /** The words: `{ correct, notQuite, next, again }`. */
    words: ANSWER_WORDS,
    /** "Correct", or "Not quite. It's X.". */
    text: answerText,
    /** Show it in a `.lab-feedback` line (text, colour, screen readers). */
    show: showAnswer,
    /** "8 of 10 correct." for the end of a run. */
    result: resultText,
  });
}
