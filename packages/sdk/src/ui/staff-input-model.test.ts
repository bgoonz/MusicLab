import { describe, expect, it } from "vitest";
import {
  describeToken, formatStaffValue, keySignature, letterNear, moveByStep, parseStaffValue, pitchAtStep, staffInputAbc, staffStep, topLine, withAccidental,
} from "./staff-input-model";

describe("staff input model", () => {
  it("reads and writes the value, lengths in beats", () => {
    const tokens = parseStaffValue("E4 F#4:2 C4+E4+G4:1/2 z:3/2 | Bb3:0.25 nonsense H4 C4:0");
    expect(tokens).toEqual([
      { kind: "note", pitches: ["E4"], beats: 1 },
      { kind: "note", pitches: ["F#4"], beats: 2 },
      { kind: "note", pitches: ["C4", "E4", "G4"], beats: 0.5 },
      { kind: "rest", beats: 1.5 },
      { kind: "bar" },
      { kind: "note", pitches: ["Bb3"], beats: 0.25 },
    ]);
    expect(formatStaffValue(tokens)).toBe("E4 F#4:2 C4+E4+G4:1/2 z:3/2 | Bb3:1/4");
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

  it("says notes the way a person would", () => {
    expect(describeToken({ kind: "note", pitches: ["F#4"], beats: 1 })).toBe("F sharp 4, quarter note");
    expect(describeToken({ kind: "note", pitches: ["C4", "Eb4"], beats: 3 })).toBe("C 4, E flat 4, dotted half-note chord");
    expect(describeToken({ kind: "rest", beats: 0.5 })).toBe("eighth rest");
    expect(describeToken({ kind: "note", pitches: ["B4"], beats: 2 }, true)).toBe("half note");
    expect(describeToken(undefined)).toBe("start of the staff");
  });

  it("spells notes against the key signature, signs lasting to the bar line", () => {
    const abc = staffInputAbc(parseStaffValue("F#4 F4 F4 | F4 C4+E4:2 z:1/2"), { key: "G", meter: "4/4" });
    expect(abc).toBe("X:1\n%%stretchlast true\nM:4/4\nL:1/4\nK:G clef=treble\nF =F F | =F [CE]2 z/2 x2");
    expect(staffInputAbc(parseStaffValue("Bb3 B3"), { key: "C", clef: "bass" }).split("\n").at(-1)).toBe("_B, =B, x2");
    expect(staffInputAbc([], {}).split("\n").at(-1)).toBe("x4");
    expect(staffInputAbc(parseStaffValue("E4:2 z D5:1/2"), { rhythm: true })).toContain("K:C clef=perc stafflines=1\nB2 z B/2 x2");
  });
});
