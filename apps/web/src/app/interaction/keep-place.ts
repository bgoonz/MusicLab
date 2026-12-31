import { focusIfLost } from "./motion";

/** The page itself, for the keyboard when what was pressed has gone and nothing takes its place. */
export function pageItself(): HTMLElement | null {
  const main = document.querySelector<HTMLElement>("main");
  if (main && !main.hasAttribute("tabindex")) main.tabIndex = -1;
  return main;
}

/**
 * For a button that takes its own list row away. Call it at the press, and what it returns once the row has gone: the
 * keyboard goes to the same button of the row that took its place, else to the first button around the list.
 */
export function leaveRow(button: HTMLElement): () => void {
  const row = button.closest("li");
  const list = row?.parentElement;
  const around = list?.closest("li, section, main");
  const at = row && list ? [...list.children].indexOf(row) : 0;
  const place = row
    ? [...row.querySelectorAll("button")].indexOf(button as HTMLButtonElement)
    : 0;
  return () =>
    focusIfLost(
      () => {
        const rows = list?.isConnected ? [...list.children] : [];
        const buttons =
          rows[Math.min(at, rows.length - 1)]?.querySelectorAll("button");
        return (
          buttons?.[Math.min(place, buttons.length - 1)] ??
          around?.querySelector<HTMLElement>("button:not(:disabled)") ??
          pageItself()
        );
      },
      { preventScroll: true },
    );
}
