/**
 * Can one hand hold this chord shape, and with which fingers? Gives every fretted note a finger the
 * way a hand works: fingers stay in order along the neck, a barre holds down every string it lies
 * across, and stretches are measured in millimetres (four frets at the nut are far wider than four at
 * the ninth). Pure.
 */

/** A shape's frets, lowest string first: a fret number, 0 = open, null = not played. */
export type Frets = readonly (number | null)[];

export interface Grip {
  /** One per string: 1 = index … 4 = little finger, 0 = open, null = not played. */
  fingers: (number | null)[];
  /** How hard it is to hold: 0 is no fingers at all, an open E minor about 2, a full barre about 5. */
  effort: number;
}

/** String length in mm: a full-size guitar's, and a concert ukulele's. */
export const GUITAR_SCALE = 648;
export const UKULELE_SCALE = 380;

/** Where a finger presses for a fret, in mm from the nut (just behind the fret wire). */
const place = (fret: number, scale: number) =>
  scale * (1 - 2 ** (-(fret - 0.3) / 12));

/**
 * The furthest apart along the neck two fingers reach, in mm: [lower finger][higher finger]. Set so that
 * every everyday shape fits (index to little finger covers frets 1 to 4).
 */
const REACH: Record<number, Record<number, number>> = {
  1: { 2: 72, 3: 90, 4: 106 },
  2: { 3: 56, 4: 74 },
  3: { 4: 67 },
};

/**
 * What makes a shape hard, in the units of `Grip.effort`. Tuned so the fingers chosen agree with the ones
 * people wrote down for the shapes in chord-shapes.ts (`fretting.test.ts` holds that agreement).
 */
export const COST = {
  finger: 0.6,
  /** An index barre, and each string it adds. */
  index: 0.3,
  indexString: 0.1,
  /** A barre with another finger, and each string it adds. */
  other: 1.8,
  otherString: 0.4,
  skip: 0.1,
  around: 1.5,
};

interface Press {
  finger: number;
  fret: number;
  /** The strings it holds, lowest and highest (the same for one string). */
  from: number;
  to: number;
}

/**
 * The easiest way to hold a shape, or null when a hand can't: more than four fingers, a stretch too
 * wide, or an open or muted string under a barre.
 */
export function grip(frets: Frets, scale = GUITAR_SCALE): Grip | null {
  // Notes in the order fingers take them: along the neck, then from the lowest string up.
  const notes = frets
    .flatMap((fret, string) => (fret ? [{ fret, string }] : []))
    .sort((a, b) => a.fret - b.fret || a.string - b.string);
  let best: { presses: Press[]; effort: number } | null = null;

  const hold = (index: number, presses: Press[]) => {
    if (index === notes.length) {
      const effort = effortOf(presses, scale);
      if (!best || effort < best.effort) best = { presses, effort };
      return;
    }
    const { fret, string } = notes[index]!;
    const last = presses.at(-1);
    for (let finger = (last?.finger ?? 0) + 1; finger <= 4; finger++) {
      const reaches = presses.every(
        (p) =>
          place(fret, scale) - place(p.fret, scale) <=
          REACH[p.finger]![finger]!,
      );
      if (!reaches) continue;
      // One string, or a barre over the next notes at this fret too. A finger already on this fret can only
      // be joined by a barre when the strings between are held lower down (the C9 x32333): a hand doesn't
      // reach around an open string or a higher finger to lay one.
      const first = presses.find((p) => p.fret === fret);
      const around =
        first && frets.slice(first.from, string).some((f) => !f || f > fret);
      for (let end = index; end < notes.length; end++) {
        const note = notes[end]!;
        if (note.fret !== fret) break;
        if (
          end > index &&
          (around || !canBarre(frets, finger, fret, string, note.string))
        )
          break;
        hold(end + 1, [
          ...presses,
          { finger, fret, from: string, to: note.string },
        ]);
      }
    }
  };
  hold(0, []);

  const found = best as { presses: Press[]; effort: number } | null;
  if (!found) return null;
  const fingers = frets.map<number | null>((fret) =>
    fret === null ? null : 0,
  );
  for (const { finger, fret, from, to } of found.presses)
    for (let s = from; s <= to; s++) if (frets[s] === fret) fingers[s] = finger;
  return { fingers, effort: found.effort };
}

/** A finger can lie across these strings: each is held at its fret or higher up by another finger. */
function canBarre(
  frets: Frets,
  finger: number,
  fret: number,
  from: number,
  to: number,
) {
  const across = frets.slice(from, to + 1);
  // Open strings would be stopped, and a muted string would sound.
  if (across.some((f) => f === null || f < fret)) return false;
  // Only the index lies flat under other fingers; the others hold two or three neighbours.
  return finger === 1 || (to - from <= 2 && across.every((f) => f === fret));
}

function effortOf(presses: Press[], scale: number) {
  if (!presses.length) return 0;
  const along = presses.map((p) => place(p.fret, scale));
  const stretch = Math.max(...along) - Math.min(...along);
  let effort = presses.length * COST.finger + stretch / 30;
  for (const p of presses) {
    const strings = p.to - p.from;
    if (strings)
      effort +=
        p.finger === 1
          ? COST.index + strings * COST.indexString
          : COST.other + strings * COST.otherString;
  }
  presses.slice(1).forEach((p, i) => {
    const before = presses[i]!;
    const gap = place(p.fret, scale) - place(before.fret, scale);
    const spare = p.finger - before.finger;
    // Further apart than the fingers fall by themselves, or a finger left out between two others.
    effort += Math.max(0, gap - 36 * spare) / 20 + (spare - 1) * COST.skip;
    // Two fingers on one fret reaching around a finger higher up between them.
    if (
      p.fret === before.fret &&
      presses.some(
        (q) => q.fret > p.fret && q.from > before.to && q.to < p.from,
      )
    )
      effort += COST.around;
  });
  return effort;
}

/**
 * How soon to offer a shape, lowest first: easy to hold, low on the neck, every string ringing. Open
 * strings far from the hand and strings muted in the middle or on top come later. Set so the first shape
 * for an everyday chord is the one chord charts print (`voicings.test.ts` lists them).
 */
export function shapeRank(frets: Frets, effort: number): number {
  const fretted = frets.filter((f): f is number => !!f);
  const played = frets.flatMap((f, i) => (f === null ? [] : [i]));
  const top = played.at(-1) ?? 0;
  const inside = top - (played[0] ?? 0) + 1 - played.length;
  const openHighUp =
    Math.max(0, ...fretted) > 4 ? frets.filter((f) => f === 0).length : 0;
  return (
    effort +
    (fretted.length ? Math.min(...fretted) * 0.6 : 0) -
    played.length * 0.6 +
    (frets.length - 1 - top) * 1.2 +
    inside * 5 +
    openHighUp * 1.2
  );
}
