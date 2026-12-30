/**
 * The rules a rolled progression keeps so it sounds good, outside chords included (Bryan,
 * 10 December 2026). lab.randomizer checks every chord it places, and every outside chord it swaps
 * in, against these; its tests roll 500 seeds per level and expect none broken.
 */

export interface HarmonyChord {
  /** Roman numeral, e.g. "IV", "V7", "iv", "bVII" or "V7/ii". */
  numeral: string;
  /** Lead-sheet symbol, e.g. "F" or "A7". */
  symbol: string;
  function: "tonic" | "predominant" | "dominant" | "secondary" | "borrowed";
  /** Scale degree 0–6 for a diatonic chord (and for a borrowed iv or IV), null otherwise. */
  degree: number | null;
}

export interface HarmonyOptions {
  mode: "major" | "minor";
  level: "simple" | "diatonic" | "sevenths" | "color";
  /** Numerals kept by the musician, one per chord: a rule gives way where only locked chords meet. */
  locked?: readonly (string | null)[];
}

export interface BrokenRule {
  /** The first chord (index) the rule is about. */
  at: number;
  /** Every chord (index) the rule is about: changing one of them can mend it. */
  spot: number[];
  rule:
    | "secondary-resolves"
    | "borrowed-resolves"
    | "dominant-resolves"
    | "predominant-moves"
    | "leading-tone-resolves"
    | "ends-leading-home"
    | "outside-spacing"
    | "no-repeat"
    | "mixture-order";
  message: string;
}

const isOutside = (chord: HarmonyChord) =>
  chord.function === "secondary" || chord.function === "borrowed";
const isDiatonic = (chord: HarmonyChord, degree?: number) =>
  !isOutside(chord) &&
  chord.degree !== null &&
  (degree === undefined || chord.degree === degree);
