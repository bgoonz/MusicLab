import { LabElement, numberAttr, type Deps } from "./shared";

/** The <lab-beats> element, given the SDK services it uses. */
export function beats({ clock }: Pick<Deps, "clock">) {
  // ---------- <lab-beats clock beats> ----------
  class Beats extends LabElement {
    protected build() { this.#render(); }
    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      // During a count-in the lit dot shows its number (1 2 3 4), so the count can be seen as well as heard.
      const onBeat = ({ beat, countingIn, ui }: { beat: number; countingIn: boolean; ui: (fn: () => void) => void }) => ui(() => {
        this.highlight(beat);
        this.#counting(countingIn ? beat : null);
      });
      let cancelBeat = clock.onBeat(onBeat, { duringCountIn: true });
      this.cleanups.push(
        () => cancelBeat(),
        clock.on("stop", () => this.clear()),
        clock.on("meter", () => {
          cancelBeat();
          cancelBeat = clock.onBeat(onBeat, { duringCountIn: true });
          this.#render();
        }),
      );
    }
    get count() {
      return this.hasAttribute("beats") ? Math.max(1, Math.floor(numberAttr(this, "beats", 4))) : clock.meter.beats;
    }
    #render() {
      this.innerHTML = Array.from({ length: this.count }, (_, i) => `<span class="lab-beat${i === 0 ? " accent" : ""}"></span>`).join("");
    }
    /** Light beat `index`. With { dim: true } it shows as an outline, e.g. for a silent bar. */
    highlight(index: number, options: { dim?: boolean } = {}) {
      this.querySelectorAll(".lab-beat").forEach((dot, i) => {
        dot.classList.toggle("on", i === index);
        dot.classList.toggle("dim", i === index && !!options.dim);
      });
    }
    clear() {
      this.querySelectorAll(".lab-beat").forEach((dot) => dot.classList.remove("on", "dim"));
      this.#counting(null);
    }
    /** Number the count-in beat `index` (null: the count-in is over). */
    #counting(index: number | null) {
      this.classList.toggle("counting", index !== null);
      this.querySelectorAll<HTMLElement>(".lab-beat").forEach((dot, i) => { dot.textContent = i === index ? String(i + 1) : ""; });
    }
  }
  return Beats;
}
