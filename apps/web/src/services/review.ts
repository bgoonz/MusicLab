import type { ReviewItem } from "@practice-lab/protocol";
import { recentMissed, sourceKey, type DrillSource, type SessionRecord } from "./routines";

/**
 * Spaced repetition for lab.review (Leitner boxes), worked out from the practice history alone: a
 * missed item goes to box 1 and is due straight away; each time the tool reports it right
 * (lab.result({ correctItems })) it moves up a box and waits longer. An item first answered right
 * starts in box 2. Nothing is stored apart from the sessions themselves.
 */

/** Days an item waits in each box (index = box; box 1 is due again the same day). */
export const LEITNER_DAYS = [0, 0, 1, 3, 7, 16] as const;
export const TOP_BOX = 5;
/** How many items a drill brings back at most. */
export const REVIEW_LIMIT = 12;

const DAY = 86_400_000;

/** A review item the host worked out, with every field filled in. */
export type ScheduledItem = Required<ReviewItem>;

/** The start of the local day `time` falls in. */
function startOfDay(time: number) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** When an item in `box`, last seen at `seen`, is due again. */
export function dueAt(box: number, seen: number) {
  const days = LEITNER_DAYS[Math.min(TOP_BOX, Math.max(1, box))]!;
  return days === 0 ? seen : startOfDay(seen) + days * DAY;
}

/** Every item a drill's tool has reported, with its box, in the order the history was replayed. */
export function reviewSchedule(sessions: readonly SessionRecord[], source: DrillSource): { items: ScheduledItem[]; spaced: boolean } {
  const key = sourceKey(source);
  const items = new Map<string, ScheduledItem>();
  let spaced = false;
  for (const session of [...sessions].sort((a, b) => a.endedAt - b.endedAt)) {
    for (const outcome of session.drills) {
      if (sourceKey(outcome.source) !== key || !outcome.result) continue;
      const seen = session.endedAt;
      const missed = new Set(outcome.result.missed ?? []);
      for (const item of missed) {
        const known = items.get(item);
        items.set(item, { item, box: 1, due: dueAt(1, seen), seen, misses: (known?.misses ?? 0) + 1 });
      }
      if (outcome.result.correctItems) spaced = true;
      for (const item of outcome.result.correctItems ?? []) {
        if (missed.has(item)) continue;
        const known = items.get(item);
        const box = known ? Math.min(TOP_BOX, known.box + 1) : 2;
        items.set(item, { item, box, due: dueAt(box, seen), seen, misses: known?.misses ?? 0 });
      }
    }
  }
  return { items: [...items.values()], spaced };
}

/**
 * What a drill brings back this time. For tools that report correctItems: the items due now, lowest
 * box first, then the longest overdue. For tools that only report misses: what they missed most in
 * their last few sessions, as before (all in box 1).
 */
export function dueReview(sessions: readonly SessionRecord[], source: DrillSource, now = Date.now(), limit = REVIEW_LIMIT): ScheduledItem[] {
  const { items, spaced } = reviewSchedule(sessions, source);
  if (spaced) {
    return items
      .filter((item) => item.due <= now)
      .sort((a, b) => a.box - b.box || a.due - b.due || b.misses - a.misses)
      .slice(0, limit);
  }
  const byItem = new Map(items.map((item) => [item.item, item]));
  return recentMissed([...sessions], source, limit).map((item) => byItem.get(item)!);
}
