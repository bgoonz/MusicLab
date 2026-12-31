import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { leaveRow } from "./keep-place";

/** Just enough of a list: rows with buttons, inside a section with a button of its own. */
function page(rows: number) {
  const focused: string[] = [];
  const button = (name: string) => ({
    name,
    focus: () => focused.push(name),
    closest: (_: string) => null as unknown,
  });
  const add = button("add");
  const list = {
    isConnected: true,
    children: [] as { querySelectorAll: () => unknown[] }[],
    closest: () => ({ querySelector: () => add }),
  };
  const removes = Array.from({ length: rows }, (_, i) => {
    const remove = button(`remove ${i}`);
    const row = {
      parentElement: list,
      querySelectorAll: () => [button(`play ${i}`), remove],
    };
    remove.closest = () => row;
    list.children.push(row);
    return remove as unknown as HTMLElement;
  });
  return { focused, list, removes };
}

beforeEach(() => {
  vi.useFakeTimers();
  const body = {};
  vi.stubGlobal("document", { activeElement: body, body });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("the keyboard goes to the same button of the next row, then of the one before, then to the section", () => {
  const { focused, list, removes } = page(3);
  for (const [at, expected] of [
    [1, "remove 2"],
    [1, "remove 0"],
    [0, "add"],
  ] as const) {
    const pressed = focused.length === 0 ? 1 : focused.length === 1 ? 2 : 0;
    const leave = leaveRow(removes[pressed]!);
    list.children.splice(at, 1);
    leave();
    vi.runAllTimers();
    expect(focused.at(-1)).toBe(expected);
  }
});

it("does nothing when the focus is somewhere", () => {
  const { focused, list, removes } = page(2);
  const leave = leaveRow(removes[0]!);
  list.children.shift();
  vi.stubGlobal("document", { activeElement: { name: "Undo" }, body: {} });
  leave();
  vi.runAllTimers();
  expect(focused).toEqual([]);
});
