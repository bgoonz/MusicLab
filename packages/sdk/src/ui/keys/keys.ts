/**
 * Keyboard shortcuts every tool gets (and a foot pedal that sends keys):
 * - K starts and stops: the tool's <lab-play-button>, or else its main (.lab-primary) button, unless that has
 *   `data-no-shortcut` (one that starts nothing, such as Save PDF: Space there scrolls the page). When a
 *   <lab-keyboard> is on screen, K plays its C instead (the computer-keyboard piano, computer-keys.ts).
 * - Space does the same, unless the tool uses Space itself (tapping the beat) or a button, link or tick box
 *   has focus (then Space presses that control, as usual). On a slider it starts and stops.
 * - 1–9 pick the n-th answer in the visible `.lab-choices`.
 * - Enter presses the visible Next (`button.lab-next`), also right after an answer was clicked (U3).
 * - Escape stops a running `<lab-play-button escape-stops>`: a tool that taps with Space while it runs (U3).
 * - ? shows (and hides) the list of every key the tool offers (keys-overlay.ts).
 *
 * None of them while typing in a box or on a list (typing.ts).
 *
 * The listener is on `window`, so it runs after the tool's own `document` listeners: a key the tool
 * handled (`preventDefault()`) is left alone.
 */

import { digitKey } from "@practice-lab/protocol";
import { computerKeys } from "./computer-keys";
import { keysShown, toggleKeys } from "./keys-overlay";
import { isTyping } from "./typing";

/** Elements where Space and Enter already mean something (press, toggle, open). */
const INTERACTIVE = `button, input[type='button'], input[type='submit'], input[type='reset'], a[href], summary, [role='button'], [role='checkbox'], [role='radio'], [role='slider'], [role='tab'], [tabindex]:not([tabindex='-1'])`;

/** Space ticks these; Enter does nothing on them. */
const TICKED = "input[type='checkbox'], input[type='radio']";

const shown = (element: Element) =>
  element.getClientRects().length > 0 && !element.closest("[hidden], [inert]");

/** The control Start/Stop presses: the first visible play button, else the first visible main button. */
export function startStopTarget(
  root: ParentNode = document,
): HTMLButtonElement | null {
  for (const button of root.querySelectorAll<HTMLButtonElement>(
    "lab-play-button button, button.lab-primary:not([data-no-shortcut])",
  )) {
    if (shown(button) && !button.disabled) return button;
  }
  return null;
}

/** The n-th (1-based) answer in the first visible `.lab-choices` that has any. */
export function choiceTarget(
  n: number,
  root: ParentNode = document,
): HTMLButtonElement | null {
  for (const group of root.querySelectorAll(".lab-choices")) {
    if (!shown(group)) continue;
    const choices = [
      ...group.querySelectorAll<HTMLButtonElement>(
        ":scope > button:not(.placeholder)",
      ),
    ].filter(shown);
    if (!choices.length) continue;
    const choice = choices[n - 1];
    return choice && !choice.disabled ? choice : null;
  }
  return null;
}

/** The Next button Enter presses: the first visible, enabled `button.lab-next`. */
export function nextTarget(
  root: ParentNode = document,
): HTMLButtonElement | null {
  for (const button of root.querySelectorAll<HTMLButtonElement>(
    "button.lab-next",
  )) {
    if (shown(button) && !button.disabled) return button;
  }
  return null;
}

/** The Stop Escape presses: a visible, running `<lab-play-button escape-stops>`. */
export function escapeStopTarget(
  root: ParentNode = document,
): HTMLButtonElement | null {
  for (const element of root.querySelectorAll<
    HTMLElement & { playing?: boolean }
  >("lab-play-button[escape-stops]")) {
    const button = element.querySelector<HTMLButtonElement>("button");
    if (element.playing && button && shown(button) && !button.disabled)
      return button;
  }
  return null;
}

let installed = false;

export function installShortcuts() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("keydown", (event) => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    const target = event.target instanceof Element ? event.target : null;
    if (isTyping(target)) return;
    if (
      event.key === "?" &&
      (keysShown() || !document.querySelector("dialog[open]"))
    ) {
      event.preventDefault();
      toggleKeys();
      return;
    }
    if (document.querySelector("dialog[open]")) return;
    let button: HTMLButtonElement | null = null;
    if (event.key === "k" || event.key === "K")
      button = computerKeys.claims(event) ? null : startStopTarget();
    else if (event.key === " ")
      // A slider has no use for Space, so there it starts and stops; a tick box does.
      button = target?.closest(`${INTERACTIVE}, ${TICKED}`)
        ? null
        : startStopTarget();
    else if (Number(digitKey(event)) > 0)
      button = choiceTarget(Number(digitKey(event)));
    else if (event.key === "Enter")
      // Enter on a focused control presses it, as usual; after an answer the focus is on that answer,
      // so Enter there goes to Next.
      button =
        target?.closest(INTERACTIVE) && !target.closest(".lab-choices")
          ? null
          : nextTarget();
    else if (event.key === "Escape") button = escapeStopTarget();
    if (!button) return;
    event.preventDefault();
    button.click();
  });
}
