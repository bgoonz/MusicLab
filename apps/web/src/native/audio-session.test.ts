import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({}) }));

const {
  interruptionEvent,
  listenForPhoneSound,
  nativeAudioSession,
  routeEvent,
} = await import("./audio-session");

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

describe("what the phone does to the sound, for the page (M7)", () => {
  it("reads the plugin's interruption events", () => {
    expect(interruptionEvent({ type: "began", wasSuspended: false })).toEqual({
      kind: "interruption",
      began: true,
      suspended: false,
    });
    expect(interruptionEvent({ type: "ended" })).toEqual({
      kind: "interruption",
      began: false,
      suspended: false,
    });
  });

  it("marks the late notice of a trip to the background, by either key", () => {
    expect(interruptionEvent({ type: "began", wasSuspended: true })).toEqual(
      expect.objectContaining({ suspended: true }),
    );
    expect(interruptionEvent({ type: "began", reason: 1 })).toEqual(
      expect.objectContaining({ suspended: true }),
    );
    // A muted built-in microphone (2) is a real interruption.
    expect(interruptionEvent({ type: "began", reason: 2 })).toEqual(
      expect.objectContaining({ suspended: false }),
    );
  });

  it("reads a route gone, and how long ago the session changed (after 1.0.2 (42))", () => {
    expect(
      interruptionEvent({ type: "began", reason: 4, sinceChangeMs: 350 }),
    ).toEqual({
      kind: "interruption",
      began: true,
      suspended: false,
      routeGone: true,
      sinceChangeMs: 350,
    });
    expect(
      interruptionEvent({ type: "began", reason: 0, sinceChangeMs: "x" }),
    ).toEqual({ kind: "interruption", began: true, suspended: false });
  });

  it("drops what makes no sense", () => {
    expect(interruptionEvent({ type: "paused" })).toBeNull();
    expect(interruptionEvent(null)).toBeNull();
    expect(routeEvent({ reason: "override" })).toBeNull();
    expect(routeEvent(undefined)).toBeNull();
  });

  it("reads headphones going away and coming", () => {
    expect(routeEvent({ reason: "oldDeviceUnavailable" })).toEqual({
      kind: "route",
      lost: true,
    });
    expect(routeEvent({ reason: "newDeviceAvailable" })).toEqual({
      kind: "route",
      lost: false,
    });
  });

  it("passes the plugin's events on, and survives a build without them", async () => {
    const handlers = new Map<string, (data: Record<string, unknown>) => void>();
    const reported: unknown[] = [];
    listenForPhoneSound((event) => reported.push(event), {
      addListener: ((
        name: string,
        handler: (data: Record<string, unknown>) => void,
      ) => {
        handlers.set(name, handler);
        return Promise.resolve({ remove: async () => {} });
      }) as never,
    });
    handlers.get("interruption")!({ type: "began" });
    handlers.get("routeChange")!({ reason: "categoryChange" });
    handlers.get("routeChange")!({ reason: "oldDeviceUnavailable" });
    expect(reported).toEqual([
      { kind: "interruption", began: true, suspended: false },
      { kind: "route", lost: true },
    ]);
    // An app build whose plugin has no events: nothing thrown.
    expect(() =>
      listenForPhoneSound(() => {}, {
        addListener: (() => Promise.reject(unimplemented)) as never,
      }),
    ).not.toThrow();
  });
});
