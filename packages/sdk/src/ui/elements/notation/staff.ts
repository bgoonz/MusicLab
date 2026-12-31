import type { Clef } from "../../../score/notation";
import {
  LabElement,
  numberAttr,
  formatLabels,
  parseLabels,
  tabOption,
  type Deps,
} from "../shared";

/** The <lab-staff> element, given the SDK services it uses. */
export function staff({ notation }: Pick<Deps, "notation">) {
  // ---------- <lab-staff notes="C4 E4 G4" clef="treble" key="C" tab="guitar"> ----------
  class Staff extends LabElement {
    static observedAttributes = [
      "notes",
      "clef",
      "key",
      "abc",
      "meter",
      "scale",
      "tab",
      "tuning",
      "capo",
      "labels",
      "split",
    ];
    #renderId = 0;
    protected build() {
      void this.#render();
    }
    attributeChangedCallback() {
      if (this.built) void this.#render();
    }
    /** Show notes: items are "E4", "C4+E4+G4" (a chord), "|" (bar line) or "z" (rest); optional labels under them. */
    show(
      notes: string | string[],
      labels?: readonly (string | null | undefined)[],
    ) {
      if (labels) this.labels = labels;
      this.setAttribute(
        "notes",
        Array.isArray(notes) ? notes.join(" ") : notes,
      );
    }
    /** Text under each note or chord ("I", "V6/5"), as the `labels` attribute; null or "-" for none. */
    get labels(): (string | null)[] {
      return parseLabels(this.getAttribute("labels"));
    }
    set labels(labels: readonly (string | null | undefined)[]) {
      this.setAttribute("labels", formatLabels(labels));
    }
    async #render() {
      const id = ++this.#renderId;
      const raw = this.getAttribute("abc");
      const scale = numberAttr(this, "scale", 1.4);
      const clef = (this.getAttribute("clef") ?? "treble") as Clef;
      const abc =
        raw ??
        notation.notesToAbc(
          (this.getAttribute("notes") ?? "")
            .split(/\s+/)
            .filter(Boolean)
            .map((token) =>
              token === "z"
                ? null
                : token.includes("+")
                  ? token.split("+")
                  : token,
            ),
          {
            clef,
            key: this.getAttribute("key") ?? "C",
            meter: this.getAttribute("meter") ?? undefined,
            split: this.getAttribute("split") ?? undefined,
            labels: parseLabels(this.getAttribute("labels")),
          },
        );
      // abcjs measures text in the live document, so render into an attached element.
      const target = document.createElement("div");
      this.append(target);
      // Lay the staff out at the element's real width; abcjs's default of 740px would be
      // shrunk to fit and come out tiny.
      const width = this.clientWidth || 300;
      try {
        await notation.render(target, abc, {
          scale,
          staffwidth: Math.max(80, Math.round(width / scale) - 20),
          ...(clef === "grand" ? {} : tabOption(this, notation)),
        });
      } catch (error) {
        target.remove();
        throw error;
      }
      if (id !== this.#renderId) {
        target.remove();
        return;
      }
      for (const child of [...this.children])
        if (child !== target) child.remove();
    }
  }
  return Staff;
}
