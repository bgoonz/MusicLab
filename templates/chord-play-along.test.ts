import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";
import { transposeChord } from "../packages/sdk/src/music/patterns";
import { fullTheory } from "../packages/sdk/src/theory/theory-full";
import { parseChart } from "../packages/sdk/src/chords/charts";
import { guitar, keyboardVoicings } from "../packages/sdk/src/chords/voicings";
import { createRandom, mulberry32 } from "../packages/sdk/src/theory/random";
import {
  meterAt,
  meterSpans,
  normalizeTempoMap,
  type TempoMark,
} from "../packages/sdk/src/timing/position";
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
const writtenFor = { value: "0" }; // Show chords for: concert pitch
const spellShape = new Function(
  "chart",
  "shapeShown",
  "keyOf",
  "lab",
  "SHAPE_TUNINGS",
  "shapeKind",
  "$",
  `${cutScript("chord-play-along.html", "const asWritten =")}
  ${cut("const SHAPE_DEGREES = {")};
  ${/const prettyNote = [^;]*;/.exec(source)![0]}
  ${cut("function spellShape(")}
  return spellShape;`,
)(
  {},
  {},
  () => null,
  { theory: fullTheory(), patterns: { transposeChord } },
  tunings,
  () => "guitar",
  () => writtenFor,
) as (symbol: string, voicing: unknown) => string;

describe("Chord Voicing Lab: spellShape", () => {
  it("names an open E chord's G♯ as G♯, not A♭", () => {
    const shape = guitar("E").find((s) => s.frets.join() === "0,2,2,1,0,0")!;
    expect(spellShape("E", shape)).toContain("3 fret 1 G♯");
  });

  it("calls the 2nd of a sus2 chord its 2nd, and the 9th of a 9 chord its 9th", () => {
    expect(spellShape("Csus2", null)).toContain("D (2nd)");
    expect(spellShape("C9", null)).toContain("D (9th)");
  });
  it("names a B♭ chord's notes with flats", () => {
    const words = spellShape("Bb", guitar("Bb")[0]);
    expect(words).toMatch(/fret \d+ B♭/);
    expect(words).not.toContain("♯");
  });

  it("names every note of C6/9, whose 9 is not a bass note", () => {
    expect(spellShape("C6/9", null)).toMatch(/^C6\/9: .*A .*D /);
    expect(spellShape("C/E", null)).toBe(
      "C/E: C (root), E (major 3rd), G (5th). ",
    );
  });

  it("names the chord for a transposing instrument, and says the strings are at concert pitch", () => {
    writtenFor.value = "2";
    const words = spellShape("C7", guitar("C7")[0]);
    writtenFor.value = "0";
    expect(words).toMatch(
      /^D7: D \(root\), F♯ \(major 3rd\), A \(5th\), C \(minor 7th\)\. Strings, low to high, at concert pitch: /,
    );
  });
});

