import { LabElement, numberAttr } from "../shared";

/** The <lab-slider> element. */
export function slider() {
  // ---------- <lab-slider label min max step value unit> ----------
  class Slider extends LabElement {
    static observedAttributes = [
      "label",
      "min",
      "max",
      "step",
      "value",
      "unit",
    ];
    #input!: HTMLInputElement;
    #output!: HTMLOutputElement;
    get value() {
      return this.#input
        ? Number(this.#input.value)
        : numberAttr(this, "value", 0);
    }
    set value(value: number) {
      if (!this.#input) {
        this.setAttribute("value", String(value));
        return;
      }
      this.#input.value = String(value);
      this.#show();
    }
    protected build() {
      this.innerHTML = `<label><span class="lab-slider-head"><span class="lab-label"></span><output></output></span><input type="range" /></label>`;
      this.#input = this.querySelector("input")!;
      this.#output = this.querySelector("output")!;
      this.#output.setAttribute("aria-hidden", "true");
      this.#name();
      this.#limits();
      this.#input.value = String(numberAttr(this, "value", 50));
      this.#input.addEventListener("input", () => this.#show());
      this.#show();
    }
    attributeChangedCallback(name: string) {
      if (!this.#output) return; // not built yet
      if (name === "label") this.#name();
      else if (name === "value")
        this.#input.value = String(numberAttr(this, "value", this.value));
      else this.#limits();
      this.#show();
    }
    #name() {
      const label = this.getAttribute("label") ?? "";
      this.querySelector(".lab-label")!.textContent = label;
      // Name the slider explicitly: the wrapping label also holds the value, which browsers don't
      // reliably turn into a name. Screen readers hear "Clicks on, 4 bars".
      this.#input.setAttribute("aria-label", label);
    }
    #limits() {
      this.#input.min = String(numberAttr(this, "min", 0));
      this.#input.max = String(numberAttr(this, "max", 100));
      this.#input.step = String(numberAttr(this, "step", 1));
    }
    #show() {
      const unit = this.getAttribute("unit");
      this.#output.textContent = `${this.#input.value}${unit ? ` ${unit}` : ""}`;
      this.#input.setAttribute("aria-valuetext", this.#output.textContent);
    }
  }
  return Slider;
}
