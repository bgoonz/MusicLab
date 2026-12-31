import { describe, expect, it } from "vitest";
import { forDialog, wentBehind } from "./full-page";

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

describe("Escape while a tool is in full page", () => {
  const over = { contains: () => false };
  const around = { contains: () => true };
  const page = (...dialogs: unknown[]) => ({
    querySelectorAll: () => dialogs as never,
  });
  const press = (defaultPrevented = false) => ({ defaultPrevented });

  it("leaves full page, unless something else took it", () => {
    expect(forDialog(press(), {}, page())).toBe(false);
    expect(forDialog(press(true), {}, page())).toBe(true);
  });

  it("closes only the dialog over it, not one the tool is in", () => {
    expect(forDialog(press(), {}, page(over))).toBe(true);
    expect(forDialog(press(), {}, page(around))).toBe(false);
  });
});
