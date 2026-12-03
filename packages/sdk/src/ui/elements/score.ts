import type { Clef } from "../../notation";
import type { MatchResult } from "../../input/match";
import { LabElement, numberAttr, type Deps } from "./shared";

/** The <lab-score> element, given the SDK services it uses. */
export function score({ clock, notation }: Pick<Deps, "clock" | "notation">) {
  // ---------- <lab-score abc="…" clock start-bar="1" selectable> ----------
  interface ScoreNote {
    /** Index among the score's notes and chords (rests aren't counted). */
    index: number;
    /** Measure from 0 within the score. */
    measure: number;
    /** Beats from the start of the score. */
    beat: number;
    /** Length in beats. */
    beats: number;
    /** MIDI numbers sounding (one for a note, several for a chord). */
    pitches: number[];
  }
  type ScoreMark = "active" | "good" | "ok" | "bad" | "hint" | "selected";
  const SCORE_MARKS: ScoreMark[] = ["active", "good", "ok", "bad", "hint", "selected"];

  class Score extends LabElement {
    static observedAttributes = ["abc", "notes", "clef", "key", "meter", "length", "scale", "start-bar"];
    #renderId = 0;
    #notes: (ScoreNote & { elements: Element[] })[] = [];
    #measureElements = new Map<number, Element[]>();
    #marks = new Map<number, { mark: ScoreMark; title?: string }>();
    #selection: { from: number; to: number } | null = null;
    #anchor: number | null = null;
    #beatsPerMeasure = 4;
    #lastWidth = 0;
    #active = -1;

    protected build() {
      // The observer reports the size as soon as the element is laid out, so the first render
      // happens once, at the real width (and a hidden score waits until it's shown). After that it
      // lays out again when the width changes; marks, selection and anchors carry over.
      const observer = new ResizeObserver(() => {
        if (this.clientWidth > 0 && Math.abs(this.clientWidth - this.#lastWidth) > 24) void this.#render();
      });
      observer.observe(this);
      this.cleanups.push(() => observer.disconnect());
    }
    attributeChangedCallback() { if (this.built) { this.#marks.clear(); this.#selection = null; void this.#render(); } }

    protected subscribe() {
      if (!this.hasAttribute("clock")) return;
      // Playhead: light the note being played, on the clock's own timing.
      const cancel = clock.every("16n", ({ bar, beat, step, ui, countingIn }) => {
        if (countingIn) return;
        const perBeat = 16 / clock.meter.unit / 1; // sixteenths per beat
        const position = (bar - this.startBar) * this.#beatsPerMeasure + beat + (step % perBeat) / perBeat;
        const note = this.#notes.find((n) => position >= n.beat - 1e-6 && position < n.beat + n.beats - 1e-6);
        const index = note ? note.index : -1;
        if (index !== this.#active) ui(() => { this.#active = index; this.#paint(); });
      });
      this.cleanups.push(cancel, clock.on("stop", () => { this.#active = -1; this.#paint(); }));
    }

    /** The clock bar where the score's first measure plays (attribute start-bar, default 0). */
    get startBar() { return numberAttr(this, "start-bar", 0); }
    /** Every note and chord: { index, measure, beat, beats, pitches }. */
    get notes(): ScoreNote[] { return this.#notes.map(({ elements: _e, ...note }) => note); }
    get measures() { return this.#measureElements.size; }
    /** The selected measures { from, to } (inclusive, from 0), or null. */
    get selection() { return this.#selection ? { ...this.#selection } : null; }

    /** Select measures (inclusive, from 0), as clicking does; null clears. */
    select(from: number | null, to = from) {
      this.#selection = from === null ? null : { from: Math.min(from, to!), to: Math.max(from, to!) };
      this.#paint();
    }

    /**
     * Expected notes for lab.score.match, played from audio time `start` at `bpm`:
     * { time, pitch, bar, id } where `bar` is the clock bar and `id` the note index.
     */
    expected({ start, bpm, pass, measures }: { start: number; bpm: number; pass?: number; measures?: { from: number; to: number } }) {
      const perBeat = 60 / bpm;
      const offset = measures ? measures.from * this.#beatsPerMeasure : 0;
      return this.#notes
        .filter((n) => !measures || (n.measure >= measures.from && n.measure <= measures.to))
        .map((n) => ({ time: start + (n.beat - offset) * perBeat, pitch: n.pitches[0], bar: this.startBar + n.measure, id: n.index, ...(pass !== undefined ? { pass } : {}) }));
    }

    /** Mark notes by index: "active", "good", "ok", "bad" or "hint". `title` shows on hover. */
    highlight(indexes: number | number[], mark: Exclude<ScoreMark, "selected"> = "active", title?: string) {
      for (const index of Array.isArray(indexes) ? indexes : [indexes]) this.#marks.set(index, { mark, title });
      this.#paint();
    }
    /** Clear marks (all, or one kind). */
    clear(mark?: ScoreMark) {
      for (const [index, value] of [...this.#marks]) if (!mark || value.mark === mark) this.#marks.delete(index);
      if (!mark || mark === "selected") this.#selection = null;
      this.#paint();
    }
    /** Colour notes from a lab.score.match result whose expected notes came from expected(). */
    mark(result: Pick<MatchResult, "results">) {
      for (const note of result.results) {
        if (typeof note.id !== "number" || note.rating === "pending") continue;
        const ms = note.offsetMs === null ? "" : ` ${Math.abs(Math.round(note.offsetMs))} ms ${note.offsetMs < 0 ? "early" : "late"}`;
        const mark = note.rating === "good" ? "good" : note.rating === "ok" ? "ok" : "bad";
        this.#marks.set(note.id, { mark: note.pitchOk === false ? "bad" : mark, title: `${note.rating}${ms}${note.pitchOk === false ? ", wrong note" : ""}` });
      }
      this.#paint();
    }

    /**
     * Where a measure is drawn, relative to this element: { x, y, width, height }. Use it to
     * place annotations; listen for "render" to place them again after the layout changes.
     */
    measureBox(measure: number) {
      const elements = this.#measureElements.get(measure);
      if (!elements?.length) return null;
      const host = this.getBoundingClientRect();
      const boxes = elements.map((e) => e.getBoundingClientRect());
      const left = Math.min(...boxes.map((b) => b.left));
      const top = Math.min(...boxes.map((b) => b.top));
      return { x: left - host.left, y: top - host.top, width: Math.max(...boxes.map((b) => b.right)) - left, height: Math.max(...boxes.map((b) => b.bottom)) - top };
    }

    #paint() {
      for (const note of this.#notes) {
        const mark = note.index === this.#active ? { mark: "active" as ScoreMark } : this.#marks.get(note.index);
        for (const element of note.elements) {
          for (const name of SCORE_MARKS) element.classList.toggle(`lab-score-${name}`, mark?.mark === name);
          if (mark && "title" in mark && mark.title) element.setAttribute("data-title", mark.title);
          else element.removeAttribute("data-title");
        }
      }
      for (const [measure, elements] of this.#measureElements) {
        const on = this.#selection !== null && measure >= this.#selection.from && measure <= this.#selection.to;
        for (const element of elements) element.classList.toggle("lab-score-in-selection", on);
      }
    }

    async #render() {
      const id = ++this.#renderId;
      const scale = numberAttr(this, "scale", 1.3);
      const abc = this.getAttribute("abc") ?? notation.notesToAbc(
        (this.getAttribute("notes") ?? "").split(/\s+/).filter(Boolean).map((token) =>
          token === "z" ? null : token.includes("+") ? token.split("+") : token),
        {
          clef: (this.getAttribute("clef") ?? "treble") as Clef,
          key: this.getAttribute("key") ?? "C",
          meter: this.getAttribute("meter") ?? "4/4",
          length: this.getAttribute("length") ?? undefined,
        },
      );
      const target = document.createElement("div");
      this.append(target);
      const width = this.clientWidth || 300;
      this.#lastWidth = width;
      let tunes: unknown;
      try {
        tunes = await notation.render(target, abc, {
          scale, staffwidth: Math.max(80, Math.round(width / scale) - 20),
          clickListener: (_element: unknown, _tune: number, classes: string, _analysis: unknown, drag: { step: number } | undefined) => {
            if (!this.hasAttribute("selectable") || (drag && drag.step)) return;
            // abcjs gives the measure across the tune as abcjs-mm, and within the line as abcjs-m.
            const across = /abcjs-mm(\d+)/.exec(classes)?.[1];
            const within = /abcjs-m(\d+)/.exec(classes)?.[1];
            if (across === undefined && within === undefined) return;
            const line = Number(/abcjs-l(\d+)/.exec(classes)?.[1] ?? 0);
            const absolute = across !== undefined ? Number(across) : this.#lineMeasureToAbsolute(line, Number(within));
            if (this.#anchor !== null && this.#selection && this.#selection.from === this.#selection.to && this.#anchor !== absolute) {
              this.select(this.#anchor, absolute);
              this.#anchor = null;
            } else {
              this.#anchor = absolute;
              this.select(absolute, absolute);
            }
            this.dispatchEvent(new CustomEvent("select", { detail: this.selection }));
          },
        });
      } catch (error) {
        target.remove();
        throw error;
      }
      if (id !== this.#renderId) {
        target.remove();
        return;
      }
      for (const child of [...this.children]) if (child !== target) child.remove();
      this.#index(tunes);
      this.#paint();
      this.dispatchEvent(new CustomEvent("render"));
    }

    #lineStarts: number[] = [0];
    #lineMeasureToAbsolute(line: number, measure: number) {
      return (this.#lineStarts[line] ?? 0) + measure;
    }

    /** Work out where each note is in time from abcjs's timing, and which elements draw each measure. */
    #index(tunes: unknown) {
      type Timing = { type: string; milliseconds: number; millisecondsPerMeasure: number; elements?: Element[][]; midiPitches?: { pitch: number; duration?: number }[] };
      const tune = (tunes as { setUpAudio(): unknown; setTiming(bpm: number): void; noteTimings?: Timing[]; getBeatsPerMeasure(): number }[])[0];
      this.#notes = [];
      this.#measureElements.clear();
      if (!tune) return;
      this.#beatsPerMeasure = tune.getBeatsPerMeasure() || 4;
      // Building the (unused) audio sequence is what gives each timing event its pitches.
      tune.setUpAudio();
      tune.setTiming(60);
      const events = (tune.noteTimings ?? []).filter((e) => e.type === "event");
      const sounding = events.filter((e) => e.midiPitches?.length);
      sounding.forEach((event, i) => {
        const measures = event.milliseconds / event.millisecondsPerMeasure;
        const nextEvent = events.find((e) => e.milliseconds > event.milliseconds);
        const endMs = nextEvent?.milliseconds ?? event.milliseconds + (event.midiPitches?.[0]?.duration ?? 0.25) * event.millisecondsPerMeasure;
        const elements = (event.elements ?? []).flat();
        this.#notes.push({
          index: i,
          measure: Math.floor(measures + 1e-6),
          beat: Math.round(measures * this.#beatsPerMeasure * 1000) / 1000,
          beats: Math.round(((endMs - event.milliseconds) / event.millisecondsPerMeasure) * this.#beatsPerMeasure * 1000) / 1000,
          pitches: (event.midiPitches ?? []).map((p) => p.pitch),
          elements,
        });
      });
      // Measures, by the timing of what's in them (rests included), so anchors match the music.
      for (const event of events) {
        const measure = Math.floor(event.milliseconds / event.millisecondsPerMeasure + 1e-6);
        const list = this.#measureElements.get(measure) ?? [];
        list.push(...(event.elements ?? []).flat());
        this.#measureElements.set(measure, list);
      }
      // abcjs numbers measures per line in click classes; remember where each line starts.
      const starts: number[] = [];
      for (const [measure, elements] of [...this.#measureElements].sort((a, b) => a[0] - b[0])) {
        const line = Number(/abcjs-l(\d+)/.exec(elements[0]?.getAttribute("class") ?? "")?.[1] ?? 0);
        if (starts[line] === undefined) starts[line] = measure;
      }
      this.#lineStarts = starts.map((start) => start ?? 0);
    }
  }
  return Score;
}
