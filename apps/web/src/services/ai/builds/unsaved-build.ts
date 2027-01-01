import { withRetry } from "@practice-lab/protocol";
import type { GenerateResult } from "@practice-lab/generator";
import type { GenerateRequest, MadeWith } from "@practice-lab/protocol";
import type { LessonLink } from "../../lessons/lesson-link";
import type {
  DeliveryPath,
  DeliveryStep,
} from "../../../workshop/build/delivery";

/**
 * E-2 (Bryan, 16 December 2026): a finished build whose save fails is kept, not thrown away; it was
 * paid for. The save is tried again a few times straight away (saveWithRetry). If it still fails, the
 * build waits on this device, and the Workshop page it was built on offers Save again, also after a
 * reload and after other builds, until it is saved or the musician discards it.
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
    madeWith?: MadeWith;
    source: string;
    path: DeliveryPath;
    step: DeliveryStep;
    startedOn?: string;
    /** The Worker's id for a hosted build. */
    runId?: string;
    /** The step of a lesson's plan a new tool is for. */
    lessonLink?: LessonLink;
  };
  /** The Workshop page that offers it. */
  page: string;
  keptAt: number;
}

/** Said when the build is kept after its save failed. */
export const UNSAVED_TEXT =
  "Your tool was built, but it couldn't be saved. It's kept on this device: press Save again.";

/** Said when this device's storage is full or blocked too: only the page has the build. */
export const UNKEPT_TEXT =
  "Your tool was built, but it couldn't be saved, and this device couldn't keep it. Press Save again before you leave this page.";

/** Said beside whatever else the page shows, while an earlier build still waits. */
export const STILL_UNSAVED_TEXT = (title: string) =>
  `“${title}” was built earlier and still isn't saved. Press Save again to keep it.`;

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

/** Every build kept for this account, oldest first; ones over a week old or unreadable are left out. */
function read(owner: string, now: number, store: Store | null): UnsavedBuild[] {
  try {
    const raw = store?.getItem(key(owner));
    if (!raw) return [];
    // Before 30 December 2026 only one was kept, not a list.
    const parsed = JSON.parse(raw) as UnsavedBuild | UnsavedBuild[];
    return [parsed]
      .flat()
      .filter(
        (build) =>
          build?.result?.tool &&
          typeof build.keptAt === "number" &&
          now - build.keptAt <= UNSAVED_KEEP_MS,
      );
  } catch {
    return [];
  }
}

function write(owner: string, builds: UnsavedBuild[], store: Store) {
  if (builds.length) store.setItem(key(owner), JSON.stringify(builds));
  else store.removeItem(key(owner));
}

/**
 * Keep the build on this device, beside any others that wait; false when the device refused it (then only
 * this page has it, and the ones kept before stay).
 */
export function keepUnsavedBuild(
  owner: string,
  build: UnsavedBuild,
  store: Store | null = storage(),
): boolean {
  if (!store) return false;
  try {
    const others = read(owner, build.keptAt, store).filter(
      (kept) => kept.run.historyId !== build.run.historyId,
    );
    write(owner, [...others, build], store);
    return true;
  } catch {
    return false;
  }
}

/** The builds kept for this account on `page`, oldest first (old and unreadable ones are dropped). */
export function loadUnsavedBuilds(
  owner: string,
  page: string,
  now = Date.now(),
  store: Store | null = storage(),
): UnsavedBuild[] {
  const builds = read(owner, now, store);
  if (!builds.length) clearUnsavedBuild(owner, null, store);
  return builds.filter((build) => build.page === page);
}

/** Forget one kept build (saved, or thrown away by the musician), or all of them with null. */
export function clearUnsavedBuild(
  owner: string,
  historyId: string | null,
  store: Store | null = storage(),
) {
  try {
    if (!store) return;
    write(
      owner,
      historyId === null
        ? []
        : read(owner, Date.now(), store).filter(
            (build) => build.run.historyId !== historyId,
          ),
      store,
    );
  } catch {
    /* nothing kept */
  }
}

/** The build of this run was saved another way after all: nothing is left to save again. */
export function clearUnsavedRun(
  owner: string,
  runId: string,
  store: Store | null = storage(),
) {
  for (const build of read(owner, Date.now(), store))
    if (build.run.runId === runId)
      clearUnsavedBuild(owner, build.run.historyId, store);
}

/** `save()`, tried again whatever went wrong (three tries, over about four seconds): the build was paid for. */
export function saveWithRetry<T>(
  save: () => Promise<T>,
  sleep?: (ms: number) => Promise<void>,
): Promise<T> {
  return withRetry("save", save, {
    temporary: () => true,
    ...(sleep ? { sleep } : {}),
  });
}
