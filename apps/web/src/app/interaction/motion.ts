/** How a page scrolls to something: at once for someone who asked their device for less motion. */
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";

/**
 * After a press that takes away, or greys out, what held the keyboard: it goes to what `find` finds once the page
 * is drawn, instead of back to the top of the page. Nothing happens when the focus is somewhere already.
 * After a wait (a save, say) use `preventScroll`: someone with a mouse may be further down by then.
 */
export function focusIfLost(
  find: () => HTMLElement | null | undefined,
  options?: FocusOptions,
) {
  setTimeout(() => {
    if (!document.activeElement || document.activeElement === document.body)
      find()?.focus(options);
  });
}

/** After a name field in a list row closes by Enter or Escape: the keyboard stays in that row. */
export function backToRow(field: HTMLElement) {
  const row = field.closest("li");
  focusIfLost(() => row?.querySelector<HTMLElement>("button"));
}
