import { parseTab, speakPosition, tabTuning, type TabToken } from "../tab-model";
import { escapeHtml, LabElement, MARKS, numberAttr, type Mark } from "./shared";

/** Drawing units: between strings, per beat, and the narrowest a note's column gets. */
const LINE_GAP = 12;
const BEAT_WIDTH = 28;
const MIN_COLUMN = 24;
const BAR_WIDTH = 14;
const LEFT = 34;
const TOP = 10;

/** The <lab-tab> element: guitar or bass tab on its own, with each note's string and fret chosen. */
export function tab() {
  // ---------- <lab-tab notes="3@6 0@5 2@5 | G3@4" tuning="guitar" capo="2" written scale="1.4"> ----------
  class Tab extends LabElement {
    static observedAttributes = ["notes", "tuning", "tab", "capo", "written", "scale"];
    #tokens: TabToken[] = [];
    #marks = new Map<number, Mark>();

    protected build() { this.#render(); }
    attributeChangedCallback() { if (this.built) this.#render(); }

    /** Show notes, in the text the `notes` attribute takes. */
    show(notes: string | string[]) {
      this.setAttribute("notes", Array.isArray(notes) ? notes.join(" ") : notes);
    }
    /** Notes and rests in order (bar lines left out): { positions: [{ string, fret, midi }], midi, beats, rest }. */
    get notes() {
      return this.#tokens
        .filter((token) => token.kind !== "bar")
        .map((token) => {
          const positions = token.kind === "note" ? token.positions.map((p) => ({ ...p })) : [];
          return { positions, midi: positions.map((p) => p.midi), beats: token.beats, rest: token.kind === "rest" };
        });
    }
    /** Mark notes by index in .notes: "active" (the one playing), "good", "bad" or "hint". */
    highlight(indexes: number | number[], mark: Mark = "active") {
      for (const index of Array.isArray(indexes) ? indexes : [indexes]) this.#marks.set(index, mark);
      this.#paint();
    }
    /** Clear marks (all, or one kind). */
    clear(mark?: Mark) {
      for (const [index, value] of [...this.#marks]) if (!mark || value === mark) this.#marks.delete(index);
      this.#paint();
    }

    #tuning() {
      return this.getAttribute("tuning") || this.getAttribute("tab") || "guitar";
    }

    #render() {
      const tuning = tabTuning(this.#tuning());
      this.#tokens = parseTab(this.getAttribute("notes"), { tuning: this.#tuning(), capo: numberAttr(this, "capo", 0), written: this.hasAttribute("written") });
      this.#marks.clear();
      const strings = tuning.length;
      const bottom = TOP + (strings - 1) * LINE_GAP;
      let x = LEFT + 10;
      let index = 0;
      const parts: string[] = [];
      const spoken: string[] = [];
      for (const token of this.#tokens) {
        if (token.kind === "bar") {
          x += BAR_WIDTH / 2;
          parts.push(`<line class="lab-tab-bar" x1="${x}" x2="${x}" y1="${TOP}" y2="${bottom}"/>`);
          x += BAR_WIDTH / 2;
          spoken.push("bar line");
          continue;
        }
        const width = Math.max(MIN_COLUMN, token.beats * BEAT_WIDTH);
        const center = x + MIN_COLUMN / 2;
        if (token.kind === "note") {
          const numbers = token.positions.map((p) => {
            const y = TOP + (p.string - 1) * LINE_GAP;
            const label = String(p.fret);
            const half = label.length * 3.6 + 2;
            return `<rect x="${center - half}" y="${y - 6}" width="${half * 2}" height="12"/><text x="${center}" y="${y}">${label}</text>`;
          });
          parts.push(`<g class="lab-tab-note" data-index="${index}">${numbers.join("")}</g>`);
          spoken.push(token.positions.map(speakPosition).join(", "));
        } else {
          parts.push(`<g class="lab-tab-note lab-tab-rest" data-index="${index}"></g>`);
          spoken.push("rest");
        }
        index++;
        x += width;
      }
      const total = Math.max(x + 10, 120);
      const lines = Array.from({ length: strings }, (_, s) => `<line x1="4" x2="${total - 4}" y1="${TOP + s * LINE_GAP}" y2="${TOP + s * LINE_GAP}"/>`).join("");
      const middle = (TOP + bottom) / 2;
      const sign = ["T", "A", "B"].map((letter, i) => `<text class="lab-tab-sign" x="18" y="${middle + (i - 1) * 11}">${letter}</text>`).join("");
      const height = bottom + TOP;
      const scale = numberAttr(this, "scale", 1.4);
      const label = `Tab, ${strings} strings${this.#tokens.length ? `: ${spoken.join("; ")}` : ", empty"}`;
      this.innerHTML = `<svg viewBox="0 0 ${total} ${height}" width="${Math.round(total * scale)}" height="${Math.round(height * scale)}" role="img" aria-label="${escapeHtml(label)}">`
        + `<g class="lab-tab-strings">${lines}<line x1="4" x2="4" y1="${TOP}" y2="${bottom}"/><line x1="${total - 4}" x2="${total - 4}" y1="${TOP}" y2="${bottom}"/></g>`
        + sign + parts.join("") + "</svg>";
    }

    #paint() {
      for (const group of this.querySelectorAll<SVGGElement>(".lab-tab-note")) {
        const mark = this.#marks.get(Number(group.dataset.index));
        for (const name of MARKS) group.classList.toggle(`lab-tab-${name}`, mark === name);
      }
    }
  }
  return Tab;
}
