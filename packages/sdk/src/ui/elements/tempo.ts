import { LabElement, numberAttr, emit, type Deps } from "./shared";

/** The <lab-tempo> element, given the SDK services it uses. */
export function tempo({ clock }: Pick<Deps, "clock">) {
  // ---------- <lab-tempo clock min max value> ----------
  class Tempo extends LabElement {
    #value = 100;
    #range!: HTMLInputElement;
    #label!: HTMLInputElement;
    #taps: number[] = [];
    get value() {
      return this.#value;
    }
    set value(bpm: number) {
      this.#set(bpm, false);
    }
    get #min() {
      return numberAttr(this, "min", 30);
    }
    get #max() {
      return numberAttr(this, "max", 240);
    }
    protected build() {
      this.innerHTML = `
        <div class="lab-tempo-top">
          <button type="button" class="lab-tempo-step" aria-label="Slower">−</button>
          <label class="lab-tempo-value"><input type="number" class="lab-tempo-number" inputmode="numeric" aria-label="Tempo in BPM" /><span class="lab-label">BPM</span></label>
          <button type="button" class="lab-tempo-step" aria-label="Faster">+</button>
        </div>
        <div class="lab-tempo-bottom">
          <input type="range" aria-label="Tempo" />
          <button type="button" class="lab-tempo-tap">Tap tempo</button>
        </div>`;
      this.#range = this.querySelector<HTMLInputElement>(
        'input[type="range"]',
      )!;
      this.#label = this.querySelector<HTMLInputElement>(".lab-tempo-number")!;
      for (const input of [this.#range, this.#label]) {
        input.min = String(this.#min);
        input.max = String(this.#max);
      }
      // Type a tempo: it takes effect on Enter or leaving the field; Escape puts the old one back.
      this.#label.addEventListener("change", () => {
        const typed = Number(this.#label.value);
        if (this.#label.value.trim() && Number.isFinite(typed))
          this.#set(typed, true);
        // Show what it became (clamped to min–max), or the old tempo for an empty or odd entry.
        this.#label.value = String(this.#value);
      });
      this.#label.addEventListener("keydown", (event) => {
        if (event.key === "Enter") this.#label.blur();
        if (event.key === "Escape") {
          this.#label.value = String(this.#value);
          this.#label.blur();
        }
      });
      this.#label.addEventListener("focus", () => this.#label.select());
      // Leaving the field without typing (e.g. to press + or Tap) fires no change: show the tempo now.
      this.#label.addEventListener("blur", () => {
        this.#label.value = String(this.#value);
      });
      const [slower, faster] =
        this.querySelectorAll<HTMLButtonElement>(".lab-tempo-step");
      this.#holdToRepeat(slower!, -1);
      this.#holdToRepeat(faster!, 1);
      this.#range.addEventListener("input", () =>
        this.#set(Number(this.#range.value), true),
      );
      // Tap on press, not release: a tap is a beat, and the beat is when the finger lands.
      const tap = this.querySelector<HTMLButtonElement>(".lab-tempo-tap")!;
      tap.addEventListener("pointerdown", (event) => {
        if (event.button === 0) this.#tap();
      });
      // A click from the keyboard (detail 0) taps; one after a press was already counted on pointerdown.
      tap.addEventListener("click", (event) => {
        if (event.detail === 0) this.#tap();
      });
      const initial =
        this.hasAttribute("clock") && !this.hasAttribute("value")
          ? clock.bpm
          : numberAttr(this, "value", 100);
      this.#set(initial, this.hasAttribute("clock"));
    }
    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      // Ramps change the tempo continuously, so poll while running.
      const timer = window.setInterval(() => {
        if (clock.running && Math.round(clock.bpm) !== this.#value)
          this.#set(clock.bpm, false);
      }, 150);
      this.cleanups.push(
        () => window.clearInterval(timer),
        clock.on("tempo", () => {
          if (Math.round(clock.bpm) !== this.#value)
            this.#set(clock.bpm, false);
        }),
      );
    }
    #set(bpm: number, fromUser: boolean) {
      const next = Math.round(Math.min(this.#max, Math.max(this.#min, bpm)));
      this.#value = next;
      if (this.#label) {
        // Not while the musician is typing in it: their digits stay until Enter.
        if (document.activeElement !== this.#label)
          this.#label.value = String(next);
        this.#range.value = String(next);
        this.#range.setAttribute("aria-valuetext", `${next} BPM`);
      }
      if (fromUser) {
        if (this.hasAttribute("clock")) clock.bpm = next;
        emit(this, "change", { bpm: next });
      }
    }
    /** − and +: a press steps once; held, it repeats faster and faster. Keys and clicks step once. */
    #holdToRepeat(button: HTMLButtonElement, step: number) {
      let timer = 0;
      const stop = () => {
        window.clearTimeout(timer);
        timer = 0;
      };
      const repeat = (delay: number) => {
        // A pause before repeating (so a press is one step), then about 10 a second, speeding up.
        timer = window.setTimeout(() => {
          this.#set(this.#value + step, true);
          repeat(delay >= 400 ? 100 : Math.max(40, delay * 0.9));
        }, delay);
      };
      button.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        this.#set(this.#value + step, true);
        stop();
        repeat(400);
      });
      for (const type of ["pointerup", "pointerleave", "pointercancel"])
        button.addEventListener(type, stop);
      // Keys (detail 0) step here; a pointer press already stepped on pointerdown. (A "pressed" flag
      // stuck on when the press ended off the button, swallowing the next keyboard press.)
      button.addEventListener("click", (event) => {
        if (event.detail === 0) this.#set(this.#value + step, true);
      });
      this.cleanups.push(stop);
    }
    #tap() {
      const now = performance.now();
      // Up to 8 taps, forgotten after a 2.5 s pause; a tempo shows from the third tap.
      this.#taps = this.#taps
        .filter((t) => now - t < 2500)
        .concat(now)
        .slice(-8);
      if (this.#taps.length < 3) return;
      const gaps = this.#taps.slice(1).map((t, i) => t - this.#taps[i]!);
      this.#set(60_000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length), true);
    }
  }
  return Tempo;
}
