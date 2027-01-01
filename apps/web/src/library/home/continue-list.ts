import type { RecentTool } from "../../services/tools/recent";
import type { SessionRecord } from "../../services/practice/routines/routines";
import { practiceFile, templatePath } from "../practice-pages/practice-routes";

/**
 * The home page's Continue row (U4 of docs/plans/intuitive-app.md): the last few tools this person
 * practiced or opened, newest first, each one press from the tool. "Practiced" comes only from the
 * practice record (services/practice/practiced.ts); a tool that was only opened says "Opened" (interaction
 * standard, rule 4).
 */
export interface ContinueItem {
  /** `template:<file>`, `tool:<id>` or `community:<id>`, as the practice record names a tool. */
  key: string;
  /** The app address that opens it. */
  path: string;
  title: string;
  kind: "practiced" | "opened";
  /** When it was practiced (for "practiced") or last opened (for "opened"). */
  at: number;
  /** The later of the two, which orders the row. */
  latest: number;
}

export const CONTINUE_COUNT = 4;

/** The practice record's name for the tool at an app address, or null for an address that isn't a tool. */
export function toolKeyForPath(path: string): string | null {
  const [, first, second] = path.split(/[?#]/)[0]!.split("/");
  if (!second) return null;
  if (first === "t") return `tool:${second}`;
  if (first === "community") return `community:${second}`;
  if (first === "templates") return `template:${second}`;
  if (first === "practice") {
    const file = practiceFile(second);
    return file ? `template:${file}` : null;
  }
  return null;
}

/** Where a practice record's tool opens. */
export function pathForToolKey(key: string): string | null {
  const at = key.indexOf(":");
  const kind = key.slice(0, at);
  const id = key.slice(at + 1);
  if (!id) return null;
  if (kind === "template") return templatePath(id);
  if (kind === "tool") return `/t/${id}`;
  if (kind === "community") return `/community/${id}`;
  return null;
}

/**
 * Merges the tools opened on this device with the practice record (which follows an account to every
 * device), one entry per tool, newest first. `exists` drops tools that are gone (a deleted tool of yours).
 */
export function continueList(
  opened: readonly RecentTool[],
  sessions: readonly SessionRecord[],
  exists: (key: string) => boolean = () => true,
  count = CONTINUE_COUNT,
): ContinueItem[] {
  const byKey = new Map<
    string,
    { path: string; title: string; openedAt: number; practicedAt: number }
  >();
  for (const recent of opened) {
    const key = toolKeyForPath(recent.path);
    if (!key) continue;
    const known = byKey.get(key);
    if (!known)
      byKey.set(key, {
        path: recent.path,
        title: recent.title,
        openedAt: recent.at,
        practicedAt: 0,
      });
    else if (recent.at > known.openedAt) {
      known.openedAt = recent.at;
      known.path = recent.path;
      known.title = recent.title || known.title;
    }
  }
  for (const session of sessions) {
    const played = session.freePlay;
    if (!played?.tool) continue;
    const known = byKey.get(played.tool);
    if (known) {
      if (session.endedAt > known.practicedAt) {
        known.practicedAt = session.endedAt;
        if (!known.title) known.title = played.title;
      }
      continue;
    }
    const path = pathForToolKey(played.tool);
    if (path)
      byKey.set(played.tool, {
        path,
        title: played.title,
        openedAt: 0,
        practicedAt: session.endedAt,
      });
  }
  return [...byKey.entries()]
    .filter(([key, entry]) => entry.title && exists(key))
    .map(([key, entry]): ContinueItem => {
      const practiced = entry.practicedAt > 0;
      return {
        key,
        path: entry.path,
        title: entry.title,
        kind: practiced ? "practiced" : "opened",
        at: practiced ? entry.practicedAt : entry.openedAt,
        latest: Math.max(entry.openedAt, entry.practicedAt),
      };
    })
    .sort((a, b) => b.latest - a.latest)
    .slice(0, count);
}
