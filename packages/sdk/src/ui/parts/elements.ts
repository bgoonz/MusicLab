/**
 * The shared tool parts (intuitive-app plan U3, stage A), so a tool doesn't write them by hand:
 *
 * - `<lab-settings-section>`: the one closed section named Settings (a `details#advanced` card, which the
 *   phone's Settings panel takes in).
 * - `<lab-mode-switch>`: the mode switch, a segmented control, first in the tool.
 * - `<lab-progress-row>`: Score, Streak and Best in one row, then a closed "Your progress" section.
 *
 * The Start button is `<lab-play-button kind="start">` (elements/play-button.ts); the answer words are
 * `lab.answer` (answer.ts); Enter for Next and Escape for Stop are in ui/keys.ts.
 *
 * Each part builds its markup as soon as it connects (a tool's script can find `details#advanced` or the
 * mode buttons straight away) and moves the tool's own children into it, again once the page has parsed
 * any that came later.
 */
import { emit, escapeHtml, LabElement } from "../elements/shared";
import {
  createProgressCount,
  parseModes,
  parseStats,
  type ModeOption,
} from "./model";

/** Run `adopt` now, and again once the page is parsed if it still is being (children may come later). */
function adoptNowAndParsed(adopt: () => void) {
  adopt();
  if (typeof document !== "undefined" && document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", adopt, { once: true });
}

// ---------- <lab-settings-section open plain> ----------
export class SettingsSection extends LabElement {
  #details: HTMLDetailsElement | null = null;
  /** The `<details>` card (null until built). */
  get details() {
    return this.#details;
  }
  get open() {
    return this.#details?.open ?? this.hasAttribute("open");
  }
  set open(value: boolean) {
    if (this.#details) this.#details.open = !!value;
    else this.toggleAttribute("open", !!value);
  }
  protected build() {
    const details = document.createElement("details");
    details.className = "lab-card lab-settings-section";
    details.id = "advanced";
    details.open = this.hasAttribute("open");
    const summary = document.createElement("summary");
    summary.textContent = "Settings";
    details.append(summary);
    let target: HTMLElement = details;
    if (!this.hasAttribute("plain")) {
      target = document.createElement("div");
      target.className = "lab-settings";
      details.append(target);
    }
    this.#details = details;
    adoptNowAndParsed(() => {
      // The card may be in the phone's Settings panel by now: its children go in wherever it is.
      target.append(...[...this.childNodes].filter((node) => node !== details));
      if (!details.parentNode) this.append(details);
    });
  }
}

// ---------- <lab-mode-switch label="Hear" modes="Intervals, Chords" value="chords"> ----------
export class ModeSwitch extends LabElement {
  #group: HTMLElement | null = null;
  #value: string | null = null;
  /** The modes, `[{ value, label }]`. */
  get modes(): ModeOption[] {
    if (this.#group)
      return [...this.#group.querySelectorAll<HTMLButtonElement>("button")].map(
        (b) => ({
          value: b.value,
          label: (b.textContent ?? "").trim(),
        }),
      );
    return parseModes(this.getAttribute("modes"));
  }
  get value(): string {
    return (
      this.#value ?? this.getAttribute("value") ?? this.modes[0]?.value ?? ""
    );
  }
  /** Shows a mode as chosen, without a `change` event. */
  set value(next: string) {
    this.#value = String(next);
    this.#render();
  }
  get disabled() {
    return this.hasAttribute("disabled");
  }
  set disabled(value: boolean) {
    this.toggleAttribute("disabled", !!value);
    this.#render();
  }
  static get observedAttributes() {
    return ["disabled"];
  }
  attributeChangedCallback() {
    this.#render();
  }
  protected build() {
    const group = document.createElement("div");
    group.className = "lab-segmented lab-mode-switch";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", this.getAttribute("label") ?? "Mode");
    const listed = parseModes(this.getAttribute("modes"));
    group.innerHTML = listed
      .map(
        ({ value, label }) =>
          `<button type="button" value="${escapeHtml(value)}">${escapeHtml(label)}</button>`,
      )
      .join("");
    group.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("button");
      if (!button || !group.contains(button) || button.disabled) return;
      if (button.value === this.value) return;
      this.#value = button.value;
      this.#render();
      emit(this, "change", { mode: button.value });
    });
    this.prepend(group);
    this.#group = group;
    adoptNowAndParsed(() => {
      // Without `modes`, the tool's own <button value="…"> children are the modes.
      if (!listed.length)
        for (const button of this.querySelectorAll<HTMLButtonElement>(
          ":scope > button",
        )) {
          button.type = "button";
          if (!button.value) button.value = (button.textContent ?? "").trim();
          group.append(button);
        }
      this.#render();
    });
  }
  #render() {
    if (!this.#group) return;
    const value = this.value;
    const off = this.disabled;
    for (const button of this.#group.querySelectorAll<HTMLButtonElement>(
      "button",
    )) {
      button.setAttribute("aria-pressed", String(button.value === value));
      if (off) button.dataset.labModeOff = "";
      if (off) button.disabled = true;
      else if ("labModeOff" in button.dataset) {
        delete button.dataset.labModeOff;
        button.disabled = false;
      }
    }
  }
}

