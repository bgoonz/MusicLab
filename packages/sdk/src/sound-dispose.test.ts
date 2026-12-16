import { describe, expect, it, vi } from "vitest";
import { disposeLive } from "./sound";

// The audible side, in a real browser: tests/e2e/sandbox.spec.ts, "keeps sounds that end early".
describe("disposeLive", () => {
  it("frees a finished node when playing live", () => {
    const node = { context: { isOffline: false }, dispose: vi.fn() };
    disposeLive(node);
    expect(node.dispose).toHaveBeenCalledOnce();
  });

  it("keeps it in an offline render, whose audio isn't made yet", () => {
    const node = { context: { isOffline: true }, dispose: vi.fn() };
    disposeLive(node);
    expect(node.dispose).not.toHaveBeenCalled();
  });
});
