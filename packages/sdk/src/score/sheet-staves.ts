/**
 * Showing one stave of a score (the rest hidden, every part still playing): the pure parts, kept apart
 * from OpenSheetMusicDisplay so they can be tested on their own.
 */

/** One stave of a score: `staff` counts within its part from 0 (a piano's upper staff is 0, lower 1). */
export interface SheetStave {
  part: number;
  staff: number;
  /** "Violin", or "Piano, upper staff" for a part with two staves. */
  name: string;
}

/** What is shown: one part (`staff` left out: all its staves) or one stave of it. */
export interface SheetIsolation {
  part: number;
  staff?: number;
}

/** Every stave, part by part, named for a list. `staffCounts[i]` is how many staves part i has. */
export function staveList(
  parts: string[],
  staffCounts: number[],
): SheetStave[] {
  const list: SheetStave[] = [];
  parts.forEach((part, index) => {
    const count = Math.max(1, staffCounts[index] ?? 1);
    for (let staff = 0; staff < count; staff++) {
      const which =
        count === 1
          ? ""
          : count === 2
            ? staff === 0
              ? ", upper staff"
              : ", lower staff"
            : `, staff ${staff + 1}`;
      list.push({ part: index, staff, name: `${part}${which}` });
    }
  });
  return list;
}

/**
 * The isolation as given, checked against the score's staves: null when it shows everything or names a
 * part or stave the score doesn't have. A part with one stave is kept as just the part.
 */
export function checkIsolation(
  request: SheetIsolation | null | undefined,
  staves: SheetStave[],
): SheetIsolation | null {
  if (!request || !Number.isInteger(request.part)) return null;
  const own = staves.filter((stave) => stave.part === request.part);
  if (!own.length) return null;
  if (request.staff === undefined || request.staff === null) {
    // One part of a one-part score is the whole score.
    return staves.length > own.length ? { part: request.part } : null;
  }
  if (!own.some((stave) => stave.staff === request.staff)) return null;
  if (own.length === 1)
    return staves.length > 1 ? { part: request.part } : null;
  return { part: request.part, staff: request.staff };
}

/** Whether a stave is drawn while `isolation` is in force. */
export function staveShown(
  stave: { part: number; staff: number },
  isolation: SheetIsolation | null,
) {
  if (!isolation) return true;
  if (stave.part !== isolation.part) return false;
  return isolation.staff === undefined || isolation.staff === stave.staff;
}

/** The same isolation, or both null. */
export function sameIsolation(
  a: SheetIsolation | null,
  b: SheetIsolation | null,
) {
  if (!a || !b) return !a && !b;
  return a.part === b.part && (a.staff ?? -1) === (b.staff ?? -1);
}

/** A key for a list or a saved setting: "all", "1" (part 1) or "1.0" (part 1, its first staff). */
export function isolationKey(isolation: SheetIsolation | null) {
  if (!isolation) return "all";
  return isolation.staff === undefined
    ? String(isolation.part)
    : `${isolation.part}.${isolation.staff}`;
}
export function isolationFromKey(key: string | null | undefined) {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(key ?? "");
  if (!match) return null;
  return match[2] === undefined
    ? { part: Number(match[1]) }
    : { part: Number(match[1]), staff: Number(match[2]) };
}

/** A stave's lines as drawn: from its top line to its bottom line, in the drawing's pixels. */
export interface StaveBand {
  part: number;
  staff: number;
  top: number;
  bottom: number;
}

/**
 * Which stave a tap at height `y` is on, among one system's staves (top to bottom). A tap counts for the
 * nearest stave within `reach` px of its lines (a stave's name, beside it, is in the same band); halfway
 * between two staves goes to the nearer one. Null when it's on no stave (a title, the gap between systems).
 */
export function staveAt(bands: StaveBand[], y: number, reach = 24) {
  let best: StaveBand | null = null;
  let bestDistance = Infinity;
  for (const band of bands) {
    const distance =
      y < band.top ? band.top - y : y > band.bottom ? y - band.bottom : 0;
    if (distance < bestDistance) {
      best = band;
      bestDistance = distance;
    }
  }
  if (!best || bestDistance > reach) return null;
  return { part: best.part, staff: best.staff };
}

/**
 * Where the cursor stops while some staves are hidden: it skips moments that only hidden staves have
 * notes or rests at, so it stops at fewer places than there are steps. `stops` are the stop times (in
 * whole notes, as steps' `at`), ascending; the stop for a step at `at` is the last one at or before it.
 */
export function stopFor(stops: number[], at: number) {
  let low = 0,
    high = stops.length - 1,
    found = 0;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (stops[middle]! <= at + 1e-9) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
}
