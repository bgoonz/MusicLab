import { describe, expect, it, vi } from "vitest";

// Tone's context switching, as Tone 15's Offline does it: the offline context becomes the current
// one, and the live one is put back only after the callback returns (there is no try/finally).
const tone = vi.hoisted(() => {
  const live = { name: "live", transport: { bpm: { value: 70 } } };
  const state = { context: live as object };
  return { live, state };
});
vi.mock("tone", () => ({
  getContext: () => tone.state.context,
  // Tone's getTransport() is the current context's.
  getTransport: () =>
    (tone.state.context as { transport?: object }).transport ??
    tone.live.transport,
  setContext: (context: object) => {
    tone.state.context = context;
  },
  Offline: async (callback: (context: object) => unknown) => {
    const original = tone.state.context;
    const offline = { name: "offline", transport: { bpm: { value: 120 } } };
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

  it("works out note lengths at its own tempo, leaving the live clock's alone", async () => {
    let bpm = 0;
    await createRender(live)
      .wav({ seconds: 1, bpm: 92 }, async () => {
        const Tone = await import("tone");
        bpm = Tone.getTransport().bpm.value;
      })
      .catch(() => undefined);
    expect(bpm).toBe(92);
    expect(tone.live.transport.bpm.value).toBe(70);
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
