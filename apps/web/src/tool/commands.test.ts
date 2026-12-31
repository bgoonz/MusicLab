import { describe, expect, it } from "vitest";
import {
  COMMAND_ORDER,
  menuStep,
  orderCommands,
  type ToolCommand,
} from "./commands";

const make = (slot: ToolCommand["slot"], label: string = slot): ToolCommand => ({
  slot,
  label,
});

describe("orderCommands", () => {
  it("puts the commands in the plan's order, whatever order a page lists them in", () => {
    const shuffled = [...COMMAND_ORDER].reverse().map((slot) => make(slot));
    expect(orderCommands(shuffled).map((c) => c.slot)).toEqual([
      "customize",
      "add",
      "publish",
      "export",
      "tuner",
      "about",
      "report",
      "block",
      "delete",
    ]);
  });

  it("leaves out what doesn't apply and keeps one slot's commands in the page's order", () => {
    const list: (ToolCommand | false | null | undefined)[] = [
      make("delete"),
      false,
      make("add", "Open your copy"),
      null,
      make("add", "Add another copy"),
      undefined,
      make("export"),
    ];
    expect(orderCommands(list).map((c) => c.label)).toEqual([
      "Open your copy",
      "Add another copy",
      "export",
      "delete",
    ]);
  });
});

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
