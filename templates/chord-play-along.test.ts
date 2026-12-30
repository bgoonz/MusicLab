import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runScript } from "./cut-script";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import { parseChart } from "../packages/sdk/src/chords/charts";
import { guitar, keyboardVoicings } from "../packages/sdk/src/chords/voicings";
import { createRandom, mulberry32 } from "../packages/sdk/src/theory/random";
import { randomizer } from "../packages/sdk/src/theory/randomizer";

/**
 * The Chord Voicing Lab's shape in words: spellShape (cut out of the template and run with the SDK's
 * theory and guitar shapes) names each string's note as the chord spells it.
 */
const source = readFileSync(
  new URL("./chord-play-along.html", import.meta.url),
  "utf8",
);

/** The text from `head` to the end of its block, matched brace for brace. */
function cut(head: string) {
  const start = source.indexOf(head);
  let depth = 0;
  for (let i = source.indexOf("{", start); ; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0)
      return source.slice(start, i + 1);
  }
}

const tunings = {
  guitar: ["E2", "A2", "D3", "G3", "B3", "E4"],
  ukulele: ["G4", "C4", "E4", "A4"],
};
const spellShape = new Function(
  "lab",
  "SHAPE_TUNINGS",
  "shapeKind",
  `${cut("const SHAPE_DEGREES = {")};
  ${/const prettyNote = [^;]*;/.exec(source)![0]}
  ${cut("function spellShape(")}
  return spellShape;`,
)({ theory: fullTheory() }, tunings, () => "guitar") as (
  symbol: string,
  voicing: unknown,
) => string;

describe("Chord Voicing Lab: spellShape", () => {
  it("names an open E chord's G♯ as G♯, not A♭", () => {
    const shape = guitar("E").find((s) => s.frets.join() === "0,2,2,1,0,0")!;
    expect(spellShape("E", shape)).toContain("3 fret 1 G♯");
  });

  it("names a B♭ chord's notes with flats", () => {
    const words = spellShape("Bb", guitar("Bb")[0]);
    expect(words).toMatch(/fret \d+ B♭/);
    expect(words).not.toContain("♯");
  });
});

/** The number view's key and numerals (pass 3): chartKey and numeralsFor, cut out and run with the SDK's theory. */
const { chartKey, numeralsFor } = new Function(
  "lab",
  `${/const KEY_TONICS = [^;]*;/.exec(source)![0]}
  ${cut("function chartKey(")}
  ${cut("function numeralsFor(")}
  return { chartKey, numeralsFor };`,
)({ theory: fullTheory() }) as {
  chartKey: (symbols: string[]) => string | null;
  numeralsFor: (symbols: string[]) => ((symbol: string) => string) | null;
};
const words = (text: string) => text.split(" ");

describe("Chord Play-Along: the number view", () => {
  it("finds the key from the chords, the first and last chord deciding between relatives", () => {
    expect(chartKey(words("C G Am F"))).toBe("C");
    expect(chartKey(words("Am F C G"))).toBe("Am");
    expect(chartKey(words("Cm7 F7 Bbmaj7 Bbmaj7"))).toBe("Bb");
    expect(chartKey(words("A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7"))).toBe("A");
    expect(chartKey(words("Cm7 Fm7 Abmaj7 G7 Cm7 Dm7b5 G7"))).toBe("Cm");
  });
  it("has no key when two fit equally, or none fits most of the chart", () => {
    expect(chartKey(words("Cm7 F7"))).toBeNull();
    expect(chartKey(words("C F# Bb E"))).toBeNull();
    expect(numeralsFor(words("C F# Bb E"))).toBeNull();
  });
  it("names each chord as a numeral, with real flats", () => {
    const numeral = numeralsFor(words("Dm7 G7 Cmaj7 Cmaj7"))!;
    expect(words("Dm7 G7 Cmaj7").map(numeral)).toEqual(["IIm7", "V7", "Imaj7"]);
    const rock = numeralsFor(words("C Bb F C"))!;
    expect(words("C Bb F C").map(rock)).toEqual(["I", "♭VII", "IV", "I"]);
    const minor = numeralsFor(words("Am F C G E7"))!;
    expect(words("Am F C G E7").map(minor)).toEqual([
      "Im",
      "♭VI",
      "♭III",
      "♭VII",
      "V7",
    ]);
  });
  it("spells the tonic as the chart does", () => {
    const numeral = numeralsFor(words("C# F# G# C#"))!;
    expect(numeral("F#")).toBe("IV");
  });
});

