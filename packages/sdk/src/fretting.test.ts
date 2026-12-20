import { describe, expect, it } from "vitest";
import { CHORD_SHAPES } from "./chord-shapes";
import { grip, UKULELE_SCALE } from "./fretting";

const frets = (text: string) =>
  [...text].map((c) => (c === "x" ? null : parseInt(c, 36)));
const fingers = (text: string) =>
  grip(frets(text))
    ?.fingers.map((f) => f ?? "x")
    .join("");

describe("holding a chord shape", () => {
  it("gives everyday shapes the fingers teachers give them", () => {
    expect(fingers("x32010")).toBe("x32010");
    expect(fingers("320003")).toBe("210003");
    expect(fingers("xx0231")).toBe("xx0231");
    expect(fingers("133211")).toBe("134211");
    expect(fingers("x24432")).toBe("x13421");
    expect(fingers("x46654")).toBe("x13421");
    expect(fingers("000000")).toBe("000000");
  });

  it("refuses a barre across an open or muted string", () => {
    expect(grip(frets("103211"))).toBeNull();
    expect(grip(frets("204222"))).toBeNull();
    expect(grip(frets("101111"))).toBeNull();
    expect(grip(frets("1x1111"))).toBeNull();
  });

  it("refuses what a hand can't reach, sooner by the nut than up the neck", () => {
    expect(grip(frets("502550"))).toBeNull();
    expect(grip(frets("1xxx5x"))).toBeNull();
    expect(grip(frets("9xxxdx"))).not.toBeNull();
    // A ukulele's frets are closer together.
    expect(grip(frets("1xx5"), UKULELE_SCALE)).not.toBeNull();
  });

  it("finds an easier shape easier", () => {
    const effort = (text: string) => grip(frets(text))!.effort;
    expect(effort("000000")).toBe(0);
    expect(effort("022000")).toBeLessThan(effort("x32010"));
    expect(effort("x32010")).toBeLessThan(effort("133211"));
  });

  it("agrees with the fingers people wrote down", () => {
    const shapes = Object.values(CHORD_SHAPES.guitar).flatMap((roots) =>
      roots.split(/[| ]/).filter(Boolean),
    );
    const agree = shapes.filter((text) => {
      const [shape, hand] = text.split(":");
      return fingers(shape!)?.replaceAll("x", "0") === hand;
    });
    expect(shapes.length).toBeGreaterThan(1900);
    expect(agree.length / shapes.length).toBeGreaterThan(0.8);
  });
});
