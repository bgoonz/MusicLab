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

/** What pressing a stave's clef shows: that stave alone, or every stave again when it is shown alone. */
export function pressedClef(
  shown: SheetIsolation | null,
  stave: { part: number; staff: number },
): SheetIsolation | null {
  return shown && staveShown(stave, shown)
    ? null
    : { part: stave.part, staff: stave.staff };
}

/** The clef's room on a staff, in staff spaces from the staff's left end. */
const CLEF = 3.6;
/** A finger's width and height. */
const FINGER = 44;

/**
 * The boxes to press for the clefs of one line of music, in pixels: from `start`, where the line's names begin, to
 * the clef's right, and a finger wide and tall where the staves (top to bottom) leave room for it.
 */
export function clefBoxes(
  staves: readonly { left: number; top: number; bottom: number }[],
  start: number,
  space: number,
) {
  return staves.map(({ left, top, bottom }, i) => {
    const wanted = Math.max(1.5 * space, (FINGER - (bottom - top)) / 2);
    // Halfway to the next staff at most, so no two overlap.
    const above = i ? (top - staves[i - 1]!.bottom) / 2 : Infinity;
    const under = staves[i + 1] ? (staves[i + 1]!.top - bottom) / 2 : Infinity;
    const from = Math.max(0, start);
    const y = top - Math.max(0, Math.min(wanted, above));
    return {
      left: from,
      top: y,
      width: Math.max(FINGER, left + CLEF * space - from),
      height: bottom + Math.max(0, Math.min(wanted, under)) - y,
    };
  });
}

/** A part's name in short, for a file that gives none: "Violoncello II" is "Vio. II", "Horn in F" as it is. */
export function shortName(name: string) {
  if (name.length <= 9) return name;
  return name
    .split(/\s+/)
    .map((word) => (word.length > 4 ? `${word.slice(0, 3)}.` : word))
    .join(" ");
}

/**
 * The step to go on from for bar `measure` (from 0) among those playing: with a repeat, the next time the bar
 * comes after step `at`, or else its first time. -1 when none of those playing is in it.
 */
export function barStep(
  steps: readonly { measure: number }[],
  range: { first: number; end: number },
  measure: number,
  at: number,
) {
  let first = -1;
  for (let i = range.first; i < range.end; i++) {
    if (steps[i]!.measure !== measure || steps[i - 1]?.measure === measure)
      continue;
    if (first < 0) first = i;
    if (i > at) return i;
  }
  return first;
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