describe("Chord Play-Along: the scale for a transposing instrument", () => {
  /** The scale line for a chord sounding at concert pitch, and the notes marked on the keyboard. */
  const line = (up: string, symbol: string, key: string | null = null) => {
    const text = { textContent: "" };
    const marked: string[][] = [];
    const fields: Record<string, unknown> = {
      writtenFor: { value: up },
      pentatonic: { checked: false },
      "scale-line": text,
    };
    runScript(
      `${[
        "const asWritten =",
        "function scaleFor(symbol) {",
        "const SHOW =",
        "function showScale(",
      ]
        .map((head) => cutScript("chord-play-along.html", head))
        .join("\n")} showScale(symbol);`,
      {
        symbol,
        keyOf: () => key,
        $: (id: string) => fields[id],
        lab: { theory: fullTheory(), patterns: { transposeChord } },
        followShape: () => {},
        scaleKind: () => "keyboard",
        shownScale: "",
        scaleView: {
          tagName: "LAB-KEYBOARD",
          clear() {},
          highlight: (notes: string[]) => marked.push(notes),
        },
        requestAnimationFrame: (draw: () => void) => draw(),
      },
    );
    expect(marked[0]!.join(" ")).toBe(
      text.textContent.split(": ")[1]!.replace(/♯/g, "#").replace(/♭/g, "b"),
    );
    return text.textContent;
  };

  it.each([
    ["0", "C7", "C mixolydian: C D E F G A B♭"],
    ["0", "C7b5", "C lydian dominant: C D E F♯ G A B♭"],
    ["0", "Cmaj7b5", "C lydian: C D E F♯ G A B"],
    ["0", "C7b13", "C mixolydian b6: C D E F G A♭ B♭"],
    ["2", "C7", "D mixolydian: D E F♯ G A B C"],
    ["9", "C7", "A mixolydian: A B C♯ D E F♯ G"],
    ["7", "C7", "G mixolydian: G A B C D E F"],
    ["2", "Ebmaj7", "F major: F G A B♭ C D E"],
    ["9", "Ebmaj7", "C major: C D E F G A B"],
    ["7", "Ebmaj7", "B♭ major: B♭ C D E♭ F G A"],
    ["2", "Bm7", "C♯ dorian: C♯ D♯ E F♯ G♯ A♯ B"],
    ["9", "Bm7", "G♯ dorian: G♯ A♯ B C♯ D♯ E♯ F♯"],
    ["7", "Bm7", "F♯ dorian: F♯ G♯ A B C♯ D♯ E"],
  ])("%s up from %s: %s", (up, symbol, words) => {
    expect(line(up, symbol)).toBe(words);
  });

  it("keeps a slash chord's own scale, whichever note is in the bass", () => {
    const scale: Record<string, string> = {
      Am7: "A dorian: A B C D E F♯ G",
      Dm7b5: "D locrian: D E♭ F G A♭ B♭ C",
      Ebm7: "E♭ dorian: E♭ F G♭ A♭ B♭ C D♭",
      "F#m7": "F♯ dorian: F♯ G♯ A B C♯ D♯ E",
      G7: "G mixolydian: G A B C D E F",
      Cmaj7: "C major: C D E F G A B",
    };
    const basses: Record<string, string[]> = {
      Am7: ["C", "E", "G", "D"],
      Dm7b5: ["F", "Ab", "C"],
      Ebm7: ["Gb", "Bb", "Db"],
      "F#m7": ["A", "C#", "E"],
      G7: ["B", "D", "F"],
      Cmaj7: ["E", "G", "B"],
    };
    for (const [chord, words] of Object.entries(scale))
      for (const bass of ["", ...basses[chord]!.map((note) => `/${note}`)])
        expect(line("0", chord + bass), chord + bass).toBe(words);
    // And for a transposing instrument: Am7/G reads Bm7/A on a B♭ one.
    expect(line("2", "Am7/G")).toBe("B dorian: B C♯ D E F♯ G♯ A");
  });

  it("names the scale in the chart's key: B major reads A♭ on an E♭ instrument", () => {
    expect(line("9", "B", "B")).toBe("A♭ major: A♭ B♭ C D♭ E♭ F G");
    expect(line("9", "F#7", "B")).toBe("E♭ mixolydian: E♭ F G A♭ B♭ C D♭");
  });

  it("a setting changed while the band plays keeps the scale of the chord playing", () => {
    const shown: unknown[] = [];
    const again = (sounding: string | null) => {
      shown.length = 0;
      runScript(
        `${cutScript("chord-play-along.html", "const showScaleAgain =")} showScaleAgain();`,
        {
          sounding,
          showScale: (symbol: string) => shown.push(symbol),
          restingScale: () => shown.push("resting"),
        },
      );
      return shown[0];
    };
    expect(again("C7")).toBe("C7");
    expect(again("")).toBe(""); // N.C.: no scale
    expect(again(null)).toBe("resting"); // stopped, or counting in
  });
});

it("Chord Play-Along: a chord of a random progression isn't taken for a written one", () => {
  const press = (shownShift: string) => {
    let opened = false;
    runScript(
      `${cutScript("chord-play-along.html", "function pickChord(")} pickChord(1);`,
      {
        shownShift,
        plain: (symbol: string) => symbol,
        isChart: true,
        chart: { bars: [{ chords: [{ symbol: "C" }, { symbol: "G" }] }] },
        typedChords: () => [{ text: "C" }, { text: "G" }],
        changing: false,
        markPicked: () => (opened = true),
      },
    );
    return opened;
  };
  expect(press("0:0")).toBe(true);
  expect(press("0:5")).toBe(true); // the written one, in another key
  expect(press("1:0")).toBe(false);
});

