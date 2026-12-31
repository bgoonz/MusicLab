import type { Clef } from "../../score/notation";
import { timingWords, type MatchResult } from "../../input/match";
import {
  LabElement,
  numberAttr,
  parseLabels,
  tabOption,
  type Deps,
} from "./shared";
import {
  barsPerLine,
  lineWidth,
  measureHidden,
  oneLine,
  parseHide,
  scoreBeatSeconds,
  scorePosition,
  wrapLines,
} from "../score-layout";

/** Below this width (px) <lab-score> may put crowded music on several lines. */
const NARROW = 520;

/** <lab-score> follows one staff of notes, so it takes every clef but the grand staff. */
function scoreClef(clef: string | null): Clef {
  if (clef === "grand")
    throw new RangeError(
      '<lab-score> draws one staff: use two <lab-score> elements (one per hand) or <lab-staff clef="grand">.',
    );
  return (clef ?? "treble") as Clef;
}

/** The <lab-score> element, given the SDK services it uses. */
export function score({ clock, notation }: Pick<Deps, "clock" | "notation">) {
  // ---------- <lab-score abc="…" clock start-bar="1" selectable hide="current" layout="line"> ----------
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
  const SCORE_MARKS: ScoreMark[] = [
    "active",
    "good",
    "ok",
    "bad",
    "hint",
    "selected",
  ];

  class Score extends LabElement {
    static observedAttributes = [
      "abc",
      "notes",
      "clef",
      "key",
      "meter",
      "length",
      "scale",
      "start-bar",
      "layout",
      "hide",
      "tab",
      "tuning",
      "capo",
      "labels",
    ];
    #renderId = 0;
    #notes: (ScoreNote & { elements: Element[] })[] = [];
    #measureElements = new Map<number, Element[]>();
    #marks = new Map<number, { mark: ScoreMark; title?: string }>();
    #selection: { from: number; to: number } | null = null;
    #anchor: number | null = null;
    #beatsPerMeasure = 4;
    #meter = { num: 4, den: 4 };
    #lastWidth = 0;
    #active = -1;
    /** The measure the clock is playing, or -1. */
    #playing = -1;
    /** For each measure (by timing), abcjs's own measure numbers drawn for it (a pickup shifts them). */
    #drawnMeasures = new Map<number, Set<number>>();
    /** Everything abcjs drew in each of its measures, bar lines and staff lines aside. */
    #drawn = new Map<number, Element[]>();

    protected build() {}
    attributeChangedCallback(name: string) {
      if (!this.built) return;
      if (name === "hide") return this.#paint();
      this.#marks.clear();
      this.#selection = null;
      void this.#render();
    }

    protected subscribe() {
      // Made each time the element joins the page: leaving it (being moved, too) disconnects it.
      // The observer reports the size as soon as the element is laid out, so the first render
      // happens once, at the real width (and a hidden score waits until it's shown). After that it
      // lays out again when the width changes; marks, selection and anchors carry over.
      const observer = new ResizeObserver(() => {
        if (
          this.clientWidth > 0 &&
          Math.abs(this.clientWidth - this.#lastWidth) > 24
        )
          void this.#render();
      });
      observer.observe(this);
      this.cleanups.push(() => observer.disconnect());
      if (!this.hasAttribute("clock")) return;
      // Playhead: light the note being played, on the clock's own timing.
      const cancel = clock.every(
        "16n",
        ({ bar, beat, step, ui, countingIn, meter }) => {
          if (countingIn) return;
          const { beats, unit } = meter ?? clock.meter;
          const perBeat = 16 / unit; // sixteenths per beat
          const position = scorePosition(
            { bar, beat: beat + (step % perBeat) / perBeat, beats },
            this.startBar,
            this.#beatsPerMeasure,
          );
          const note = this.#notes.find(
            (n) =>
              position >= n.beat - 1e-6 && position < n.beat + n.beats - 1e-6,
          );
          const index = note ? note.index : -1;
          const measure = Math.floor(position / this.#beatsPerMeasure + 1e-6);
          const playing =
            position >= 0 && measure < this.measures ? measure : -1;
          if (index !== this.#active || playing !== this.#playing) {
            ui(() => {
              const moved = playing !== this.#playing;
              this.#active = index;
              this.#playing = playing;
              this.#paint();
              if (moved) this.#follow();
            });
          }
        },
      );
      this.cleanups.push(
        cancel,
        clock.on("stop", () => {
          this.#active = -1;
          this.#playing = -1;
          this.#paint();
        }),
      );
    }

    /** The clock bar where the score's first measure plays (attribute start-bar, default 0). */
    get startBar() {
      return numberAttr(this, "start-bar", 0);
    }
    /** Every note and chord: { index, measure, beat, beats, pitches }. */
    get notes(): ScoreNote[] {
      return this.#notes.map(({ elements: _e, ...note }) => note);
    }
    get measures() {
      return this.#measureElements.size;
    }
    /** The selected measures { from, to } (inclusive, from 0), or null. */
    get selection() {
      return this.#selection ? { ...this.#selection } : null;
    }

    /** Select measures (inclusive, from 0), as clicking does; null clears. */
    select(from: number | null, to = from) {
      this.#selection =
        from === null
          ? null
          : { from: Math.min(from, to!), to: Math.max(from, to!) };
      this.#paint();
    }

    /**
     * Expected notes for lab.score.match, played from audio time `start` at `bpm` (quarter notes, as lab.clock.bpm):
     * { time, pitch, bar, id } where `bar` is the clock bar and `id` the note index.
     */
    expected({
      start,
      bpm,
      pass,
      measures,
    }: {
      start: number;
      bpm: number;
      pass?: number;
      measures?: { from: number; to: number };
    }) {
      const perBeat = this.beatSeconds(bpm);
      const offset = measures ? measures.from * this.#beatsPerMeasure : 0;
      return this.#notes
        .filter(
          (n) =>
            !measures ||
            (n.measure >= measures.from && n.measure <= measures.to),
        )
        .map((n) => ({
          time: start + (n.beat - offset) * perBeat,
          pitch: n.pitches[0],
          bar: this.startBar + n.measure,
          id: n.index,
          ...(pass !== undefined ? { pass } : {}),
        }));
    }

    /** Seconds one of this score's beats (as in a note's `beat` and `beats`) lasts at `bpm`, lab.clock.bpm's quarter notes: in 6/8 a beat is a dotted quarter. */
    beatSeconds(bpm: number) {
      return scoreBeatSeconds(bpm, this.#meter, this.#beatsPerMeasure);
    }

    /** Mark notes by index: "active", "good", "ok", "bad" or "hint". `title` shows on hover. */
    highlight(
      indexes: number | number[],
      mark: Exclude<ScoreMark, "selected"> = "active",
      title?: string,
    ) {
      for (const index of Array.isArray(indexes) ? indexes : [indexes])
        this.#marks.set(index, { mark, title });
      this.#paint();
    }
    /** Clear marks (all, or one kind). */
    clear(mark?: ScoreMark) {
      for (const [index, value] of [...this.#marks])
        if (!mark || value.mark === mark) this.#marks.delete(index);
      if (!mark || mark === "selected") this.#selection = null;
      this.#paint();
    }
    /** Colour notes from a lab.score.match result whose expected notes came from expected(). */
    mark(result: Pick<MatchResult, "results">) {
      for (const note of result.results) {
        if (typeof note.id !== "number" || note.rating === "pending") continue;
        // A good note says so; only one further off says by how much (lab.score.words).
        const words =
          note.offsetMs === null
            ? note.rating
            : note.rating === "good"
              ? timingWords(0)
              : timingWords(note.offsetMs, 0);
        const mark =
          note.rating === "good" ? "good" : note.rating === "ok" ? "ok" : "bad";
        this.#marks.set(note.id, {
          mark: note.pitchOk === false ? "bad" : mark,
          title: note.pitchOk === false ? "wrong note" : words,
        });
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
      return {
        x: left - host.left,
        y: top - host.top,
        width: Math.max(...boxes.map((b) => b.right)) - left,
        height: Math.max(...boxes.map((b) => b.bottom)) - top,
      };
    }

    #paint() {
      for (const note of this.#notes) {
        const mark =
          note.index === this.#active
            ? { mark: "active" as ScoreMark }
            : this.#marks.get(note.index);
        for (const element of note.elements) {
          for (const name of SCORE_MARKS)
            element.classList.toggle(`lab-score-${name}`, mark?.mark === name);
          if (mark && "title" in mark && mark.title)
            element.setAttribute("data-title", mark.title);
          else element.removeAttribute("data-title");
        }
      }
      for (const [measure, elements] of this.#measureElements) {
        const on =
          this.#selection !== null &&
          measure >= this.#selection.from &&
          measure <= this.#selection.to;
        for (const element of elements)
          element.classList.toggle("lab-score-in-selection", on);
      }
      // hide="current" | "played": blank those measures while the clock plays, staff and bar lines kept.
      const hide = parseHide(this.getAttribute("hide"));
      const hidden = new Set<number>();
      for (const [measure, drawn] of this.#drawnMeasures)
        if (measureHidden(hide, measure, this.#playing))
          for (const m of drawn) hidden.add(m);
      for (const [m, elements] of this.#drawn)
        for (const element of elements)
          element.classList.toggle("lab-score-hidden", hidden.has(m));
      for (const note of this.#notes) {
        const blank = measureHidden(hide, note.measure, this.#playing);
        for (const element of note.elements)
          if (element.classList.contains("abcjs-tab-number"))
            element.classList.toggle("lab-score-hidden", blank);
      }
    }

    /** layout="line": keep the measure being played in view, scrolling the line along. */
    #follow() {
      if (this.getAttribute("layout") !== "line" || this.#playing < 0) return;
      const box = this.measureBox(this.#playing);
      if (!box) return;
      if (box.x >= 0 && box.x + box.width <= this.clientWidth * 0.85) return;
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.scrollTo({
        left: this.scrollLeft + box.x - this.clientWidth * 0.15,
        behavior: smooth ? "smooth" : "auto",
      });
    }

    async #render() {
      const id = ++this.#renderId;
      const scale = numberAttr(this, "scale", 1.3);
      const written =
        this.getAttribute("abc") ??
        notation.notesToAbc(
          (this.getAttribute("notes") ?? "")
            .split(/\s+/)
            .filter(Boolean)
            .map((token) =>
              token === "z"
                ? null
                : token.includes("+")
                  ? token.split("+")
                  : token,
            ),
          {
            clef: scoreClef(this.getAttribute("clef")),
            labels: parseLabels(this.getAttribute("labels")),
            key: this.getAttribute("key") ?? "C",
            meter: this.getAttribute("meter") ?? "4/4",
            length: this.getAttribute("length") ?? undefined,
          },
        );
      // layout="line": one long line that scrolls sideways, at its natural size.
      const line =
        this.getAttribute("layout") === "line" ? oneLine(written) : null;
      const target = document.createElement("div");
      this.append(target);
      const width = this.clientWidth || 300;
      this.#lastWidth = width;
      const fit = Math.max(80, Math.round(width / scale) - 20);
      // Phones: music too crowded for one line goes on several, a few bars each (wider screens keep its own lines).
      // The lines are drawn a tenth smaller, so three of them fit a phone screen with the tool around them.
      const perLine =
        !line && width < NARROW ? barsPerLine(written, fit) : null;
      const abc = line ?? (perLine ? wrapLines(written, perLine) : written);
      const drawScale = perLine ? scale * 0.9 : scale;
      const drawFit = perLine
        ? Math.max(80, Math.round(width / drawScale) - 20)
        : fit;
      let tunes: unknown;
      try {
        tunes = await notation.render(target, abc, {
          ...(line ? { responsive: undefined } : {}),
          ...tabOption(this, notation),
          scale: drawScale,
          staffwidth: line ? Math.max(fit, lineWidth(line)) : drawFit,
          clickListener: (
            _element: unknown,
            _tune: number,
            classes: string,
            _analysis: unknown,
            drag: { step: number } | undefined,
          ) => {
            if (!this.hasAttribute("selectable") || (drag && drag.step)) return;
            // abcjs gives the measure across the tune as abcjs-mm, and within the line as abcjs-m.
            const across = /abcjs-mm(\d+)/.exec(classes)?.[1];
            const within = /abcjs-m(\d+)/.exec(classes)?.[1];
            if (across === undefined && within === undefined) return;
            const line = Number(/abcjs-l(\d+)/.exec(classes)?.[1] ?? 0);
            const absolute =
              across !== undefined
                ? Number(across)
                : this.#lineMeasureToAbsolute(line, Number(within));
            if (
              this.#anchor !== null &&
              this.#selection &&
              this.#selection.from === this.#selection.to &&
              this.#anchor !== absolute
            ) {
              this.select(this.#anchor, absolute);
              this.#anchor = null;
            } else {
              this.#anchor = absolute;
              this.select(absolute, absolute);
            }
            this.dispatchEvent(
              new CustomEvent("select", { detail: this.selection }),
            );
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
      for (const child of [...this.children])
        if (child !== target) child.remove();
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
      type Timing = {
        type: string;
        milliseconds: number;
        millisecondsPerMeasure: number;
        elements?: Element[][];
        midiPitches?: { pitch: number; duration?: number }[];
      };
      const tune = (
        tunes as {
          setUpAudio(): unknown;
          setTiming(bpm: number): void;
          noteTimings?: Timing[];
          getBeatsPerMeasure(): number;
          getMeterFraction(): { num: number; den: number };
        }[]
      )[0];
      this.#notes = [];
      this.#measureElements.clear();
      if (!tune) return;
      this.#beatsPerMeasure = tune.getBeatsPerMeasure() || 4;
      this.#meter = tune.getMeterFraction();
      // Building the (unused) audio sequence is what gives each timing event its pitches.
      tune.setUpAudio();
      tune.setTiming(60);
      const events = (tune.noteTimings ?? []).filter((e) => e.type === "event");
      const sounding = events.filter((e) => e.midiPitches?.length);
      sounding.forEach((event, i) => {
        const measures = event.milliseconds / event.millisecondsPerMeasure;
        const nextEvent = events.find(
          (e) => e.milliseconds > event.milliseconds,
        );
        const endMs =
          nextEvent?.milliseconds ??
          event.milliseconds +
            (event.midiPitches?.[0]?.duration ?? 0.25) *
              event.millisecondsPerMeasure;
        const elements = (event.elements ?? []).flat();
        this.#notes.push({
          index: i,
          measure: Math.floor(measures + 1e-6),
          beat: Math.round(measures * this.#beatsPerMeasure * 1000) / 1000,
          beats:
            Math.round(
              ((endMs - event.milliseconds) / event.millisecondsPerMeasure) *
                this.#beatsPerMeasure *
                1000,
            ) / 1000,
          pitches: (event.midiPitches ?? []).map((p) => p.pitch),
          elements,
        });
      });
      // Measures, by the timing of what's in them (rests included), so anchors match the music.
      for (const event of events) {
        const measure = Math.floor(
          event.milliseconds / event.millisecondsPerMeasure + 1e-6,
        );
        const list = this.#measureElements.get(measure) ?? [];
        list.push(...(event.elements ?? []).flat());
        this.#measureElements.set(measure, list);
      }
      // abcjs numbers measures per line in click classes; remember where each line starts.
      const starts: number[] = [];
      for (const [measure, elements] of [...this.#measureElements].sort(
        (a, b) => a[0] - b[0],
      )) {
        const line = Number(
          /abcjs-l(\d+)/.exec(elements[0]?.getAttribute("class") ?? "")?.[1] ??
            0,
        );
        if (starts[line] === undefined) starts[line] = measure;
      }
      this.#lineStarts = starts.map((start) => start ?? 0);
      // abcjs doesn't tie tab numbers to their notes, but draws them in note order, a chord's
      // numbers one above the other: pair them up, so marks, the playhead and hide reach the tab.
      const numbers = [...this.querySelectorAll("svg .abcjs-tab-number")];
      const groups: Element[][] = [];
      let lastX = Number.NaN;
      for (const number of numbers) {
        const box = number.getBoundingClientRect();
        const x = box.left + box.width / 2;
        if (Math.abs(x - lastX) < 2) groups.at(-1)!.push(number);
        else groups.push([number]);
        lastX = x;
      }
      if (groups.length === this.#notes.length)
        this.#notes.forEach((note, i) => note.elements.push(...groups[i]!));

      // abcjs's own measure numbers for each measure, and what it drew in each.
      this.#drawnMeasures.clear();
      for (const [measure, elements] of this.#measureElements) {
        const drawn = new Set<number>();
        for (const element of elements) {
          const m = /abcjs-mm(\d+)/.exec(
            element.getAttribute("class") ?? "",
          )?.[1];
          if (m !== undefined) drawn.add(Number(m));
        }
        this.#drawnMeasures.set(measure, drawn);
      }
      this.#drawn.clear();
      for (const element of this.querySelectorAll('svg [class*="abcjs-mm"]')) {
        const classes = element.getAttribute("class") ?? "";
        if (/\babcjs-(staff|bar)\b/.test(classes)) continue;
        const m = Number(/abcjs-mm(\d+)/.exec(classes)?.[1]);
        this.#drawn.set(m, [...(this.#drawn.get(m) ?? []), element]);
      }
    }
  }
  return Score;
}
