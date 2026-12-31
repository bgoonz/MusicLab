import { Note } from "tonal";
import type { MatchResult } from "../../../input/match";
import {
  laneFor,
  noteBox,
  readNotes,
  type HighwayNote,
  type ShowNote,
} from "./highway-layout";
import {
  LabElement,
  numberAttr,
  readStarts,
  toMidi,
  type Deps,
} from "../shared";

type Rating = "good" | "ok" | "bad";

/** The <lab-note-highway> element, given the SDK services it uses. */
export function noteHighway({ clock }: Pick<Deps, "clock">) {
  // ---------- <lab-note-highway for="keys" from="C4" to="B5" lead="3"> ----------
  // ---------- <lab-note-highway for="neck"> above a <lab-fretboard id="neck">: notes fall onto frets ----------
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
      this.innerHTML =
        '<div class="lab-highway-lanes" aria-hidden="true"></div><div class="lab-highway-line" aria-hidden="true"></div>';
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
      const to = Math.max(
        from,
        toMidi(source.getAttribute("to") ?? "") ?? from + 12 * octaves - 1,
      );
      return { from, to };
    }
    #keyboard(): HTMLElement | null {
      const id = this.getAttribute("for");
      return id
        ? (this.ownerDocument.getElementById(id) as HTMLElement | null)
        : null;
    }
    /** The <lab-fretboard> it's lined up with, or null. */
    #fretboard(): HTMLElement | null {
      const target = this.#keyboard();
      return target?.localName === "lab-fretboard" ? target : null;
    }
    /** The fretboard's open strings (lowest first), frets and where each string starts, read as <lab-fretboard> reads them. */
    #neck() {
      const board = this.#fretboard();
      if (!board) return undefined;
      const tuning = (board.getAttribute("tuning") ?? "E2 A2 D3 G3 B3 E4")
        .split(/\s+/)
        .map((n) => toMidi(n))
        .filter((m): m is number => m !== null);
      const frets = Math.max(
        1,
        Math.min(24, Math.floor(numberAttr(board, "frets", 12))),
      );
      return {
        tuning,
        frets,
        starts: readStarts(board, tuning.length, frets),
      };
    }

    /**
     * Notes to fall: { time, pitch, duration?, id? }, with time on the audio clock (as score.expected()
     * and lab.clock's callbacks give) and pitch as a MIDI number or a name. Replaces what was there.
     * Over a fretboard, a note may give { string, fret } (string 0 is the lowest) instead of or as
     * well as its pitch; without them it falls on the highest string that reaches it.
     */
    show(notes: readonly ShowNote[]) {
      const before = new Map(this.#notes.map((note) => [note.id, note]));
      this.#notes = readNotes(notes, (pitch) => toMidi(pitch), this.#neck());
      // A note's fret and string are written when it is first drawn: another note under the same id is new.
      for (const note of this.#notes) {
        const old = before.get(note.id);
        if (
          !old ||
          (old.pitch === note.pitch &&
            old.string === note.string &&
            old.fret === note.fret)
        )
          continue;
        this.#drawn.get(note.id)?.remove();
        this.#drawn.delete(note.id);
        if (this.#next === note.id) this.#next = null;
      }
      this.#ratings.clear();
      this.#draw();
    }
    /** Colour notes from a lab.score.match result whose expected notes had the same ids. */
    mark(result: Pick<MatchResult, "results">) {
      for (const note of result.results) {
        if (note.id === undefined || note.rating === "pending") continue;
        const rating: Rating =
          note.pitchOk === false
            ? "bad"
            : note.rating === "good"
              ? "good"
              : note.rating === "ok"
                ? "ok"
                : "bad";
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
        if (this.#running && this.isConnected)
          this.#frame = requestAnimationFrame(tick);
      };
      this.#frame = requestAnimationFrame(tick);
    }

    /** Lane positions in pixels: from the keyboard's own keys when lined up with one, else computed. */
    #lane(note: HighwayNote, width: number, host: DOMRect) {
      const midi = note.pitch;
      const board = this.#fretboard();
      if (board) {
        const cell = board.querySelector(
          `.lab-fret[data-string="${note.string}"][data-fret="${note.fret}"]`,
        );
        if (!cell) return null;
        const box = cell.getBoundingClientRect();
        // A fret scrolled out of the neck's view has no lane.
        const view = board.getBoundingClientRect();
        if (box.right <= view.left + 1 || box.left >= view.right - 1)
          return null;
        return { left: box.left - host.left, width: box.width, black: false };
      }
      const keyboard = this.#keyboard();
      if (keyboard) {
        const key = keyboard.querySelector(`.lab-key[data-midi="${midi}"]`);
        if (!key) return null;
        const box = key.getBoundingClientRect();
        // A key scrolled out of the keyboard's octave window has no lane.
        const view = keyboard
          .querySelector(".lab-keys-view")
          ?.getBoundingClientRect();
        if (view && (box.right <= view.left + 1 || box.left >= view.right - 1))
          return null;
        return {
          left: box.left - host.left,
          width: box.width,
          black: key.classList.contains("black"),
        };
      }
      const { from, to } = this.#range;
      const lane = laneFor(midi, from, to);
      return (
        lane && {
          left: (lane.left / 100) * width,
          width: (lane.width / 100) * width,
          black: lane.black,
        }
      );
    }

    #draw() {
      if (!this.built) return;
      const host = this.getBoundingClientRect();
      const { width, height } = {
        width: this.clientWidth,
        height: this.clientHeight,
      };
      const now = clock.inputTime();
      const lanes = this.querySelector<HTMLElement>(".lab-highway-lanes")!;
      const seen = new Set<string | number>();
      let next: HighwayNote | null = null;
      for (const note of this.#notes) {
        if (!next && note.time + note.duration >= now) next = note;
        const onNeck = note.string !== undefined;
        const box =
          width && height
            ? noteBox(note, now, this.lead, height, onNeck ? 18 : 4)
            : null;
        const lane = box && this.#lane(note, width, host);
        if (!box || !lane) continue;
        seen.add(note.id);
        let element = this.#drawn.get(note.id);
        if (!element) {
          element = document.createElement("div");
          element.className = "lab-highway-note";
          element.dataset.id = String(note.id);
          element.dataset.midi = String(note.pitch);
          if (onNeck) {
            // The fret to play, coloured by string (numbered as players do: 1 is the highest).
            const strings = this.#neck()!.tuning.length;
            element.dataset.string = String(strings - note.string!);
            element.textContent = String(note.fret);
          }
          this.#drawn.set(note.id, element);
          lanes.append(element);
        }
        element.classList.toggle("black", lane.black);
        element.classList.toggle(
          "now",
          note.time <= now && now < note.time + Math.max(note.duration, 0.05),
        );
        for (const rating of ["good", "ok", "bad"] as const)
          element.classList.toggle(
            rating,
            this.#ratings.get(note.id) === rating,
          );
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
      const where =
        next?.string !== undefined
          ? `, string ${this.#neck()!.tuning.length - next.string} ${next.fret ? `fret ${next.fret}` : "open"}`
          : "";
      this.setAttribute(
        "aria-label",
        next
          ? `Falling notes. Next: ${Note.fromMidiSharps(next.pitch)}${where}`
          : "Falling notes: none coming",
      );
    }
  }
  return NoteHighway;
}
