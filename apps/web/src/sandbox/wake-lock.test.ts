import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createScreenAwake } from "./wake-lock";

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
