import type { MadeWith } from "@practice-lab/protocol";
import { useEffect } from "react";
import type { LessonLink } from "../../lessons/lesson-link";

/**
 * Workshop build history (backlog: workshop history and background builds). Every AI build,
 * change and fix is recorded on this device, per account: what was asked, which model, how it
 * went, and the tool it saved. A build keeps running if the musician leaves the Workshop; when it
 * finishes while the Workshop isn't open, the app says so on whatever page they're on.
 *
 * Stored in localStorage (small: at most MAX_ENTRIES, prompts cut to PROMPT_CHARS). Removing an
 * entry never touches the tool it made.
 */

export type BuildStatus = "running" | "done" | "failed" | "cancelled";

export interface BuildEntry {
  id: string;
  mode: "create" | "refine" | "repair";
  /** What the musician asked for (cut short); empty for fixes. */
  prompt: string;
  model: string;
  status: BuildStatus;
  startedAt: number;
  finishedAt: number | null;
  /** The saved tool's id and title, once done. */
  toolId: string | null;
  title: string | null;
  error: string | null;
  /** For a change or fix: the tool it was made to, so a failed change can be tried again there. */
  baseToolId?: string | null;
  /** The Workshop page that offers it (a build whose save failed is kept for that page). */
  page?: string;
  /**
   * A Worker request's run id and how to save its result, so a build whose stream broke (iOS, Safari in
   * the background) can be collected when the Workshop opens again, even after a reload.
   */
  run?: RunInfo;
}

export interface RunInfo {
  id: string;
  label: string;
  attempt: number;
  basedOn?: string;
  review: boolean;
  /** The gear's choices it was sent with (ToolVersionRecord.madeWith). */
  madeWith?: MadeWith;
  /** How the request began (workshop/build/delivery.ts), for the delivered stage after a reconnect. */
  step?: "first_pass" | "auto_repair" | "manual_fix";
  /** Who has the result: the hosted service ("free", credits too) or this computer's server. */
  sentTo?: "free" | "server" | "browser";
  /** The Workshop page it was started on. */
  startedOn?: string;
  /** The step of a lesson's plan a new tool is for. */
  lessonLink?: LessonLink;
}

export const MAX_ENTRIES = 50;
export const PROMPT_CHARS = 500;
/** A "running" entry older than this was cut off (the tab closed); show it as failed. */
export const STALE_MS = 15 * 60_000;
/**
 * One with a run id is asked about for as long as the Worker keeps its result (RUN_RESULT_KEEP_MS): the
 * Worker's answer says whether it finished, and it may have been counted or charged.
 */
export const COLLECT_MS = 24 * 60 * 60_000;

const key = (owner: string) => `practice-lab:build-history:${owner}`;

function read(owner: string): BuildEntry[] {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(key(owner)) ?? "[]",
    ) as BuildEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(owner: string, entries: BuildEntry[]) {
  try {
    localStorage.setItem(key(owner), JSON.stringify(entries));
  } catch {
    // Storage full or blocked: history is a convenience, so building carries on without it.
  }
}

/** Newest first, capped, with cut-off runs marked failed (pure). */
export function normalize(entries: BuildEntry[], now: number): BuildEntry[] {
  return [...entries]
    .map((entry) =>
      entry.status === "running" &&
      now - entry.startedAt > (entry.run ? COLLECT_MS : STALE_MS)
        ? {
            ...entry,
            status: "failed" as const,
            finishedAt: entry.startedAt,
            error: entry.error ?? "Interrupted (the page was closed).",
          }
        : entry,
    )
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, MAX_ENTRIES);
}

/** Apply a change to one entry (pure). */
export function update(
  entries: BuildEntry[],
  id: string,
  change: Partial<BuildEntry>,
): BuildEntry[] {
  return entries.map((entry) =>
    entry.id === id ? { ...entry, ...change } : entry,
  );
}

export function startBuild(
  owner: string,
  input: {
    mode: BuildEntry["mode"];
    prompt?: string;
    model: string;
    baseToolId?: string;
    run?: RunInfo;
  },
  now = Date.now(),
): BuildEntry {
  const entry: BuildEntry = {
    id: `build-${crypto.randomUUID().slice(0, 10)}`,
    mode: input.mode,
    prompt: (input.prompt ?? "").slice(0, PROMPT_CHARS),
    model: input.model,
    status: "running",
    startedAt: now,
    finishedAt: null,
    toolId: null,
    title: null,
    error: null,
    baseToolId: input.baseToolId ?? null,
    ...(input.run ? { run: input.run } : {}),
  };
  write(owner, normalize([entry, ...read(owner)], now));
  return entry;
}

/**
 * Run ids this page is still waiting on itself (a build keeps going when you leave the Workshop), so
 * a Workshop opened meanwhile doesn't collect, and save, the same result a second time.
 */
export const liveRuns = new Set<string>();

const RUN_LOCK = "practice-lab:run:";

/**
 * While this page waits on `runId`, hold a Web Lock named after it, so another tab of this browser
 * (which shares the "running" entry in localStorage, but not `liveRuns`) leaves it alone (bug hunt O).
 * The browser lets go of the lock when the tab closes or reloads, so a reload can still collect.
 * Returns the release. Without Web Locks it only marks `liveRuns`, as before.
 */
