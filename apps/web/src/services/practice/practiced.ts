import type { SessionRecord } from "./routines/routines";

/**
 * When each tool was last practiced, from the practice record (docs/features/app/practice-time.md): the end of
 * the latest free-play sitting of a minute or more, keyed as the sitting names the tool (`tool:<id>`,
 * `template:<file>` or `community:<id>`). Opening a tool is not in here; that is `lastOpened`
 * (services/tools/recent.ts), and a card says "Opened" for it, never "Practiced".
 */
export function lastPracticedByTool(
  sessions: readonly SessionRecord[],
): Map<string, number> {
  const latest = new Map<string, number>();
  for (const session of sessions) {
    const tool = session.freePlay?.tool;
    if (!tool) continue;
    if (session.endedAt > (latest.get(tool) ?? 0))
      latest.set(tool, session.endedAt);
  }
  return latest;
}

/**
 * What a card says about a tool's last use: "Practiced" only from the practice record, else "Opened"
 * from the list of tools opened, else nothing (interaction standard, rule 4: say what is true).
 */
export function lastUse(
  practicedAt: number | undefined,
  openedAt: number | undefined,
): { kind: "practiced" | "opened"; at: number } | null {
  if (practicedAt) return { kind: "practiced", at: practicedAt };
  if (openedAt) return { kind: "opened", at: openedAt };
  return null;
}
