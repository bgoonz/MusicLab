import { describe, expect, it } from "vitest";
import { menuStep } from "./menu-keys";

describe("menuStep", () => {
  it("moves through the menu with the arrows, round the ends, and with Home and End", () => {
    expect(menuStep("ArrowDown", 0, 3)).toBe(1);
    expect(menuStep("ArrowDown", 2, 3)).toBe(0);
    expect(menuStep("ArrowUp", 0, 3)).toBe(2);
    expect(menuStep("ArrowUp", -1, 3)).toBe(2);
    expect(menuStep("Home", 2, 3)).toBe(0);
    expect(menuStep("End", 0, 3)).toBe(2);
    expect(menuStep("a", 0, 3)).toBeNull();
    expect(menuStep("ArrowDown", -1, 0)).toBeNull();
  });
});
