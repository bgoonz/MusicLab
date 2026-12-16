import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The Ear Trainer's Progressions mode prints chord symbols and Roman numerals through `pretty`
 * (template polish, 15 December 2026: flat numerals showed as "bVII" beside a hand-written "♭II7").
 */
const source = readFileSync(
  new URL("./interval-ear.html", import.meta.url),
  "utf8",
);
const body = /const pretty = (\(text\) =>[\s\S]*?);\n/.exec(source)![1]!;
const pretty = new Function(`return ${body};`)() as (text: string) => string;

describe("Ear Trainer: pretty", () => {
  it("prints flat Roman numerals with ♭", () => {
    expect(["bVII", "bVI", "bIII", "bII7", "iv"].map(pretty)).toEqual([
      "♭VII",
      "♭VI",
      "♭III",
      "♭II7",
      "iv",
    ]);
  });

  it("still prints chord symbols and diminished numerals as before", () => {
    expect(["Bb7", "Ebmaj7", "Dm7b5", "F#m", "Ab", "viio"].map(pretty)).toEqual(
      ["B♭7", "E♭maj7", "Dm7♭5", "F♯m", "A♭", "vii°"],
    );
  });

  it("leaves no b or # in any progression's numerals", () => {
    // A list Prettier spread over lines ends with a comma, which JSON doesn't allow.
    const lists = [...source.matchAll(/(?:numerals|show): (\[[^\]]*\])/g)].map(
      ([, list]) => JSON.parse(list!.replace(/,\s*\]$/, "]")) as string[],
    );
    expect(lists.length).toBeGreaterThan(40);
    for (const numeral of lists.flat())
      expect(pretty(numeral), numeral).not.toMatch(/[b#]/);
  });
});
