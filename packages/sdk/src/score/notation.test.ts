import { describe, expect, it } from "vitest";
import {
  abcClef,
  clefTopLine,
  keySignature,
  notesToAbc,
  tablature,
} from "./notation";

describe("notation clefs", () => {
  it("writes tenor, guitar and percussion clefs, and refuses unknown ones", () => {
    expect(notesToAbc(["C4"], { clef: "tenor" })).toContain("K:C clef=tenor");
    expect(notesToAbc(["E3"], { clef: "treble-8" })).toContain("clef=treble-8");
    expect(abcClef("percussion")).toBe("perc");
    expect(abcClef(undefined)).toBe("treble");
    expect(() => notesToAbc(["C4"], { clef: "descant" as never })).toThrow(
      /Unknown clef "descant"/,
    );
  });

  it("writes the C, F and G clefs on other lines with abcjs's names", () => {
    expect(abcClef("soprano")).toBe("alto1");
    expect(abcClef("mezzo-soprano")).toBe("alto2");
    expect(abcClef("baritone-c")).toBe("alto5");
    expect(abcClef("baritone")).toBe("bass3");
    expect(abcClef("sub-bass")).toBe("bass5");
    expect(abcClef("french-violin")).toBe("treble1");
    expect(notesToAbc(["C4"], { clef: "soprano" })).toContain("K:C clef=alto1");
    expect(clefTopLine("soprano")).toBe("D5");
    expect(clefTopLine("sub-bass")).toBe("F3");
    expect(clefTopLine("french-violin")).toBe("A5");
    expect(() => abcClef("grand")).toThrow(/two staves/);
  });
});

describe("grand staff", () => {
  it("splits notes at middle C, with invisible rests for the other hand", () => {
    const abc = notesToAbc([["C3", "E4", "G4"], "|", "D3", "F#4", null], {
      clef: "grand",
      key: "G",
    });
    expect(abc).toContain("%%staves {RH LH}");
    expect(abc).toContain("K:G\n");
    const [, treble, , bass] = abc.split("\n").slice(-4);
    expect(treble).toBe("[EG] | x F z");
    expect(bass).toBe("C, | D, x z");
  });

  it("splits where asked and spells each staff on its own", () => {
    const abc = notesToAbc(["F4", "F#3", "F3"], { clef: "grand", split: "G4" });
    const lines = abc.split("\n");
    expect(lines.at(-3)).toBe("x x x");
    expect(lines.at(-1)).toBe("F ^F, =F,");
  });

  it("refuses an unknown split note", () => {
    expect(() =>
      notesToAbc(["C4"], { clef: "grand", split: "middle" }),
    ).toThrow(/split note/);
  });
});

describe("labels", () => {
  it("writes a label under each note, chord or rest, skipping bar lines", () => {
    const body = notesToAbc([["C4", "E4", "G4"], "|", "G4", null, "C4"], {
      labels: ["I", "V6/5", "-", "^top"],
    })
      .split("\n")
      .at(-1);
    expect(body).toBe('"_I"[CEG] | "_V6/5"G z "^top"C');
  });

  it("puts labels under the bass staff, or above the treble staff with ^", () => {
    const lines = notesToAbc([["C3", "E4"], "D3"], {
      clef: "grand",
      labels: ["I", "^ii"],
    }).split("\n");
    expect(lines.at(-3)).toBe('E "^ii"x');
    expect(lines.at(-1)).toBe('"_I"C, D,');
  });

  it("drops quotes and backslashes that would break the notation", () => {
    expect(
      notesToAbc(["C4"], { labels: ['a"b\\c'] })
        .split("\n")
        .at(-1),
    ).toBe('"_abc"C');
  });
});

describe("note lengths", () => {
  it("takes a length after a colon, in beats", () => {
    const body = (items: (string | string[] | null)[]) =>
      notesToAbc(items).split("\n").at(-1);
    expect(
      body(["E4:2", "z:1/2", ["C4", "E4", "G4:3/2"], "|", "D4", null]),
    ).toBe("E2 z/2 [CEG]3/2 | D z");
    expect(body(["C4:0.25"])).toBe("C/4");
    expect(() => notesToAbc(["C4:soon"])).toThrow(/Unknown length/);
  });
});

describe("tablature", () => {
  it("gives abcjs the tuning an octave above where it sounds, as guitar and bass are written", () => {
    expect(tablature("guitar")[0]).toMatchObject({
      instrument: "guitar",
      tuning: ["E,", "A,", "D", "G", "B", "e"],
      capo: 0,
    });
    expect(tablature("bass")[0]!.tuning).toEqual(["E,,", "A,,", "D,", "G,"]);
    expect(
      tablature("guitar", { tuning: "D2 A2 D3 G3 B3 E4", capo: 2 })[0],
    ).toMatchObject({ tuning: ["D,", "A,", "D", "G", "B", "e"], capo: 2 });
    // 19 frets above the top string (written E5), plus the capo: 21 semitones up is C sharp 7.
    expect(tablature("guitar", { capo: 2 })[0]!.highestNote).toBe("^c''");
    expect(() => tablature("banjo")).toThrow(/Unknown tab/);
    expect(() => tablature("guitar", { tuning: "E2 Q9" })).toThrow(
      /Unknown note "Q9"/,
    );
  });
});

