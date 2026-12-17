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
  } catch {
    // Storage full or blocked: the markers still work until the page closes.
  }
}

/** Put a removed marker back into what's saved for the recording (the Undo message); returns the new list. */
export function restoreMarker(key: string, marker: Marker): Marker[] {
  const next = tidyMarkers([...loadMarkers(key), marker]);
  saveMarkers(key, next);
  return next;
}
