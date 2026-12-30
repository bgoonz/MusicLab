import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readPlanModel, savePlanModel } from "./plan-model";

describe("the chosen plan model", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is Auto until chosen, is kept per account, and goes back to Auto", () => {
    expect(readPlanModel("a")).toBeNull();
    savePlanModel("a", "anthropic/claude-haiku-5.5");
    expect(readPlanModel("a")).toBe("anthropic/claude-haiku-5.5");
    expect(readPlanModel("b")).toBeNull();
    savePlanModel("a", null);
    expect(readPlanModel("a")).toBeNull();
    expect(store.size).toBe(0);
  });

  it("reads a broken value, or storage that throws, as Auto", () => {
    store.set("practice-lab:plan-model:a", "not a model");
    expect(readPlanModel("a")).toBeNull();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readPlanModel("a")).toBeNull();
    expect(() => savePlanModel("a", "x/y")).not.toThrow();
  });
});
