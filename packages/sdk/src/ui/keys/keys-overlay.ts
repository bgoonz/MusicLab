/**
 * "?" lists every keyboard key the tool offers (pass 3 H2), as most music and video apps do. The list is
 * built when it opens, from what is on screen then:
 *
 * - the tool's own keys: `lab.keys.add("T", "Tap the tempo")`, and any shown element with
 *   `aria-keyshortcuts` (named by its label: `<button aria-keyshortcuts="Space">Clean rep</button>`);
 * - the built-in ones (ui/keys.ts): K and Space for the Start/Stop button, 1–9 for answers, the
 *   computer-keyboard piano (computer-keys.ts), Escape out of full page, and "?" itself.
 *
 * A key the tool names itself replaces the built-in line for that key (the Looper's Space is its pedal,
 * not Start/Stop). The list is a modal `<dialog>`: Escape, "?" or Close shuts it, and keys pressed while
 * it is open never reach the tool.
 */

import { computerKeys } from "./computer-keys";
import {
  choiceTarget,
  escapeStopTarget,
  nextTarget,
  startStopTarget,
} from "./keys";

export interface KeyLine {
  /** The keys, as printed on them ("K", "Space", "1–9"). */
  keys: string[];
  /** What they do. */
  label: string;
}

const declared = new Set<KeyLine>();

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );

/** A key (or keys) the tool handles itself, for the "?" list. Returns a function that removes it. */
export function addKey(keys: string | readonly string[], label: string) {
  const list = (typeof keys === "string" ? [keys] : [...keys])
    .map((key) => printed(String(key)))
    .filter(Boolean);
  if (!list.length || typeof label !== "string" || !label.trim())
    throw new RangeError(
      'lab.keys.add needs a key and what it does, e.g. lab.keys.add("T", "Tap the tempo").',
    );
  const line: KeyLine = { keys: list, label: label.trim().slice(0, 120) };
  declared.add(line);
  return () => {
    declared.delete(line);
  };
}

/** How a key is printed: " " → "Space", "Escape" → "Esc", a letter in capitals. */
export function printed(key: string): string {
  const trimmed = key === " " ? "Space" : key.trim();
  if (/^space(bar)?$/i.test(trimmed)) return "Space";
  if (/^escape$/i.test(trimmed)) return "Esc";
  if (trimmed.length === 1) return trimmed.toUpperCase();
  return trimmed;
}

const shown = (element: Element) =>
  element.getClientRects().length > 0 && !element.closest("[hidden], [inert]");

