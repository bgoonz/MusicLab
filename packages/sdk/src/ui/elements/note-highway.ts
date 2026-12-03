import { Note } from "tonal";
import type { MatchResult } from "../../input/match";
import { laneFor, noteBox, readNotes, type HighwayNote } from "../highway-layout";
import { LabElement, numberAttr, toMidi, type Deps } from "./shared";

type Rating = "good" | "ok" | "bad";

/** The <lab-note-highway> element, given the SDK services it uses. */
export function noteHighway({ clock }: Pick<Deps, "clock">) {
  // ---------- <lab-note-highway for="keys" from="C4" to="B5" lead="3"> ----------
  class NoteHighway extends LabElement {
    static observedAttributes = ["from", "to", "lead", "for"];
    #notes: HighwayNote[] = [];
    #ratings = new Map<string | number, Rating>();
    #drawn = new Map<string | number, HTMLElement>();
    #frame = 0;
    #running = false;
    #next: string | number | null = null;

    protected build() {
      this.setAttribute("role", "img");
      this.innerHTML = '<div class="lab-highway-lanes" aria-hidden="true"></div><div class="lab-highway-line" aria-hidden="true"></div>';
      this.#describe();
    }
    protected subscribe() {
      this.#running = clock.running;
      this.cleanups.push(
        clock.on("start", () => {
          this.#running = true;
          this.#loop();
        }),
        clock.on("stop", () => {
          this.#running = false;
        }),
        () => {
          cancelAnimationFrame(this.#frame);
          this.#frame = 0;
        },
      );
      const resize = new ResizeObserver(() => this.#draw());
      resize.observe(this);
      this.cleanups.push(() => resize.disconnect());
      this.#loop();
    }
    attributeChangedCallback() {
      if (this.built) this.#draw();
    }

    /** Seconds of music shown above the line. */
    get lead() {
      return Math.min(20, Math.max(0.5, numberAttr(this, "lead", 3)));
    }
    get #range(): { from: number; to: number } {
      // Read from the keyboard it's lined up with, or its own from/to (the keyboard's defaults).
      const source: HTMLElement = this.#keyboard() ?? this;
      const from = toMidi(source.getAttribute("from") ?? "C4") ?? 60;
      const octaves = Math.max(1, numberAttr(source, "octaves", 1));
      const to = Math.max(from, toMidi(source.getAttribute("to") ?? "") ?? from + 12 * octaves - 1);
      return { from, to };
    }
    #keyboard(): HTMLElement | null {
      const id = this.getAttribute("for");
      return id ? (this.ownerDocument.getElementById(id) as HTMLElement | null) : null;
    }

    /**
     * Notes to fall: { time, pitch, duration?, id? }, with time on the audio clock (as score.expected()
     * and lab.clock's callbacks give) and pitch as a MIDI number or a name. Replaces what was there.
     */
    show(notes: readonly { time: number; pitch: number | string; duration?: number; id?: string | number }[]) {
      this.#notes = readNotes(notes, (pitch) => toMidi(pitch));
      this.#ratings.clear();
      this.#draw();
    }
    /** Colour notes from a lab.score.match result whose expected notes had the same ids. */
    mark(result: Pick<MatchResult, "results">) {
      for (const note of result.results) {
        if (note.id === undefined || note.rating === "pending") continue;
        const rating: Rating = note.pitchOk === false ? "bad" : note.rating === "good" ? "good" : note.rating === "ok" ? "ok" : "bad";
        this.#ratings.set(note.id as string | number, rating);
      }
      this.#draw();
    }
    clear() {
      this.#notes = [];
      this.#ratings.clear();
      this.#draw();
    }
    /** The notes being shown. */
    get notes() {
      return this.#notes.map((note) => ({ ...note }));
    }

    #loop() {
      if (this.#frame || !this.isConnected) return;
      const tick = () => {
        this.#frame = 0;
        this.#draw();
        if (this.#running && this.isConnected) this.#frame = requestAnimationFrame(tick);
      };
      this.#frame = requestAnimationFrame(tick);
    }

    /** Lane positions in pixels: from the keyboard's own keys when lined up with one, else computed. */
    #lane(midi: number, width: number, host: DOMRect) {
      const keyboard = this.#keyboard();
      if (keyboard) {
        const key = keyboard.querySelector(`.lab-key[data-midi="${midi}"]`);
        if (!key) return null;
        const box = key.getBoundingClientRect();
        // A key scrolled out of the keyboard's octave window has no lane.
        const view = keyboard.querySelector(".lab-keys-view")?.getBoundingClientRect();
        if (view && (box.right <= view.left + 1 || box.left >= view.right - 1)) return null;
        return { left: box.left - host.left, width: box.width, black: key.classList.contains("black") };
      }
      const { from, to } = this.#range;
      const lane = laneFor(midi, from, to);
      return lane && { left: (lane.left / 100) * width, width: (lane.width / 100) * width, black: lane.black };
    }

    #draw() {
      if (!this.built) return;
      const host = this.getBoundingClientRect();
      const { width, height } = { width: this.clientWidth, height: this.clientHeight };
      const now = clock.inputTime();
      const lanes = this.querySelector<HTMLElement>(".lab-highway-lanes")!;
      const seen = new Set<string | number>();
      let next: HighwayNote | null = null;
      for (const note of this.#notes) {
        if (!next && note.time + note.duration >= now) next = note;
        const box = width && height ? noteBox(note, now, this.lead, height) : null;
        const lane = box && this.#lane(note.pitch, width, host);
        if (!box || !lane) continue;
        seen.add(note.id);
        let element = this.#drawn.get(note.id);
        if (!element) {
          element = document.createElement("div");
          element.className = "lab-highway-note";
          element.dataset.id = String(note.id);
          element.dataset.midi = String(note.pitch);
          this.#drawn.set(note.id, element);
          lanes.append(element);
        }
        element.classList.toggle("black", lane.black);
        element.classList.toggle("now", note.time <= now && now < note.time + Math.max(note.duration, 0.05));
        for (const rating of ["good", "ok", "bad"] as const) element.classList.toggle(rating, this.#ratings.get(note.id) === rating);
        element.style.cssText = `left:${lane.left + 1}px;width:${Math.max(2, lane.width - 2)}px;top:0;height:${box.height}px;transform:translateY(${box.top}px)`;
      }
      for (const [id, element] of this.#drawn) {
        if (seen.has(id)) continue;
        element.remove();
        this.#drawn.delete(id);
      }
      if ((next?.id ?? null) !== this.#next) {
        this.#next = next?.id ?? null;
        this.#describe(next);
      }
    }
    /** The accessible name: what's coming next (changes once per note, not per frame). */
    #describe(next: HighwayNote | null = null) {
      this.setAttribute("aria-label", next ? `Falling notes. Next: ${Note.fromMidiSharps(next.pitch)}` : "Falling notes: none coming");
    }
  }
  return NoteHighway;
}
