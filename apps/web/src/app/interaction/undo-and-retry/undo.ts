import { WRITE_WAIT_MS, sentOrQueued } from "../../../services/firestore/queued-write";

/**
 * The Undo message (docs/plans/intuitive-app.md U5, interaction standard rule 5): removing something small
 * happens at once, and this message offers to bring it back. Kept apart from the component so any code
 * (a hook, a service, an engine's callback) can raise one without loading React.
 *
 * `showUndo` is for a removal that can be brought back; `showNotice` is the same bar with nothing to
 * press, for a failure that used to be a browser pop-up. One message shows at a time: a newer one
 * replaces the older (the older removal is simply final by then).
 */
export interface UndoNote {
  id: number;
  message: string;
  /** Brings the removed thing back. Missing for a plain notice. */
  onUndo?: () => void | Promise<unknown>;
  /** The button's label; "Undo" when left out. */
  undoLabel?: string;
  tone: "undo" | "notice";
}

/** How long a message stays unless the pointer or focus is on it. */
export const UNDO_MS = 8_000;

let current: UndoNote | null = null;
let counter = 0;
/** How Undo is doing for the message that shows. Here, not in the component, which starts anew as a dialog opens or closes. */
let work: "" | "busy" | "failed" = "";
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

export function showUndo(options: {
  message: string;
  onUndo: () => void | Promise<unknown>;
  undoLabel?: string;
}): number {
  current = { id: ++counter, tone: "undo", ...options };
  work = "";
  emit();
  return counter;
}

/**
 * For a removal nothing can bring back: Undo calls it off, and `forGood` does it once the message has gone
 * without that (closed, timed out, or replaced). A page closed first never does it.
 */
export function showUndoFirst({
  forGood,
  ...options
}: Parameters<typeof showUndo>[0] & { forGood: () => void }): number {
  const id = showUndo(options);
  const note = current!;
  const stop = subscribeUndo(() => {
    if (current === note) return;
    stop();
    if (!pressed.has(note)) forGood();
  });
  return id;
}

/** A message with no Undo: what went wrong, where a browser alert used to be. */
export function showNotice(message: string): number {
  current = { id: ++counter, tone: "notice", message };
  work = "";
  emit();
  return counter;
}

/** Undo at work or done. */
const undone = new WeakSet<UndoNote>();
/** Undo was asked for, whether it worked or not: what waits for it (showUndoFirst) is never done for good. */
const pressed = new WeakSet<UndoNote>();

/**
 * Presses the message's button: `onUndo` runs once, however often it is pressed. False for a press too many.
 * One that failed can be pressed again.
 */
export async function runUndo(note: UndoNote): Promise<boolean> {
  if (undone.has(note)) return false;
  undone.add(note);
  pressed.add(note);
  try {
    await note.onUndo?.();
  } catch (error) {
    undone.delete(note);
    throw error;
  }
  return true;
}

/**
 * Presses Undo, but doesn't wait for ever: a write made offline is kept on the device, and its promise only
 * settles once the server has it. False for a press too many. A failure in time throws; a later one goes to `failedLate`.
 */
export async function undoInTime(
  note: UndoNote,
  failedLate: () => void,
  ms = WRITE_WAIT_MS,
): Promise<boolean> {
  if (undone.has(note)) return false;
  const work = runUndo(note);
  if (!(await sentOrQueued(work, ms))) work.catch(failedLate);
  return true;
}

/**
 * What the message's button does: Undo, then the message goes, or says that it failed (`undoWork`). `failedLate` is told
 * of a failure the message can't show, as it has gone.
 */
export async function pressUndo(
  note: UndoNote,
  failedLate: () => void,
): Promise<void> {
  const say = (now: typeof work) => {
    if (current !== note) return;
    work = now;
    emit();
  };
  say("busy");
  try {
    if (await undoInTime(note, failedLate)) dismissUndo(note.id);
  } catch {
    if (current === note) say("failed");
    else failedLate();
  }
}

export const undoWork = () => work;

/** Hide the message; with an id, only if that message is still the one showing. */
export function dismissUndo(id?: number) {
  if (current && (id === undefined || current.id === id)) {
    current = null;
    work = "";
    emit();
  }
}

export function currentUndo(): UndoNote | null {
  return current;
}

export function subscribeUndo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
