/** How a page scrolls to something: at once for someone who asked their device for less motion. */
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";

/** After a name field in a list row closes by Enter or Escape: the keyboard stays in that row. */
export function backToRow(field: HTMLElement) {
  const row = field.closest("li");
  setTimeout(() => {
    if (!document.activeElement || document.activeElement === document.body)
      row?.querySelector<HTMLElement>("button")?.focus();
  });
}
