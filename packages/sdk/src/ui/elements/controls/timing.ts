import { STRICTNESS_LEVELS, type Strictness } from "../../../input/calibration";
import { KIND_PHRASES } from "../../timing-dialog";
import { LabElement, emit, type Deps } from "../shared";

const isStrictness = (value: unknown): value is Strictness =>
  STRICTNESS_LEVELS.includes(value as Strictness);

const LEVEL_NAMES: Record<Strictness, string> = {
  lenient: "Lenient",
  moderate: "Moderate",
  strict: "Strict",
};

/** The <lab-timing> element: this output's timing measurement, for a tool's Advanced settings. */
export function timingElement({ timing }: Pick<Deps, "timing">) {
  // ---------- <lab-timing strictness="moderate"> ----------
  class LabTiming extends LabElement {
    static observedAttributes = ["strictness"];
    #status!: HTMLElement;
    #hint!: HTMLElement;
    #measure!: HTMLButtonElement;
    #field!: HTMLLabelElement;
    #select!: HTMLSelectElement;

    /** "lenient", "moderate" or "strict" (moderate when the attribute is empty or unknown). */
    get strictness(): Strictness {
      const value = this.getAttribute("strictness");
      return isStrictness(value) ? value : "moderate";
    }
    set strictness(value: Strictness) {
      this.setAttribute("strictness", isStrictness(value) ? value : "moderate");
    }
    /** What to multiply the tool's timing window by for the chosen strictness. */
    get scale() {
      return timing.scale(this.strictness);
    }

    protected build() {
      this.innerHTML = `
        <p class="lab-timing-status" aria-live="polite"></p>
        <p class="lab-timing-hint" hidden>Bluetooth headphones play late, often by a quarter of a second. Check them once so your timing is judged fairly.</p>
        <div class="lab-timing-row">
          <button type="button" class="lab-timing-measure"></button>
          <label class="lab-timing-strictness" hidden>
            <span>How strict</span>
            <select>${STRICTNESS_LEVELS.map((level) => `<option value="${level}">${LEVEL_NAMES[level]}</option>`).join("")}</select>
          </label>
        </div>`;
      this.#status = this.querySelector(".lab-timing-status")!;
      this.#hint = this.querySelector(".lab-timing-hint")!;
      this.#measure = this.querySelector(".lab-timing-measure")!;
      this.#field = this.querySelector(".lab-timing-strictness")!;
      this.#select = this.querySelector("select")!;
      this.#measure.addEventListener("click", () => {
        void timing.measure().catch(() => undefined);
      });
      // The select's own change event would reach the tool's listener without a detail: only ours does.
      this.#select.addEventListener("input", (event) =>
        event.stopPropagation(),
      );
      this.#select.addEventListener("change", (event) => {
        event.stopPropagation();
        const strictness = isStrictness(this.#select.value)
          ? this.#select.value
          : "moderate";
        this.strictness = strictness;
        emit(this, "change", { strictness });
      });
      this.#showStrictness();
      this.#render();
    }

    protected subscribe() {
      this.#render();
      this.cleanups.push(timing.onChange(() => this.#render()));
    }

    attributeChangedCallback() {
      if (this.built) this.#showStrictness();
    }

    #showStrictness() {
      this.#field.hidden = !this.hasAttribute("strictness");
      this.#select.value = this.strictness;
    }

    #render() {
      if (!this.#status) return;
      const kind = timing.kind;
      const measured = timing.measured;
      const ms = measured ? Math.round(timing.offset * 1000) : 0;
      this.#status.textContent = !measured
        ? "Timing: not checked on these speakers or headphones."
        : ms <= 0
          ? `Timing: no delay to allow for on ${KIND_PHRASES[kind]}.`
          : `Timing: sound arrives ${ms} ms late on ${KIND_PHRASES[kind]}.`;
      this.#hint.hidden = measured || kind !== "bluetooth";
      this.#measure.textContent = measured ? "Check again" : "Check timing";
    }
  }
  return LabTiming;
}
