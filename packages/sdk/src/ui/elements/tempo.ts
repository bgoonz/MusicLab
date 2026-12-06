import { LabElement, numberAttr, emit, type Deps } from "./shared";

/** The <lab-tempo> element, given the SDK services it uses. */
export function tempo({ clock }: Pick<Deps, "clock">) {
  // ---------- <lab-tempo clock min max value> ----------
  class Tempo extends LabElement {
    #value = 100;
    #range!: HTMLInputElement;
    #label!: HTMLElement;
    #taps: number[] = [];
    get value() { return this.#value; }
    set value(bpm: number) { this.#set(bpm, false); }
    get #min() { return numberAttr(this, "min", 30); }
    get #max() { return numberAttr(this, "max", 240); }
    protected build() {
      this.innerHTML = `
        <div class="lab-tempo-top">
          <button type="button" class="lab-tempo-step" aria-label="Slower">−</button>
          <div class="lab-tempo-value"><strong></strong><span class="lab-label">BPM</span></div>
          <button type="button" class="lab-tempo-step" aria-label="Faster">+</button>
        </div>
        <div class="lab-tempo-bottom">
          <input type="range" aria-label="Tempo" />
          <button type="button" class="lab-tempo-tap">Tap tempo</button>
        </div>`;
      this.#range = this.querySelector("input")!;
      this.#label = this.querySelector("strong")!;
      this.#range.min = String(this.#min);
      this.#range.max = String(this.#max);
      const [slower, faster] = this.querySelectorAll<HTMLButtonElement>(".lab-tempo-step");
      slower!.addEventListener("click", () => this.#set(this.#value - 1, true));
      faster!.addEventListener("click", () => this.#set(this.#value + 1, true));
      this.#range.addEventListener("input", () => this.#set(Number(this.#range.value), true));
      this.querySelector(".lab-tempo-tap")!.addEventListener("click", () => this.#tap());
      const initial = this.hasAttribute("clock") && !this.hasAttribute("value") ? clock.bpm : numberAttr(this, "value", 100);
      this.#set(initial, this.hasAttribute("clock"));
    }
    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      // Ramps change the tempo continuously, so poll while running.
      const timer = window.setInterval(() => {
        if (clock.running && Math.round(clock.bpm) !== this.#value) this.#set(clock.bpm, false);
      }, 150);
      this.cleanups.push(() => window.clearInterval(timer), clock.on("tempo", () => {
        if (Math.round(clock.bpm) !== this.#value) this.#set(clock.bpm, false);
      }));
    }
    #set(bpm: number, fromUser: boolean) {
      const next = Math.round(Math.min(this.#max, Math.max(this.#min, bpm)));
      this.#value = next;
      if (this.#label) {
        this.#label.textContent = String(next);
        this.#range.value = String(next);
        this.#range.setAttribute("aria-valuetext", `${next} BPM`);
      }
      if (fromUser) {
        if (this.hasAttribute("clock")) clock.bpm = next;
        emit(this, "change", { bpm: next });
      }
    }
    #tap() {
      const now = performance.now();
      this.#taps = this.#taps.filter((t) => now - t < 2500).concat(now).slice(-5);
      if (this.#taps.length < 2) return;
      const gaps = this.#taps.slice(1).map((t, i) => t - this.#taps[i]!);
      this.#set(60_000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length), true);
    }
  }
  return Tempo;
}
