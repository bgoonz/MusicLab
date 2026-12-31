import { describe, expect, it } from "vitest";
import { wentBehind } from "./full-page";

const element = (dialog = false) =>
  Object.assign(new EventTarget(), {
    closest: (selector: string) =>
      (dialog && selector === "dialog" ? {} : null) as never,
  });

describe("the focus while a tool is in full page", () => {
  const inside = element();
  const cover = { contains: (node: unknown) => node === inside };

  it("has gone behind when it is on the page the tool covers", () => {
    expect(wentBehind(element(), cover)).toBe(true);
  });

  it("may be in the tool, or in a dialog over it", () => {
    expect(wentBehind(inside, cover)).toBe(false);
    expect(wentBehind(element(true), cover)).toBe(false);
  });
});