/** The number view's key and numerals (pass 3): chartKey and numeralsFor, cut out and run with the SDK's theory. */
const { chartKey, numeralsFor, spelledKey } = new Function(
  "lab",
  `${/const KEY_TONICS = [^;]*;/.exec(source)![0]}
  ${cut("function chartKey(")}
  ${cut("function spelledKey(")}
  ${cut("function numeralsFor(")}
  return { chartKey, numeralsFor, spelledKey };`,
)({ theory: fullTheory() }) as {
  chartKey: (symbols: string[]) => string | null;
  numeralsFor: (symbols: string[]) => ((symbol: string) => string) | null;
  spelledKey: (symbols: string[], tied?: boolean) => string | null;
};
const words = (text: string) => text.split(" ");

describe("Chord Play-Along: through the keys", () => {
  /** The chart's chords each time around, up `shift` semitones. */
  const through = (text: string, shift: number) => {
    const scope: Record<string, any> = {
      lab: {
        charts: { parse: (chart: string) => parseChart(chart) },
        patterns: { transposeChord },
      },
      spelledKey,
      progressionText: () => text,
      plain: (symbol: string) => symbol.replace("♭", "b"),
      playingBeats: 4,
      charts: new Map(),
      version: `0:${shift}`,
    };
    const shown = runScript(
      `${[
        "const symbolsOf =",
        "const chartKeys =",
        "function keyOf(",
        "const transposeText =",
        "function chartFor(",
      ]
        .map((head) => cutScript("chord-play-along.html", head))
        .join("\n")} return symbolsOf(chartFor(version));`,
      scope,
    ) as string[];
    return shown.join(" ");
  };

  it("writes each key's own chords, not a mixture of sharps and flats", () => {
    expect(through("Cm7 | F7 | Bb", 1)).toBe("C#m7 F#7 B");
    expect(through("Fm7 | Bb7 | Eb", 1)).toBe("F#m7 B7 E");
    expect(through("C#m7 | F#7 | B", 1)).toBe("Dm7 G7 C");
    expect(through("[A] | C G/B | Am F |", 1)).toBe("Db Ab/C Bbm Gb");
    // As many chords fit C minor as E♭: both move to the same names.
    expect(through("Eb | Ab | Bb7 | Cm", 1)).toBe("E A B7 C#m");
    // No key to go by: chord by chord, as one chord on its own moves.
    expect(through("C | F# | Bb | E", 2)).toBe("D G# C F#");
    expect(through("Cm7 | F7 | Bb", 0)).toBe("Cm7 F7 Bb");
    // Written with signs, it moves too.
    expect(through("Cm7 | F7 | B♭", 1)).toBe("C#m7 F#7 B");
  });
});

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
    // Written with signs, they are the same chords.
    const signs = "B♭ F♯m7♭5 | CΔ7 | E♭/G";
    expect(picker.chordTokens(signs)).toHaveLength(4);
    expect(picker.chordParts("B♭")).toEqual(picker.chordParts("Bb"));
    expect(picker.chordParts("CΔ7")).toEqual(picker.chordParts("Cmaj7"));
    expect(picker.withChange(signs, at(signs, 1), "F#m")).toBe(
      "B♭ F#m | CΔ7 | E♭/G",
    );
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

describe.each([
  ["Chord Play-Along", "chord-play-along.html"],
  ["its example", "../packages/generator/examples/chord-play-along.html"],
])("%s: speeding up a loop", (_, file) => {
  const cut = (head: string) => cutScript(file, head);
  /** `then`: more of the tool's code, run once the loop is set. */
  const range = (bpm: number, top: number, then = "") => {
    let set: Record<string, unknown> | null = null;
    const line = { textContent: "" };
    const clock: Record<string, any> = {
      bpm,
      running: false,
      range: null,
      setRange: (next: typeof set) => (clock.range = set = next),
      on: (_: string, fn: () => void) => (clock.stopped = fn),
    };
    const values: Record<string, unknown> = {
      loop: { checked: true },
      loopRepeat: { value: "0" },
      rampStep: { value: "5" },
      rampTo: { value: String(top) },
      "loop-line": line,
    };
    runScript(
      `let byHand = null; ${cut("let startTempo =")} ${cut("function applyLoop(")}
       ${cut('lab.clock.on("stop"')} applyLoop(); ${then}`,
      {
        $: (id: string) => values[id] ?? standIn(),
        chart: [{}],
        grooveMarks: [],
        grooveWaiting: false,
        lastPassDone: false,
        markLoop: () => {},
        loopBars: () => ({ from: 1, to: 2 }),
        lab: { clock },
      },
    );
    return { set, line: line.textContent };
  };

  it("climbs to Up to", () => {
    expect(range(70, 95).set).toMatchObject({ tempo: { step: 5, to: 95 } });
    expect(range(70, 95).line).toMatch(/\+5 BPM (each time|a pass) up to 95/);
  });
  it("plays at the tempo chosen when that is already past Up to", () => {
    expect(range(120, 95).set).toEqual({ from: 0, bars: 2 });
    expect(range(120, 95).line).not.toContain("BPM");
  });
  it("climbs at the next Play from a tempo lowered while it played above Up to", () => {
    // Lowered to 60 while it plays, then stopped.
    const lowered = range(100, 95, "lab.clock.bpm = 60; lab.clock.stopped();");
    expect(lowered.set).toMatchObject({ tempo: { step: 5, to: 95 } });
    expect(lowered.line).toContain("+5 BPM");
  });
});

