import { beforeAll, describe, expect, it, vi } from "vitest";
import { barQuarters, melodyPassage, type Meter } from "../../../reading/passage";
import { scoreNotes, type ScoreTiming } from "./score-layout";

// <lab-score>'s notes from abcjs's own timing, drawn into a stand-in page: enough of one for abcjs to run.
class Part {
  attrs: Record<string, string> = {};
  children: Part[] = [];
  style = {};
  dataset = {};
  parentNode: Part | null = null;
  classList = { add() {}, remove() {}, contains: () => false };
  get parentElement() {
    return this.parentNode;
  }
  get firstChild(): Part | null {
    return this.children[0] ?? null;
  }
  setAttribute(name: string, value: unknown) {
    this.attrs[name] = String(value);
  }
  setAttributeNS(_: string, name: string, value: unknown) {
    this.setAttribute(name, value);
  }
  getAttribute(name: string) {
    return this.attrs[name] ?? null;
  }
  appendChild(part: Part) {
    part.parentNode = this;
    this.children.push(part);
    return part;
  }
  insertBefore(part: Part) {
    part.parentNode = this;
    this.children.unshift(part);
    return part;
  }
  removeChild(part: Part) {
    this.children = this.children.filter((child) => child !== part);
    return part;
  }
  getBBox() {
    return { x: 0, y: 0, width: 10, height: 10 };
  }
  addEventListener() {}
  querySelector() {
    return null;
  }
}

let abcjs: typeof import("abcjs");
beforeAll(async () => {
  const make = () => new Part();
  vi.stubGlobal("document", {
    createElement: make,
    createElementNS: make,
    createTextNode: make,
    body: new Part(),
  });
  const module = await import("abcjs");
  abcjs = (module as { default?: typeof abcjs }).default ?? module;
});

function notesOf(abc: string) {
  const [tune] = abcjs.renderAbc(new Part() as never, abc, {
    add_classes: true,
  }) as unknown as {
    getBeatsPerMeasure(): number;
    setUpAudio(): void;
    setTiming(bpm: number): void;
    noteTimings: ScoreTiming<Part>[];
  }[];
  const beats = tune!.getBeatsPerMeasure();
  tune!.setUpAudio();
  tune!.setTiming(60);
  return { beats, notes: scoreNotes(tune!.noteTimings, beats) };
}
const lengths = (meter: string, music: string) =>
  notesOf(`X:1\nM:${meter}\nL:1/4\nK:C\n${music}`).notes.map((n) => n.beats);

describe("a score's notes in time", () => {
  it("holds a tied note to the end of the tie, and lights every notehead of it", () => {
    const { notes } = notesOf(
      "X:1\nM:4/4\nL:1/4\nK:C\nC D E2- | E2 F G- | G4- | G4 | z2 C2 |]",
    );
    expect(
      notes.map((n) => [n.pitches[0], n.measure, n.beat, n.beats]),
    ).toEqual([
      [60, 0, 0, 1],
      [62, 0, 1, 1],
      [64, 0, 2, 4],
      [65, 1, 6, 1],
      [67, 1, 7, 9],
      [60, 4, 18, 2],
    ]);
    expect(notes.map((n) => n.elements.length)).toEqual([1, 1, 2, 1, 3, 1]);
    expect(notes.map((n) => n.index)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("ends a note at a rest, and the last note where the music ends", () => {
    expect(lengths("4/4", "C z D2- | D z2 E |]")).toEqual([1, 3, 1]);
    expect(lengths("3/4", "C D E | F3 |]")).toEqual([1, 1, 1, 3]);
    expect(lengths("3/4", "C2 D- | D3- | D3 |]")).toEqual([2, 7]);
    expect(lengths("2/4", "C D | E2 |]")).toEqual([1, 1, 2]);
    // Chords tied whole; a chord that keeps one of its notes is a chord of its own.
    expect(lengths("4/4", "[CE]4- | [CE]2 [DF]2 |]")).toEqual([6, 2]);
    expect(lengths("4/4", "[CE]2- [CG]2 |]")).toEqual([2, 2]);
  });

  it("gives an excerpt's notes back at their own lengths, in any meter", () => {
    const meters: Meter[] = [
      { beats: 4, unit: 4 },
      { beats: 3, unit: 4 },
      { beats: 2, unit: 4 },
      { beats: 5, unit: 4 },
      { beats: 6, unit: 8 },
      { beats: 9, unit: 8 },
      { beats: 7, unit: 8 },
      { beats: 2, unit: 2 },
    ];
    for (const meter of meters) {
      // Notes of 5 sixteenths (written as a tie) and over the bar line, end to end.
      let start = 0;
      const notes = [1.25, 0.5, 3, 0.25, 7, 1.5, 0.75, 4.75].map(
        (length, i) => {
          const note = { start, length, midi: 60 + i };
          start += length;
          return note;
        },
      );
      const passage = melodyPassage({ title: "T", meter, key: "C", notes });
      const drawn = notesOf(passage.toAbc());
      const quarters = barQuarters(meter) / drawn.beats;
      expect(
        drawn.notes.map((n) => [
          n.pitches[0],
          +(n.beats * quarters).toFixed(2),
        ]),
        `${meter.beats}/${meter.unit}`,
      ).toEqual(notes.map((n) => [n.midi, n.length]));
    }
  });
});
