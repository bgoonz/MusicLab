import {
  LabElement,
  escapeHtml,
  numberAttr,
  emit,
  letGo,
  scrollCue,
} from "../shared";

function rowNames(element: HTMLElement) {
  return (element.getAttribute("rows") ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

/** The <lab-pads> element. */
export function pads() {
  // ---------- <lab-pads rows="Kick,Snare" steps="16" pattern="x...|..x."> ----------
  class Pads extends LabElement {
    static observedAttributes = ["rows", "steps", "pattern"];
    #value: number[][] = [];
    /** Whether the pads differ from the `pattern` attribute: tapped, or set by the tool. */
    #edited = false;
    protected subscribe() {
      this.cleanups.push(scrollCue(this));
    }
    get value() {
      return this.#value.map((row) => [...row]);
    }
    set value(rows: number[][]) {
      this.#edited = rows.length > 0;
      this.#value = rows.map((row) =>
        row.map((v) => (v === 2 ? 2 : v ? 1 : 0)),
      );
      if (this.built) this.#render();
    }
    get steps() {
      return Math.max(1, Math.floor(numberAttr(this, "steps", 16)));
    }
    /** The `pattern` attribute as pads: `rows` names by `steps`. */
    #pattern() {
      const pattern = (this.getAttribute("pattern") ?? "").split("|");
      return Array.from(
        { length: Math.max(1, rowNames(this).length) },
        (_, r) =>
          Array.from({ length: this.steps }, (_, s) => {
            const char = pattern[r]?.[s];
            return char === "X" ? 2 : char === "x" ? 1 : 0;
          }),
      );
    }
    /** A new `pattern` replaces the pads; more or fewer `rows` or `steps` keep what was tapped in. */
    attributeChangedCallback(name: string) {
      if (!this.built) return;
      if (name === "pattern") this.#edited = false;
      const before = this.#value;
      const fresh = this.#pattern();
      const rows = name === "rows" ? fresh.length : before.length;
      this.#value = !this.#edited
        ? fresh
        : Array.from({ length: rows }, (_, r) => {
            const row = before[r] ?? [];
            const steps =
              name === "steps" ? this.steps : (before[0]?.length ?? this.steps);
            return Array.from({ length: steps }, (_, s) => row[s] ?? 0);
          });
      this.#render();
    }
    protected build() {
      if (this.#value.length === 0) this.#value = this.#pattern();
      this.addEventListener("click", (event) => {
        const pad = (event.target as HTMLElement).closest<HTMLElement>(
          ".lab-pad",
        );
        if (!pad || !this.contains(pad)) return;
        const r = Number(pad.dataset.row);
        const s = Number(pad.dataset.step);
        const row = this.#value[r];
        if (!row) return;
        row[s] = ((row[s] ?? 0) + 1) % 3;
        this.#edited = true;
        // Change the pad in place, so it keeps the keyboard's focus (Space or Enter again cycles it on).
        this.#paint(pad, r, s);
        letGo(event, pad);
        emit(this, "change", { value: this.value, row: r, step: s });
      });
      this.#render();
    }
    #render() {
      const names = rowNames(this);
      this.innerHTML = this.#value
        .map(
          (row, r) => `
        <div class="lab-pads-row">
          ${names.length ? `<span class="lab-pads-name">${escapeHtml(names[r] ?? "")}</span>` : ""}
          ${row.map((v, s) => `<button type="button" class="lab-pad v${v}${s > 0 && s % 4 === 0 ? " group" : ""}${s % 8 === 0 ? " line" : ""}" data-row="${r}" data-step="${s}" aria-label="${escapeHtml(this.#label(names[r], r, s, v))}" aria-pressed="${v > 0}"></button>`).join("")}
        </div>`,
        )
        .join("");
    }
    /** "Snare step 3", plus ", accent" for an accented step (aria-pressed says whether it's on). */
    #label(name: string | undefined, row: number, step: number, level: number) {
      return `${name ?? "Row " + (row + 1)} step ${step + 1}${level === 2 ? ", accent" : ""}`;
    }
    #paint(pad: HTMLElement, r: number, s: number) {
      const v = this.#value[r]?.[s] ?? 0;
      pad.classList.remove("v0", "v1", "v2");
      pad.classList.add(`v${v}`);
      pad.setAttribute("aria-pressed", String(v > 0));
      pad.setAttribute("aria-label", this.#label(rowNames(this)[r], r, s, v));
    }
    /** Outline step `index` across all rows (the playhead). */
    highlight(index: number) {
      if (!Number.isInteger(index)) {
        this.clear();
        return;
      }
      const step = `[data-step="${index}"]`;
      this.querySelectorAll(`.lab-pad.now:not(${step})`).forEach((pad) =>
        pad.classList.remove("now"),
      );
      this.querySelectorAll(`.lab-pad${step}`).forEach((pad) =>
        pad.classList.toggle("now", true),
      );
    }
    clear() {
      this.querySelectorAll(".lab-pad.now").forEach((pad) =>
        pad.classList.remove("now"),
      );
    }
  }
  return Pads;
}
