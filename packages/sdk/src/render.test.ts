import { describe, expect, it, vi } from "vitest";

// Tone's context switching, as Tone 15's Offline does it: the offline context becomes the current
// one, and the live one is put back only after the callback returns (there is no try/finally).
const tone = vi.hoisted(() => {
  const live = { name: "live" };
  const state = { context: live as object };
  return { live, state };
});
vi.mock("tone", () => ({
  getContext: () => tone.state.context,
  setContext: (context: object) => {
    tone.state.context = context;
  },
  Offline: async (callback: (context: object) => unknown) => {
    const original = tone.state.context;
    const offline = { name: "offline" };
    tone.state.context = offline;
    await callback(offline);
    tone.state.context = original;
    return { get: () => undefined };
  },
}));
vi.mock("./sound", () => ({
  INSTRUMENTS: [],
  createSound: () => ({ load: async () => undefined }),
}));

const { createRender } = await import("./render");

const live = {
  isLoaded: () => false,
  load: async () => undefined,
} as never;

describe("lab.render.wav", () => {
  it("puts the live audio context back when the tool's callback throws", async () => {
    const render = createRender(live);
    await expect(
      render.wav({ seconds: 1 }, () => {
        throw new RangeError("unknown note H4");
      }),
    ).rejects.toThrow("unknown note H4");
    expect(tone.state.context).toBe(tone.live);
  });

  it("can render again after a failed render", async () => {
    const render = createRender(live);
    await expect(
      render.wav({ seconds: 1 }, async () => {
        throw new Error("no");
      }),
    ).rejects.toThrow("no");
    // Not "one render at a time": the failed render let go.
    await expect(render.wav({ seconds: 1 }, () => undefined)).rejects.toThrow(
      "couldn't render",
    );
    expect(tone.state.context).toBe(tone.live);
  });
});
