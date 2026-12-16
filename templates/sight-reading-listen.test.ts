import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "../packages/protocol/src/index";
import { parseAbc } from "../packages/sdk/src/reading/abc";
import { barQuarters, melodyPassage } from "../packages/sdk/src/reading/passage";

// The built-in tunes of Play It as Written: each must read as whole bars of its meter (a pickup and the
// last bar may be short and together make one bar), with a credit, so the score draws and scores right.
const source = readFileSync(new URL("./sight-reading-listen.html", import.meta.url), "utf8");
// One tune to a line, or (in the merged file, since 11 December 2026) each field on its own line.
const tunes = [
  ...source.matchAll(/\{\s*id: "([a-z-]+)",\s*level: "(\w+)",\s*by: "([^"]+)",\s*abc: "((?:[^"\\]|\\.)*)",?\s*\}/g),
].map(
  ([, id, level, by, abc]) => ({ id: id!, level: level!, by: by!, abc: JSON.parse(`"${abc}"`) as string }),
);

describe("Play It as Written tunes", () => {
  it("has twenty, each listed in the manifest's tune setting", () => {
    expect(tunes).toHaveLength(20);
    const setting = parseToolFile(source).manifest.settings!.find((s) => s.key === "tune")!;
    const listed = (setting as { options: { value: string }[] }).options.map((o) => o.value);
    expect(listed).toEqual(tunes.map((tune) => tune.id));
  });

  for (const tune of tunes)
    it(`${tune.id} reads as whole bars`, () => {
      const melody = parseAbc(tune.abc);
      expect(melody.dropped).toEqual([]);
      const passage = melodyPassage(melody);
      const bar = barQuarters(passage.meter);
      const lengths = passage.measures.map((m) => m.length);
      for (const length of lengths.slice(1, -1)) expect(length).toBeCloseTo(bar);
      const ends = lengths.length > 1 ? lengths[0]! + lengths.at(-1)! : lengths[0]!;
      if (lengths[0]! < bar - 1e-6) expect(ends).toBeCloseTo(bar);
      else expect(lengths.at(-1)!).toBeCloseTo(bar);
      // Every note fits in its measure's range and the ABC for the score has one bar per measure.
      expect(passage.toAbc().split("|").length - 1).toBeGreaterThanOrEqual(passage.bars);
      expect(passage.notes.length).toBeGreaterThan(10);
      const clef = /clef=(\w+)/.exec(tune.abc)?.[1] ?? "treble";
      expect(passage.clef).toBe(clef);
    });
});

// A routine or link can give Tunes a speed or pass mark between the page's choices (the manifest allows
// any multiple of 5): the nearest choice is taken, not an empty one (speed 0, pass mark 0).
const optionBlock = /\/\* option-math:start \*\/([\s\S]*?)\/\* option-math:end \*\//.exec(source)?.[1];
describe("Play It as Written: settings between the choices", () => {
  it("takes the nearest choice", () => {
    expect(optionBlock).toBeDefined();
    const nearestOption = new Function(`${optionBlock}; return nearestOption;`)() as (
      values: string[],
      wanted: unknown,
    ) => string;
    const speeds = ["50", "70", "85", "100", "120"];
    expect(nearestOption(speeds, 75)).toBe("70");
    expect(nearestOption(speeds, "40")).toBe("50");
    expect(nearestOption(speeds, 150)).toBe("120");
    expect(nearestOption(["70", "80", "85", "90", "100"], 95)).toBe("90");
    // Not a number: the first choice, which is the default for the page's other lists.
    expect(nearestOption(["beat", "free"], "sometimes")).toBe("beat");
    expect(nearestOption(speeds, undefined)).toBe("50");
  });
});

// Why a note failed, said in the feedback: another octave, a half step off, or the right note out of time.
const slipBlock = /\/\* slip-math:start \*\/([\s\S]*?)\/\* slip-math:end \*\//.exec(source)?.[1];
describe("Play It as Written: why a note failed", () => {
  const slipReason = new Function(`${slipBlock}; return slipReason;`)() as (
    verdict: string,
    heard: number,
    written: number,
  ) => string;
  it("names the octave, the half step and the timing", () => {
    expect(slipBlock).toBeDefined();
    expect(slipReason("octave", 48.1, 60)).toBe("right note, an octave low");
    expect(slipReason("octave", 84, 60)).toBe("right note, 2 octaves high");
    expect(slipReason("wrong", 64.2, 65)).toBe("a half step flat: check the key signature");
    expect(slipReason("wrong", 66, 65)).toBe("a half step sharp: check the key signature");
    expect(slipReason("late", 65, 65)).toBe("right note, played late");
    // A note further off has no reason to give beyond what was played.
    expect(slipReason("wrong", 67, 65)).toBe("");
  });
});

describe("Play It as Written: first run", () => {
  const settings = parseToolFile(source).manifest.settings!;
  it("starts Wait for me at 70 BPM, built-in passages at 70 or less", () => {
    expect(settings.find((s) => s.key === "bpm")!.default).toBe(70);
    expect(source).toMatch(/<lab-tempo clock min="40" max="160" value="70">/);
    const passages = [...source.matchAll(/\n\s+bpm: (\d+),\n\s+right:/g)].map((m) => Number(m[1]));
    expect(passages).toEqual([66, 70, 60]);
    expect(source).toMatch(/\n {4}bpm: 70,\n {4}accompany: true,/);
  });
  it("reads concert pitch unless a B♭, E♭ or F instrument is chosen", () => {
    const reads = settings.find((s) => s.key === "reads") as { default: string; options: { value: string }[] };
    expect(reads.default).toBe("C");
    expect(reads.options.map((o) => o.value)).toEqual(["C", "Bb", "Eb", "F"]);
    expect(source).toMatch(/\n {4}reads: "C",\n/);
  });
});
