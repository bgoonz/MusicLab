/**
 * Each tool's last reported height, so its frame opens at that size next time instead of growing or
 * shrinking once the tool reports (layout shift, docs/plans/layout-shift-e1.md). A tool's height depends
 * on its width, so a height is only reused at about the same frame width: a phone and a computer, or a
 * page and the tuner dialog, keep their own. Kept on this device only; nothing else depends on it.
 */
const KEY = "practice-lab:frame-heights";
/** Widths this close count as the same layout (a scrollbar, a slightly resized window). */
const WIDTH_SLACK = 24;
/** Tools remembered at most; the least recently reported go first. */
const MAX_ENTRIES = 60;

type Entry = { width: number; height: number };
type Store = Record<string, Entry>;

function read(storage: Storage | undefined): Store {
  try {
    const raw = storage?.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

const local = () => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

/** The height this tool last reported at about this width, or null. */
export function rememberedHeight(
  tool: string,
  width: number,
  storage = local(),
): number | null {
  const entry = read(storage)[tool];
  if (
    !entry ||
    typeof entry.width !== "number" ||
    typeof entry.height !== "number" ||
    !(entry.height > 0) ||
    Math.abs(entry.width - width) > WIDTH_SLACK
  )
    return null;
  return entry.height;
}

/** Keep the height a tool reported at this width (best effort: storage may be full or blocked). */
export function rememberHeight(
  tool: string,
  width: number,
  height: number,
  storage = local(),
) {
  if (!storage || !(width > 0) || !(height > 0)) return;
  const store = read(storage);
  const current = store[tool];
  if (current && current.width === width && current.height === height) return;
  delete store[tool];
  store[tool] = { width: Math.round(width), height: Math.round(height) };
  const keys = Object.keys(store);
  for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)))
    delete store[old];
  try {
    storage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* full or blocked: the frame just starts at its default size */
  }
}