it("Chord Play-Along: keeps the tempo chosen, not the one a loop has climbed to", () => {
  const kept = (running: boolean, tempo?: object) => {
    const save = vi.fn();
    runScript(
      `${cutScript("chord-play-along.html", "function persist() {")} persist();`,
      {
        $: () => ({ value: "" }),
        kept: null,
        loopAt: {},
        startTempo: 70,
        scaleKind: () => "none",
        shapeKind: () => "none",
        lab: {
          save,
          settings: { preset: false },
          clock: { bpm: 85, running, range: { bars: 2, tempo } },
        },
      },
    );
    return save.mock.lastCall![0].bpm;
  };
  expect(kept(true, { step: 5, to: 95 })).toBe(70);
  expect(kept(true)).toBe(85);
  expect(kept(false, { step: 5, to: 95 })).toBe(85);
});

describe("Chord Play-Along: Undo", () => {
  /** The chords box, the picker's Add, Ready-made and Undo, on the template's own handlers. */
  function open() {
    const fields: Record<string, any> = {
      progression: { value: "C G" },
      bass: { value: "roots" },
      drums: { value: "pop" },
    };
    const on: Record<string, (event?: object) => void> = {};
    const $ = (id: string) => {
      const field = (fields[id] ??= {});
      field.addEventListener = (type: string, then: () => void) =>
        (on[`${id} ${type}`] = then);
      return field;
    };
    const { writeChords } = runScript(
      `${[
        "const undoTexts =",
        "let keptText =",
        "let typing =",
        "function remember(",
        "function writeChords(",
        "function persist() {",
        '$("undo").addEventListener("click"',
        '$("progression").addEventListener("input"',
        '$("progression").addEventListener("change"',
        '$("examples").addEventListener("change"',
      ]
        .map((head) => cutScript("chord-play-along.html", head))
        .join("\n")} persist(); return { writeChords };`,
      {
        $,
        kept: null,
        loopAt: {},
        setGroove: (groove: string) => (fields.drums.value = groove),
        scaleKind: () => "none",
        shapeKind: () => "none",
        lab: standIn({ settings: { preset: false }, clock: { bpm: 70 } }),
      },
    );
    return {
      add: (text: string) => writeChords(text),
      type(...texts: string[]) {
        for (const text of texts) {
          fields.progression.value = text;
          on["progression input"]!();
        }
      },
      leave: () => on["progression change"]!(),
      choose: (value: string, bass: string, groove: string) =>
        on["examples change"]!({
          target: { selectedOptions: [{ value, dataset: { bass, groove } }] },
        }),
      undo: () => on["undo click"]!(),
      chords: () => fields.progression.value,
      feel: () => [fields.drums.value, fields.bass.value],
    };
  }

  it("takes back a run of typing on its own, then the chord before it", () => {
    const tool = open();
    tool.add("C G Am");
    tool.type("D", "Dm", "Dm7");
    tool.leave();
    tool.type("Dm7 G7");
    tool.undo();
    expect(tool.chords()).toBe("Dm7");
    tool.undo();
    expect(tool.chords()).toBe("C G Am");
    tool.undo();
    expect(tool.chords()).toBe("C G");
  });

  it("puts back the drums and bass a ready-made progression changed", () => {
    const tool = open();
    tool.choose("Dm7 G7", "walking", "swing");
    expect(tool.feel()).toEqual(["swing", "walking"]);
    tool.undo();
    expect(tool.chords()).toBe("C G");
    expect(tool.feel()).toEqual(["pop", "roots"]);
  });
});

