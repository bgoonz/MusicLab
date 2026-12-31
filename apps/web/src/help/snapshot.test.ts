import { describe, expect, it } from "vitest";
import type { ToolManifest } from "@practice-lab/protocol";
import { capLines, describeTool, line, redact } from "./snapshot";

describe("redact", () => {
  it("masks keys, email addresses and card-like numbers", () => {
    expect(redact("key sk-or-v1-abcdef123456 here")).toBe("key [key] here");
    expect(redact("write to ann.lee+music@example.co.uk")).toBe(
      "write to [email]",
    );
    expect(redact("card 4242 4242 4242 4242 ok")).toBe("card [number] ok");
    expect(redact("120 BPM for 4 bars")).toBe("120 BPM for 4 bars");
  });
});

describe("line", () => {
  it("collapses spaces and cuts long text", () => {
    expect(line("  a \n\n b  ")).toBe("a b");
    expect(line("x".repeat(500))).toHaveLength(300);
  });
});

describe("capLines", () => {
  it("stops at the limit and says so", () => {
    const text = capLines(["aaaa", "bbbb", "cccc"], 10);
    expect(text).toBe("aaaa\nbbbb\n…(the rest of the page is left out)");
  });
});

describe("describeTool", () => {
  const manifest = {
    id: "gap",
    version: 1,
    sdkVersion: "0",
    title: "Gap Click Ramp",
    category: "Timing",
    description: "Drops out.",
    instructions: "Press play.",
    permissions: ["microphone"],
    settings: [
      { key: "bpm", label: "Tempo", type: "number", default: 80, unit: "BPM" },
      {
        key: "sound",
        label: "Click sound",
        type: "select",
        default: "beep",
        options: ["beep", { value: "wood", label: "Wood block" }],
      },
    ],
  } as unknown as ToolManifest;

  it("gives the tool, its settings with presets, and what went wrong", () => {
    const lines = describeTool({
      manifest,
      presets: { bpm: 100 },
      listening: ["microphone"],
      failure: null,
      errors: ["Oops sk-or-v1-secret123456"],
    });
    const text = lines.join("\n");
    expect(text).toContain('"Gap Click Ramp" (Timing)');
    expect(text).toContain("How to use it (from the tool): Press play.");
    expect(text).toContain("It uses: microphone.");
    expect(text).toContain("Tempo: starts at 100 BPM (set when it was opened)");
    expect(text).toContain("Click sound: starts at beep (options: beep, Wood block)");
    expect(text).toContain("Listening now: microphone.");
    expect(text).toContain("Oops [key]");
  });
});