/** The chord picker: what each button makes, cut out between its marks and run with the SDK's theory. */
type Parts = { root: string; kind: number; end: number; bass: string };
const picker = new Function(
  "lab",
  `${/const CHART_MARKS = [^;]*;/.exec(source)![0]}
  ${source.split("/* chord-picker:start */")[1]!.split("/* chord-picker:end */")[0]}
  return { KINDS, chordParts, chordSymbol, chordTokens, withChord, withChange };`,
)({ theory: fullTheory() }) as {
  KINDS: { name: string; ends: [string, string][] }[];
  chordParts: (symbol: string) => Parts;
  chordSymbol: (parts: Parts) => string;
  chordTokens: (text: string) => { at: number; text: string }[];
  withChord: (text: string, symbol: string) => string;
  withChange: (
    text: string,
    token: { at: number; text: string },
    symbol: string,
  ) => string;
};

describe("Chord Play-Along: the chord picker", () => {
  const theory = fullTheory();
  const all = picker.KINDS.flatMap((kind, k) =>
    kind.ends.map((_, end) => ({ kind: k, end })),
  );

  it("makes only chords the band can read and play, and reads each one back", () => {
    for (const root of ["C", "F#", "Bb", "Eb"])
      for (const bass of ["", "E"])
        for (const { kind, end } of all) {
          const symbol = picker.chordSymbol({ root, kind, end, bass });
          expect(theory.Chord.get(symbol).empty, symbol).toBe(false);
          expect(picker.chordParts(symbol), symbol).toEqual({
            root,
            kind,
            end,
            bass,
          });
          expect(parseChart(`| ${symbol} |`).bars[0]!.chords[0]!.symbol).toBe(
            symbol,
          );
          expect(
            keyboardVoicings(symbol.split("/")[0]!, { range: ["C3", "C5"] })
              .length,
            symbol,
          ).toBeGreaterThan(0);
        }
  });

  it("reads other spellings of the same chord", () => {
    const read = (symbol: string) => {
      const { root, kind, end } = picker.chordParts(symbol);
      return [
        root,
        picker.KINDS[kind]?.name,
        picker.KINDS[kind]?.ends[end]![0],
      ];
    };
    expect(read("C-7")).toEqual(["C", "Minor", "7"]);
    expect(read("CM7")).toEqual(["C", "Major", "maj7"]);
    expect(read("Bo7")).toEqual(["B", "Dim", "7"]);
    expect(read("G/B")).toEqual(["G", "Major", ""]);
  });

  it("adds the next chord to a list, or the next bar to a chart", () => {
    expect(picker.withChord("", "C")).toBe("C");
    expect(picker.withChord("C G", "Am")).toBe("C G Am");
    expect(picker.withChord("| Dm7 | G7 |", "C")).toBe("| Dm7 | G7 | C |");
    expect(picker.withChord("| Dm7 | G7", "C")).toBe("| Dm7 | G7 | C |");
  });

  it("changes or removes one chord and leaves the rest as written", () => {
    const at = (text: string, i: number) => picker.chordTokens(text)[i]!;
    const chart = "[A] |: Dm7 | G7 C :| [B] 3/4 F | % |";
    expect(picker.chordTokens(chart).map((t) => t.text)).toEqual([
      "Dm7",
      "G7",
      "C",
      "F",
    ]);
    expect(picker.withChange("C G Am F", at("C G Am F", 2), "A7")).toBe(
      "C G A7 F",
    );
    expect(picker.withChange("C G Am F", at("C G Am F", 1), "")).toBe("C Am F");
    expect(picker.withChange("C G", at("C G", 1), "")).toBe("C");
    expect(picker.withChange("C", at("C", 0), "")).toBe("");
    expect(picker.withChange("| C | G | F |", at("| C | G | F |", 1), "")).toBe(
      "| C | F |",
    );
    expect(picker.withChange(chart, at(chart, 1), "E7")).toBe(
      "[A] |: Dm7 | E7 C :| [B] 3/4 F | % |",
    );
  });
});