it("Chord Play-Along names the key, or the first chord when several keys fit", () => {
  const named = (text: string) =>
    runScript(
      `${[
        "const KEY_TONICS =",
        "function chartKey(",
        "function spelledKey(",
        "const symbolsOf =",
        "const namedKeys =",
        "function namedKey(",
      ]
        .map((head) => cutScript("chord-play-along.html", head))
        .join("\n")} return namedKey(shown);`,
      {
        lab: { theory: fullTheory() },
        shown: {
          bars: text.split(" ").map((symbol) => ({ chords: [{ symbol }] })),
        },
      },
    );
  expect(named("Dm7 G7 Cmaj7 Cmaj7")).toBe("C");
  expect(named("Bm7b5 E7 Am7 Am7")).toBe("Am");
  expect(named("F C")).toBeNull();
});

it("Chord Play-Along's Minor blues in C has the blues form's twelve bars", () => {
  const [, chart] = /value="([^"]+)"[^>]*>\s*Minor blues in C/.exec(source)!;
  const bars = chart!
    .split("|")
    .map((bar) => bar.trim())
    .filter(Boolean);
  bars.forEach((bar, i) => bar === "%" && (bars[i] = bars[i - 1]!));
  expect(bars.join(" | ")).toBe(
    "Cm7 | Cm7 | Cm7 | Cm7 | Fm7 | Fm7 | Cm7 | Cm7 | Ab7 | G7 | Cm7 | Dm7b5 G7",
  );
});

describe("Chord Play-Along: a chart's time signatures", () => {
  it("come round again every time through the chart", () => {
    const chart = parseChart("| 4/4 C | 3/4 F | 4/4 G |");
    let map: TempoMark[] | null = null;
    runScript(
      `${cutScript("chord-play-along.html", "function useTempoMap(")} useTempoMap();`,
      {
        chart,
        playingBeats: 4,
        grooveMarks: [],
        lab: {
          clock: {
            meter: { beats: 4, unit: 4 },
            setTempoMap: (marks: typeof map) => (map = marks),
          },
        },
      },
    );
    const spans = meterSpans(
      normalizeTempoMap(map!),
      { beats: 4, unit: 4 },
      192,
    );
    for (let bar = 0; bar < 300; bar++)
      expect(meterAt(spans, bar).beats, `bar ${bar}`).toBe(
        bar % 3 === 1 ? 3 : 4,
      );
  });
});

describe("Chord Play-Along: the band leads into the next key", () => {
  /** What the band is told as bars go by: the chart now, and the one coming. */
  const told = (range: object | null, bars: [number, number][]) => {
    const said: string[] = [];
    let beat: (info: object) => void = () => {};
    runScript(
      [
        "let shift =",
        "let told =",
        "function comingVersion(",
        "lab.clock.onBeat(({ bar, beat, pass })",
      ]
        .map((head) => cutScript("chord-play-along.html", head))
        .join("\n"),
      {
        chart: { bars: Array(4).fill({}) },
        // Up a fifth each time around.
        versionAt: (bar: number, pass: number) =>
          `0:${range ? pass * 7 : Math.floor(bar / 4) * 7}`,
        chartFor: (version: string) => version,
        band: {
          set: (next: { chart?: string; nextChart?: string }) =>
            said.push(
              next.chart ? `now ${next.chart}` : `next ${next.nextChart}`,
            ),
        },
        lab: { clock: { range, onBeat: (fn: typeof beat) => (beat = fn) } },
      },
    );
    for (const [bar, pass] of bars)
      for (let b = 0; b < 4; b++) beat({ bar, pass, beat: b });
    return said;
  };
  it("is told it two bars before a new time around, and once", () => {
    expect(
      told(
        null,
        [0, 1, 2, 3, 4, 5].map((bar) => [bar, 0]),
      ),
    ).toEqual(["next 0:7", "now 0:7"]);
  });
  it("is told it before a loop comes round", () => {
    expect(
      told({ from: 1, bars: 2 }, [
        [1, 0],
        [2, 0],
        [1, 1],
      ]),
    ).toEqual(["next 0:7", "now 0:7", "next 0:14"]);
  });
});

