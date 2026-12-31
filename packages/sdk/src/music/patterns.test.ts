import { describe, expect, it } from "vitest";
import { DRUM_KIT } from "../sound/sound-catalog";
import {
  COMPING,
  GROOVES,
  RHYTHMS,
  STYLES,
  drums,
  melody,
  pattern,
  readStyle,
  rhythm,
  transposeChord,
} from "./patterns";
import { chartSections, expandStyle, stateAt } from "./parts";
import { parseChart } from "../chords/charts";

const beats = (p: { events: readonly { beat: number }[] }) =>
  p.events.map((e) => e.beat);

describe("patterns", () => {
  it("reads rhythm grids with accents, rests and held notes", () => {
    const r = rhythm("x.X-|.x..", { step: 0.5 });
    expect(r.beats).toBe(4);
    expect(r.events.map((e) => [e.beat, e.duration, e.velocity])).toEqual([
      [0, 0.5, 0.7],
      [1, 1, 1],
      [2.5, 0.5, 0.7],
    ]);
    expect(() => rhythm("x?")).toThrow(/unknown character "\?"/);
  });

  it("lets a dash after a rest lengthen the rest, not the note before it", () => {
    const r = rhythm("x.--x", { step: 0.5 });
    expect(r.beats).toBe(2.5);
    expect(r.events.map((e) => [e.beat, e.duration])).toEqual([
      [0, 0.5],
      [2, 0.5],
    ]);
    // Spaces and bar lines don't break the rest; a new note starts holding again.
    expect(
      rhythm("x- | .- | x--", { step: 1 }).events.map((e) => [
        e.beat,
        e.duration,
      ]),
    ).toEqual([
      [0, 2],
      [4, 3],
    ]);
    // A leading dash is a rest too.
    expect(
      rhythm("--x", { step: 1 }).events.map((e) => [e.beat, e.duration]),
    ).toEqual([[2, 1]]);
  });

  it("builds drum grooves and melodies", () => {
    const g = drums({ kick: "x...", snare: "..x." }, { step: 1 });
    expect(g.events.map((e) => [e.beat, e.drum])).toEqual([
      [0, "kick"],
      [2, "snare"],
    ]);
    const m = melody(["C4", null, "E4"], { step: 0.5 });
    expect(m.events.map((e) => [e.beat, e.pitch])).toEqual([
      [0, "C4"],
      [1, "E4"],
    ]);
    expect(m.beats).toBe(1.5);
  });

  it("spells a transposed note by its interval", () => {
    const pitches = (notes: string[], by: number) =>
      melody(notes)
        .transpose(by)
        .events.map((e) => e.pitch);
    expect(pitches(["E4", "B3", "C4"], 2)).toEqual(["F#4", "C#4", "D4"]);
    expect(pitches(["Eb4", "C4"], -2)).toEqual(["Db4", "Bb3"]);
  });

  it("transposes notes and chord symbols", () => {
    const m = melody(["C4", 64, "Bb3"]).transpose(2);
    expect(m.events.map((e) => e.pitch)).toEqual(["D4", 66, "C4"]);
    expect([
      transposeChord("Dm7", 2),
      transposeChord("G7/B", 5),
      transposeChord("F#m7b5", -1),
      transposeChord("Bbmaj7", 1),
      transposeChord("nope", 3),
    ]).toEqual(["Em7", "C7/E", "Fm7b5", "Bmaj7", "nope"]);
    expect(
      pattern([
        { beat: 0, chord: "C" },
        { beat: 2, chord: true },
      ])
        .transpose(7)
        .events.map((e) => e.chord),
    ).toEqual(["G", true]);
  });

  it("spells a chart's chords as the key it moves to does", () => {
    const moved = (chart: string, by: number, key: string) =>
      chart
        .split(" ")
        .map((symbol) => transposeChord(symbol, by, key))
        .join(" ");
    // ii V I in every key, up from B♭.
    const twoFiveOne = [
      "Cm7 F7 Bb",
      "C#m7 F#7 B",
      "Dm7 G7 C",
      "Ebm7 Ab7 Db",
      "Em7 A7 D",
      "Fm7 Bb7 Eb",
      "F#m7 B7 E",
      "Gm7 C7 F",
      "G#m7 C#7 F#",
      "Am7 D7 G",
      "Bbm7 Eb7 Ab",
      "Bm7 E7 A",
    ];
    twoFiveOne.forEach((chart, up) => {
      expect(moved("Cm7 F7 Bb", up, "Bb")).toBe(chart);
      expect(moved(chart, 12 - up, chart.split(" ")[2]!)).toBe("Cm7 F7 Bb");
    });
    // I IV V7 vi, from a sharp and a flat key; an E♭ instrument (9 up) reads B major in A♭.
    expect(moved("Eb Ab Bb7 Cm", 1, "Eb")).toBe("E A B7 C#m");
    expect(moved("Eb Ab Bb7 Cm", 1, "Cm")).toBe("E A B7 C#m");
    expect(moved("B E F#7", 9, "B")).toBe("Ab Db Eb7");
    // Minor: ii V i, and the flat side's own C♭.
    expect(moved("Bm7b5 E7 Am", 1, "Am")).toBe("Cm7b5 F7 Bbm");
    expect(moved("Bm7b5 E7 Am", 4, "Am")).toBe("D#m7b5 G#7 C#m");
    expect(moved("Am F G", 6, "Am")).toBe("Ebm Cb Db");
    // Chords from outside the key take the plain name, never F♭ or a double flat.
    expect(moved("C Eb Ab Bb C#dim7", 1, "C")).toBe("Db E A B Ddim7");
    expect(moved("C F# B7", 11, "C")).toBe("B F A#7");
    // A bass note keeps its place in the chord.
    expect(moved("C/E G7/B Ab/C", 1, "C")).toBe("Db/F Ab7/C A/C#");
    expect(moved("D/F# A7/C#", 9, "D")).toBe("B/D# F#7/A#");
    // Not moved: as written.
    expect(moved("C# F# Cb/Eb", 0, "C#")).toBe("C# F# Cb/Eb");
    expect(moved("C# F# G#7", 2, "C#")).toBe("Eb Ab Bb7");
    expect(moved("nope %", 1, "C")).toBe("nope %");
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
    expect(timed.map((e) => [e.time, e.duration])).toEqual([
      [10, 0.5],
      [10.5, 0.5],
      [11, 0.5],
      [11.5, 0.5],
      [12, 0.5],
    ]);
    expect(
      m
        .expected({ start: 10, bpm: 120, bar: 2, pass: 1 })
        .map((e) => [e.time, e.bar, e.id, e.pitch, e.pass]),
    ).toEqual([
      [10, 2, 0, "C4", 1],
      [10.5, 2, 1, "D4", 1],
      [11, 2, 2, "E4", 1],
      [11.5, 2, 3, "F4", 1],
      [12, 3, 4, "G4", 1],
    ]);
  });

  it("ships one-bar grooves, comping and rhythm cells", () => {
    for (const library of [GROOVES, COMPING, RHYTHMS]) {
      for (const [name, p] of Object.entries(library))
        expect(p.beats, name).toBeCloseTo(
          name === "waltz" || name === "jazz waltz" ? 3 : 4,
          9,
        );
    }
    // Every drum a groove uses is in the kit.
    for (const [name, groove] of Object.entries(GROOVES)) {
      for (const event of groove.events)
        expect(Object.keys(DRUM_KIT), `${name}: ${event.drum}`).toContain(
          event.drum,
        );
    }
    // The shuffle's backbeat lands on 2 and 4 in triplets.
    expect(
      GROOVES.shuffle!.events.filter((e) => e.drum === "snare").map(
        (e) => e.beat,
      ),
    ).toEqual([1, 3]);
    expect(
      GROOVES.rock!.events.filter((e) => e.drum === "snare").map((e) => e.beat),
    ).toEqual([1, 3]);
    expect(COMPING.charleston!.events.map((e) => [e.beat, e.chord])).toEqual([
      [0, true],
      [1.5, true],
    ]);
    // Gospel: the backbeat on 2 and 4 with soft ghost notes around it.
    const gospelSnare = GROOVES.gospel!.events.filter(
      (e) => e.drum === "snare",
    );
    expect(
      gospelSnare.filter((e) => e.velocity === 1).map((e) => e.beat),
    ).toEqual([1, 3]);
    expect(gospelSnare.some((e) => e.velocity! < 0.5)).toBe(true);
    expect(COMPING["jazz waltz"]!.events.map((e) => e.beat)).toEqual([0, 1.5]);
  });

  it("reads ghost notes in rhythm grids", () => {
    expect(rhythm("Xgx.").events.map((e) => e.velocity)).toEqual([1, 0.3, 0.7]);
    expect(() => rhythm("xq")).toThrow(/x X g/);
  });

  it("names styles whose groove and comping exist and fit their bar", () => {
    for (const [name, style] of Object.entries(STYLES)) {
      expect(GROOVES[style.groove], `${name} groove`).toBeDefined();
      expect(COMPING[style.comping], `${name} comping`).toBeDefined();
      expect(GROOVES[style.groove]!.beats, name).toBeCloseTo(style.beats, 9);
      expect(["roots", "walking", "two-beat"]).toContain(style.bass);
    }
  });
});

