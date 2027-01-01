import { Note } from "tonal";
import { NAMING_SYSTEMS, type NamingSystem } from "../../../theory/note-names";
import { announce } from "../../announce";
import {
  createPitchFollower,
  formatCents,
  holdNote,
} from "../../../input/tuner-follow";
import {
  nearestCourse,
  tunerInstrument,
  type TunerCourse,
} from "../../../theory/tuner-instruments";
import {
  centsFromNote,
  noteName,
  transposition,
  tune,
  type TuningOptions,
} from "../../../theory/tuning";
import {
  historyStrokes,
  historySummary,
  type CentsPoint,
  centsText,
} from "../playing/trace-layout";
import { LabElement, numberAttr, emit, type Deps } from "../shared";

const STRIP_WIDTH = 300;
const STRIP_HEIGHT = 60;

/** A note name as a screen reader should say it: "B♭3" → "B flat 3". */
const spokenNote = (note: string) =>
  note.replace("♯", " sharp ").replace("♭", " flat ").replace("#", " sharp ");

/** The <lab-tuner> element, given the SDK services it uses. */
export function tuner({
  mic,
  tuning: toolTuning,
}: Pick<Deps, "mic" | "tuning">) {
  // ---------- <lab-tuner target="A4" tolerance="10" reference="442" temperament="just" key="D" transpose="Bb" names="solfege" history="4" instrument="guitar"> ----------
  class Tuner extends LabElement {
    static observedAttributes = [
      "target",
      "tolerance",
      "reference",
      "temperament",
      "key",
      "transpose",
      "names",
      "accidentals",
      "history",
      "instrument",
    ];
    #follower = createPitchFollower();
    /** Sounding MIDI of the note on screen, or null while idle. */
    #held: number | null = null;
    #course: TunerCourse | null = null;
    #timer = 0;
    #history: CentsPoint[] = [];
    #frame = 0;
    #lastSummary = 0;
    /** What a screen reader last heard, and when: the reading is spoken when it changes, not every frame. */
    #spoken = "";
    #spokenAt = 0;
    protected build() {
      this.innerHTML = `
        <span class="lab-tuner-string" hidden></span>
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
        mic.start().catch((error: Error & { code?: string }) => {
          // A refused microphone is already explained by the app, with where to turn it on: say it once.
          const blocked = error.code === "mic-blocked";
          this.querySelector(".lab-tuner-status")!.textContent = blocked
            ? "Microphone off."
            : error.message;
          if (!blocked) announce(error.message);
        });
      });
      this.#showActive(mic.active);
      this.#idle();
      this.#showHistory();
    }
    protected subscribe() {
      this.cleanups.push(
        mic.onChange((active) => this.#showActive(active)),
        mic.onPitch((reading) => {
          const followed = this.#follower.push(reading.hz, performance.now());
          if (!followed) return;
          const tuning = this.tuning;
          const target = this.getAttribute("target");
          // The target is written pitch: for a B♭ instrument, target="D4" is the C it sounds.
          const writtenTarget = target ? Note.midi(target) : null;
          const targetMidi =
            writtenTarget !== null && writtenTarget !== undefined
              ? writtenTarget - transposition(tuning)
              : null;
          const instrument = this.instrument;
          let midi: number;
          let stringName: string | null = null;
          if (targetMidi !== null) {
            midi = targetMidi;
          } else if (instrument && instrument.courses.length) {
            const found = nearestCourse(
              followed.fresh,
              instrument,
              tuning,
              this.#course,
            );
            if (!found) return;
            stringName = found.course.name;
            midi = found.course.midi;
            if (
              !this.#course ||
              this.#course.midi !== found.course.midi ||
              this.#course.name !== found.course.name
            )
              this.#course = found.course;
          } else {
            const nearest = tune(followed.fresh, reading.clarity, tuning).midi;
            const fromHeld =
              this.#held === null
                ? Number.POSITIVE_INFINITY
                : centsFromNote(followed.fresh, this.#held, tuning);
            midi = holdNote(fromHeld, this.#held, nearest);
          }
          // A new note jumps the needle onto it. Drift on the note you are holding eases in.
          if (midi !== this.#held) {
            this.#held = midi;
            this.#follower.snap();
          }
          const cents = centsFromNote(this.#follower.hz, midi, tuning);
          const shown = noteName(midi, tuning);
          this.#show(shown, cents, stringName);
          if (this.historySeconds) {
            this.#history.push({
              time: performance.now() / 1000,
              cents,
              note: shown,
            });
            this.#scheduleHistory();
          }
          const rounded = Math.round(cents) || 0;
          emit(this, "pitch", {
            ...reading,
            hz: this.#follower.hz,
            name: shown,
            written: midi + transposition(tuning),
            cents: rounded,
            inTune: Math.abs(cents) <= this.tolerance,
            string: stringName,
          });
        }),
      );
      // Fade back to idle when the sound stops.
      // The history strip keeps scrolling through silence, so a gap shows as a gap.
      this.#timer = window.setInterval(() => {
        if (
          this.#held !== null &&
          performance.now() - this.#follower.heardAt > 400
        )
          this.#idle();
        if (this.historySeconds && this.#history.length)
          this.#scheduleHistory();
      }, 200);
      this.cleanups.push(() => {
        window.clearInterval(this.#timer);
        cancelAnimationFrame(this.#frame);
        this.#frame = 0;
      });
    }
    attributeChangedCallback(name: string) {
      if (!this.built) return;
      // Tolerance and history only change the zone and the strip. Reference retunes the
      // same pitch on the next reading, so a slider doesn't blank the note on every step.
      if (name !== "tolerance" && name !== "history" && name !== "reference")
        this.#idle();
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
      if (
        temperament === "just" ||
        temperament === "pythagorean" ||
        temperament === "equal"
      )
        options.temperament = temperament;
      const key = this.getAttribute("key");
      if (
        key &&
        Note.chroma(key) !== undefined &&
        !Number.isNaN(Note.chroma(key))
      )
        options.key = key;
      const transpose = this.getAttribute("transpose");
      if (
        transpose === "Bb" ||
        transpose === "Eb" ||
        transpose === "F" ||
        transpose === "C"
      )
        options.transpose = transpose;
      else if (
        transpose &&
        Number.isInteger(Number(transpose)) &&
        Math.abs(Number(transpose)) <= 24
      )
        options.transpose = Number(transpose);
      const names = this.getAttribute("names");
      if (names && NAMING_SYSTEMS.some((system) => system.id === names))
        options.names = names as NamingSystem;
      // On screen a musician reads the name, so it has real ♯ and ♭ signs; accidentals="sharp" or "flat" picks.
      const accidentals = this.getAttribute("accidentals");
      options.accidentals =
        accidentals === "sharp" || accidentals === "flat" ? accidentals : "key";
      // An instrument attribute names the wind's written pitch, unless transpose is set too.
      if (!this.hasAttribute("transpose") && this.instrument)
        options.transpose = this.instrument.transpose ?? 0;
      return options;
    }
    /** A built-in tuning (guitar, bass, …), or null for chromatic / unknown. */
    get instrument() {
      const id = this.getAttribute("instrument");
      return id ? (tunerInstrument(id) ?? null) : null;
    }
    get tolerance() {
      return Math.max(1, numberAttr(this, "tolerance", 10));
    }
    /** Seconds of cents shown in the history strip: `history` alone is 4, history="8" is 8 (2–30); 0 when off. */
    get historySeconds() {
      if (!this.hasAttribute("history")) return 0;
      const value = this.getAttribute("history");
      return value === "" || value === null || !Number.isFinite(Number(value))
        ? 4
        : Math.min(30, Math.max(2, Number(value)));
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
      strip.querySelector(".lab-tuner-history-line")!.innerHTML =
        historyStrokes(this.#history, now, seconds, STRIP_WIDTH, STRIP_HEIGHT)
          .map(
            (points) =>
              `<polyline points="${points}" vector-effect="non-scaling-stroke" />`,
          )
          .join("");
      // The accessible summary changes at most once a second, so a screen reader isn't flooded.
      if (
        now - this.#lastSummary >= 1 ||
        !strip.hasAttribute("aria-label") ||
        !this.#history.length
      ) {
        this.#lastSummary = now;
        strip.setAttribute(
          "aria-label",
          historySummary(this.#history, now, seconds, this.tolerance),
        );
      }
    }
    #showActive(active: boolean) {
      const button = this.querySelector<HTMLButtonElement>(".lab-tuner-start");
      if (button) button.hidden = active;
      this.classList.toggle("listening", active);
      const status = this.querySelector(".lab-tuner-status");
      if (status && this.#held === null)
        status.textContent = active ? "Play or sing a note" : "";
    }
    #idle() {
      this.#follower.reset();
      this.#held = null;
      this.#course = null;
      // The target (written pitch) spelled like every other name here: "A#3" reads B♭3 unless sharps are asked for.
      const target = this.getAttribute("target");
      const written = target ? Note.midi(target) : null;
      const tuning = this.tuning;
      this.querySelector(".lab-tuner-note strong")!.textContent =
        written !== null && written !== undefined
          ? noteName(written - transposition(tuning), tuning)
          : (target ?? "–");
      this.querySelector(".lab-tuner-cents")!.textContent = "";
      this.#showString(null);
      this.querySelector(".lab-tuner-status")!.textContent = mic.active
        ? "Play or sing a note"
        : "";
      this.style.setProperty("--cents", "0");
      this.classList.remove("in-tune", "heard");
    }
    /** The string being tuned. Its line keeps its place while nothing sounds, so the note below never moves. */
    #showString(name: string | null) {
      const label = this.querySelector<HTMLElement>(".lab-tuner-string");
      if (!label) return;
      const strings = Boolean(this.instrument?.courses.length);
      label.hidden = !name && (!strings || this.hasAttribute("target"));
      label.textContent = name ? `${name} string` : "\u00a0";
    }
    #show(note: string, cents: number, stringName: string | null) {
      const inTune = Math.abs(cents) <= this.tolerance;
      this.#showString(stringName);
      this.querySelector(".lab-tuner-note strong")!.textContent = note;
      this.querySelector(".lab-tuner-cents")!.textContent = formatCents(cents);
      this.querySelector(".lab-tuner-status")!.textContent = inTune
        ? "In tune"
        : cents > 0
          ? "Sharp: bring it down"
          : "Flat: bring it up";
      this.style.setProperty(
        "--cents",
        String(Math.max(-50, Math.min(50, cents))),
      );
      this.style.setProperty("--zone", String(this.tolerance));
      // For a screen reader: the note and which way it is off, when either changes, at most every 2 s.
      const side = inTune ? "in tune" : cents > 0 ? "sharp" : "flat";
      const said = `${note}, ${side}`;
      const now = performance.now();
      if (said !== this.#spoken && now - this.#spokenAt > 2000) {
        this.#spoken = said;
        this.#spokenAt = now;
        announce(
          inTune
            ? `${spokenNote(note)}, in tune`
            : `${spokenNote(note)}, ${centsText(Math.abs(Math.round(cents)))} ${side}`,
        );
      }
      this.classList.add("heard");
      this.classList.toggle("in-tune", inTune);
    }
  }
  return Tuner;
}