describe("Chord Play-Along: keys and progressions changed while the band plays", () => {
  /** Plays a four-bar chart; `said` is each chart the band is given, `play(n)` the next n bars. */
  const run = () => {
    const said: string[] = [];
    const values: Record<string, any> = {
      keys: { value: "off" },
      switch: { checked: false },
      switchEvery: { value: "2" },
    };
    const change: Record<string, () => void> = {};
    let beat: (info: object) => void = () => {};
    const scope: Record<string, any> = {
      $: (id: string) => ({
        ...values[id],
        addEventListener: (_: string, fn: () => void) => (change[id] = fn),
      }),
      chart: { bars: Array(4).fill({}) },
      charts: new Map([["9:0", {}]]),
      runProgressions: [],
      chartFor: (version: string) => version,
      band: {
        set: (next: { chart?: string }) => next.chart && said.push(next.chart),
      },
      lab: {
        random: { pickNew: (_: number[], last: number) => last + 1 },
        clock: {
          range: null,
          running: true,
          onBeat: (fn: typeof beat) => (beat = fn),
        },
      },
    };
    const { chartChanged, again } = runScript(
      [
        "let randomShifts =",
        "function randomShift(",
        "function progressionAt(",
        "const versionAt =",
        "const roundAt =",
        "let round =",
        "let beatAt =",
        "let keysFrom =",
        "let runsFrom =",
        "function countAfresh(",
        "function keysChanged(",
        "function runsChanged(",
        "function chartChanged(",
        "function keyShift(",
        "let shift =",
        "let told =",
        "function comingVersion(",
        "lab.clock.onBeat(({ bar, beat, pass })",
        '$("keys").addEventListener("change"',
        '$("switch").addEventListener("change"',
        '$("switchEvery").addEventListener("change"',
      ]
        .map((head) => cutScript("chord-play-along.html", head))
        .join("\n") +
        ` const again = () => { shift = "0:0"; told = null; countAfresh(); };
          return { chartChanged, again };`,
      scope,
    );
    let bar = 0;
    /** Stop, then Play again: from the first bar, before the count-in. */
    const restart = () => {
      again();
      bar = 0;
    };
    const play = (bars: number) => {
      for (const end = bar + bars; bar < end; bar++)
        for (let b = 0; b < 4; b++) beat({ bar, pass: 0, beat: b });
      return said.splice(0);
    };
    const set = (id: string, next: object) => {
      values[id] = next;
      change[id]!();
    };
    return { play, set, scope, chartChanged, restart };
  };

  it("moves one step at the next time around, and home again when turned off", () => {
    const { play, set } = run();
    play(13); // into the fourth time around
    set("keys", { value: "5" });
    expect(play(3)).toEqual([]); // the rest of this one stays
    expect(play(5)).toEqual(["0:5", "0:10"]);
    set("keys", { value: "1" });
    expect(play(4)).toEqual(["0:11"]);
    set("keys", { value: "random" });
    expect(play(4)).toEqual(["0:12"]);
    set("keys", { value: "off" });
    expect(play(2)).toEqual([]);
    expect(play(5)).toEqual(["0:0"]);
  });
  it("counts in the new length when another chart is picked", () => {
    const { play, set, scope, chartChanged } = run();
    play(33); // into the ninth time around
    set("keys", { value: "5" });
    expect(play(4)).toEqual(["0:5"]);
    // Twelve bars: bar 37 is in the fourth time around them, and bar 48 begins the next.
    scope.chart = { bars: Array(12).fill({}) };
    chartChanged(4, true);
    expect(play(11)).toEqual([]);
    expect(play(12)).toEqual(["0:10"]);
    // And shorter: one step, not several.
    scope.chart = { bars: Array(4).fill({}) };
    chartChanged(12, true);
    expect(play(4)).toEqual(["0:3"]);
  });
  it("another chart picked in the next run's count-in counts from its first bar", () => {
    const { play, set, chartChanged, restart } = run();
    set("keys", { value: "5" });
    expect(play(25)).toHaveLength(6); // into the seventh time around
    restart();
    chartChanged(4, true);
    expect(play(4)).toEqual([]); // the written key
    expect(play(5)).toEqual(["0:5", "0:10"]);
  });
  it("plays another text at once, not a random one made from it", () => {
    const { play, set, chartChanged } = run();
    set("switch", { checked: true });
    expect(play(9)).toEqual(["1:0"]);
    chartChanged(4, true);
    expect(play(7)).toEqual([]); // back at the text itself, for its two times around
    expect(play(1)).toEqual(["1:0"]);
  });
  it("plays the progression on before a new one", () => {
    const { play, set, scope } = run();
    play(17);
    set("switch", { checked: true });
    expect(scope.charts.size).toBe(0); // one made before isn't played again
    expect(play(7)).toEqual([]);
    expect(play(1)).toEqual(["1:0"]);
    set("switch", { checked: false });
    expect(play(3)).toEqual([]);
    expect(play(1)).toEqual(["0:0"]);
  });
});

