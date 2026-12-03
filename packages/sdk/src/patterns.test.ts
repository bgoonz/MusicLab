import { describe, expect, it } from "vitest";
import { DRUM_KIT } from "./sound-catalog";
import { COMPING, GROOVES, RHYTHMS, drums, melody, pattern, rhythm, transposeChord } from "./patterns";
import { stateAt } from "./parts";

const beats = (p: { events: readonly { beat: number }[] }) => p.events.map((e) => e.beat);

describe("patterns", () => {
  it("reads rhythm grids with accents, rests and held notes", () => {
    const r = rhythm("x.X-|.x..", { step: 0.5 });
    expect(r.beats).toBe(4);
    expect(r.events.map((e) => [e.beat, e.duration, e.velocity])).toEqual([[0, 0.5, 0.7], [1, 1, 1], [2.5, 0.5, 0.7]]);
    expect(() => rhythm("x?")).toThrow(/unknown character "\?"/);
  });

  it("builds drum grooves and melodies", () => {
    const g = drums({ kick: "x...", snare: "..x." }, { step: 1 });
    expect(g.events.map((e) => [e.beat, e.drum])).toEqual([[0, "kick"], [2, "snare"]]);
    const m = melody(["C4", null, "E4"], { step: 0.5 });
    expect(m.events.map((e) => [e.beat, e.pitch])).toEqual([[0, "C4"], [1, "E4"]]);
    expect(m.beats).toBe(1.5);
  });

  it("transposes notes and chord symbols", () => {
    const m = melody(["C4", 64, "Bb3"]).transpose(2);
    expect(m.events.map((e) => e.pitch)).toEqual(["D4", 66, "C4"]);
    expect([transposeChord("Dm7", 2), transposeChord("G7/B", 5), transposeChord("F#m7b5", -1), transposeChord("Bbmaj7", 1), transposeChord("nope", 3)])
      .toEqual(["Em7", "C7/E", "Fm7b5", "Bmaj7", "nope"]);
    expect(pattern([{ beat: 0, chord: "C" }, { beat: 2, chord: true }]).transpose(7).events.map((e) => e.chord)).toEqual(["G", true]);
  });

  it("stretches, shifts, joins, repeats and slices", () => {
    const r = rhythm("xx", { step: 1 });
    expect(beats(r.stretch(0.5))).toEqual([0, 0.5]);
    expect(r.stretch(0.5).beats).toBe(1);
    expect(beats(r.shift(1))).toEqual([1, 2]);
    expect(beats(r.then(rhythm("x", { step: 1 })))).toEqual([0, 1, 2]);
    expect(r.repeat(3).beats).toBe(6);
    expect(beats(r.repeat(3))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(beats(r.repeat(3).slice(3, 5))).toEqual([0, 1]);
    expect(beats(r.filter((e) => e.beat > 0))).toEqual([1]);
  });

  it("gives audio times and expected notes for scoring", () => {
    const m = melody(["C4", "D4", "E4", "F4", "G4"], { step: 1 });
    const timed = m.at(10, 120);
    expect(timed.map((e) => [e.time, e.duration])).toEqual([[10, 0.5], [10.5, 0.5], [11, 0.5], [11.5, 0.5], [12, 0.5]]);
    expect(m.expected({ start: 10, bpm: 120, bar: 2, pass: 1 }).map((e) => [e.time, e.bar, e.id, e.pitch, e.pass]))
      .toEqual([[10, 2, 0, "C4", 1], [10.5, 2, 1, "D4", 1], [11, 2, 2, "E4", 1], [11.5, 2, 3, "F4", 1], [12, 3, 4, "G4", 1]]);
  });

  it("ships one-bar grooves, comping and rhythm cells", () => {
    for (const library of [GROOVES, COMPING, RHYTHMS]) {
      for (const [name, p] of Object.entries(library)) expect(p.beats, name).toBeCloseTo(name === "waltz" ? 3 : 4, 9);
    }
    // Every drum a groove uses is in the kit.
    for (const [name, groove] of Object.entries(GROOVES)) {
      for (const event of groove.events) expect(Object.keys(DRUM_KIT), `${name}: ${event.drum}`).toContain(event.drum);
    }
    // The shuffle's backbeat lands on 2 and 4 in triplets.
    expect(GROOVES.shuffle!.events.filter((e) => e.drum === "snare").map((e) => e.beat)).toEqual([1, 3]);
    expect(GROOVES.rock!.events.filter((e) => e.drum === "snare").map((e) => e.beat)).toEqual([1, 3]);
    expect(COMPING.charleston!.events.map((e) => [e.beat, e.chord])).toEqual([[0, true], [1.5, true]]);
  });
});

describe("part state history", () => {
  it("uses the latest change at or before a time", () => {
    const history = [{ at: -Infinity, state: "on" }, { at: 4, state: "muted" }, { at: 8, state: "on" }];
    expect([0, 3.99, 4, 7, 8, 20].map((t) => stateAt(history, t))).toEqual(["on", "on", "muted", "muted", "on", "on"]);
  });
});
