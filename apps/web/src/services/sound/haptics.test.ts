import { afterEach, describe, expect, it } from "vitest";
import { feel, setNativeHaptics, type Feel } from "./haptics";

describe("taps you can feel", () => {
  afterEach(() => setNativeHaptics(null));

  it("does nothing on the website, where no native side is installed", () => {
    expect(() => feel("switch")).not.toThrow();
    expect(() => feel("failed")).not.toThrow();
  });

  it("passes each tap to the app's native side", () => {
    const felt: Feel[] = [];
    setNativeHaptics((kind) => felt.push(kind));
    feel("switch");
    feel("done");
    feel("warning");
    feel("failed");
    feel("tab");
    expect(felt).toEqual(["switch", "done", "warning", "failed", "tab"]);
  });

  it("never lets a broken native side break what the person did", () => {
    setNativeHaptics(() => {
      throw new Error("no haptics engine");
    });
    expect(() => feel("warning")).not.toThrow();
  });
});