it("Chord Play-Along: a loop set after a groove in another meter is in that meter", () => {
  const meters: number[] = [];
  const scope: Record<string, any> = {
    FEEL: { waltz: { beats: 3 } },
    grooveMarks: [{ bar: 4, meter: [3, 4] }],
    grooveWaiting: false,
    chart: [{}],
    loopBars: () => ({ from: 1, to: 2 }),
    lab: standIn({
      clock: standIn({
        meter: { beats: 4 },
        range: null,
        running: true,
        bpm: 90,
        setMeter: (beats: number) => meters.push(beats),
        setRange: () => meters.push(-1),
      }),
    }),
    $: (id: string) =>
      ({
        loop: { checked: true },
        drums: { value: "waltz" },
        loopRepeat: { value: "0" },
        rampStep: { value: "0" },
        rampTo: { value: "95" },
      })[id] ?? {},
  };
  runScript(
    `${cutScript("chord-play-along.html", "function settleGroove(")}
    ${cutScript("chord-play-along.html", "function applyLoop(")} applyLoop();`,
    scope,
  );
  expect(meters).toEqual([3, -1]); // the meter first, then the jump
  expect(scope.grooveMarks).toEqual([]);
});

describe("Chord Play-Along: the result", () => {
  function open(chords = "C G Am F") {
    const results: { summary: string; reps: number }[] = [];
    const on: Record<string, () => void> = {};
    let beat: (info: object) => void = () => {};
    const progression = { value: chords };
    const clock = standIn({
      range: null,
      bpm: 80,
      on: (type: string, fn: () => void) => (on[type] = fn),
      onBeat: (fn: typeof beat) => (beat = fn),
    });
    const scope: Record<string, any> = {
      grooveWaiting: false,
      isChart: false,
      baseText: chords,
      chart: parseChart(chords.split(" ").join(" | ")),
      charts: new Map(),
      versionAt: () => "0:0",
      $: (id: string) =>
        id === "progression"
          ? progression
          : id === "chords"
            ? { checked: true }
            : standIn({ value: "off-the-shelf", checked: false }),
      lab: standIn({
        clock,
        result: (r: (typeof results)[0]) => results.push(r),
      }),
    };
    scope.chartFor = () => scope.chart;
    runScript(
      [
        "let barsPlayed =",
        "function countFor(",
        "function report(",
        'lab.clock.on("start"',
        "lab.clock.onBeat(\n    ({ bar",
        'lab.clock.on("stop"',
      ]
        .map((head) => cutScript("chord-play-along.html", head))
        .join("\n"),
      scope,
    );
    return {
      results,
      last: () => results.at(-1)!,
      start: (bpm: number) => {
        clock.bpm = bpm;
        on.start!();
      },
      stop: () => on.stop!(),
      loop: (from: number, bars: number, repeat?: number) =>
        (clock.range = { from, bars, repeat }),
      write(text: string) {
        progression.value = scope.baseText = text;
        scope.chart = parseChart(text.split(" ").join(" | "));
      },
      /** Bars from one to just before another, at a tempo. */
      bars(from: number, to: number, bpm = 80, pass = 0, beats = 4) {
        for (let at = from * 4; at < to * 4 - 4 + beats; at++)
          beat({
            bar: Math.floor(at / 4),
            beat: at % 4,
            bpm,
            meter: { beats: 4 },
            pass,
            passStart: at === from * 4,
            countingIn: false,
            ui: () => {},
          });
      },
    };
  }

  it("is told at every bar, before any Stop", () => {
    const tool = open();
    tool.start(80);
    tool.bars(0, 6);
    expect(tool.results).toHaveLength(6);
    expect(tool.last().summary).toBe("6 bars of C G Am F up to 80 BPM");
  });

  it("starts again with other chords or another loop", () => {
    const tool = open();
    tool.start(180);
    tool.bars(0, 20, 180);
    tool.stop();
    tool.write("Dm G C");
    tool.start(70);
    tool.bars(0, 1, 70);
    tool.stop();
    expect(tool.last().summary).toBe("1 bar of Dm G C up to 70 BPM");
    tool.loop(0, 2);
    tool.start(70);
    for (let pass = 0; pass < 5; pass++) tool.bars(0, 2, 70, pass);
    tool.loop(1, 2);
    tool.bars(1, 3, 70, 0);
    tool.bars(1, 2, 70, 1);
    tool.stop();
    expect(tool.last().summary).toBe(
      "3 bars of Dm G C up to 70 BPM, looping bars 2–3 once",
    );
  });

  it("names a tempo only when a bar was played at it", () => {
    const tool = open();
    tool.start(200); // stopped in the count-in
    tool.stop();
    expect(tool.results).toEqual([]);
    tool.start(80);
    tool.bars(0, 1, 80);
    expect(tool.last().summary).toContain("up to 80 BPM");
  });

  it("counts loop passes finished, the last of a loop that ends too", () => {
    const tool = open();
    tool.loop(0, 4, 2);
    tool.start(80);
    tool.bars(0, 1);
    tool.stop();
    expect(tool.last()).toMatchObject({
      summary: "1 bar of C G Am F up to 80 BPM",
      reps: 1,
    });
    tool.start(80);
    tool.bars(0, 4, 80, 0);
    tool.bars(0, 4, 80, 1);
    tool.stop();
    expect(tool.last().reps).toBe(2);
    expect(tool.last().summary).toContain("looping bars 1–4 2 times");
  });

  it("a jump back to a first bar finishes no time through", () => {
    const tool = open();
    tool.start(80);
    tool.bars(0, 2);
    tool.bars(4, 5);
    expect(tool.last().reps).toBe(3); // bars, no time through yet
  });
});

