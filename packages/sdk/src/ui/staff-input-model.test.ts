import { describe, expect, it } from "vitest";
import {
  describeSignature,
  describeToken,
  formatStaffValue,
  parseSignatureValue,
  readSignature,
  signatureAbc,
  signatureForKey,
  keySignature,
  letterNear,
  moveByStep,
  parseStaffValue,
  pitchAtStep,
  staffInputAbc,
  staffStep,
  topLine,
  typedLetter,
  typedPitch,
  withAccidental,
} from "./staff-input-model";

describe("staff input model", () => {
  it("reads and writes the value, lengths in beats", () => {
    const tokens = parseStaffValue(
      "E4 F#4:2 C4+E4+G4:1/2 z:3/2 | Bb3:0.25 nonsense H4 C4:0",
    );
    expect(tokens).toEqual([
      { kind: "note", pitches: ["E4"], beats: 1 },
      { kind: "note", pitches: ["F#4"], beats: 2 },
      { kind: "note", pitches: ["C4", "E4", "G4"], beats: 0.5 },
      { kind: "rest", beats: 1.5 },
      { kind: "bar" },
      { kind: "note", pitches: ["Bb3"], beats: 0.25 },
    ]);
    expect(formatStaffValue(tokens)).toBe(
      "E4 F#4:2 C4+E4+G4:1/2 z:3/2 | Bb3:1/4",
    );
  });

  it("moves notes by step within the key, and finds the note a letter means", () => {
    expect(keySignature("G")).toMatchObject({ F: "#", C: "" });
    expect(keySignature("Dm")).toMatchObject({ B: "b" });
    expect(staffStep("C4")).toBe(28);
    expect(pitchAtStep(34, "G")).toBe("B4");
    expect(moveByStep("E4", 1, "G")).toBe("F#4");
    expect(moveByStep("C4", -1, "C")).toBe("B3");
    expect(moveByStep("E4", 7, "C")).toBe("E5");
    // Letters land near the last note, or the middle of the staff.
    expect(letterNear("c", "B4", "treble", "C")).toBe("C5");
    expect(letterNear("A", "C4", "treble", "C")).toBe("A3");
    expect(letterNear("D", null, "treble", "C")).toBe("D5");
    expect(letterNear("D", null, "bass", "C")).toBe("D3");
    expect(letterNear("B", null, "treble", "F")).toBe("Bb4");
    expect(withAccidental("Bb4", "n")).toBe("B4");
    expect(withAccidental("C4", "#")).toBe("C#4");
    expect(topLine("alto")).toBe("G4");
  });

  it("takes typed letters in the names chosen: German H is B natural and B is B flat", () => {
    const type = (key: string, names?: string, signature = "C") => {
      const typed = typedLetter(key, names);
      return typed && typedPitch(typed, null, "treble", signature);
    };
    expect(type("b")).toBe("B4");
    expect(type("h")).toBeNull();
    expect(type("x", "german")).toBeNull();
    expect(type("b", "german")).toBe("Bb4");
    expect(type("H", "german")).toBe("B4");
    expect(type("h", "german", "F")).toBe("B4");
    expect(type("f", "german", "G")).toBe("F#4");
    expect(type("b", "solfege", "F")).toBe("Bb4");
  });

  it("says notes the way a person would", () => {
    expect(describeToken({ kind: "note", pitches: ["F#4"], beats: 1 })).toBe(
      "F sharp 4, quarter note",
    );
    expect(
      describeToken({ kind: "note", pitches: ["C4", "Eb4"], beats: 3 }),
    ).toBe("C 4, E flat 4, dotted half-note chord");
    expect(describeToken({ kind: "rest", beats: 0.5 })).toBe("eighth rest");
    expect(
      describeToken({ kind: "note", pitches: ["B4"], beats: 2 }, true),
    ).toBe("half note");
    expect(describeToken(undefined)).toBe("start of the staff");
  });

  it("spells notes against the key signature, signs lasting to the bar line", () => {
    const abc = staffInputAbc(parseStaffValue("F#4 F4 F4 | F4 C4+E4:2 z:1/2"), {
      key: "G",
      meter: "4/4",
    });
    expect(abc).toBe(
      "X:1\n%%stretchlast true\nM:4/4\nL:1/4\nK:G clef=treble\nF =F F | =F [CE]2 z/2 x2",
    );
    expect(
      staffInputAbc(parseStaffValue("Bb3 B3"), { key: "C", clef: "bass" })
        .split("\n")
        .at(-1),
    ).toBe("_B, =B, x2");
    expect(staffInputAbc([], {}).split("\n").at(-1)).toBe("x4");
    expect(
      staffInputAbc(parseStaffValue("E4:2 z D5:1/2"), { rhythm: true }),
    ).toContain("K:C clef=perc stafflines=1\nB2 z B/2 x2");
  });
});

