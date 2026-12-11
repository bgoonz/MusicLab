import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "../packages/protocol/src/index";

/**
 * Play It as Written's Wait for me (Wait-Mode Play-Along until 11 December 2026): its microphone maths, run
 * from the template itself. The block between `mic-math:start` and `mic-math:end` is pure (no `lab`, no
 * DOM), so it runs here as is.
 */
const source = readFileSync(
  new URL("./sight-reading-listen.html", import.meta.url),
  "utf8",
);
const block = /\/\* mic-math:start \*\/([\s\S]*?)\/\* mic-math:end \*\//.exec(
  source,
)![1]!;

interface Sounding {
  pitches: number[];
  start: number;
  end: number;
}
interface MicMath {
  judgeHeard(pitch: number, pitches: number[]): "right" | "octave" | "wrong";
  isBleed(
    note: { time: number; pitch: number },
    sounding: Sounding[],
    expected: number[],
    attack: number,
  ): boolean;
  bleedOnset(time: number, sounding: Sounding[]): boolean;
  prune(sounding: Sounding[], now: number): Sounding[];
  nearestStep(time: number, times: number[], window: number): number | null;
  heardAs(pitch: number, pitches: number[], octaves: boolean): number;
  spread(offsets: number[]): number;
}
const math = new Function(
  `${block}; return { judgeHeard, isBleed, bleedOnset, prune, nearestStep, heardAs, spread };`,
)() as MicMath;

const C4 = 60,
  E4 = 64,
  G4 = 67;

describe("the manifest", () => {
  it("listens by microphone by default, MIDI and the keys on screen still there", () => {
    const { manifest } = parseToolFile(source);
    expect(manifest.permissions).toEqual(["microphone", "midi"]);
    const input = manifest.settings!.find((s) => s.key === "input")!;
    expect(input.default).toBe("mic");
    // Shared with Tunes; Wait for me takes "midi" and "keys" as its "keys" (a MIDI keyboard or the keys on screen).
    expect(
      (input as { options: { value: string }[] }).options.map((o) => o.value),
    ).toEqual(["mic", "midi", "keys"]);
    expect(source).toContain('input: v.input === "mic" ? "mic" : "keys"');
    expect(manifest.instructions).toMatch(/headphones/i);
    expect(manifest.instructions).toMatch(/one note at a time/);
  });
});

describe("judgeHeard", () => {
  it("takes any note of a chord, slightly out of tune too", () => {
    expect(math.judgeHeard(64.3, [C4, E4, G4])).toBe("right");
    expect(math.judgeHeard(59.6, [C4, E4, G4])).toBe("right");
    expect(math.judgeHeard(C4, [C4])).toBe("right");
  });
  it("tells another octave from a wrong note", () => {
    expect(math.judgeHeard(C4 + 12, [C4])).toBe("octave");
    expect(math.judgeHeard(G4 - 24, [C4, E4, G4])).toBe("octave");
    expect(math.judgeHeard(61, [C4])).toBe("wrong");
    expect(math.judgeHeard(60.6, [C4])).toBe("wrong");
  });
});

describe("heardAs (in time)", () => {
  it("counts any note of the step as its top note", () => {
    expect(math.heardAs(C4, [C4, E4, G4], true)).toBe(G4);
    expect(math.heardAs(E4 - 12, [C4, E4, G4], true)).toBe(G4);
  });
  it("keeps a wrong note, and another octave when octaves don't count", () => {
    expect(math.heardAs(62.2, [C4, E4], true)).toBe(62);
    expect(math.heardAs(C4 + 12, [C4], false)).toBe(72);
  });
});

describe("isBleed: the tool's own notes through the speaker", () => {
  // The other hand plays C3 + G3 from 10.0 s to 11.0 s.
  const sounding = [{ pitches: [48, 55], start: 10, end: 11 }];

  it("ignores a note of the same name the tool is sounding that the player isn't asked for", () => {
    expect(math.isBleed({ time: 10.02, pitch: 55 }, sounding, [E4], 0)).toBe(
      true,
    );
    // Picked up an octave up (a harmonic): still the tool.
    expect(math.isBleed({ time: 10.4, pitch: 67 }, sounding, [E4], 0)).toBe(
      true,
    );
    // Ringing on a little after it ends.
    expect(math.isBleed({ time: 11.2, pitch: 48 }, sounding, [E4], 0)).toBe(
      true,
    );
  });
  it("lets through the player's note: another name, or the same name long after the tool's attack", () => {
    expect(math.isBleed({ time: 10.02, pitch: E4 }, sounding, [E4], 0.12)).toBe(
      false,
    );
    expect(math.isBleed({ time: 10.5, pitch: G4 }, sounding, [G4], 0.12)).toBe(
      false,
    );
    // In time the hands often share a note at the same moment: it counts as the player's.
    expect(math.isBleed({ time: 10.01, pitch: G4 }, sounding, [G4], 0)).toBe(
      false,
    );
  });
  it("in wait mode, takes the tool's attack on the wanted note for the tool", () => {
    expect(math.isBleed({ time: 10.03, pitch: G4 }, sounding, [G4], 0.12)).toBe(
      true,
    );
  });
  it("forgets the tool's notes once they're over", () => {
    expect(math.isBleed({ time: 12, pitch: 55 }, sounding, [E4], 0)).toBe(
      false,
    );
    expect(math.prune(sounding, 11.5)).toHaveLength(1);
    expect(math.prune(sounding, 12.5)).toHaveLength(0);
  });
  it("knows the tool's attacks, for the note tracker", () => {
    expect(math.bleedOnset(10.03, sounding)).toBe(true);
    expect(math.bleedOnset(10.2, sounding)).toBe(false);
  });
});

describe("nearestStep", () => {
  const times = [1, 1.5, 2, 3];
  it("finds the nearest step within the window", () => {
    expect(math.nearestStep(1.6, times, 0.2)).toBe(1);
    expect(math.nearestStep(2.9, times, 0.2)).toBe(3);
  });
  it("finds none outside it", () => {
    expect(math.nearestStep(2.5, times, 0.2)).toBeNull();
    expect(math.nearestStep(5, times, 0.2)).toBeNull();
  });
});

describe("spread", () => {
  it("is the standard deviation of the offsets", () => {
    expect(math.spread([10, -10, 10, -10])).toBe(12);
    expect(math.spread([30, 30, 30])).toBe(0);
    expect(math.spread([5])).toBe(0);
    expect(math.spread([])).toBe(0);
  });
});
