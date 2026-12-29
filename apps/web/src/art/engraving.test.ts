import { describe, expect, it } from "vitest";
import { readEngraving } from "./engraving";

describe("readEngraving", () => {
  it("draws the shapes in the theme's colours", () => {
    expect(
      readEngraving("engraving1;640 328;iM8 8L632 8Z;gM9 9L-1.5 2Z"),
    ).toEqual({
      svg: '<path fill="var(--art-ink)" d="M8 8L632 8Z"/><path fill="var(--art-gold)" d="M9 9L-1.5 2Z"/>',
      width: 640,
      height: 328,
    });
  });
  it("shows nothing for anything else, whoever wrote it", () => {
    for (const bad of [
      undefined,
      "",
      "data:image/jpeg;base64,/9j/AAAA",
      "engraving1;640 328",
      "engraving1;0 328;iM1 1Z",
      "engraving1;640 328;xM1 1Z",
      'engraving1;640 328;iM1 1Z"/><script>alert(1)</script>',
      'engraving1;640 328;iM1 1" onload="alert(1)',
      "engraving1;640 328;iM1 1Z;",
    ])
      expect(readEngraving(bad), String(bad)).toBeNull();
  });
});
