import { LabElement, escapeHtml, numberAttr, emit, scrollCue } from "./shared";

/** The <lab-pads> element. */
export function pads() {
  // ---------- <lab-pads rows="Kick,Snare" steps="16" pattern="x...|..x."> ----------
  class Pads extends LabElement {
    #value: number[][] = [];
    protected subscribe() { this.cleanups.push(scrollCue(this)); }
    get value() { return this.#value.map((row) => [...row]); }
    set value(rows: number[][]) {
      this.#value = rows.map((row) => row.map((v) => (v === 2 ? 2 : v ? 1 : 0)));
      if (this.built) this.#render();
    }
    get steps() { return Math.max(1, Math.floor(numberAttr(this, "steps", 16))); }
    protected build() {
      const names = (this.getAttribute("rows") ?? "").split(",").map((name) => name.trim()).filter(Boolean);
      const rowCount = Math.max(1, names.length);
      if (this.#value.length === 0) {
        const pattern = (this.getAttribute("pattern") ?? "").split("|");
        this.#value = Array.from({ length: rowCount }, (_, r) =>
          Array.from({ length: this.steps }, (_, s) => {
            const char = pattern[r]?.[s];
            return char === "X" ? 2 : char === "x" ? 1 : 0;
          }));
      }
      this.addEventListener("click", (event) => {
        const pad = (event.target as HTMLElement).closest<HTMLElement>(".lab-pad");
        if (!pad || !this.contains(pad)) return;
        const r = Number(pad.dataset.row);
        const s = Number(pad.dataset.step);
        const row = this.#value[r];
        if (!row) return;
        row[s] = ((row[s] ?? 0) + 1) % 3;
        this.#render();
        emit(this, "change", { value: this.value, row: r, step: s });
      });
      this.#render();
    }
    #render() {
      const names = (this.getAttribute("rows") ?? "").split(",").map((name) => name.trim()).filter(Boolean);
      this.innerHTML = this.#value.map((row, r) => `
        <div class="lab-pads-row">
          ${names.length ? `<span class="lab-pads-name">${escapeHtml(names[r] ?? "")}</span>` : ""}
          ${row.map((v, s) => `<button type="button" class="lab-pad v${v}${s > 0 && s % 4 === 0 ? " group" : ""}${s % 8 === 0 ? " line" : ""}" data-row="${r}" data-step="${s}" aria-label="${escapeHtml(names[r] ?? "Row " + (r + 1))} step ${s + 1}" aria-pressed="${v > 0}"></button>`).join("")}
        </div>`).join("");
    }
    /** Outline step `index` across all rows (the playhead). */
    highlight(index: number) {
      this.querySelectorAll<HTMLElement>(".lab-pad").forEach((pad) => pad.classList.toggle("now", Number(pad.dataset.step) === index));
    }
    clear() { this.querySelectorAll(".lab-pad.now").forEach((pad) => pad.classList.remove("now")); }
  }
  return Pads;
}
