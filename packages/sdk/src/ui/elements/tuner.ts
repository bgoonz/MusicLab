import { Note } from "tonal";
import { announce } from "../announce";
import { centsFromNote, noteName, transposition, tune, type TuningOptions } from "../../tuning";
import { historyStrokes, historySummary, type CentsPoint } from "../trace-layout";
import { LabElement, numberAttr, emit, type Deps } from "./shared";

const STRIP_WIDTH = 300;
const STRIP_HEIGHT = 60;

/** The <lab-tuner> element, given the SDK services it uses. */
export function tuner({ mic, tuning: toolTuning }: Pick<Deps, "mic" | "tuning">) {
  // ---------- <lab-tuner target="A4" tolerance="10" reference="442" temperament="just" key="D" transpose="Bb" names="solfege" history="4"> ----------
  class Tuner extends LabElement {
    static observedAttributes = ["target", "tolerance", "reference", "temperament", "key", "transpose", "names", "history"];
    #smoothed: number | null = null;
    #lastHeard = 0;
    #timer = 0;
    #history: CentsPoint[] = [];
    #frame = 0;
    #lastSummary = 0;
    protected build() {
      this.innerHTML = `
        <div class="lab-tuner-note"><strong>–</strong><span class="lab-tuner-cents"></span></div>
        <div class="lab-tuner-scale" aria-hidden="true"><span class="lab-tuner-zone"></span><span class="lab-tuner-needle"></span></div>
        <div class="lab-tuner-ticks" aria-hidden="true"><span>−50</span><span>0</span><span>+50</span></div>
        <div class="lab-tuner-status"></div>
        <div class="lab-tuner-history" role="img" hidden>
          <svg viewBox="0 0 ${STRIP_WIDTH} ${STRIP_HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
            <rect class="lab-tuner-history-zone" x="0" width="${STRIP_WIDTH}" />
            <line class="lab-tuner-history-centre" x1="0" x2="${STRIP_WIDTH}" y1="${STRIP_HEIGHT / 2}" y2="${STRIP_HEIGHT / 2}" vector-effect="non-scaling-stroke" />
            <g class="lab-tuner-history-line"></g>
          </svg>
          <span class="lab-tuner-history-labels" aria-hidden="true"><span>+50</span><span>−50</span></span>
        </div>
        <button type="button" class="lab-primary lab-tuner-start">Start listening</button>`;
      this.querySelector(".lab-tuner-start")!.addEventListener("click", () => {
        mic.start().catch((error: Error) => { this.querySelector(".lab-tuner-status")!.textContent = error.message; announce(error.message); });
      });
      this.#showActive(mic.active);
      this.#idle();
      this.#showHistory();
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
          const shown = targetMidi !== null ? noteName(targetMidi, tuning) : tuned.name;
          this.#show(shown, this.#smoothed);
          if (this.historySeconds) {
            this.#history.push({ time: this.#lastHeard / 1000, cents: Math.round(cents), note: shown });
            this.#scheduleHistory();
          }
          emit(this, "pitch", { ...reading, name: tuned.name, written: tuned.written, cents: Math.round(this.#smoothed), inTune: Math.abs(this.#smoothed) <= this.tolerance });
        }),
      );
      // Fade back to idle when the sound stops.
      // The history strip keeps scrolling through silence, so a gap shows as a gap.
      this.#timer = window.setInterval(() => {
        if (this.#smoothed !== null && performance.now() - this.#lastHeard > 400) this.#idle();
        if (this.historySeconds && this.#history.length) this.#scheduleHistory();
      }, 200);
      this.cleanups.push(() => {
        window.clearInterval(this.#timer);
        cancelAnimationFrame(this.#frame);
        this.#frame = 0;
      });
    }
    attributeChangedCallback(name: string) {
      if (!this.built) return;
      // Tolerance and history only change the zone and the strip; the rest starts the reading afresh.
      if (name !== "tolerance" && name !== "history") this.#idle();
      this.#showHistory();
    }
    /**
     * Tuning from the attributes, on top of the tool's own (lab.tuning.set); anything it can't use
     * falls back to that, then to the default (A440, equal, letters).
     */
    get tuning(): TuningOptions {
      const options: TuningOptions = { ...toolTuning.current };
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
    /** Seconds of cents shown in the history strip: `history` alone is 4, history="8" is 8 (2–30); 0 when off. */
    get historySeconds() {
      if (!this.hasAttribute("history")) return 0;
      const value = this.getAttribute("history");
      return value === "" || value === null || !Number.isFinite(Number(value)) ? 4 : Math.min(30, Math.max(2, Number(value)));
    }
    /** Forget the history strip's readings. */
    clearHistory() {
      this.#history = [];
      this.#scheduleHistory();
    }
    #showHistory() {
      const strip = this.querySelector<HTMLElement>(".lab-tuner-history");
      if (!strip) return;
      strip.hidden = !this.historySeconds;
      if (!this.historySeconds) this.#history = [];
      this.#scheduleHistory();
    }
    #scheduleHistory() {
      if (this.#frame || !this.built) return;
      this.#frame = requestAnimationFrame(() => {
        this.#frame = 0;
        this.#drawHistory();
      });
    }
    #drawHistory() {
      const strip = this.querySelector<HTMLElement>(".lab-tuner-history");
      const seconds = this.historySeconds;
      if (!strip || !seconds) return;
      const now = performance.now() / 1000;
      this.#history = this.#history.filter((p) => p.time >= now - seconds);
      const zone = (Math.min(50, this.tolerance) / 50) * (STRIP_HEIGHT / 2);
      const rect = strip.querySelector("rect")!;
      rect.setAttribute("y", String(STRIP_HEIGHT / 2 - zone));
      rect.setAttribute("height", String(zone * 2));
      strip.querySelector(".lab-tuner-history-line")!.innerHTML = historyStrokes(this.#history, now, seconds, STRIP_WIDTH, STRIP_HEIGHT)
        .map((points) => `<polyline points="${points}" vector-effect="non-scaling-stroke" />`)
        .join("");
      // The accessible summary changes at most once a second, so a screen reader isn't flooded.
      if (now - this.#lastSummary >= 1 || !strip.hasAttribute("aria-label") || !this.#history.length) {
        this.#lastSummary = now;
        strip.setAttribute("aria-label", historySummary(this.#history, now, seconds, this.tolerance));
      }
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
