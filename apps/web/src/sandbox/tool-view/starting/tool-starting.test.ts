import { describe, expect, it } from "vitest";
import { stillStarting } from "./tool-starting";

describe("a tool's starting placeholder", () => {
  it("stays while the sandbox boots", () => {
    expect(stillStarting("booting", false)).toBe(true);
    expect(stillStarting("booting", true)).toBe(true);
  });

  it("goes once the tool has loaded", () => {
    expect(stillStarting("running", false)).toBe(false);
    expect(stillStarting("running", true)).toBe(false);
  });

  it("gives way to the failure screen", () => {
    for (const status of ["unresponsive", "navigated", "unavailable"] as const)
      expect(stillStarting(status, false)).toBe(false);
    expect(stillStarting("stopped", false)).toBe(false);
  });

  it("stays while the app moves the tool to its own copy of the sandbox", () => {
    expect(stillStarting("unavailable", true)).toBe(true);
    expect(stillStarting("unresponsive", true)).toBe(false);
  });
});
