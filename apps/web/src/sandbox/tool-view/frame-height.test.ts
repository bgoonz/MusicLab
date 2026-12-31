import { describe, expect, it } from "vitest";
import { rememberHeight, rememberedHeight } from "./frame-height";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("frame heights", () => {
  it("gives back a tool's last height at about the same width only", () => {
    const storage = memoryStorage();
    expect(rememberedHeight("metronome", 900, storage)).toBeNull();
    rememberHeight("metronome", 900, 640, storage);
    expect(rememberedHeight("metronome", 900, storage)).toBe(640);
    expect(rememberedHeight("metronome", 915, storage)).toBe(640);
    // A phone, or the tuner dialog: another layout.
    expect(rememberedHeight("metronome", 358, storage)).toBeNull();
    expect(rememberedHeight("tuner", 900, storage)).toBeNull();
    rememberHeight("metronome", 358, 1100, storage);
    expect(rememberedHeight("metronome", 358, storage)).toBe(1100);
  });

  it("keeps the 60 most recent tools and survives bad or blocked storage", () => {
    const storage = memoryStorage();
    for (let i = 0; i < 70; i++)
      rememberHeight(`tool-${i}`, 800, 500 + i, storage);
    expect(rememberedHeight("tool-0", 800, storage)).toBeNull();
    expect(rememberedHeight("tool-69", 800, storage)).toBe(569);
    storage.setItem("practice-lab:frame-heights", "{not json");
    expect(rememberedHeight("tool-69", 800, storage)).toBeNull();
    const blocked = memoryStorage();
    blocked.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(() => rememberHeight("x", 800, 600, blocked)).not.toThrow();
    expect(rememberedHeight("x", 800, blocked)).toBeNull();
  });
});
