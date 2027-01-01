import { beforeEach, describe, expect, it, vi } from "vitest";
import { readBuildChoices, saveBuildChoices } from "./build-choices";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
});

describe("the gear's choices", () => {
  it("start empty, are kept for each account, and leave nothing behind on the defaults", () => {
    expect(readBuildChoices("a")).toEqual({});
    saveBuildChoices("a", {
      planModel: "anthropic/claude-haiku-5.5",
      examples: "none",
    });
    expect(readBuildChoices("a")).toEqual({
      planModel: "anthropic/claude-haiku-5.5",
      examples: "none",
    });
    expect(readBuildChoices("b")).toEqual({});
    saveBuildChoices("a", { planModel: undefined, examples: undefined });
    expect(readBuildChoices("a")).toEqual({});
    expect(store.size).toBe(0);
  });

  it("drops a choice it doesn't know and keeps the rest", () => {
    store.set(
      "practice-lab:build-choices:a",
      JSON.stringify({
        planModel: "not a model",
        promptSize: "enormous",
        examples: "two",
        plan: "skip",
      }),
    );
    expect(readBuildChoices("a")).toEqual({ examples: "two", plan: "skip" });
    store.set("practice-lab:build-choices:a", "not json");
    expect(readBuildChoices("a")).toEqual({});
  });
});
