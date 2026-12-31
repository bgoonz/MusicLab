/**
 * A whole number the person is still typing. Null means "don't store this yet":
 * the text is empty, not a whole number, or outside the range. Storing too early
 * is what turns a tempo of 120 into 300 (the minimum is 40, so the first digit
 * is clamped, and the rest is typed onto that).
 */
export function boundedWhileTyping(
  raw: string,
  min: number,
  max: number,
): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  if (n < min || n > max) return null;
  return n;
}

/** A tool setting's number (decimals and open ends allowed) while it is typed: null means "don't store this yet". */
export function settingWhileTyping(
  raw: string,
  { min = -Infinity, max = Infinity }: { min?: number; max?: number },
): number | null {
  const n = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(n) || n < min || n > max)
    return null;
  return n;
}

/**
 * The number to keep when the field is left. An empty or unreadable box keeps
 * the previous value; anything else is clamped into range.
 */
export function boundedOnCommit(
  raw: string,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = Math.round(Number(raw));
  if (raw.trim() === "" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
