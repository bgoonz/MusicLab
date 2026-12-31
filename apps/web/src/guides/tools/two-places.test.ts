import { describe, expect, it } from "vitest";
import { nextPlace, type Place } from "./two-places";

/** A page scrolled to `y`: the first place at 100, the second at 3000, each 600 tall, in an 800-tall window. */
const at = (y: number, second = 3000, busy = false) => ({
  top: { top: 100 - y, bottom: 700 - y },
  below: { top: second - y, bottom: second + 600 - y },
  height: 800,
  busy,
});

describe("where a guide's tool shows", () => {
  it("stays at the top while any of it is in view", () => {
    expect(nextPlace("top", at(0))).toBe("top");
    expect(nextPlace("top", at(699))).toBe("top");
  });

  it("goes below once the top is well past, and comes back before the top is in view", () => {
    expect(nextPlace("top", at(1250))).toBe("below");
    expect(nextPlace("below", at(1250))).toBe("below");
    expect(nextPlace("below", at(1050))).toBe("top");
  });

  it("doesn't go back and forth at the edge", () => {
    for (const place of ["top", "below"] as Place[])
      expect(nextPlace(place, at(1150))).toBe(place);
  });

  it("is in the lower place as soon as that is in view, after any jump", () => {
    expect(nextPlace("top", at(2300))).toBe("below");
    expect(nextPlace("below", at(0))).toBe("top");
  });

  it("settles wherever the page is, also with both places close together", () => {
    for (const second of [720, 900, 1400, 3000])
      for (let y = 0; y < 4000; y += 10)
        for (const place of ["top", "below"] as Place[]) {
          const once = nextPlace(place, at(y, second));
          expect(nextPlace(once, at(y, second)), `${y} ${second}`).toBe(once);
        }
  });

  it("never moves in view, or while the tool is busy", () => {
    // Both places in a tall window: it stays where it is.
    expect(nextPlace("below", at(0, 720))).toBe("below");
    expect(nextPlace("top", at(1500, 3000, true))).toBe("top");
    expect(nextPlace("below", at(0, 3000, true))).toBe("below");
  });
});
