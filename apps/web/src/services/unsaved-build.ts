import type { GenerateResult } from "@practice-lab/generator";
import type { GenerateRequest } from "@practice-lab/protocol";
import type { DeliveryPath, DeliveryStep } from "../workshop/delivery";

/**
 * E-2 (Bryan, 16 December 2026): a finished build whose save fails is kept, not thrown away; it was
 * paid for. The save is tried again a few times straight away (saveWithRetry). If it still fails, the
 * build waits on this device, one per account, and the Workshop page it was built on offers Save again,
 * also after a reload, until it is saved or the musician discards it.
 */
export interface UnsavedBuild {
  /** The finished build as the Worker or the model sent it. */
  result: GenerateResult;
  /** How it was run, for saving and reporting it the same way (pictures left out: they can be large). */
  run: {
    mode: GenerateRequest["mode"];
    label: string;
    attempt: number;
    basedOn?: string;
    review: boolean;
    historyId: string;
    prompt?: string;
    source: string;
    path: DeliveryPath;
    step: DeliveryStep;
    startedOn?: string;
  };
  /** The Workshop page that offers it. */
  page: string;
  keptAt: number;
}

/** Said when the build is kept after its save failed. */
export const UNSAVED_TEXT =
  "Your tool was built, but it couldn't be saved. It's kept on this device: press Save again.";

/** A kept build is offered for a week; after that it's dropped. */
export const UNSAVED_KEEP_MS = 7 * 24 * 60 * 60_000;

const key = (owner: string) => `practice-lab:unsaved-build:${owner}`;

/** Storage that's localStorage in the app (a map in tests). */
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const storage = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/** Keep the build on this device; false when the device refused it (then only this page has it). */
export function keepUnsavedBuild(
  owner: string,
  build: UnsavedBuild,
  store: Store | null = storage(),
): boolean {
  try {
    store?.setItem(key(owner), JSON.stringify(build));
    return Boolean(store);
  } catch {
    return false;
  }
}

/** The build kept for this account on `page`, if any (an old or unreadable one is dropped). */
export function loadUnsavedBuild(
  owner: string,
  page: string,
  now = Date.now(),
  store: Store | null = storage(),
): UnsavedBuild | null {
  let raw: string | null | undefined = null;
  let build: UnsavedBuild | null = null;
  try {
    raw = store?.getItem(key(owner));
    build = raw ? (JSON.parse(raw) as UnsavedBuild) : null;
  } catch {
    build = null;
  }
  if (!build?.result?.tool || typeof build.keptAt !== "number") {
    if (raw) clearUnsavedBuild(owner, store);
    return null;
  }
  if (now - build.keptAt > UNSAVED_KEEP_MS) {
    clearUnsavedBuild(owner, store);
    return null;
  }
  return build.page === page ? build : null;
}

export function clearUnsavedBuild(
  owner: string,
  store: Store | null = storage(),
) {
  try {
    store?.removeItem(key(owner));
  } catch {
    /* nothing kept */
  }
}

/** Waits between tries of a save: three tries in all, over about four seconds. */
export const SAVE_RETRY_WAITS_MS = [1_000, 3_000] as const;

/** `save()`, tried again after each wait in `waits` while it fails; the last failure is thrown. */
export async function saveWithRetry<T>(
  save: () => Promise<T>,
  waits: readonly number[] = SAVE_RETRY_WAITS_MS,
  sleep: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await save();
    } catch (error) {
      if (i >= waits.length) throw error;
      await sleep(waits[i]!);
    }
  }
}