it("Chord Play-Along: a row drawn again keeps the keyboard on its button, and lets a click go", () => {
  const run = (keyed: boolean) => {
    let focused = "";
    const buttons = (row: string) =>
      ["C", "G", "Am"].map((name) => ({
        matches: () => keyed,
        focus: () => (focused = `${row} ${name}`),
      }));
    const row = {
      children: buttons("old"),
      replaceChildren(...made: ReturnType<typeof buttons>) {
        row.children = made;
      },
    };
    runScript(`${cut("function redraw(")} redraw(row, ...made);`, {
      ...{ row, made: buttons("new") },
      document: { activeElement: row.children[1] },
    });
    return focused;
  };
  expect(run(true)).toBe("new G");
  expect(run(false)).toBe("");
});

it("Chord Play-Along: another loop picked after a tempo set by hand starts from that tempo", () => {
  const clock: Record<string, unknown> = {
    bpm: 95,
    running: true,
    range: { from: 0, bars: 2, tempo: { step: 5, to: 120 } },
    // A jump puts back the tempo Play was pressed at.
    setRange(range: unknown) {
      clock.range = range;
      clock.bpm = 80;
    },
  };
  const scope: Record<string, any> = {
    byHand: { bpm: 70, pass: 2 },
    startTempo: 70,
    chart: [{}],
    settleGroove: () => {},
    loopBars: () => ({ from: 3, to: 4 }),
    lab: { clock },
    $: (id: string) =>
      ({
        loop: { checked: true },
        loopRepeat: { value: "0" },
        rampStep: { value: "5" },
        rampTo: { value: "120" },
      })[id] ?? {},
  };
  const apply = `${cutScript("chord-play-along.html", "function applyLoop(")} applyLoop();`;
  runScript(apply, scope);
  expect(clock).toMatchObject({ bpm: 70, range: { from: 2 } });
  expect(scope.byHand).toBeNull();
});

it.each(["", "../packages/generator/examples/"])(
  "Chord Play-Along (%s): a routine's own step for the climb joins the menu, never rounded to a steady tempo",
  (folder) => {
    const shown = (step: number) => {
      const options = [0, 2, 4, 6, 10].map((n) => ({ value: String(n) }));
      const select = {
        options,
        value: "0",
        insertBefore(
          added: { value: string },
          before: { value: string } | null,
        ) {
          options.splice(
            before ? options.indexOf(before) : options.length,
            0,
            added,
          );
        },
      };
      runScript(
        `${cutScript(`${folder}chord-play-along.html`, "function showRampStep(")} showRampStep(${step});`,
        {
          $: () => select,
          Option: function (text: string, value: string) {
            return { text, value };
          },
        },
      );
      return [select.value, options.map((o) => o.value).join(" ")];
    };
    expect(shown(1)).toEqual(["1", "0 1 2 4 6 10"]);
    expect(shown(8)).toEqual(["8", "0 2 4 6 8 10"]);
    expect(shown(20)).toEqual(["20", "0 2 4 6 10 20"]);
    expect(shown(4)).toEqual(["4", "0 2 4 6 10"]);
  },
);
