import { describe, expect, it, vi } from "vitest";

vi.mock("tone", () => ({ Sampler: class {} }));
const { INSTRUMENTS, RETIRED_INSTRUMENTS, SYNTH_INSTRUMENTS } =
  await import("./sound");

describe("retired instruments", () => {
  it("are out of the pickers", () => {
    expect(INSTRUMENTS).not.toContain("pad");
    expect(SYNTH_INSTRUMENTS).not.toContain("pad");
  });

  it("each play an instrument that is still offered", () => {
    expect(RETIRED_INSTRUMENTS.pad).toBe("strings");
    for (const instead of Object.values(RETIRED_INSTRUMENTS))
      expect(INSTRUMENTS).toContain(instead);
  });
});
