/**
 * Which built-in template was created most recently. The dates come from git when the app is built
 * (`apps/web/template-added-plugin.ts`): the commit that added each `templates/*.html` file.
 */

/** `git log --diff-filter=A --pretty=format:%ct --name-status` → file name (no `.html`) → added at, in milliseconds. Newest add wins. */
export function parseTemplateAdded(log: string): Record<string, number> {
  const added: Record<string, number> = {};
  let seconds: number | null = null;
  for (const line of log.split("\n")) {
    if (/^\d+$/.test(line)) {
      seconds = Number(line);
      continue;
    }
    // Git lists the newest commit first, so the first time a file appears is the add that counts.
    const match = /^A\t(?:.*\/)?([^/\t]+)\.html$/.exec(line);
    const file = match?.[1];
    if (!file || seconds == null || added[file] != null) continue;
    added[file] = seconds * 1000;
  }
  return added;
}

/**
 * The template whose file was added latest. A file with no date is skipped. Two files added in the
 * same commit: the one later in the alphabet, so the pick stays stable.
 */
export function newestTemplate<T extends { file: string; tool: unknown }>(
  templates: readonly T[],
  addedAt: Readonly<Record<string, number>>,
): T | null {
  let best: T | null = null;
  let bestAt = Number.NEGATIVE_INFINITY;
  for (const template of templates) {
    if (template.tool == null) continue;
    const at = addedAt[template.file];
    if (typeof at !== "number" || !Number.isFinite(at)) continue;
    const laterName =
      best != null &&
      at === bestAt &&
      template.file.localeCompare(best.file) > 0;
    if (best == null || at > bestAt || laterName) {
      best = template;
      bestAt = at;
    }
  }
  return best;
}
