import { bendLabel, nextOnString, parseTab, speakPosition, tabTuning, type TabPosition, type TabToken } from "../tab-model";
import { escapeHtml, LabElement, MARKS, numberAttr, type Mark } from "./shared";

/** Drawing units: between strings, per beat, and the narrowest a note's column gets. */
const LINE_GAP = 12;
const BEAT_WIDTH = 28;
const MIN_COLUMN = 24;
const BAR_WIDTH = 14;
const LEFT = 34;
const TOP = 10;
/** Room above the top string for a bend's arrow and label. */
const BEND_ROOM = 16;

/** The <lab-tab> element: guitar or bass tab on its own, with each note's string and fret chosen. */
export function tab() {
  // ---------- <lab-tab notes="3@6 0@5 2@5 | G3@4 | 5@3h 7@3p 5@3s 7@2b" tuning="guitar" capo="2" written scale="1.4"> ----------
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
    /** Notes and rests in order (bar lines left out): { positions: [{ string, fret, midi, bend?, hammer?, pull?, slide? }], midi, beats, rest }. */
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
      const tokens = this.#tokens;
      const strings = tuning.length;
      // Bends, and slurs over the top string, need room above it.
      const above = tokens.some((t) => t.kind === "note" && t.positions.some((p) => p.bend !== undefined || ((p.hammer || p.pull) && p.string === 1)));
      const top = TOP + (above ? BEND_ROOM : 0);
      const lineY = (string: number) => top + (string - 1) * LINE_GAP;
      const bottom = lineY(strings);
      const halfWidth = (p: TabPosition) => String(p.fret).length * 3.6 + 2;
      let x = LEFT + 10;
      let index = 0;
      const parts: string[] = [];
      const moves: string[] = [];
      const spoken: string[] = [];
      const centers: number[] = [];
      tokens.forEach((token) => {
        if (token.kind === "bar") {
          x += BAR_WIDTH / 2;
          centers.push(x);
          parts.push(`<line class="lab-tab-bar" x1="${x}" x2="${x}" y1="${top}" y2="${bottom}"/>`);
          x += BAR_WIDTH / 2;
          return;
        }
        centers.push(x + MIN_COLUMN / 2);
        x += Math.max(MIN_COLUMN, token.beats * BEAT_WIDTH);
      });
      const end = x;
      tokens.forEach((token, t) => {
        if (token.kind === "bar") { spoken.push("bar line"); return; }
        const center = centers[t]!;
        if (token.kind === "note") {
          const numbers = token.positions.map((p) => {
            const y = lineY(p.string);
            const half = halfWidth(p);
            return `<rect x="${center - half}" y="${y - 6}" width="${half * 2}" height="12"/><text x="${center}" y="${y}">${p.fret}</text>`;
          });
          const said: string[] = [];
          for (const p of token.positions) {
            const next = p.hammer || p.pull || p.slide ? nextOnString(tokens, t, p.string) : null;
            said.push(speakPosition(p, next?.position));
            const y = lineY(p.string);
            const from = center + halfWidth(p);
            if (p.bend !== undefined) {
              // An arrow curving up from the number to above the top string, with "full", "½"…
              const tip = top - BEND_ROOM + 7;
              moves.push(`<g class="lab-tab-bend"><path d="M${from} ${y} Q${from + 9} ${y} ${from + 9} ${tip + 3}"/>`
                + `<path class="lab-tab-head" d="M${from + 6} ${tip + 5} L${from + 9} ${tip} L${from + 12} ${tip + 5}Z"/>`
                + `<text x="${from + 9}" y="${tip - 4}">${bendLabel(p.bend)}</text></g>`);
            }
            const landing = next ? centers[next.index]! - halfWidth(next.position) : Math.min(from + 12, end);
            if ((p.hammer || p.pull) && next) {
              // A slur over the two numbers, lettered H or P.
              const left = center;
              const right = centers[next.index]!;
              const lift = y - 7;
              moves.push(`<g class="lab-tab-${p.hammer ? "hammer" : "pull"}"><path d="M${left} ${lift} Q${(left + right) / 2} ${lift - 9} ${right} ${lift}"/>`
                + `<text x="${(left + right) / 2}" y="${lift - 8}">${p.hammer ? "H" : "P"}</text></g>`);
            }
            if (p.slide) {
              const rise = !next ? 3 : next.position.fret >= p.fret ? 3 : -3;
              moves.push(`<g class="lab-tab-slide"><line x1="${from + 1}" y1="${y + rise}" x2="${landing - 1}" y2="${y - rise}"/></g>`);
            }
          }
          parts.push(`<g class="lab-tab-note" data-index="${index}">${numbers.join("")}</g>`);
          spoken.push(said.join(", "));
        } else {
          parts.push(`<g class="lab-tab-note lab-tab-rest" data-index="${index}"></g>`);
          spoken.push("rest");
        }
        index++;
      });
      const total = Math.max(end + 10, 120);
      const lines = Array.from({ length: strings }, (_, s) => `<line x1="4" x2="${total - 4}" y1="${lineY(s + 1)}" y2="${lineY(s + 1)}"/>`).join("");
      const middle = (top + bottom) / 2;
      const sign = ["T", "A", "B"].map((letter, i) => `<text class="lab-tab-sign" x="18" y="${middle + (i - 1) * 11}">${letter}</text>`).join("");
      const height = bottom + TOP;
      const scale = numberAttr(this, "scale", 1.4);
      const label = `Tab, ${strings} strings${tokens.length ? `: ${spoken.join("; ")}` : ", empty"}`;
      this.innerHTML = `<svg viewBox="0 0 ${total} ${height}" width="${Math.round(total * scale)}" height="${Math.round(height * scale)}" role="img" aria-label="${escapeHtml(label)}">`
        + `<g class="lab-tab-strings">${lines}<line x1="4" x2="4" y1="${top}" y2="${bottom}"/><line x1="${total - 4}" x2="${total - 4}" y1="${top}" y2="${bottom}"/></g>`
        + sign + moves.join("") + parts.join("") + "</svg>";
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