function nameOf(element: Element): string {
  const label =
    element.getAttribute("aria-label") ||
    element.getAttribute("title") ||
    element.textContent ||
    "";
  return label.replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Every key the tool offers right now, the tool's own first. */
export function listKeys(root: Document = document): KeyLine[] {
  const start = startStopTarget(root);
  const own: KeyLine[] = [...declared];
  for (const element of root.querySelectorAll("[aria-keyshortcuts]")) {
    // The built-in lines cover the Start/Stop button and the piano's keys.
    if (element === start || element.closest("lab-keyboard, dialog")) continue;
    if (!shown(element)) continue;
    const label = nameOf(element);
    const keys = (element.getAttribute("aria-keyshortcuts") ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .map(printed);
    if (label && keys.length) own.push({ keys, label });
  }
  const taken = new Set(own.flatMap((line) => line.keys));
  const free = (keys: string[]) => keys.filter((key) => !taken.has(key));
  const lines = [...own];

  const piano = (() => {
    try {
      return computerKeys.refresh();
    } catch {
      return null;
    }
  })();
  if (start) {
    // With a keyboard on screen, K plays its C (computer-keys.ts); Space still starts and stops.
    const keys = free(piano ? ["Space"] : ["K", "Space"]);
    const name = nameOf(start);
    if (keys.length)
      lines.push({
        keys,
        label: name ? `Start or stop (${name})` : "Start or stop",
      });
  }
  if (choiceTarget(1, root) && free(["1"]).length)
    lines.push({ keys: ["1–9"], label: "Pick an answer" });
  if (nextTarget(root) && free(["Enter"]).length)
    lines.push({ keys: ["Enter"], label: "Next" });
  if (escapeStopTarget(root) && free(["Esc"]).length)
    lines.push({ keys: ["Esc"], label: "Stop" });
  if (piano) {
    lines.push(
      ...[
        {
          keys: free(["A", "S", "D", "F", "G", "H", "J", "K", "L"]),
          label: "Play the white keys, from C",
        },
        {
          keys: free(["W", "E", "T", "Y", "U", "O", "P"]),
          label: "Play the black keys",
        },
        { keys: free(["Z", "X"]), label: "Octave down, octave up" },
      ].filter((line) => line.keys.length),
    );
  }
  if (root.documentElement.hasAttribute("data-lab-full-page"))
    lines.push({ keys: ["Esc"], label: "Leave full page" });
  lines.push({ keys: ["?"], label: "Show or hide this list" });
  return lines;
}

const STYLE = `
dialog.lab-keys-dialog {
  width: min(28rem, calc(100vw - 2 * var(--lab-space-4, 16px))); max-width: none; padding: 0;
  border: 1px solid var(--lab-line, #e8e4db); border-radius: var(--lab-radius-lg, 16px);
  background: var(--lab-surface, #fff); color: var(--lab-ink, #16181d); box-shadow: var(--lab-shadow-pop, none);
}
dialog.lab-keys-dialog::backdrop { background: rgb(0 0 0 / 0.45); }
.lab-keys-body { display: grid; gap: var(--lab-space-3, 12px); padding: var(--lab-space-5, 20px); }
.lab-keys-body > * { margin: 0; }
.lab-keys-body h2 { font-size: var(--lab-text-xl, 18px); }
.lab-keys-body table { border-collapse: collapse; width: 100%; }
.lab-keys-body th, .lab-keys-body td { text-align: start; vertical-align: top; padding: var(--lab-space-1h, 6px) 0; border-top: 1px solid var(--lab-line, #e8e4db); }
.lab-keys-body th { font-weight: 400; padding-inline-end: var(--lab-space-3, 12px); width: 40%; }
.lab-keys-body kbd {
  display: inline-block; min-width: 1.6em; margin: 0 2px 2px 0; padding: 1px 6px; text-align: center;
  border: 1px solid var(--lab-line-strong, #d8d3c8); border-bottom-width: 2px; border-radius: var(--lab-radius-xs, 4px);
  background: var(--lab-sunken, #fcfbf8);
}
.lab-keys-body .lab-keys-actions { display: flex; justify-content: flex-end; }
.lab-keys-body button { min-height: 44px; }
`;

let dialog: HTMLDialogElement | null = null;

function ensureStyle() {
  if (document.getElementById("lab-keys-style")) return;
  const style = document.createElement("style");
  style.id = "lab-keys-style";
  style.textContent = STYLE;
  document.head.append(style);
}

/** Whether the list is open. */
export function keysShown(): boolean {
  return Boolean(dialog?.open);
}

/** Open the list of keys (or refresh it when it is open). */
export function showKeys() {
  if (typeof document === "undefined") return;
  const lines = listKeys();
  ensureStyle();
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.className = "lab-keys-dialog";
    dialog.setAttribute("aria-labelledby", "lab-keys-title");
    // Keys pressed in the list are the list's: "?" shuts it, and the tool never hears them.
    dialog.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "?") {
        event.preventDefault();
        hideKeys();
      }
    });
    // Escape closes the dialog at once but its close event comes a task later; "?" pressed in between
    // opens the same dialog again, so the event only tidies up a dialog that is still shut (18 December).
    dialog.addEventListener("close", (event) => {
      const closed = event.currentTarget as HTMLDialogElement;
      if (closed.open) return;
      closed.remove();
      if (dialog === closed) dialog = null;
    });
    dialog.addEventListener("click", (event) => {
      // A click on the backdrop (outside the body) or on Close.
      const target = event.target as Element | null;
      if (target === dialog || target?.closest("[data-action='close']"))
        hideKeys();
    });
  }
  const rows = lines
    .map(
      (line) =>
        `<tr><th scope="row">${line.keys.map((key) => `<kbd>${escapeHtml(key)}</kbd>`).join(" ")}</th><td>${escapeHtml(line.label)}</td></tr>`,
    )
    .join("");
  dialog.innerHTML = `<div class="lab-keys-body">
    <h2 id="lab-keys-title">Keyboard keys</h2>
    <table><tbody>${rows}</tbody></table>
    <p class="lab-muted">They work whenever you're not typing in a box. A foot pedal or remote that sends these keys works too.</p>
    <div class="lab-keys-actions"><button type="button" data-action="close">Close</button></div>
  </div>`;
  if (!dialog.isConnected) document.body.append(dialog);
  if (!dialog.open) {
    try {
      dialog.showModal();
    } catch {
      dialog.setAttribute("open", "");
    }
  }
  dialog.querySelector<HTMLButtonElement>("[data-action='close']")?.focus();
}

/** Close the list of keys. */
export function hideKeys() {
  if (!dialog) return;
  const open = dialog;
  if (open.open) {
    try {
      open.close();
    } catch {
      open.removeAttribute("open");
    }
  }
  open.remove();
  dialog = null;
}

export function toggleKeys() {
  if (keysShown()) hideKeys();
  else showKeys();
}
