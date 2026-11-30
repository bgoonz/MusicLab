import type { OwnedRecord } from "./records";

/**
 * New tool build history: one entry per build, kept per owner on this device. The app-level
 * builds provider (app/builds.tsx) runs the builds; this file is the record and its pure rules.
 */

export type BuildStatus = "building" | "built" | "failed" | "canceled";

export interface BuildEntry extends OwnedRecord {
  createdAt: number;
  prompt: string;
  /** Lesson notes sent with the prompt, so a retry can send them again. */
  lesson?: string;
  status: BuildStatus;
  /** The saved tool, once built. */
  toolId?: string;
  title?: string;
  error?: string;
}

export const sortNewest = (a: BuildEntry, b: BuildEntry) => b.createdAt - a.createdAt;

/** Pure part of loading history: builds that were running when the page closed can't finish. */
export function settleInterrupted(entries: BuildEntry[], running: Set<string>): BuildEntry[] {
  return entries.map((entry) =>
    entry.status === "building" && !running.has(entry.id)
      ? { ...entry, status: "canceled" as const, error: "Stopped when the page was closed or reloaded." }
      : entry);
}

