import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createScreenAwake, setNativeScreenAwake } from "./wake-lock";

/** A page that can be hidden and shown, and a wake-lock API that hands out releasable locks. */
function setup() {
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as "visible" | "hidden",
  });
  vi.stubGlobal("document", page);
  const locks: { released: boolean; release(): Promise<void>; drop(): void }[] =
    [];
  const api = {
    request: vi.fn(async () => {
      const target = new EventTarget();
      const lock = {
        released: false,
        release: async () => {
          lock.released = true;
          target.dispatchEvent(new Event("release"));
        },
        drop: () => {
          lock.released = true;
          target.dispatchEvent(new Event("release"));
        },
        addEventListener: (type: "release", listener: () => void) =>
          target.addEventListener(type, listener),
      };
      locks.push(lock);
      return lock;
    }),
  };
  const show = (state: "visible" | "hidden") => {
    page.visibilityState = state;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  return { api, locks, show };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("keeping the screen awake", () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it("holds the screen while wanted, lets it go after, and asks again when the page comes back", async () => {
    const { api, locks, show } = setup();
    const awake = createScreenAwake(api);
    awake.set(true);
    await settle();
    expect(api.request).toHaveBeenCalledTimes(1);
    // Hidden: the browser drops the lock; shown again while still playing: asked for again.
    locks[0]!.drop();
    show("hidden");
    show("visible");
    await settle();
    expect(api.request).toHaveBeenCalledTimes(2);
    awake.set(false);
    await settle();
    expect(locks[1]!.released).toBe(true);
    // Not wanted: coming back to the page asks for nothing.
    show("visible");
    await settle();
    expect(api.request).toHaveBeenCalledTimes(2);
    awake.dispose();
  });

  it("does nothing where the browser has no wake lock, and survives a refusal", async () => {
    setup();
    const none = createScreenAwake(undefined);
    expect(() => none.set(true)).not.toThrow();
    const refused = createScreenAwake({
      request: () => Promise.reject(new Error("NotAllowedError")),
    } as never);
    refused.set(true);
    await settle();
    none.dispose();
    refused.dispose();
  });
});

/** The app's native switch (native/screen-awake.ts), recording what it was told. */
function nativeSwitch() {
  const calls: boolean[] = [];
  const hook = {
    set: vi.fn(async (on: boolean) => {
      calls.push(on);
    }),
  };
  return { calls, hook };
}

describe("keeping the screen awake in the iPhone app", () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it("lets go of what a page before this one held as soon as the shell starts", async () => {
    setup();
    const { calls, hook } = nativeSwitch();
    const takeBack = setNativeScreenAwake(hook);
    await settle();
    expect(calls).toEqual([false]);
    takeBack();
  });

  it("is on while anything on the page wants it and the page is visible, and never asks the browser", async () => {
    const { api, show } = setup();
    const { calls, hook } = nativeSwitch();
    const takeBack = setNativeScreenAwake(hook);
    const tool = createScreenAwake(api);
    const room = createScreenAwake(api);
    tool.set(true);
    room.set(true);
    await settle();
    expect(calls).toEqual([false, true]);
    // One stops; the other still sounds, so the screen stays on.
    tool.set(false);
    await settle();
    expect(calls).toEqual([false, true]);
    // Hidden (the app went to the background): off. Shown again while still wanted: on.
    show("hidden");
    show("visible");
    await settle();
    expect(calls).toEqual([false, true, false, true]);
    // The last one leaves the page.
    room.dispose();
    await settle();
    expect(calls).toEqual([false, true, false, true, false]);
    // Coming back with nothing sounding asks for nothing.
    show("hidden");
    show("visible");
    await settle();
    expect(calls).toEqual([false, true, false, true, false]);
    expect(api.request).not.toHaveBeenCalled();
    tool.dispose();
    takeBack();
  });

  it("takes over from a browser lock a tool already holds", async () => {
    const { api, locks } = setup();
    const tool = createScreenAwake(api);
    tool.set(true);
    await settle();
    expect(api.request).toHaveBeenCalledTimes(1);
    const { calls, hook } = nativeSwitch();
    const takeBack = setNativeScreenAwake(hook);
    await settle();
    expect(locks[0]!.released).toBe(true);
    expect(calls).toEqual([true]);
    tool.dispose();
    await settle();
    expect(calls).toEqual([true, false]);
    takeBack();
  });

  it("survives the switch failing, and asks again on the next change", async () => {
    setup();
    const calls: boolean[] = [];
    const hook = {
      set: vi.fn(async (on: boolean) => {
        calls.push(on);
        if (calls.length === 2) throw new Error("bridge gone");
      }),
    };
    const takeBack = setNativeScreenAwake(hook);
    const tool = createScreenAwake(undefined);
    const looper = createScreenAwake(undefined);
    tool.set(true);
    await settle();
    expect(calls).toEqual([false, true]);
    // The "on" failed, so a second tool wanting the screen asks again.
    looper.set(true);
    await settle();
    expect(calls).toEqual([false, true, true]);
    tool.dispose();
    looper.dispose();
    await settle();
    expect(calls).toEqual([false, true, true, false]);
    takeBack();
  });
});
