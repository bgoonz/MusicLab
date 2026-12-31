/**
 * What the one retry notice shows (RetryNotice.tsx draws it, docs/retries.md): every failure on the page
 * that a press of Try again may mend. Kept apart from the component so the choosing can be tested.
 */
import type { ReactNode } from "react";

export interface RetryNote {
  id: number;
  /** What didn't work, as a sentence (or, with `label`, what is ready). */
  message: string;
  /** Why, and what may help. */
  detail?: string;
  /** Another way on, beside Try again (a link). */
  extra?: ReactNode;
  /** Only reads something: several of these are mended with one press. */
  reads: boolean;
  retry: () => void;
  /** Good news instead of a failure, with its own button (Song Studio's "Your song is ready"): it waits behind failures.
   * An empty one: a failure with nothing to try again here, only its `extra`. */
  label?: string;
  close: () => void;
  testId: string;
}

let notes: readonly RetryNote[] = [];
let counter = 0;
const listeners = new Set<() => void>();

function set(next: readonly RetryNote[]) {
  notes = next;
  for (const listener of listeners) listener();
}

/** Shows a failure until the returned function is called. */
export function raiseRetry(note: Omit<RetryNote, "id">): () => void {
  const id = ++counter;
  set([...notes, { ...note, id }]);
  return () => set(notes.filter((other) => other.id !== id));
}

export const currentRetries = (): readonly RetryNote[] => notes;

export function subscribeRetries(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The failures the one notice speaks for now: one that does more than read is shown alone, the newest
 * first; otherwise all the reads together, as a lost connection usually fails several at once. News waits for them.
 */
export function notesToShow(every: readonly RetryNote[]): readonly RetryNote[] {
  const all = every.filter((note) => !note.label);
  if (!all.length) return every.slice(-1);
  const alone = all.filter((note) => !note.reads).at(-1);
  return alone ? [alone] : all;
}