/** Random progressions: the next progression, cut out between its marks and run with the SDK's theory and randomizer. */
type Key = { tonic: string; mode: "major" | "minor" };
type Made = { key: Key; symbols: string[]; text: string };
const switcher = new Function(
  "lab",
  `${/const KEY_TONICS = [^;]*;/.exec(source)![0]}
  ${cut("function chartKey(")}
  ${source.split("/* progression-switch:start */")[1]!.split("/* progression-switch:end */")[0]}
  return { progressionKey, newProgression };`,
)({ theory: fullTheory(), randomizer }) as {
  progressionKey: (symbols: string[]) => Key;
  newProgression: (
    before: Made,
    bars: number,
    per: number,
    sevenths: boolean,
    rng: ReturnType<typeof createRandom>,
  ) => Made;
};

describe("Chord Play-Along: random progressions", () => {
  const theory = fullTheory();
  const written = (text: string): Made => {
    const symbols = text.split(" ");
    return { key: switcher.progressionKey(symbols), symbols, text };
  };
  /** Semitones from one tonic up to another. */
  const up = (a: Key, b: Key) =>
    (theory.Note.chroma(b.tonic)! - theory.Note.chroma(a.tonic)! + 12) % 12;

  it("finds the written progression's key", () => {
    expect(switcher.progressionKey(words("C G Am F"))).toEqual({
      tonic: "C",
      mode: "major",
    });
    expect(switcher.progressionKey(words("Am F C G"))).toEqual({
      tonic: "A",
      mode: "minor",
    });
    // No clear key: the first chord's.
    expect(switcher.progressionKey(words("C#m F#"))).toEqual({
      tonic: "C#",
      mode: "minor",
    });
  });

  it("moves only to the same key or a close one, and fills the same bars with chords the band can play", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = createRandom(mulberry32(seed));
      let before = written("C G Am F");
      for (let run = 0; run < 6; run++) {
        const next = switcher.newProgression(before, 4, 1, false, rng);
        const step = up(before.key, next.key);
        const close =
          next.key.mode === before.key.mode
            ? [0, 5, 7].includes(step)
            : step === (before.key.mode === "major" ? 9 : 3);
        expect(
          close,
          `${before.key.tonic} ${before.key.mode} → ${next.key.tonic} ${next.key.mode}`,
        ).toBe(true);
        const bars = parseChart(next.text).bars;
        expect(bars).toHaveLength(4);
        for (const symbol of next.symbols)
          expect(theory.Chord.get(symbol).empty, symbol).toBe(false);
        before = next;
      }
    }
  });

  it("changes chord as often as the written one, keeps sevenths, and repeats a short progression through a long one", () => {
    const rng = createRandom(mulberry32(7));
    const two = switcher.newProgression(written("C G"), 4, 2, false, rng);
    const bars = two.text.split(" | ");
    expect(bars).toHaveLength(4);
    expect(bars[0]).toBe(bars[1]);
    expect(bars[2]).toBe(bars[3]);
    const jazz = switcher.newProgression(
      written("Dm7 G7 Cmaj7 Cmaj7"),
      4,
      1,
      true,
      rng,
    );
    for (const symbol of jazz.symbols) expect(symbol).toMatch(/7|9|11|13|6/);
    const long = switcher.newProgression(
      written("C G Am F"),
      32,
      1,
      false,
      rng,
    );
    expect(long.symbols).toHaveLength(16);
    const longBars = long.text.split(" | ");
    expect(longBars).toHaveLength(32);
    expect(longBars.slice(16)).toEqual(longBars.slice(0, 16));
  });
});

describe("Chord Play-Along: speeding up a loop", () => {
  const range = (bpm: number, top: number) => {
    let set: Record<string, unknown> | null = null;
    const line = { textContent: "" };
    const values: Record<string, unknown> = {
      loop: { checked: true },
      loopRepeat: { value: "0" },
      rampStep: { value: "5" },
      rampTo: { value: String(top) },
      "loop-line": line,
    };
    runScript(`${cut("function applyLoop(")} applyLoop();`, {
      $: (id: string) => values[id],
      chart: [{}],
      markLoop: () => {},
      loopBars: () => ({ from: 1, to: 2 }),
      lab: {
        clock: {
          bpm,
          running: false,
          range: null,
          setRange: (next: typeof set) => (set = next),
        },
      },
    });
    return { set, line: line.textContent };
  };

  it("climbs to Up to", () => {
    expect(range(70, 95).set).toMatchObject({ tempo: { step: 5, to: 95 } });
    expect(range(70, 95).line).toContain("+5 BPM each time up to 95");
  });
  it("plays at the tempo chosen when that is already past Up to", () => {
    expect(range(120, 95).set).toEqual({ from: 0, bars: 2 });
    expect(range(120, 95).line).not.toContain("BPM");
  });
});