const rootOf = (symbol: string) => /^[A-G][#b]*/.exec(symbol)?.[0] ?? symbol;

/** The diatonic degree a secondary dominant ("V7/ii") points at, from its numeral. */
const TARGET_DEGREE: Record<string, number> = {
  i: 0,
  I: 0,
  ii: 1,
  "ii°": 1,
  iii: 2,
  III: 2,
  iv: 3,
  IV: 3,
  v: 4,
  V: 4,
  vi: 5,
  VI: 5,
  "vii°": 6,
};
function secondaryTarget(chord: HarmonyChord): number | null {
  const match = /^V7?\/(.+)$/.exec(chord.numeral);
  if (!match) return null;
  return TARGET_DEGREE[match[1]!] ?? null;
}

/** What `from` may move to, or null when the rules leave it free. */
function allowedAfter(
  from: HarmonyChord,
  to: HarmonyChord,
  options: HarmonyOptions,
): { rule: BrokenRule["rule"]; ok: boolean; message: string } | null {
  if (from.function === "secondary") {
    const target = secondaryTarget(from);
    return {
      rule: "secondary-resolves",
      ok: target !== null && isDiatonic(to, target),
      message: `${from.numeral} must go to its target, not ${to.numeral}`,
    };
  }
  if (from.function === "borrowed") {
    const ok =
      from.numeral === "bVII"
        ? isDiatonic(to, 0) || isDiatonic(to, 3)
        : from.numeral === "bVI"
          ? to.numeral === "bVII" || isDiatonic(to, 4)
          : // A borrowed iv in major, or a borrowed IV in minor.
            isDiatonic(to, 0) || isDiatonic(to, 4);
    return {
      rule: "borrowed-resolves",
      ok,
      message: `borrowed ${from.numeral} can't go to ${to.numeral}`,
    };
  }
  if (from.degree === 4) {
    const ok =
      isDiatonic(to, 0) ||
      isDiatonic(to, 5) ||
      isDiatonic(to, 4) ||
      // The blues turnaround V–IV–I, in the simple level only.
      (options.level === "simple" && isDiatonic(to, 3));
    return {
      rule: "dominant-resolves",
      ok,
      message: `${from.numeral} can't go to ${to.numeral}`,
    };
  }
  if (from.degree === 6)
    return {
      rule: "leading-tone-resolves",
      ok: isDiatonic(to, 0),
      message: `${from.numeral} must go home, not to ${to.numeral}`,
    };
  if (from.degree === 1)
    return {
      rule: "predominant-moves",
      ok: isDiatonic(to, 4) || isDiatonic(to, 6),
      message: `${from.numeral} must go to V or vii°, not ${to.numeral}`,
    };
  if (from.degree === 3 && options.mode === "major")
    return {
      rule: "predominant-moves",
      ok:
        isDiatonic(to, 4) ||
        isDiatonic(to, 0) ||
        isDiatonic(to, 1) ||
        isDiatonic(to, 6) ||
        // IV–iv–I, the one place the same root changes quality.
        (to.function === "borrowed" && to.numeral === "iv"),
      message: `${from.numeral} can't go to ${to.numeral}`,
    };
  return null;
}

/** Chords that lead back to the first one when the progression repeats. */
const LEADS_HOME = /^(V7?|IV(maj7)?|iv7?|bVII)$/;

/** The rules `chords` breaks, in order (empty when it follows them all). */
export function followsHarmony(
  chords: readonly HarmonyChord[],
  options: HarmonyOptions,
): BrokenRule[] {
  const broken: BrokenRule[] = [];
  const locked = (i: number) => {
    const value = options.locked?.[i];
    return typeof value === "string" && value.trim() !== "";
  };
  /** A rule gives way only where every chord it is about was locked. */
  const report = (
    spot: readonly number[],
    rule: Omit<BrokenRule, "at" | "spot">,
  ) => {
    if (spot.every(locked)) return;
    broken.push({ at: spot[0]!, spot: [...spot], ...rule });
  };

  chords.forEach((from, i) => {
    const to = chords[i + 1];
    if (!to) {
      if (from.function === "secondary")
        report([i], {
          rule: "secondary-resolves",
          message: `${from.numeral} can't end the progression`,
        });
      return;
    }
    const check = allowedAfter(from, to, options);
    if (check && !check.ok)
      report([i, i + 1], { rule: check.rule, message: check.message });
    if (from.symbol === to.symbol)
      report([i, i + 1], {
        rule: "no-repeat",
        message: `${from.symbol} twice in a row`,
      });
    else if (rootOf(from.symbol) === rootOf(to.symbol)) {
      const mixture =
        options.mode === "major" &&
        isDiatonic(from, 3) &&
        to.numeral === "iv" &&
        to.function === "borrowed" &&
        chords[i + 2] !== undefined &&
        isDiatonic(chords[i + 2]!, 0);
      if (!mixture)
        report([i, i + 1], {
          rule: "mixture-order",
          message: `${from.numeral} then ${to.numeral}: the same root twice is only IV–iv–I`,
        });
    }
    if (isOutside(from) && isOutside(to))
      report([i, i + 1], {
        rule: "outside-spacing",
        message: `${from.numeral} and ${to.numeral}: two outside chords side by side`,
      });
  });

  // At most one outside chord in any four in a row.
  for (let i = 0; i + 1 < chords.length; i++) {
    const window = chords.slice(i, i + 4);
    const outside = window
      .map((chord, offset) => (isOutside(chord) ? i + offset : -1))
      .filter((index) => index >= 0);
    if (outside.length > 1 && outside[0] === i)
      report(outside, {
        rule: "outside-spacing",
        message: "more than one outside chord in four",
      });
  }

  if (chords.length > 1) {
    const last = chords.length - 1;
    if (!LEADS_HOME.test(chords[last]!.numeral))
      report([last], {
        rule: "ends-leading-home",
        message: `the last chord, ${chords[last]!.numeral}, doesn't lead back to the first`,
      });
  }
  return broken;
}