describe("spelling against the key signature", () => {
  const body = (items: (string | string[] | null)[], key?: string) =>
    notesToAbc(items, { key }).split("\n").at(-1);

  it("reads sharp, flat, minor and modal keys", () => {
    expect(keySignature("G")).toMatchObject({ F: "#", C: "" });
    expect(keySignature("Bb")).toMatchObject({ B: "b", E: "b", A: "" });
    expect(keySignature("Em")).toMatchObject({ F: "#", C: "" });
    expect(keySignature("F#m")).toMatchObject({
      F: "#",
      C: "#",
      G: "#",
      D: "",
    });
    expect(keySignature("D dor")).toMatchObject({ F: "", C: "" });
    expect(keySignature("Amix")).toMatchObject({ C: "#", G: "" });
    expect(keySignature("none")).toEqual({});
  });

  it("writes a natural where a sharp key would raise the note, and no sign where it already does", () => {
    expect(body(["F4"], "G")).toBe("=F");
    expect(body(["F#4"], "G")).toBe("F");
    expect(body(["G4", "F#4", "E4"], "G")).toBe("G F E");
    // In D major both F and C are sharp.
    expect(body(["C5", "C#5", "F4"], "D")).toBe("=c ^c =F");
  });

  it("writes a natural where a flat key would lower the note, and no sign where it already does", () => {
    expect(body(["Bb4", "B4", "Eb4", "E4"], "F")).toBe("B =B _E =E");
    expect(body(["Bb4"], "Bb")).toBe("B");
    expect(body(["Ab4", "A4"], "Eb")).toBe("A =A");
  });

  it("lets a sign last until the bar line, and restates it after", () => {
    expect(body(["F4", "F4", "|", "F4"], "G")).toBe("=F F | =F");
    // A natural earlier in the bar needs the sharp written back.
    expect(body(["F4", "F#4", "|", "F#4"], "G")).toBe("=F ^F | F");
    // In C: a sharp then the plain note needs a natural, as it would on paper.
    expect(body(["F#4", "F4"])).toBe("^F =F");
    // Each octave is its own place on the staff.
    expect(body(["F4", "F5"], "G")).toBe("=F =f");
  });

  it("spells chords against the key and against each other", () => {
    expect(body([["D4", "F4", "A4"]], "G")).toBe("[D=FA]");
    expect(body([["D4", "F#4", "A4:2"]], "G")).toBe("[DFA]2");
    expect(
      body(
        [
          ["Bb3", "D4", "F4"],
          ["B3", "D4", "F4"],
        ],
        "F",
      ),
    ).toBe("[B,DF] [=B,DF]");
  });

  it("leaves C major and unknown keys spelled as before", () => {
    expect(body(["C#4", "Eb4", "F4"])).toBe("^C _E F");
    expect(body(["F#4", "F4"], "none")).toBe("^F =F");
  });
});

describe("lengths in thirds", () => {
  /** What abcjs reads: warnings, and each note's sounding length in quarter notes. */
  async function read(abc: string) {
    const { default: abcjs } = await import("abcjs");
    const [tune] = abcjs.parseOnly(abc) as unknown as {
      warnings?: string[];
      lines: {
        staff?: {
          voices: {
            el_type: string;
            duration: number;
            startTriplet?: number;
            endTriplet?: boolean;
          }[][];
        }[];
      }[];
    }[];
    let factor = 1;
    const lengths: number[] = [];
    for (const element of tune!.lines
      .flatMap((l) => l.staff ?? [])
      .flatMap((s) => s.voices.flat())) {
      if (element.el_type !== "note") continue;
      if (element.startTriplet) factor = 2 / 3;
      lengths.push(Math.round(element.duration * 4 * factor * 1000) / 1000);
      if (element.endTriplet) factor = 1;
    }
    return { warnings: tune!.warnings ?? [], lengths };
  }

  it("writes triplets as ABC tuplets that abcjs reads at the right lengths", async () => {
    const abc = notesToAbc([
      "C4:1/3",
      "D4:1/3",
      "E4:1/3",
      "F4",
      "|",
      "G4:2/3",
      "z:1/3",
      ["C4", "E4:1/3"],
      "A4:2",
    ]);
    const { warnings, lengths } = await read(abc);
    expect(warnings).toEqual([]);
    expect(lengths).toEqual([0.333, 0.333, 0.333, 1, 0.667, 0.333, 0.333, 2]);
  });
});
