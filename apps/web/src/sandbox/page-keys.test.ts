import { describe, expect, it } from "vitest";
import { shortcutFor, type PageKey } from "./page-keys";

const press = (key: string, more: Partial<PageKey> = {}): PageKey => ({
  key,
  repeat: false,
  modified: false,
  defaultPrevented: false,
  pageFocused: true,
  overlay: false,
  ...more,
});
const inView = { top: 100, bottom: 700 };

describe("shortcutFor", () => {
  it("passes Space, K and 1–9 to a tool in view when nothing on the page has focus", () => {
    for (const key of [" ", "k", "K", "1", "9"])
      expect(shortcutFor(press(key), inView, 800)).toBe(key);
  });
  it("leaves other keys, held keys, shortcuts with modifiers and handled keys alone", () => {
    expect(shortcutFor(press("0"), inView, 800)).toBeNull();
    expect(shortcutFor(press("Enter"), inView, 800)).toBeNull();
    expect(shortcutFor(press(" ", { repeat: true }), inView, 800)).toBeNull();
    expect(shortcutFor(press("k", { modified: true }), inView, 800)).toBeNull();
    expect(
      shortcutFor(press(" ", { defaultPrevented: true }), inView, 800),
    ).toBeNull();
  });
  it("leaves the key to a focused control or an open dialog", () => {
    expect(
      shortcutFor(press(" ", { pageFocused: false }), inView, 800),
    ).toBeNull();
    expect(shortcutFor(press(" ", { overlay: true }), inView, 800)).toBeNull();
  });
  it("lets Space scroll when the tool is mostly off screen", () => {
    expect(shortcutFor(press(" "), { top: 750, bottom: 1400 }, 800)).toBeNull();
    expect(shortcutFor(press(" "), { top: 500, bottom: 1400 }, 800)).toBe(" ");
  });
});
