export interface ShelfTool {
  id: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Most recently edited or created first: /tools and the library's preview of your tools. A new
 * version, Keep change or picking another version counts as an edit; a card picture or opening the
 * tool doesn't (updatedAt in services/tools/tools.ts and firestore.ts). Bryan, 8 December.
 */
export function byNewest<T extends ShelfTool>(a: T, b: T) {
  return (
    b.updatedAt - a.updatedAt ||
    b.createdAt - a.createdAt ||
    a.id.localeCompare(b.id)
  );
}

/** Where one of your tools came from, for its card. */
export function toolSource(
  basedOn: string | undefined,
  templateIds: ReadonlySet<string>,
): "yours" | "template" | "community" {
  if (!basedOn) return "yours";
  return templateIds.has(basedOn) ? "template" : "community";
}