export function holdRun(runId: string): () => void {
  liveRuns.add(runId);
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  try {
    void navigator.locks
      ?.request(`${RUN_LOCK}${runId}`, () => held)
      .catch(() => {});
  } catch {
    // No Web Locks here.
  }
  return () => {
    liveRuns.delete(runId);
    release();
  };
}

/** Run ids a page of this browser is waiting on (this one's too). Empty where Web Locks aren't there. */
export async function heldRuns(): Promise<Set<string>> {
  try {
    const state = await navigator.locks?.query();
    return new Set(
      (state?.held ?? [])
        .map((lock) => lock.name ?? "")
        .filter((name) => name.startsWith(RUN_LOCK))
        .map((name) => name.slice(RUN_LOCK.length)),
    );
  } catch {
    return new Set();
  }
}

/**
 * Builds still marked running that the Worker may have finished (they have a run id), newest first.
 * `elsewhere`: runs another tab is waiting on (`heldRuns`), left to it.
 */
export function collectableBuilds(
  owner: string,
  now = Date.now(),
  elsewhere: ReadonlySet<string> = new Set(),
): BuildEntry[] {
  return normalize(read(owner), now).filter(
    (entry) =>
      entry.status === "running" &&
      entry.run &&
      !liveRuns.has(entry.run.id) &&
      !elsewhere.has(entry.run.id),
  );
}

/** Whether a build is under way, also one that a Workshop left behind on this page still waits for. */
export const buildUnderWay = (owner: string, now = Date.now()) =>
  normalize(read(owner), now).some(
    (entry) => entry.status === "running" && entry.run,
  );

/** The Worker never has this one after all (the musician's own key makes it): nothing to collect there. */
export function forgetBuildRun(owner: string, id: string) {
  write(owner, update(read(owner), id, { run: undefined }));
}

/** One that was cancelled here but may still have finished at the Worker: running again, so it is collected. */
export function reopenBuild(owner: string, id: string): BuildEntry | null {
  const entries = update(read(owner), id, {
    status: "running",
    finishedAt: null,
    error: null,
  });
  write(owner, entries);
  return entries.find((entry) => entry.id === id) ?? null;
}

export function finishBuild(
  owner: string,
  id: string,
  result: {
    status: Exclude<BuildStatus, "running">;
    toolId?: string;
    title?: string;
    error?: string;
    page?: string;
    /** The Workshop it was asked for in has been left: say so, also while another one is open. */
    away?: boolean;
  },
  now = Date.now(),
) {
  const entries = update(read(owner), id, {
    status: result.status,
    finishedAt: now,
    toolId: result.toolId ?? null,
    title: result.title ?? null,
    error: result.error?.slice(0, 300) ?? null,
    ...(result.page ? { page: result.page } : {}),
  });
  write(owner, normalize(entries, now));
  if (workshopsOpen === 0 || result.away) {
    const entry = entries.find((e) => e.id === id);
    if (entry) for (const listener of finishedListeners) listener(entry);
  }
}

/** This device's entry for a run, if it was started here. */
export const entryOfRun = (owner: string, runId: string) =>
  read(owner).find((entry) => entry.run?.id === runId) ?? null;

/**
 * Record a build that ended with its page closed (workshop/build/collect-builds.ts), whichever device it was
 * started on, and say so on this page. `quiet`: it was known already.
 */
export function recordCollected(
  owner: string,
  build: Pick<BuildEntry, "mode" | "prompt" | "startedAt"> & { runId: string },
  result: Pick<BuildEntry, "status"> &
    Partial<Pick<BuildEntry, "toolId" | "title" | "error" | "page">>,
  { quiet = false, now = Date.now() } = {},
) {
  const { runId, ...about } = build;
  const entry: BuildEntry = {
    ...(entryOfRun(owner, runId) ?? {
      ...about,
      prompt: about.prompt.slice(0, PROMPT_CHARS),
      id: `build-${runId.slice(0, 10)}`,
      model: "",
    }),
    finishedAt: now,
    toolId: null,
    title: null,
    ...result,
    error: result.error?.slice(0, 300) ?? null,
  };
  const others = read(owner).filter((e) => e.id !== entry.id);
  write(owner, normalize([entry, ...others], now));
  if (!quiet) for (const listener of finishedListeners) listener(entry);
}

// ---------- builds that finish away from the Workshop ----------

let workshopsOpen = 0;
const finishedListeners = new Set<(entry: BuildEntry) => void>();

/** The Workshop calls this while it's on screen, so finished builds are announced only elsewhere. */
export function useWorkshopPresence() {
  useEffect(() => {
    workshopsOpen++;
    return () => {
      workshopsOpen--;
      if (workshopsOpen === 0) pickedFor = null;
    };
  }, []);
}

/** Whose builds the open Workshop has looked through for the one it collects itself. */
let pickedFor: string | null = null;

/** The Workshop has taken the newest build left running, if any: the others are saved like on any page. */
export function workshopPicked(owner: string) {
  pickedFor = owner;
}

/** An open Workshop is about to take the newest build this device left running. */
export const workshopWillPick = (owner: string) =>
  workshopsOpen > 0 && pickedFor !== owner;

/** Hear about builds that finished while no Workshop was open. */
export function onBackgroundFinish(listener: (entry: BuildEntry) => void) {
  finishedListeners.add(listener);
  return () => {
    finishedListeners.delete(listener);
  };
}
