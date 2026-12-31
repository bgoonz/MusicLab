import { dateChrono, defineScheduler, Rating } from "ts-fsrs";
import {
  schedulerDesiredRetentionMiddleware,
  schedulerMaximumIntervalMiddleware,
} from "ts-fsrs/middlewares";
import { FSRS7_DEFAULT_WEIGHTS, FSRS7Model } from "ts-fsrs/models/fsrs-7";

/**
 * Spaced repetition with FSRS (the Free Spaced Repetition Scheduler, as in Anki), shared by the app
 * (lab.review's schedule) and by tools (lab.spaced). Instead of fixed boxes it estimates how well an
 * item is known, so an item that keeps coming back right waits longer each time and a hard one comes
 * back sooner. Answers are only right or wrong: a miss is FSRS "Again", a right answer is "Good".
 *
 * Waits are whole days from the start of the local day the item was seen; a missed item is due again
 * straight away. `box` (1–5) groups items by how long they wait, for tools that show boxes.
 */

/** What FSRS knows about one item: plain numbers, safe to save with lab.save. */
export interface SpacedMemory {
  /** Stability: days until recall falls to 90%. */
  s: number;
  /** FSRS-7's short-term stability. */
  f: number;
  /** Difficulty, 1 (easy) to 10 (hard). */
  d: number;
  /** When it was last answered, in ms since 1970. */
  last: number;
}

export interface SpacedStep {
  memory: SpacedMemory;
  /** When it's due again, in ms since 1970. */
  due: number;
  /** Whole days it waits (0 after a miss: due straight away). */
  days: number;
  /** 1–5: 1 missed, 2 back within 2 days, 3 within a week, 4 within a month, 5 longer. */
  box: number;
}

/** How well recall should hold up when an item comes back. */
export const DESIRED_RETENTION = 0.9;
/** The longest an item ever waits, in days. */
export const MAXIMUM_DAYS = 365;
/** Upper bound of each box in days (index = box), so box 3 waits up to a week. */
export const BOX_DAYS = [0, 0, 2, 7, 30, Infinity] as const;

const DAY = 86_400_000;

const scheduler = defineScheduler({ model: FSRS7Model, chrono: dateChrono })
  .use(schedulerDesiredRetentionMiddleware)
  .use(schedulerMaximumIntervalMiddleware)
  .create({
    config: {
      weights: FSRS7_DEFAULT_WEIGHTS,
      fractionalDays: true,
      desiredRetention: DESIRED_RETENTION,
      maximumInterval: MAXIMUM_DAYS,
    },
  });

/** The start of the local day `time` falls in. */
function startOfDay(time: number) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** The start of the local day `days` after the one `time` falls in (a day the clocks change isn't 24 hours). */
function startOfDayAfter(time: number, days: number) {
  const date = new Date(startOfDay(time));
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** The box for an item answered `right` that waits `days`. */
export function spacedBox(days: number, right = true) {
  if (!right || days <= 0) return 1;
  return BOX_DAYS.findIndex((limit, box) => box >= 2 && days <= limit);
}

function isMemory(memory: unknown): memory is SpacedMemory {
  const m = memory as SpacedMemory | null;
  return (
    !!m &&
    [m.s, m.f, m.d, m.last].every(
      (n) => typeof n === "number" && Number.isFinite(n),
    ) &&
    m.s > 0
  );
}

/** FSRS's card for a remembered item. */
function cardFor(memory: SpacedMemory) {
  const last = new Date(memory.last);
  return {
    stability: memory.s,
    stabilityFast: memory.f,
    difficulty: memory.d,
    state: 2,
    scheduleStatus: "review",
    dueAt: last,
    lastReviewAt: last,
  } as unknown as ReturnType<typeof scheduler.newCard>;
}

/**
 * Record one answer. `memory` is what an earlier call returned (null or anything unreadable: a new
 * item). Returns the new memory to keep, when the item is due, how many days it waits and its box.
 */
export function spacedReview(
  memory: SpacedMemory | null | undefined,
  right: boolean,
  now = Date.now(),
): SpacedStep {
  const at = new Date(now);
  const card =
    isMemory(memory) && memory.last <= now
      ? cardFor(memory)
      : scheduler.newCard({ now: at });
  const { card: next } = scheduler.review({
    card,
    grade: right ? Rating.Good : Rating.Again,
    now: at,
  });
  const learned: SpacedMemory = {
    s: next.stability,
    f: next.stabilityFast,
    d: next.difficulty,
    last: now,
  };
  if (!right) return { memory: learned, due: now, days: 0, box: 1 };
  const interval = scheduler.model.nextInterval(next, DESIRED_RETENTION);
  const days = Math.min(MAXIMUM_DAYS, Math.max(1, Math.round(interval)));
  return {
    memory: learned,
    due: startOfDayAfter(now, days),
    days,
    box: spacedBox(days),
  };
}

/** The chance, 0–1, that an item is still remembered at `now`. */
export function spacedRecall(
  memory: SpacedMemory | null | undefined,
  now = Date.now(),
) {
  if (!isMemory(memory)) return 0;
  const elapsed = Math.max(0, (now - memory.last) / DAY);
  return scheduler.model.forgettingCurve(cardFor(memory), elapsed);
}

/** Waits of the old Leitner boxes (index = box), for turning saved boxes into memory. */
const LEITNER_DAYS = [0, 0, 1, 3, 7, 16] as const;

/**
 * Memory for an item kept in an older Leitner box (1–5), last seen at `seen`, so a tool can carry
 * saved boxes over: an item in box 4 is treated as known for about a week.
 */
export function spacedFromBox(box: number, seen: number): SpacedMemory {
  const b = Math.min(5, Math.max(1, Math.round(box) || 1));
  const s = Math.max(0.5, LEITNER_DAYS[b]!);
  return { s, f: s, d: b === 1 ? 7 : 5, last: seen };
}

/** What a tool sees as lab.spaced. */
export const spaced = Object.freeze({
  review: spacedReview,
  recall: spacedRecall,
  fromBox: spacedFromBox,
  box: spacedBox,
});
