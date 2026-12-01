import { useEffect } from "react";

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
}

export const MAX_ENTRIES = 50;
export const PROMPT_CHARS = 500;
/** A "running" entry older than this was cut off (the tab closed); show it as failed. */
export const STALE_MS = 15 * 60_000;
const EVENT = "practice-lab:build-history";

const key = (owner: string) => `practice-lab:build-history:${owner}`;

function read(owner: string): BuildEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key(owner)) ?? "[]") as BuildEntry[];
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
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { owner } }));
}

/** Newest first, capped, with cut-off runs marked failed (pure). */
export function normalize(entries: BuildEntry[], now: number): BuildEntry[] {
  return [...entries]
    .map((entry) => (entry.status === "running" && now - entry.startedAt > STALE_MS ? { ...entry, status: "failed" as const, finishedAt: entry.startedAt, error: entry.error ?? "Interrupted (the page was closed)." } : entry))
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, MAX_ENTRIES);
}

/** Apply a change to one entry (pure). */
export function update(entries: BuildEntry[], id: string, change: Partial<BuildEntry>): BuildEntry[] {
  return entries.map((entry) => (entry.id === id ? { ...entry, ...change } : entry));
}

export function listBuilds(owner: string, now = Date.now()): BuildEntry[] {
  return normalize(read(owner), now);
}

export function startBuild(owner: string, input: { mode: BuildEntry["mode"]; prompt?: string; model: string; baseToolId?: string }, now = Date.now()): BuildEntry {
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
  };
  write(owner, normalize([entry, ...read(owner)], now));
  return entry;
}

export function finishBuild(owner: string, id: string, result: { status: Exclude<BuildStatus, "running">; toolId?: string; title?: string; error?: string }, now = Date.now()) {
  const entries = update(read(owner), id, { status: result.status, finishedAt: now, toolId: result.toolId ?? null, title: result.title ?? null, error: result.error?.slice(0, 300) ?? null });
  write(owner, normalize(entries, now));
  if (workshopsOpen === 0) {
    const entry = entries.find((e) => e.id === id);
    if (entry) for (const listener of finishedListeners) listener(entry);
  }
}

export function removeBuild(owner: string, id: string) {
  write(owner, read(owner).filter((entry) => entry.id !== id));
}

export function clearFinished(owner: string) {
  write(owner, read(owner).filter((entry) => entry.status === "running"));
}

/** Call `listener` when this owner's history changes (in this tab). */
export function onBuildsChange(owner: string, listener: () => void) {
  const handler = (event: Event) => { if ((event as CustomEvent<{ owner: string }>).detail?.owner === owner) listener(); };
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

// ---------- builds that finish away from the Workshop ----------

let workshopsOpen = 0;
const finishedListeners = new Set<(entry: BuildEntry) => void>();

/** The Workshop calls this while it's on screen, so finished builds are announced only elsewhere. */
export function useWorkshopPresence() {
  useEffect(() => {
    workshopsOpen++;
    return () => { workshopsOpen--; };
  }, []);
}

/** Hear about builds that finished while no Workshop was open. */
export function onBackgroundFinish(listener: (entry: BuildEntry) => void) {
  finishedListeners.add(listener);
  return () => { finishedListeners.delete(listener); };
}