describe("part state history", () => {
  it("uses the latest change at or before a time", () => {
    const history = [
      { at: -Infinity, state: "on" },
      { at: 4, state: "muted" },
      { at: 8, state: "on" },
    ];
    expect([0, 3.99, 4, 7, 8, 20].map((t) => stateAt(history, t))).toEqual([
      "on",
      "on",
      "muted",
      "muted",
      "on",
      "on",
    ]);
  });
});

describe("band styles and sections", () => {
  it("spells a named style out, letting the settings' own choices win", () => {
    expect(expandStyle({ style: "bossa" })).toEqual({
      groove: "bossa",
      comping: "bossa",
      bass: "two-beat",
    });
    expect(
      expandStyle({ style: "medium swing", bass: false, instrument: "organ" }),
    ).toEqual({
      groove: "swing",
      comping: "charleston",
      bass: false,
      instrument: "organ",
    });
    expect(expandStyle({ groove: "gospel" })).toEqual({ groove: "gospel" });
  });

  it("names what it doesn't know", () => {
    expect(() => expandStyle({ style: "polka" })).toThrow(
      /unknown style "polka"/,
    );
    expect(() => expandStyle({ groove: "polka" }, 'band: section "B"')).toThrow(
      /^band: section "B": unknown groove "polka"/,
    );
    expect(() => expandStyle({ comping: "polka" })).toThrow(/unknown comping/);
    expect(() => expandStyle({ bass: "slap" as never })).toThrow(
      /bass must be/,
    );
  });

  it("knows the section of every played bar, repeats written out", () => {
    const chart = parseChart("[A] |: C | F :| [B] G | G7 | [A] C |");
    expect(chartSections(chart)).toEqual(["A", "A", "A", "A", "B", "B", "A"]);
    expect(chartSections(parseChart("| C | [B] G |"))).toEqual([
      undefined,
      "B",
    ]);
  });
});

