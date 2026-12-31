const DEVICE_KEY = "practice-lab.stems-device";
const DEVICE = /^[\w-]{16,64}$/;
let pageDevice: string | null = null;

function localStore(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * This browser's random id, sent only signed out: the Worker counts free songs and tool builds by it and by the
 * network, so clearing it doesn't start the count again. Kept for the page when storage is blocked.
 */
export function stemsDevice(
  storage: Pick<Storage, "getItem" | "setItem"> | null = localStore(),
): string {
  try {
    const kept = storage?.getItem(DEVICE_KEY);
    if (kept && DEVICE.test(kept)) return kept;
    if (!storage) throw new Error("no storage");
    const made = crypto.randomUUID();
    storage.setItem(DEVICE_KEY, made);
    return made;
  } catch {
    return (pageDevice ??= crypto.randomUUID());
  }
}
