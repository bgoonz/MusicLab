/** How far a finger may move between down and up, in pixels, and still be one press. */
const STILL = 12;

/**
 * A press on a score counts for what was under the finger as it went down. While a score plays, the page glides to
 * each new line: a press then goes down on one clef and comes up over another, or over the music. The browser gives
 * that click to neither clef, or to a bar nobody pressed.
 *
 * `clef` is told the clef pressed (its button's `data-stave`) when the browser wouldn't tell the button itself.
 */
export function sheetPresses(
  container: HTMLElement,
  clef: (stave: string) => void,
) {
  const listening = new AbortController();
  const on = { capture: true, signal: listening.signal };
  const staveOf = (target: EventTarget | null) =>
    target instanceof Element
      ? (target.closest<HTMLElement>(".lab-sheet-clefs button")?.dataset
          .stave ?? null)
      : null;
  /** A place in the drawing, wherever the page or the score is scrolled. */
  const place = (clientX: number, clientY: number) => {
    const outer = container.getBoundingClientRect();
    return {
      x: clientX - outer.left - container.clientLeft + container.scrollLeft,
      y: clientY - outer.top - container.clientTop + container.scrollTop,
    };
  };
  const apart = (a: MouseEvent, b: MouseEvent) =>
    Math.min(
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      // In a frame that the page around it scrolls, only the place on the screen stays the same.
      Math.hypot(a.screenX - b.screenX, a.screenY - b.screenY),
    );

  let down: {
    event: PointerEvent;
    at: { x: number; y: number };
    stave: string | null;
  } | null = null;
  /** The click being handled now, and where its press went down. */
  let click: { event: MouseEvent; at: { x: number; y: number } } | null = null;

  container.addEventListener(
    "pointerdown",
    (event) => {
      down =
        event.isPrimary && event.button === 0
          ? {
              event,
              at: place(event.clientX, event.clientY),
              stave: staveOf(event.target),
            }
          : null;
    },
    on,
  );
  // On the document: the finger may come up beside the score.
  container.ownerDocument.addEventListener(
    "click",
    (event) => {
      const press = down;
      // A key's click, or a program's, has no finger behind it.
      if (!press || !event.detail) return;
      down = null;
      if (apart(press.event, event) > STILL) return;
      if (press.stave !== null) {
        if (staveOf(event.target) === press.stave) return;
        event.stopPropagation();
        clef(press.stave);
        return;
      }
      const now = { event, at: press.at };
      click = now;
      setTimeout(() => {
        if (click === now) click = null;
      });
    },
    on,
  );

  return {
    /** The place in the drawing a click is for: where its press went down. */
    at(clientX: number, clientY: number) {
      return click?.event.clientX === clientX && click.event.clientY === clientY
        ? click.at
        : place(clientX, clientY);
    },
    stop: () => listening.abort(),
  };
}
