import { composing } from "@practice-lab/protocol";
import { useEffect, type KeyboardEvent, type RefObject } from "react";

/** Where a key moves the focus in an open menu of `count` commands, from `at` (-1: none yet); null for any other key. */
export function menuStep(
  key: string,
  at: number,
  count: number,
): number | null {
  if (count === 0) return null;
  switch (key) {
    case "ArrowDown":
      return (at + 1) % count;
    case "ArrowUp":
      return at <= 0 ? count - 1 : at - 1;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/** The commands that can be chosen now: not greyed out, nor hidden on this width of screen. */
const itemsIn = (menu: HTMLElement | null) =>
  [
    ...(menu?.querySelectorAll<HTMLElement>(
      '[role="menuitem"]:not(:disabled)',
    ) ?? []),
  ].filter((item) => item.getClientRects().length > 0);

/**
 * What a screen reader says of a menu (`role="menu"`): opening it puts the focus on its first command, unless a
 * search box in it has it, and the arrow keys, Home and End move through them. Returns the menu's `onKeyDown`.
 */
export function useMenuKeys(
  menu: RefObject<HTMLElement | null>,
  open: boolean,
) {
  useEffect(() => {
    if (open && !menu.current?.contains(document.activeElement))
      itemsIn(menu.current)[0]?.focus({ preventScroll: true });
  }, [open, menu]);
  return (event: KeyboardEvent<HTMLElement>) => {
    // The arrows choose between words while one is composed (Japanese, Chinese, Korean).
    if (composing(event)) return;
    // In a search box Home and End move through the words.
    if (
      event.target instanceof HTMLInputElement &&
      !event.key.startsWith("Arrow")
    )
      return;
    const items = itemsIn(menu.current);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = menuStep(event.key, at, items.length);
    if (to === null) return;
    event.preventDefault();
    items[to]?.focus();
  };
}