describe("triplets on the staff", () => {
  it("are written as ABC tuplets, on one staff, on two and in rhythm mode", () => {
    const tokens = parseStaffValue("C4:1/3 F#4:1/3 z:1/3 | G4:2/3 A4:1/3 B4");
    const last = (options: Parameters<typeof staffInputAbc>[1]) =>
      staffInputAbc(tokens, options).split("\n");
    expect(last({}).at(-1)).toBe("(3:2:3 C/2 ^F/2 z/2 | (3:2:2 G A/2 B x2");
    expect(last({ rhythm: true }).at(-1)).toBe(
      "(3:2:3 B/2 B/2 z/2 | (3:2:2 B B/2 B x2",
    );
    const grand = last({ clef: "grand" });
    expect(grand.at(-3)).toBe("(3:2:3 C/2 ^F/2 z/2 | (3:2:2 G A/2 B x2");
    expect(grand.at(-1)).toBe("(3:2:3 x/2 x/2 z/2 | (3:2:2 x x/2 x x2");
  });
});

describe("key-signature mode", () => {
  it("reads signs in the order written, once per letter", () => {
    expect(parseSignatureValue("F# c# x G# F# Bb2")).toEqual([
      "F#",
      "C#",
      "G#",
    ]);
  });

  it("names the key a signature is, and only a proper one", () => {
    expect(readSignature([])).toMatchObject({
      key: "C",
      minor: "Am",
      inOrder: true,
      sharps: 0,
      flats: 0,
    });
    expect(readSignature(["F#", "C#", "G#"])).toMatchObject({
      key: "A",
      minor: "F#m",
      sharps: 3,
      inOrder: true,
    });
    expect(
      readSignature(["Bb", "Eb", "Ab", "Db", "Gb", "Cb", "Fb"]),
    ).toMatchObject({ key: "Cb", minor: "Abm", flats: 7 });
    // Out of order, or sharps with flats: not a key.
    expect(readSignature(["C#", "F#"])).toMatchObject({
      key: null,
      minor: null,
      inOrder: false,
    });
    expect(readSignature(["F#", "Bb"])).toMatchObject({
      key: null,
      inOrder: false,
    });
  });

  it("gives the signature for a key, major or minor", () => {
    expect(signatureForKey("A")).toEqual(["F#", "C#", "G#"]);
    expect(signatureForKey("Dm")).toEqual(["Bb"]);
    expect(signatureForKey("Eb")).toEqual(["Bb", "Eb", "Ab"]);
    expect(signatureForKey("C")).toEqual([]);
    for (const key of [
      "G",
      "D",
      "E",
      "B",
      "F#",
      "C#",
      "F",
      "Bb",
      "Ab",
      "Db",
      "Gb",
      "Cb",
    ]) {
      expect(readSignature(signatureForKey(key)).key).toBe(key);
    }
  });

  it("says it aloud and draws it in the order written", () => {
    expect(describeSignature(["F#", "Bb"])).toBe("F sharp, B flat");
    expect(describeSignature([])).toBe("no sharps or flats");
    expect(signatureAbc(["Bb", "Eb"], "bass")).toContain(
      "K:C exp _b _e clef=bass\nx4",
    );
  });
});

describe("grand staff and more clefs", () => {
  it("writes each note on its staff, with invisible rests for the other", () => {
    const abc = staffInputAbc(parseStaffValue("C3+E4 | z G2"), {
      clef: "grand",
      key: "C",
    });
    expect(abc).toContain("%%staves {RH LH}");
    const lines = abc.split("\n");
    expect(lines.at(-3)).toBe("E | z x x2");
    expect(lines.at(-1)).toBe("C, | z G,, x2");
  });

  it("places taps by each clef's top line", () => {
    expect(topLine("grand")).toBe("F5");
    expect(topLine("soprano")).toBe("D5");
    expect(topLine("baritone")).toBe("C4");
    expect(letterNear("C", null, "soprano", "C")).toBe("C5");
  });

  it("shows a key signature on both staves of the grand staff", () => {
    const abc = signatureAbc(["F#", "C#"], "grand");
    expect(abc).toContain("K:C exp ^f ^c");
    expect(abc).toContain("V:LH clef=bass");
  });
});
