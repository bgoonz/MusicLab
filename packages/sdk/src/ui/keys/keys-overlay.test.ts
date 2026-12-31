import { afterEach, describe, expect, it, vi } from "vitest";
import { computerKeys } from "./computer-keys";
import { addKey, listKeys } from "./keys-overlay";

/** A page with nothing on it but a piano (computerKeys.refresh is stubbed to say so). */
const page = {
  querySelectorAll: () => [],
  documentElement: { hasAttribute: () => false },
} as unknown as Document;

describe("listKeys with a piano on screen", () => {
  afterEach(() => vi.restoreAllMocks());
  it("lists a piano letter the tool uses itself once, as the tool's", () => {
    vi.spyOn(computerKeys, "refresh").mockReturnValue({} as never);
    const keys = () => listKeys(page).flatMap((line) => line.keys);
    expect(keys()).toEqual([..."ASDFGHJKLWETYUOPZX", "?"]);
    const remove = [addKey("T", "Tap the tempo"), addKey(["z", "x"], "Zoom")];
    expect(keys().sort()).toEqual([..."ASDFGHJKLWETYUOPZX", "?"].sort());
    expect(listKeys(page)).toContainEqual({
      keys: ["T"],
      label: "Tap the tempo",
    });
    // Both octave keys are taken: no empty line is left for them.
    expect(listKeys(page).every((line) => line.keys.length > 0)).toBe(true);
    remove.forEach((off) => off());
  });
});
