import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { engravingFrom } from "./engraving";

// As Recraft sent it on 29 December 2026: an AI-content label in <metadata>, a sheet of paper behind, one gradient.
const real = readFileSync(
  new URL("./fixtures/recraft-metronome.svg", import.meta.url),
  "utf8",
);
const svg = (inside: string) =>
  `<svg viewBox="0 0 100 100" width="100">${inside}</svg>`;
const ink = '<path fill="#1D1F25" d="M10 10L60 10L60 35Z"/>';

describe("engravingFrom", () => {
  it("keeps a real drawing's shapes and nothing else of its file", () => {
    const kept = engravingFrom(real)!;
    expect(kept).toMatch(
      /^engraving1;\d{2,3} \d{2,3}(;[igp](M[MLCZ\d .-]+)+)+$/,
    );
    expect(kept.length).toBeLessThan(real.length);
    expect(
      new Set(
        kept
          .split(";")
          .slice(2)
          .map((p) => p[0]),
      ),
    ).toEqual(new Set(["i", "g", "p"]));
  });

  it("fits the drawing to its box, and leaves out the paper behind it", () => {
    const paper =
      '<path fill="rgb(254,254,253)" d="M0 0L100 0L100 100L0 100Z"/>';
    expect(engravingFrom(svg(paper + ink))).toBe(
      "engraving1;640 328;iM8 8L632 8L632 320Z",
    );
    // Moved shapes land where they were drawn, and each colour becomes the nearest of our three.
    expect(
      engravingFrom(
        svg(
          `${ink}<path fill="rgb(250,190,70)" transform="translate(10,10)" d="M0 0L50 0L50 25Z"/>`,
        ),
      ),
    ).toBe("engraving1;640 328;iM8 8L632 8L632 320Z;gM8 8L632 8L632 320Z");
  });

  it("refuses anything it doesn't know, a blank sheet and an oversized drawing", () => {
    for (const bad of [
      "",
      "not a picture",
      svg(""),
      svg('<path fill="#ffc24b" d="M10 10L60 10L60 35Z"/>'),
      svg(ink + '<path fill="red" d="M0 0L9 9Z"/>'),
      svg(ink + '<path fill="url(#gone)" d="M0 0L9 9Z"/>'),
      svg(ink + '<path fill="#000000" d="M0 0A5 5 0 0 1 9 9Z"/>'),
      svg(ink + '<path fill="#000000" d="M0 0L9Z"/>'),
      svg(ink + '<path fill="#000000" transform="rotate(5)" d="M0 0L9 9Z"/>'),
      svg(ink.repeat(9000)),
    ])
      expect(engravingFrom(bad)).toBeNull();
    // A script beside the shapes is simply not kept.
    expect(engravingFrom(svg(`<script>alert(1)</script>${ink}`))).toBe(
      engravingFrom(svg(ink)),
    );
  });
});