describe("style text and the country and funk patterns", () => {
  it("reads a style name, then changes", () => {
    expect(readStyle("bossa")).toEqual({ style: "bossa" });
    expect(readStyle("Medium Swing, comping=pulse, bass=roots")).toEqual({
      style: "medium swing",
      comping: "pulse",
      bass: "roots",
    });
    expect(readStyle("groove=afro 6/8, bass=off")).toEqual({
      groove: "afro 6/8",
      bass: false,
    });
    expect(readStyle("country, bass=two-beat")).toEqual({
      style: "country",
      bass: "two-beat",
    });
    expect(() => readStyle("zouk")).toThrow(/unknown style "zouk"/);
    expect(() => readStyle("groove=zouk")).toThrow(/unknown groove/);
    expect(() => readStyle("bass=slap")).toThrow(/unknown bass/);
  });

  it("has a country two-beat and funk stabs, and styles that use them", () => {
    expect(GROOVES.country!.beats).toBe(4);
    for (const event of GROOVES.country!.events)
      expect(Object.keys(DRUM_KIT)).toContain(event.drum);
    expect(beats(GROOVES.country!.filter((e) => e.drum === "kick"))).toEqual([
      0, 2,
    ]);
    expect(beats(COMPING.country!)).toEqual([1, 3, 3.5]);
    expect(beats(COMPING.funk!)).toEqual([0.5, 1.5, 2, 2.5, 3.5]);
    expect(STYLES.country).toMatchObject({
      groove: "country",
      comping: "country",
      bass: "two-beat",
    });
    expect(STYLES.funk!.comping).toBe("funk");
  });
});

describe("bug hunt 2", () => {
  it("slice trims notes that would ring past the cut", () => {
    const bar = COMPING.sustain!.slice(0, 2);
    expect(
      Math.max(...bar.events.map((e) => e.beat + (e.duration ?? 0))),
    ).toBeLessThanOrEqual(2);
    expect(
      pattern([{ beat: 1, duration: 3 }]).slice(0, 2).events[0]!.duration,
    ).toBe(1);
  });

  it("reads 6/9 as one chord, not a chord over a bass note called 9", () => {
    expect(transposeChord("C6/9", 2)).toBe("D6/9");
    expect(transposeChord("C/E", 2)).toBe("D/F#");
    expect(transposeChord("C6/9/E", 2)).toBe("D6/9/F#");
  });
});

it("a pattern returned from an async function says what is wrong, and never waits for ever", async () => {
  const pattern = Object.values(GROOVES)[0]!;
  await expect(Promise.resolve(pattern as never)).rejects.toThrow(
    "return { pattern }",
  );
});
