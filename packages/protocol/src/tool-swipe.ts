export type ToolDirection = "previous" | "next";

/** Observe the same gesture on the page and inside its isolated tool. Never take over scrolling. */
export function listenForToolSwipe(
  root: HTMLElement,
  go: (direction: ToolDirection) => void,
) {
  let start:
    | { x: number; y: number; time: number; id: number; vertical: boolean }
    | undefined;
  const cancel = () => {
    start = undefined;
  };
  const begin = (event: TouchEvent) => {
    cancel();
    if (!event.isTrusted || event.touches.length !== 1) return;
    const point = event.touches[0]!;
    // Leave both edges for the phone's own navigation.
    if (point.clientX < 24 || point.clientX > innerWidth - 24) return;
    for (const element of event.composedPath()) {
      if (!(element instanceof Element)) continue;
      if (
        element.matches(
          'iframe, input, select, textarea, button, a, summary, dialog, [role="dialog"], [role="slider"], [role="button"], [contenteditable], canvas, video, lab-keyboard, lab-fretboard, lab-staff-input',
        )
      )
        return;
      const style = getComputedStyle(element);
      if (
        style.touchAction === "none" ||
        (element.scrollWidth > element.clientWidth + 1 &&
          /auto|scroll/.test(style.overflowX))
      )
        return;
    }
    start = {
      x: point.clientX,
      y: point.clientY,
      time: event.timeStamp,
      id: point.identifier,
      vertical: false,
    };
  };
  const move = (event: TouchEvent) => {
    if (!start) return;
    if (event.touches.length !== 1) return cancel();
    // Chromium can replay one coordinate from the last drag across a frame boundary.
    // Reject sustained vertical movement here and check the final direction on release.
    const vertical = Math.abs(event.touches[0]!.clientY - start.y) > 50;
    if (vertical && start.vertical) return cancel();
    start.vertical = vertical;
  };
  const end = (event: TouchEvent) => {
    const first = start;
    cancel();
    const point = event.changedTouches[0];
    if (
      !first ||
      !event.isTrusted ||
      event.touches.length ||
      !point ||
      point.identifier !== first.id
    )
      return;
    const dx = point.clientX - first.x;
    const dy = point.clientY - first.y;
    const ms = event.timeStamp - first.time;
    if (
      Math.abs(dx) >= Math.max(96, Math.min(160, innerWidth * 0.3)) &&
      Math.abs(dx) >= 3 * Math.abs(dy) &&
      ms <= 450 &&
      Math.abs(dx) >= ms * 0.45
    )
      go(dx < 0 ? "next" : "previous");
  };
  const options = { passive: true, capture: true };
  root.addEventListener("touchstart", begin, options);
  root.addEventListener("touchmove", move, options);
  root.addEventListener("touchend", end, options);
  root.addEventListener("touchcancel", cancel, options);
  return () => {
    root.removeEventListener("touchstart", begin, options);
    root.removeEventListener("touchmove", move, options);
    root.removeEventListener("touchend", end, options);
    root.removeEventListener("touchcancel", cancel, options);
  };
}
