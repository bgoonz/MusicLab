import type { LessonLink } from "../../services/lessons/lesson-link";

/**
 * What is typed in the Workshop's box, kept for this tab. The page can be swapped or reloaded while someone signs
 * in, and Stripe Checkout leaves it altogether: the request and its lesson notes come back afterwards.
 */
const KEY = "practice-lab:typed-request";

export interface TypedRequest {
  /** The history entry it was typed on (React Router's `location.key`), and its page. */
  entry: string;
  path: string;
  prompt: string;
  lesson: string;
  /** The step of a lesson's plan it is for. */
  lessonLink?: LessonLink;
  /** Left for Stripe Checkout, which comes back to `path` as a new entry. */
  paying?: true;
}

function read(): TypedRequest | null {
  try {
    const kept = JSON.parse(
      sessionStorage.getItem(KEY) ?? "null",
    ) as TypedRequest | null;
    return typeof kept?.prompt === "string" && typeof kept.lesson === "string"
      ? kept
      : null;
  } catch {
    return null;
  }
}

export function keepTyped(typed: TypedRequest) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(typed));
  } catch {
    // No storage: the text lasts as long as the page.
  }
}

/** What was typed on this very history entry, before the page was swapped or reloaded. */
export function typedOn(entry: string): TypedRequest | null {
  const kept = read();
  return kept?.entry === entry ? kept : null;
}

/** Leaving `path` to pay: what is typed there is wanted again on the way back. */
export function keepForPayment(path: string) {
  const kept = read();
  if (kept?.path === path && (kept.prompt.trim() || kept.lesson.trim()))
    keepTyped({ ...kept, paying: true });
}

/** What was typed on `path` before leaving it to pay, or null. Typing there again ends it. */
export function typedBeforePaying(path: string): TypedRequest | null {
  const kept = read();
  return kept?.paying && kept.path === path ? kept : null;
}

/**
 * The request another page handed over, waiting for AI, once the box says something else: that is what gets
 * built. An emptied box asks for nothing.
 */
export const stillWaiting = (
  waiting: string | null,
  typed: string,
): string | null => (waiting !== null && typed.trim() ? typed : null);
