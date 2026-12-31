import {
  MarkersSchema,
  tidyMarkers,
  type Marker,
} from "@practice-lab/protocol";

/**
 * Markers belong to the recording, not the tool (phase 16): they're saved on this device, keyed by
 * the recording, so every tool that opens the same file or video sees them. A file is keyed by its
 * name, size and length (it's never read for this); a video by its site and id. Nothing is sent
 * anywhere. The oldest recordings are forgotten past MAX_RECORDINGS.
 */

const STORAGE_KEY = "practice-lab:markers";
const MAX_RECORDINGS = 200;

type Saved = Record<string, { markers: Marker[]; at: number }>;

/** Lists this page couldn't save (storage full or blocked): they still work until it closes. */
const unsaved = new Map<string, Marker[]>();

/** The key a local file's markers are saved under. */
export function mediaMarkerKey(
  file: { name: string; size: number },
  duration: number,
): string {
  return `file:${file.name}:${file.size}:${Math.round(duration)}`;
}

function read(): Saved {
  try {
    const value = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "{}",
    ) as unknown;
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Saved)
      : {};
  } catch {
    return {};
  }
}

export function loadMarkers(key: string): Marker[] {
  const kept = unsaved.get(key);
  if (kept) return kept;
  const parsed = MarkersSchema.safeParse(read()[key]?.markers);
  return parsed.success ? tidyMarkers(parsed.data) : [];
}

export function saveMarkers(key: string, markers: readonly Marker[]): void {
  const saved = read();
  if (markers.length) saved[key] = { markers: [...markers], at: Date.now() };
  else delete saved[key];
  const kept = Object.entries(saved)
    .sort(([, a], [, b]) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, MAX_RECORDINGS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)));
    unsaved.delete(key);
  } catch {
    // Storage full or blocked: the markers still work until the page closes.
    unsaved.set(key, [...markers]);
  }
}

/**
 * Apply one change to what's saved for the recording now, not to a panel's own copy: another player of
 * the same recording (a second tab, a playlist's player over a lesson) may have added markers since.
 * Returns the new list.
 */
export function updateMarkers(
  key: string,
  change: (current: readonly Marker[]) => readonly Marker[],
): readonly Marker[] {
  const current = loadMarkers(key);
  const next = change(current);
  if (next !== current) saveMarkers(key, next);
  return next;
}

/** Whether two lists hold the same markers, so a panel tells its tool only about real changes. */
export function sameMarkers(a: readonly Marker[], b: readonly Marker[]) {
  return (
    a.length === b.length &&
    a.every(({ id, time, name }, i) => {
      const other = b[i]!;
      return id === other.id && time === other.time && name === other.name;
    })
  );
}

/** Put a removed marker back into what's saved for the recording (the Undo message); returns the new list. */
export function restoreMarker(key: string, marker: Marker): Marker[] {
  const next = tidyMarkers([...loadMarkers(key), marker]);
  saveMarkers(key, next);
  return next;
}
