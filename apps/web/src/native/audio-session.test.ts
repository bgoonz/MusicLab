import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({}) }));

const { nativeAudioSession } = await import("./audio-session");

const unimplemented = Object.assign(new Error("not here"), {
  code: "UNIMPLEMENTED",
});

describe("the iPhone app's audio session plugin (JS side)", () => {
  it("passes whether a microphone is open to the plugin", async () => {
    const setCapturing = vi.fn(async () => {});
    const session = nativeAudioSession({ setCapturing, describe: vi.fn() });
    await session.setCapturing(true);
    await session.setCapturing(false);
    expect(setCapturing.mock.calls).toEqual([
      [{ capturing: true }],
      [{ capturing: false }],
    ]);
  });

  it("does nothing where the plugin is missing (Android, an older build)", async () => {
    const session = nativeAudioSession({
      setCapturing: () => Promise.reject(unimplemented),
      describe: () => Promise.reject(unimplemented),
    });
    await expect(session.setCapturing(true)).resolves.toBeUndefined();
    expect(await session.describe()).toEqual({
      native: "no audio session plugin",
    });
  });

  it("reports other failures, so the details show them", async () => {
    const session = nativeAudioSession({
      setCapturing: () => Promise.reject(new Error("busy")),
      describe: () => Promise.reject(new Error("busy")),
    });
    await expect(session.setCapturing(true)).rejects.toThrow("busy");
    await expect(session.describe()).rejects.toThrow("busy");
  });

  it("returns the native description as it is", async () => {
    const details = { category: "PlayAndRecord", outputs: "Speaker" };
    const session = nativeAudioSession({
      setCapturing: vi.fn(),
      describe: async () => details,
    });
    expect(await session.describe()).toBe(details);
  });
});
