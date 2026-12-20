import { describe, expect, it } from "vitest";
import { appendSpoken } from "./speech";

describe("appendSpoken", () => {
  it("fills an empty box", () => {
    expect(appendSpoken("", " a metronome ")).toBe("a metronome");
    expect(appendSpoken("  ", "a metronome")).toBe("a metronome");
  });
  it("adds one space after typed text", () => {
    expect(appendSpoken("Build", "a metronome")).toBe("Build a metronome");
    expect(appendSpoken("Build\n", "a metronome")).toBe("Build\na metronome");
  });
  it("leaves the box alone when nothing was heard", () => {
    expect(appendSpoken("Build", "  ")).toBe("Build");
  });
});
