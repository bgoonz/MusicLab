import { describe, expect, it, vi } from "vitest";
import { focusOpener } from "./Popover";

describe("the focus when a pop-up closes", () => {
  const item = {} as Element;
  const root = (inside: unknown[]) => {
    const focus = vi.fn();
    return {
      focus,
      contains: (node: unknown) => inside.includes(node),
      querySelector: (selector: string) =>
        (selector === "[aria-expanded]" ? { focus } : null) as never,
    };
  };

  it("goes back to the button when it was inside", () => {
    const popover = root([item]);
    focusOpener(popover, item);
    expect(popover.focus).toHaveBeenCalledTimes(1);
  });

  it("stays where it is when it was elsewhere on the page", () => {
    const popover = root([]);
    focusOpener(popover, item);
    focusOpener(popover, null);
    focusOpener(null, item);
    expect(popover.focus).not.toHaveBeenCalled();
  });
});
