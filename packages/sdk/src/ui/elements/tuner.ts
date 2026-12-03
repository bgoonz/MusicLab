import { Note } from "tonal";
import { announce } from "../announce";
import { centsFromNote, noteName, transposition, tune, type TuningOptions } from "../../tuning";
import { LabElement, numberAttr, emit, type Deps } from "./shared";

/** The <lab-tuner> element, given the SDK services it uses. */
export function tuner({ mic }: Pick<Deps, "mic">) {
  // ---------- <lab-tuner target="A4" tolerance="10" reference="442" temperament="just" key="D" transpose="Bb" names="solfege"> ----------
  class Tuner extends LabElement {
    static observedAttributes = ["target", "reference", "temperament", "key", "transpose", "names"];
    #smoothed: number | null = null;
    #lastHeard = 0;
    #timer = 0;
    protected build() {
      this.innerHTML = `
        <div class="lab-tuner-note"><strong>–</strong><span class="lab-tuner-cents"></span></div>
        <div class="lab-tuner-scale" aria-hidden="true"><span class="lab-tuner-zone"></span><span class="lab-tuner-needle"></span></div>
        <div class="lab-tuner-ticks" aria-hidden="true"><span>−50</span><span>0</span><span>+50</span></div>
        <div class="lab-tuner-status"></div>
        <button type="button" class="lab-primary lab-tuner-start">Start listening</button>`;
      this.querySelector(".lab-tuner-start")!.addEventListener("click", () => {
        mic.start().catch((error: Error) => { this.querySelector(".lab-tuner-status")!.textContent = error.message; announce(error.message); });
      });
      this.#showActive(mic.active);
      this.#idle();
    }
    protected subscribe() {
      this.cleanups.push(
        mic.onChange((active) => this.#showActive(active)),
        mic.onPitch((reading) => {
          const tuning = this.tuning;
          const target = this.getAttribute("target");
          // The target is written pitch: for a B♭ instrument, target="D4" is the C it sounds.
          const writtenTarget = target ? Note.midi(target) : null;
          const targetMidi = writtenTarget !== null && writtenTarget !== undefined ? writtenTarget - transposition(tuning) : null;
          const tuned = tune(reading.hz, reading.clarity, tuning);
          const cents = targetMidi !== null ? centsFromNote(reading.hz, targetMidi, tuning) : tuned.cents;
          // Smooth the needle so it doesn't jitter, but follow real changes quickly.
          this.#smoothed = this.#smoothed === null || Math.abs(cents - this.#smoothed) > 30 ? cents : this.#smoothed * 0.6 + cents * 0.4;
          this.#lastHeard = performance.now();
          this.#show(targetMidi !== null ? noteName(targetMidi, tuning) : tuned.name, this.#smoothed);
          emit(this, "pitch", { ...reading, name: tuned.name, written: tuned.written, cents: Math.round(this.#smoothed), inTune: Math.abs(this.#smoothed) <= this.tolerance });
        }),
      );
      // Fade back to idle when the sound stops.
      this.#timer = window.setInterval(() => {
        if (this.#smoothed !== null && performance.now() - this.#lastHeard > 400) this.#idle();
      }, 200);
      this.cleanups.push(() => window.clearInterval(this.#timer));
    }
    attributeChangedCallback() {
      if (this.built) this.#idle();
    }
    /** Tuning from the attributes; anything it can't use falls back to the default (A440, equal, letters). */
    get tuning(): TuningOptions {
      const options: TuningOptions = {};
      const reference = Number(this.getAttribute("reference"));
      if (reference >= 400 && reference <= 499) options.reference = reference;
      const temperament = this.getAttribute("temperament");
      if (temperament === "just" || temperament === "pythagorean" || temperament === "equal") options.temperament = temperament;
      const key = this.getAttribute("key");
      if (key && Note.chroma(key) !== undefined && !Number.isNaN(Note.chroma(key))) options.key = key;
      const transpose = this.getAttribute("transpose");
      if (transpose === "Bb" || transpose === "Eb" || transpose === "F" || transpose === "C") options.transpose = transpose;
      else if (transpose && Number.isInteger(Number(transpose)) && Math.abs(Number(transpose)) <= 24) options.transpose = Number(transpose);
      const names = this.getAttribute("names");
      if (names === "letter" || names === "solfege" || names === "movable-do") options.names = names;
      return options;
    }
    get tolerance() {
      return Math.max(1, numberAttr(this, "tolerance", 10));
    }
    #showActive(active: boolean) {
      const button = this.querySelector<HTMLButtonElement>(".lab-tuner-start");
      if (button) button.hidden = active;
      this.classList.toggle("listening", active);
    }
    #idle() {
      this.#smoothed = null;
      this.querySelector(".lab-tuner-note strong")!.textContent = this.getAttribute("target") ?? "–";
      this.querySelector(".lab-tuner-cents")!.textContent = "";
      this.querySelector(".lab-tuner-status")!.textContent = mic.active ? "Play or sing a note" : "";
      this.style.setProperty("--cents", "0");
      this.classList.remove("in-tune", "heard");
    }
    #show(note: string, cents: number) {
      const rounded = Math.round(cents);
      const inTune = Math.abs(cents) <= this.tolerance;
      this.querySelector(".lab-tuner-note strong")!.textContent = note;
      this.querySelector(".lab-tuner-cents")!.textContent = `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded)}¢`;
      this.querySelector(".lab-tuner-status")!.textContent = inTune ? "In tune" : cents > 0 ? "Sharp: bring it down" : "Flat: bring it up";
      this.style.setProperty("--cents", String(Math.max(-50, Math.min(50, cents))));
      this.style.setProperty("--zone", String(this.tolerance));
      this.classList.add("heard");
      this.classList.toggle("in-tune", inTune);
    }
  }
  return Tuner;
}
