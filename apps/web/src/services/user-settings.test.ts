import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { legacySettings, rememberTheme } from "./user-settings";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the theme kept for the next visit", () => {
  it("on Auto is only painted first, never read back as a choice of Light or Dark", () => {
    rememberTheme("light", "system");
    expect(kept.get("practice-lab:theme")).toBe("light"); // index.html paints it
    expect(legacySettings().theme).toBeUndefined();
  });

  it("is still a choice when it was chosen, and from before the choice was kept beside it", () => {
    rememberTheme("dark", "dark");
    expect(legacySettings().theme).toBe("dark");
    kept.delete("practice-lab:theme-mode");
    expect(legacySettings().theme).toBe("dark");
  });

  it("does without storage", () => {
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new DOMException("Access is denied", "SecurityError");
      },
    });
    expect(() => rememberTheme("dark", "dark")).not.toThrow();
  });
});
