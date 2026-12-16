/**
 * Keyboard shortcuts every tool gets (and a foot pedal that sends keys):
 * - K starts and stops: the tool's <lab-play-button>, or else its main (.lab-primary) button. When a
 *   <lab-keyboard> is on screen, K plays its C instead (the computer-keyboard piano, computer-keys.ts).
 * - Space does the same, unless the tool uses Space itself (tapping the beat) or a control has focus
 *   (then Space presses that control, as usual).
 * - 1–9 pick the n-th answer in the visible `.lab-choices`.
 * - ? shows (and hides) the list of every key the tool offers (keys-overlay.ts).
 *
 * The listener is on `window`, so it runs after the tool's own `document` listeners: a key the tool
 * handled (`preventDefault()`) is left alone.
 */

import { computerKeys } from "./computer-keys";
import { keysShown, toggleKeys } from "./keys-overlay";

const EDITABLE =
  "input, textarea, select, [contenteditable]:not([contenteditable='false'])";
/** Elements where Space already means something (press, toggle, open). */
const INTERACTIVE = `${EDITABLE}, button, a[href], summary, [role='button'], [role='checkbox'], [role='radio'], [role='slider'], [role='tab'], [tabindex]:not([tabindex='-1'])`;

const shown = (element: Element) =>
  element.getClientRects().length > 0 && !element.closest("[hidden], [inert]");

/** The control Start/Stop presses: the first visible play button, else the first visible main button. */
export function startStopTarget(
  root: ParentNode = document,
): HTMLButtonElement | null {
  for (const button of root.querySelectorAll<HTMLButtonElement>(
    "lab-play-button button, button.lab-primary",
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
    if (target?.closest(EDITABLE)) return;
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
      button = target?.closest(INTERACTIVE) ? null : startStopTarget();
    else if (/^[1-9]$/.test(event.key))
      button = choiceTarget(Number(event.key));
    if (!button) return;
    event.preventDefault();
    button.click();
  });
}