// ---------- <lab-progress-row stats="score streak best"> ----------
export class ProgressRow extends LabElement {
  #count = createProgressCount();
  #row: HTMLElement | null = null;
  #extra = new Map<string, string>();
  #section: HTMLDetailsElement | null = null;
  get right() {
    return this.#count.values.right;
  }
  get total() {
    return this.#count.values.total;
  }
  get streak() {
    return this.#count.values.streak;
  }
  /** The best streak. Set it to bring back a saved one. */
  get best() {
    return this.#count.values.best;
  }
  set best(value: number) {
    this.#count.setBest(value);
    this.#render();
  }
  /** `{ right, total, streak, best }`. */
  get values() {
    return this.#count.values;
  }
  /** The closed "Your progress" section (null when the row has no children to put in one). */
  get section() {
    return this.#section;
  }
  /** Count one answer. Fires `change` with the values and `newBest`. */
  answer(correct: boolean) {
    const newBest = this.#count.answer(!!correct);
    this.#render();
    emit(this, "change", { ...this.#count.values, newBest });
    return newBest;
  }
  /** A new run: score and streak back to 0 (the best stays). */
  reset() {
    this.#count.reset();
    this.#render();
    emit(this, "change", { ...this.#count.values, newBest: false });
  }
  /** Show a stat of your own, named in `stats` (`stats="score streak best time"` → `.set("time", "1:20")`). */
  set(name: string, value: unknown) {
    this.#extra.set(String(name).toLowerCase(), String(value ?? ""));
    this.#render();
  }
  protected build() {
    if (this.hasAttribute("best") && !this.#count.values.best)
      this.#count.setBest(Number(this.getAttribute("best")));
    const row = document.createElement("div");
    row.className = "lab-stats lab-progress-row";
    row.innerHTML = parseStats(this.getAttribute("stats"))
      .map(
        ([key, label]) =>
          `<div data-stat="${escapeHtml(key)}"><span class="lab-label">${escapeHtml(label)}</span><strong class="lab-num"></strong></div>`,
      )
      .join("");
    this.prepend(row);
    this.#row = row;
    adoptNowAndParsed(() => {
      const children = [...this.childNodes].filter(
        (node) =>
          node !== row &&
          node !== this.#section &&
          (node.nodeType === 1 || (node.textContent ?? "").trim()),
      );
      if (children.length) {
        if (!this.#section) {
          const details = document.createElement("details");
          details.className = "lab-card lab-your-progress";
          const summary = document.createElement("summary");
          summary.textContent = "Your progress";
          details.append(summary);
          row.after(details);
          this.#section = details;
        }
        this.#section.append(...children);
      }
    });
    this.#render();
  }
  #render() {
    if (!this.#row) return;
    const { right, total, streak, best } = this.#count.values;
    for (const cell of this.#row.querySelectorAll<HTMLElement>("[data-stat]")) {
      const key = cell.dataset.stat!;
      const text =
        key === "score"
          ? `${right} / ${total}`
          : key === "streak"
            ? String(streak)
            : key === "best"
              ? String(best)
              : (this.#extra.get(key) ?? "–");
      const strong = cell.querySelector("strong")!;
      if (strong.textContent !== text) strong.textContent = text;
    }
  }
}

/** The CSS the parts add to the base stylesheet. */
export const PARTS_CSS = `
lab-settings-section, lab-mode-switch, lab-progress-row { display: block; }
/* Empty once the phone's Settings panel has taken its card: no gap left behind in a flex or grid column. */
lab-settings-section:not(:has(> *)) { display: none; }
lab-mode-switch { display: flex; justify-content: center; }
lab-progress-row { display: grid; gap: var(--lab-space-3); }
lab-progress-row > details.lab-your-progress:not([open]) { justify-self: center; }
lab-play-button .lab-play.lab-play-words { width: auto; min-width: 9.5rem; height: 56px; border-radius: var(--lab-radius-pill, 999px);
  padding: 0 var(--lab-space-6) 0 var(--lab-space-5); display: inline-flex; gap: var(--lab-space-2); justify-content: center; align-items: center;
  font: 700 var(--lab-text-lg, 1.0625rem)/1 var(--lab-font); }
lab-play-button .lab-play.lab-play-words svg { width: 22px; height: 22px; flex: none; }
lab-play-button .lab-play.lab-play-words .lab-play-loading { width: 20px; height: 20px; flex: none; }
lab-play-button .lab-play.lab-play-words .lab-play-count { min-width: 22px; font-size: 1.4rem; }
@media (max-width: 520px) {
  lab-play-button .lab-play.lab-play-words { width: auto; height: 60px; min-width: 10rem; }
  lab-play-button .lab-play.lab-play-words svg { width: 22px; height: 22px; }
}
/* The smallest phones (375px and under; the tool's own page is about 34px narrower): beside the tempo, Start leaves
   it room for three digits. */
@media (max-width: 350px) {
  :is(lab-play-button:has(+ lab-tempo), lab-tempo + lab-play-button) .lab-play.lab-play-words { min-width: 8.5rem; }
}
`;

/** Add the parts' CSS once, after the base stylesheet so it wins over it. */
export function installPartStyles() {
  if (typeof document === "undefined" || document.getElementById("lab-parts"))
    return;
  const style = document.createElement("style");
  style.id = "lab-parts";
  style.textContent = PARTS_CSS;
  const base = document.getElementById("lab-base");
  if (base) base.after(style);
  else document.head.prepend(style);
}

/** Define the parts' elements (once per page). */
export function defineParts() {
  if (typeof customElements === "undefined") return;
  installPartStyles();
  const definitions: [string, CustomElementConstructor][] = [
    ["lab-settings-section", SettingsSection],
    ["lab-mode-switch", ModeSwitch],
    ["lab-progress-row", ProgressRow],
  ];
  for (const [name, constructor] of definitions)
    if (!customElements.get(name)) customElements.define(name, constructor);
}
