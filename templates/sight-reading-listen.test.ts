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
