import { describe, expect, it } from "vitest";
import type { ToolManifest } from "@practice-lab/protocol";
import { offersTuner } from "./tuner-offer";

const manifest = (
  id: string,
  permissions: ToolManifest["permissions"],
): Pick<{ manifest: ToolManifest }, "manifest"> => ({
  manifest: {
    id,
    version: 1,
    sdkVersion: "0",
    title: id,
    description: "A tool for testing the tuner link on instrument input.",
    category: "Technique",
    permissions,
  },
});

describe("offersTuner", () => {
  it("offers a tuner when the tool hears an acoustic instrument, and not where it would be noise", () => {
    expect(offersTuner(manifest("sing-back", ["microphone"]))).toBe(true);
    expect(offersTuner(manifest("note-reader", ["midi"]))).toBe(false);
    expect(offersTuner(manifest("wait-mode-play-along", ["midi"]))).toBe(false);
    expect(offersTuner(manifest("trade-fours", ["microphone"]))).toBe(false);
    expect(offersTuner(manifest("intonation-drone", []))).toBe(true);
    expect(offersTuner(manifest("looper", ["record"]))).toBe(true);
    expect(
      offersTuner(manifest("sight-reading-placement", ["microphone", "midi"])),
    ).toBe(true);
    expect(offersTuner(manifest("chromatic-tuner", ["microphone"]))).toBe(
      false,
    );
    expect(offersTuner(manifest("gap-click-ramp", ["microphone"]))).toBe(false);
    expect(offersTuner(manifest("transcribe-helper", ["media"]))).toBe(false);
  });
});
