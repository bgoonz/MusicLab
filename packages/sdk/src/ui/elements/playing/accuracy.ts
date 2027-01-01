import { LabElement, escapeHtml } from "../shared";

/** One row of <lab-accuracy>: an item's name and its record (as `lab.tally` entries give them). */
export interface AccuracyEntry {
  item: string;
  /** Shown instead of `item` when given. */
  label?: string;
  right: number;
  total: number;
}

/** "good" (85% or more), "fair" (60–84%), "weak" (below 60%) or "none" (not asked yet). */
export function accuracyBand(
  right: number,
  total: number,
): "good" | "fair" | "weak" | "none" {
  if (!total) return "none";
  const accuracy = right / total;
  return accuracy >= 0.85 ? "good" : accuracy >= 0.6 ? "fair" : "weak";
}

/** The words a screen reader hears for one row, and the visible figure. */
export function accuracyText(entry: AccuracyEntry): {
  figure: string;
  spoken: string;
} {
  const name = entry.label ?? entry.item;
  if (!entry.total) return { figure: "–", spoken: `${name}: not asked yet` };
  const percent = Math.round((entry.right / entry.total) * 100);
  return {
    figure: `${percent}%`,
    spoken: `${name}: ${entry.right} of ${entry.total} right`,
  };
}

/** The <lab-accuracy> element: how often each item was answered right, weakest easy to spot. */
export function accuracy() {
  // ---------- <lab-accuracy empty="No answers yet"> ----------
  class Accuracy extends LabElement {
    #entries: AccuracyEntry[] = [];
    protected build() {
      this.setAttribute("role", "list");
      this.#render();
    }
    get entries() {
      return this.#entries.map((entry) => ({ ...entry }));
    }
    /** Show these rows, in this order. Takes `tally.entries(items)` directly. */
    show(entries: readonly AccuracyEntry[]) {
      this.#entries = entries.map((entry) => ({ ...entry }));
      if (this.built) this.#render();
    }
    clear() {
      this.show([]);
    }
    #render() {
      if (!this.#entries.length) {
        this.innerHTML = `<p class="lab-muted lab-accuracy-empty">${escapeHtml(this.getAttribute("empty") ?? "Answer a few to see how you're doing on each.")}</p>`;
        return;
      }
      this.innerHTML = this.#entries
        .map((entry) => {
          const band = accuracyBand(entry.right, entry.total);
          const { figure, spoken } = accuracyText(entry);
          const width = entry.total
            ? Math.round((entry.right / entry.total) * 100)
            : 0;
          return (
            `<div role="listitem" class="lab-accuracy-row ${band}" aria-label="${escapeHtml(spoken)}">` +
            `<span class="lab-accuracy-name" aria-hidden="true">${escapeHtml(entry.label ?? entry.item)}</span>` +
            `<span class="lab-accuracy-bar" aria-hidden="true"><span style="width: ${width}%"></span></span>` +
            `<span class="lab-accuracy-figure lab-num" aria-hidden="true" title="${entry.right} of ${entry.total}">${figure}</span>` +
            `</div>`
          );
        })
        .join("");
    }
  }
  return Accuracy;
}
