/** How many of the tools you use most appear at the top of the library preview. */
export const SHELF_MOST_USED = 5;
/** How many of the newest tools appear after those, skipping any already shown. */
export const SHELF_NEWEST = 5;

export interface ShelfTool {
  id: string;
  createdAt: number;
  updatedAt: number;
}

export interface ShelfUse {
  /** Times this tool was opened on this device. */
  opens: number;
  /** When it was last opened, or 0 if it never was. */
  lastAt: number;
}

/**
 * The library's preview: the tools you use most, then the ones you created most recently.
 * A tool that is both is listed once, with the ones you use. Ten or fewer tools are all shown.
 */
export function shelfPreview<T extends ShelfTool>(tools: readonly T[], useOf: (tool: T) => ShelfUse): T[] {
  const used = [...tools].sort((a, b) => compareUse(useOf(a), useOf(b), a, b)).slice(0, SHELF_MOST_USED);
  const usedIds = new Set(used.map((tool) => tool.id));
  const newest = [...tools].filter((tool) => !usedIds.has(tool.id)).sort(byNewest).slice(0, SHELF_NEWEST);
  return [...used, ...newest];
}

/** Newest tools first. The full list on /tools uses this. */
export function byNewest<T extends ShelfTool>(a: T, b: T) {
  return b.createdAt - a.createdAt || b.updatedAt - a.updatedAt || a.id.localeCompare(b.id);
}

function compareUse(a: ShelfUse, b: ShelfUse, toolA: ShelfTool, toolB: ShelfTool) {
  return b.opens - a.opens || b.lastAt - a.lastAt || toolB.updatedAt - toolA.updatedAt || toolA.id.localeCompare(toolB.id);
}

/** Where one of your tools came from, for its card. */
export function toolSource(basedOn: string | undefined, templateIds: ReadonlySet<string>): "yours" | "template" | "community" {
  if (!basedOn) return "yours";
  return templateIds.has(basedOn) ? "template" : "community";
}
