import { describe, expect, it } from "vitest";
import { pianoKeyFor, shortcutFor, type PageKey } from "./page-keys";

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
  it("takes a French keyboard's number keys, which type & and é without Shift", () => {
    expect(shortcutFor(press("&", { code: "Digit1" }), inView, 800)).toBe("1");
    expect(
      shortcutFor(press("!", { code: "Digit1", shiftKey: true }), inView, 800),
    ).toBeNull();
    expect(shortcutFor(press("à", { code: "Digit0" }), inView, 800)).toBeNull();
  });
  it("passes Space, 1–9 and ? to a tool in view when nothing on the page has focus", () => {
    for (const key of [" ", "1", "9", "?"])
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

describe("pianoKeyFor", () => {
  const piano = (code: string, more: Partial<PageKey> = {}) =>
    press(code.replace(/^Key/, "").toLowerCase(), { code, ...more });
  it("passes the computer-keyboard piano keys (and K) by position", () => {
    for (const code of [
      "KeyA",
      "KeyW",
      "KeyK",
      "Semicolon",
      "Quote",
      "KeyZ",
      "KeyX",
    ])
      expect(pianoKeyFor(piano(code), inView, 800)).toBe(code);
    expect(shortcutFor(piano("KeyK"), inView, 800)).toBeNull();
  });
  it("leaves other letters, held keys, modified keys and focused controls alone", () => {
    expect(pianoKeyFor(piano("KeyR"), inView, 800)).toBeNull();
    expect(pianoKeyFor(piano("KeyQ"), inView, 800)).toBeNull();
    expect(
      pianoKeyFor(piano("KeyA", { repeat: true }), inView, 800),
    ).toBeNull();
    expect(
      pianoKeyFor(piano("KeyA", { modified: true }), inView, 800),
    ).toBeNull();
    expect(
      pianoKeyFor(piano("KeyA", { pageFocused: false }), inView, 800),
    ).toBeNull();
    expect(
      pianoKeyFor(piano("KeyA", { overlay: true }), inView, 800),
    ).toBeNull();
    expect(
      pianoKeyFor(piano("KeyA"), { top: 750, bottom: 1400 }, 800),
    ).toBeNull();
  });
});
