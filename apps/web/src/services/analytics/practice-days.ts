/**
 * Counting people who come back to practice, without knowing who they are. The browser keeps two dates
 * under one key: the day of the first real practice and the last day it was counted. They stay on the
 * device; only a fixed counter name is added to the day's total (the privacy policy's "Usage counts").
 *
 * Day 0 is the first practice (investigation 05, step 4). A return is counted the first time a practice
 * day falls on days 2 to 7, and the first time on days 8 to 28, each at most once per browser. A "real
 * practice" is the caller's to decide: a free-play sitting or a routine session of at least a minute.
 */
export const PRACTICE_DAYS_KEY = "practice-lab:practice-days";

export type PracticeCounter =
  | "practice_first"
  | "practice_return_d2_7"
  | "practice_return_w2_4";

interface Dates {
  first: string;
  counted: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The day on the musician's own calendar. */
const localDay = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

function readDates(storage: Storage): Dates | null {
  try {
    const kept = JSON.parse(
      storage.getItem(PRACTICE_DAYS_KEY) ?? "null",
    ) as Partial<Dates> | null;
    return kept && DAY.test(kept.first ?? "") && DAY.test(kept.counted ?? "")
      ? (kept as Dates)
      : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

/**
 * The counter a practice today adds to, if any, after writing down that it was counted. Without storage
 * that keeps the dates, nothing is counted (it would be counted again every time).
 */
export function practiceDay(
  now = new Date(),
  storage?: Storage,
): PracticeCounter | null {
  try {
    const store = storage ?? localStorage;
    const today = localDay(now);
    const kept = readDates(store);
    const counter = kept ? returnCounter(kept, today) : "practice_first";
    if (!counter) return null;
    store.setItem(
      PRACTICE_DAYS_KEY,
      JSON.stringify({ first: kept?.first ?? today, counted: today }),
    );
    return counter;
  } catch {
    return null;
  }
}

function returnCounter(
  { first, counted }: Dates,
  today: string,
): PracticeCounter | null {
  const day = daysBetween(first, today);
  const last = daysBetween(first, counted);
  if (day >= 2 && day <= 7 && last < 2) return "practice_return_d2_7";
  if (day >= 8 && day <= 28 && last < 8) return "practice_return_w2_4";
  return null;
}
