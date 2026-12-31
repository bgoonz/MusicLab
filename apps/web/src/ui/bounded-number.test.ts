import { describe, expect, it } from "vitest";
import {
  boundedOnCommit,
  boundedWhileTyping,
  settingWhileTyping,
} from "./bounded-number";

describe("bounded numbers", () => {
  it("lets a tempo be typed a digit at a time when the minimum is 40", () => {
    expect(boundedWhileTyping("1", 40, 300)).toBeNull();
    expect(boundedWhileTyping("12", 40, 300)).toBeNull();
    expect(boundedWhileTyping("120", 40, 300)).toBe(120);
  });

  it("holds a minutes value past the maximum until the field is left", () => {
    expect(boundedWhileTyping("200", 1, 120)).toBeNull();
    expect(boundedOnCommit("200", 1, 120, 5)).toBe(120);
  });

  it("clamps a finished tempo into 40 to 300", () => {
    expect(boundedOnCommit("1", 40, 300, 70)).toBe(40);
    expect(boundedOnCommit("120", 40, 300, 70)).toBe(120);
    expect(boundedOnCommit("500", 40, 300, 70)).toBe(300);
  });

  it("keeps the previous value when the box is cleared", () => {
    expect(boundedOnCommit("", 40, 300, 70)).toBe(70);
    expect(boundedOnCommit("  ", 1, 120, 5)).toBe(5);
    expect(boundedWhileTyping("", 40, 300)).toBeNull();
  });

  it("takes a tool setting's decimals and open ends, and waits for a number in range", () => {
    expect(settingWhileTyping("1", { min: 40, max: 300 })).toBeNull();
    expect(settingWhileTyping("120", { min: 40, max: 300 })).toBe(120);
    expect(settingWhileTyping("0.5", { max: 1 })).toBe(0.5);
    expect(settingWhileTyping("-12", {})).toBe(-12);
    expect(settingWhileTyping("-", {})).toBeNull();
    expect(settingWhileTyping("", {})).toBeNull();
  });
});
