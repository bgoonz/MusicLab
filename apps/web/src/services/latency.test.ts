import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("a value the browser won't keep still counts until the page closes", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw new DOMException("Full", "QuotaExceededError");
    },
  });
  const { loadLatency, onLatencyChange, saveLatency } =
    await import("./latency");
  const heard = vi.fn();
  onLatencyChange(heard);
  saveLatency({ latencyMs: 42, source: "measured" });
  expect(loadLatency()).toMatchObject({ latencyMs: 42, source: "measured" });
  expect(heard).toHaveBeenCalledTimes(1);
});
