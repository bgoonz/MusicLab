import { describe, expect, it } from "vitest";
import { composing, isEnter } from "./enter-key";

describe("Enter in a text box", () => {
  it("counts on its own", () => {
    expect(isEnter({ key: "Enter", keyCode: 13, isComposing: false })).toBe(
      true,
    );
    expect(isEnter({ key: "Enter", nativeEvent: { isComposing: false } })).toBe(
      true,
    );
    expect(isEnter({ key: "a" })).toBe(false);
  });

  it("doesn't count while a word is being composed", () => {
    // A browser's event, React's, and Safari's, which only keeps the key code.
    expect(isEnter({ key: "Enter", isComposing: true })).toBe(false);
    expect(isEnter({ key: "Enter", nativeEvent: { isComposing: true } })).toBe(
      false,
    );
    expect(isEnter({ key: "Enter", isComposing: false, keyCode: 229 })).toBe(
      false,
    );
  });

  it("knows Escape that only drops the word", () => {
    expect(composing({ isComposing: true })).toBe(true);
    expect(composing({ keyCode: 27 })).toBe(false);
  });
});
