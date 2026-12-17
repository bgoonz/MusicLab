/** The DOM-free parts of the shared tool parts (U3 stage A), so Node tests can reach them. */

export interface ProgressValues {
  right: number;
  total: number;
  streak: number;
  /** The best streak. */
  best: number;
}

/** Score, streak and best streak, as `<lab-progress-row>` keeps them. */
export function createProgressCount(best = 0) {
  const values: ProgressValues = {
    right: 0,
    total: 0,
    streak: 0,
    best: Math.max(0, Math.floor(Number(best) || 0)),
  };
  return {
    get values(): ProgressValues {
      return { ...values };
    },
    /** One answer. Returns whether it set a new best streak. */
    answer(correct: boolean): boolean {
      values.total += 1;
      if (!correct) {
        values.streak = 0;
        return false;
      }
      values.right += 1;
      values.streak += 1;
      if (values.streak > values.best) {
        values.best = values.streak;
        return true;
      }
      return false;
    },
    /** A new run: score and streak back to 0; the best stays. */
    reset() {
      values.right = 0;
      values.total = 0;
      values.streak = 0;
    },
    setBest(next: number) {
      values.best = Math.max(0, Math.floor(Number(next) || 0));
    },
  };
}

/** The names the row knows, and what it calls them. Anything else is shown as written. */
export const STAT_LABELS: Readonly<Record<string, string>> = {
  score: "Score",
  streak: "Streak",
  best: "Best",
};

/** `stats="score streak best"` (the default) as [key, label] pairs. */
export function parseStats(text: string | null): [string, string][] {
  const words = (text ?? "score streak best").split(/[\s,]+/).filter(Boolean);
  const list = words.length ? words : ["score", "streak", "best"];
  return list.map((word) => {
    const key = word.toLowerCase();
    return [key, STAT_LABELS[key] ?? word.replace(/_/g, " ")];
  });
}

export interface ModeOption {
  value: string;
  label: string;
}

/** A label's value when none is given: "Call and response" → "call-and-response". */
export function modeValue(label: string): string {
  return (
    label
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "mode"
  );
}

/** `modes="Intervals, Chords"` or `modes="int:Intervals, chords:Chords"` as options. */
export function parseModes(text: string | null): ModeOption[] {
  const seen = new Set<string>();
  const options: ModeOption[] = [];
  for (const part of (text ?? "").split(",")) {
    const item = part.trim();
    if (!item) continue;
    const colon = item.indexOf(":");
    const label = (colon > 0 ? item.slice(colon + 1) : item).trim();
    const value = colon > 0 ? item.slice(0, colon).trim() : modeValue(label);
    if (!label || seen.has(value)) continue;
    seen.add(value);
    options.push({ value, label });
  }
  return options;
}

export type PlayKind = "play" | "start" | "record";

/** What `<lab-play-button kind>` says in each state: Play/Stop, Start/Stop or Record/Stop. */
export function playWords(
  kind: string | null,
): { play: string; stop: string } | null {
  switch ((kind ?? "").trim().toLowerCase()) {
    case "play":
      return { play: "Play", stop: "Stop" };
    case "start":
      return { play: "Start", stop: "Stop" };
    case "record":
      return { play: "Record", stop: "Stop" };
    default:
      return null;
  }
}
