/**
 * Keep the screen on while a tool plays or listens: a phone that dims mid-tuning or locks mid-loop
 * stops the practice (and iOS stops the audio).
 *
 * - The website uses the Screen Wake Lock API where the browser has it, and does nothing where it
 *   doesn't. The browser drops the lock when the page is hidden, so it is asked for again when the page
 *   comes back while still wanted.
 * - The iPhone app keeps the screen on natively instead (native/screen-awake.ts, ScreenAwakePlugin.swift),
 *   because the web API only works in a web view from iOS 18.4 and the app supports iOS 16
 *   (docs/plans/phone-apps/professional-phone-app.md, M2). The app's shell installs it with setNativeScreenAwake.
 *   Every holder on the page shares that one switch: it is on while any holder wants it and the page is
 *   visible, and off otherwise.
 */
type Sentinel = {
  release(): Promise<void>;
  addEventListener(type: "release", listener: () => void): void;
};
type WakeLockApi = { request(type: "screen"): Promise<Sentinel> };

/** The app's own switch for the screen (native/screen-awake.ts). */
export interface NativeScreenAwake {
  set(on: boolean): Promise<void> | void;
}

interface Holder {
  wanted: boolean;
  /** Let go of a web lock this holder has (the native switch took over). */
  releaseWeb(): void;
}

/** Every holder alive on this page. */
const holders = new Set<Holder>();
let native: NativeScreenAwake | null = null;
/** What the native switch was last told; null when unknown (nothing sent yet, or the last call failed). */
let nativeOn: boolean | null = null;

function syncNative() {
  const hook = native;
  if (!hook) return;
  const on =
    document.visibilityState === "visible" &&
    [...holders].some((holder) => holder.wanted);
  if (on === nativeOn) return;
  nativeOn = on;
  void Promise.resolve()
    .then(() => hook.set(on))
    .catch(() => {
      // The screen just follows its own timer. Unknown again, so the next change asks again.
      if (native === hook && nativeOn === on) nativeOn = null;
    });
}

/**
 * The app's shell (native/shell.ts) hands over the native switch; the website never calls this. From then
 * on no holder asks the browser for a lock. Sends the switch's state straight away, so a page that starts
 * fresh (after the web view crashed and reloaded, say) lets go of what the page before it held. Returns a
 * function that takes the switch back (for tests).
 */
export function setNativeScreenAwake(hook: NativeScreenAwake): () => void {
  native = hook;
  nativeOn = null;
  for (const holder of holders) holder.releaseWeb();
  document.addEventListener("visibilitychange", syncNative);
  syncNative();
  return () => {
    document.removeEventListener("visibilitychange", syncNative);
    if (native === hook) {
      native = null;
      nativeOn = null;
    }
  };
}

export function createScreenAwake(
  api: WakeLockApi | undefined = (
    navigator as Navigator & { wakeLock?: WakeLockApi }
  ).wakeLock,
) {
  let held: Sentinel | null = null;
  let asking = false;
  const releaseWeb = () => {
    if (!held) return;
    const sentinel = held;
    held = null;
    void sentinel.release().catch(() => {});
  };
  const holder: Holder = { wanted: false, releaseWeb };
  holders.add(holder);

  const acquire = async () => {
    if (
      native ||
      !api ||
      held ||
      asking ||
      !holder.wanted ||
      document.visibilityState !== "visible"
    )
      return;
    asking = true;
    try {
      const sentinel = await api.request("screen");
      if (!holder.wanted || native) {
        void sentinel.release().catch(() => {});
        return;
      }
      held = sentinel;
      sentinel.addEventListener("release", () => {
        if (held === sentinel) held = null;
      });
    } catch {
      // Refused (low battery, a policy, no user gesture yet): the screen just follows its own timer.
    } finally {
      asking = false;
    }
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") void acquire();
  };
  document.addEventListener("visibilitychange", onVisible);

  return {
    set(on: boolean) {
      holder.wanted = on;
      if (native) {
        releaseWeb();
        syncNative();
      } else if (on) void acquire();
      else releaseWeb();
    },
    dispose() {
      this.set(false);
      holders.delete(holder);
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
}
