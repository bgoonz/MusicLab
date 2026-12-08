/**
 * Keep the screen on while a tool plays or listens: a phone that dims mid-tuning or locks mid-loop
 * stops the practice (and iOS stops the audio). Uses the Screen Wake Lock API where the browser has
 * it, and does nothing where it doesn't. The browser drops the lock when the page is hidden, so it is
 * asked for again when the page comes back while still wanted.
 */
type Sentinel = {
  release(): Promise<void>;
  addEventListener(type: "release", listener: () => void): void;
};
type WakeLockApi = { request(type: "screen"): Promise<Sentinel> };

export function createScreenAwake(
  api: WakeLockApi | undefined = (
    navigator as Navigator & { wakeLock?: WakeLockApi }
  ).wakeLock,
) {
  let wanted = false;
  let held: Sentinel | null = null;
  let asking = false;

  const acquire = async () => {
    if (
      !api ||
      held ||
      asking ||
      !wanted ||
      document.visibilityState !== "visible"
    )
      return;
    asking = true;
    try {
      const sentinel = await api.request("screen");
      if (!wanted) {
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
      wanted = on;
      if (on) void acquire();
      else if (held) {
        const sentinel = held;
        held = null;
        void sentinel.release().catch(() => {});
      }
    },
    dispose() {
      this.set(false);
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
}
