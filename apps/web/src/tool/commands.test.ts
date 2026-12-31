import { describe, expect, it } from "vitest";
import { COMMAND_ORDER, orderCommands, type ToolCommand } from "./commands";

const make = (
  slot: ToolCommand["slot"],
  label: string = slot,
): ToolCommand => ({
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
