/**
 * What covers the whole window, while something does: a tool in full page, a video in full page, a dialog
 * (Modal.tsx). In the browser's real full screen only what is inside that element is drawn, and behind a dialog
 * nothing can be pressed, so the Undo message moves into it (UndoMessage.tsx).
 */
let covers: readonly HTMLElement[] = [];
const listeners = new Set<() => void>();

function set(next: readonly HTMLElement[]) {
  covers = next;
  for (const listener of listeners) listener();
}

/** From now until the function it returns is called, `element` covers the window (over any earlier one). */
export function coverPage(element: HTMLElement): () => void {
  set([...covers, element]);
  return () => {
    const at = covers.lastIndexOf(element);
    if (at >= 0) set(covers.filter((_, i) => i !== at));
  };
}

export const currentCover = (): HTMLElement | null => covers.at(-1) ?? null;

export function subscribeCover(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
