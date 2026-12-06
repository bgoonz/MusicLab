export interface ShelfTool {
  id: string;
  createdAt: number;
  updatedAt: number;
}

/** Newest tools first. The full list on /tools uses this. */
export function byNewest<T extends ShelfTool>(a: T, b: T) {
  return b.createdAt - a.createdAt || b.updatedAt - a.updatedAt || a.id.localeCompare(b.id);
}

/** Where one of your tools came from, for its card. */
export function toolSource(basedOn: string | undefined, templateIds: ReadonlySet<string>): "yours" | "template" | "community" {
  if (!basedOn) return "yours";
  return templateIds.has(basedOn) ? "template" : "community";
}
