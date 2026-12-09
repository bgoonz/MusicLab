import { LabElement, escapeHtml, numberAttr, emit, scrollCue } from "./shared";

/** The <lab-pads> element. */
export function pads() {
  // ---------- <lab-pads rows="Kick,Snare" steps="16" pattern="x...|..x."> ----------
  class Pads extends LabElement {
    #value: number[][] = [];
    protected subscribe() {
      this.cleanups.push(scrollCue(this));
    }
    get value() {
      return this.#value.map((row) => [...row]);
    }
    set value(rows: number[][]) {
      this.#value = rows.map((row) =>
        row.map((v) => (v === 2 ? 2 : v ? 1 : 0)),
      );
      if (this.built) this.#render();
    }
    get steps() {
      return Math.max(1, Math.floor(numberAttr(this, "steps", 16)));
    }
    protected build() {
      const names = (this.getAttribute("rows") ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
      const rowCount = Math.max(1, names.length);
      if (this.#value.length === 0) {
        const pattern = (this.getAttribute("pattern") ?? "").split("|");
        this.#value = Array.from({ length: rowCount }, (_, r) =>
          Array.from({ length: this.steps }, (_, s) => {
            const char = pattern[r]?.[s];
            return char === "X" ? 2 : char === "x" ? 1 : 0;
          }),
        );
      }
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
        // Change the pad in place, so it keeps keyboard focus (Space or Enter again cycles it on).
        this.#paint(pad, r, s);
        emit(this, "change", { value: this.value, row: r, step: s });
      });
      this.#render();
    }
    #render() {
      const names = (this.getAttribute("rows") ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
      this.innerHTML = this.#value
        .map(
          (row, r) => `
        <div class="lab-pads-row">
          ${names.length ? `<span class="lab-pads-name">${escapeHtml(names[r] ?? "")}</span>` : ""}
          ${row.map((v, s) => `<button type="button" class="lab-pad v${v}${s > 0 && s % 4 === 0 ? " group" : ""}${s % 8 === 0 ? " line" : ""}" data-row="${r}" data-step="${s}" aria-label="${escapeHtml(this.#label(r, s, v))}" aria-pressed="${v > 0}"></button>`).join("")}
        </div>`,
        )
        .join("");
    }
    /** "Snare step 3", plus ", accent" for an accented step (aria-pressed says whether it's on). */
    #label(r: number, s: number, v: number) {
      const names = (this.getAttribute("rows") ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
      return `${names[r] ?? "Row " + (r + 1)} step ${s + 1}${v === 2 ? ", accent" : ""}`;
    }
    #paint(pad: HTMLElement, r: number, s: number) {
      const v = this.#value[r]?.[s] ?? 0;
      pad.classList.remove("v0", "v1", "v2");
      pad.classList.add(`v${v}`);
      pad.setAttribute("aria-pressed", String(v > 0));
      pad.setAttribute("aria-label", this.#label(r, s, v));
    }
    /** Outline step `index` across all rows (the playhead). */
    highlight(index: number) {
      this.querySelectorAll<HTMLElement>(".lab-pad").forEach((pad) =>
        pad.classList.toggle("now", Number(pad.dataset.step) === index),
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
