import type { ReviewItem } from "@practice-lab/protocol";
import { spacedReview, type SpacedMemory } from "@practice-lab/sdk/spaced";
import {
  recentMissed,
  sourceKey,
  type DrillSource,
  type SessionRecord,
} from "./routines";

/**
 * Spaced repetition for lab.review (FSRS, the scheduler Anki uses), worked out from the practice
 * history alone: each session a tool reports an item missed or right (lab.result({ correctItems }))
 * is one review. A missed item is due again straight away; an item that keeps coming back right
 * waits longer each time, by how well FSRS estimates it's known. `box` (1–5) groups items by how long
 * they wait. Nothing is stored apart from the sessions themselves.
 */

/** How many items a drill brings back at most. */
export const REVIEW_LIMIT = 12;

/** A review item the host worked out, with every field filled in. */
export type ScheduledItem = Required<ReviewItem>;

/** Every item a drill's tool has reported, with its box, in the order the history was replayed. */
export function reviewSchedule(
  sessions: readonly SessionRecord[],
  source: DrillSource,
): { items: ScheduledItem[]; spaced: boolean } {
  const key = sourceKey(source);
  const items = new Map<string, ScheduledItem>();
  const memory = new Map<string, SpacedMemory>();
  let spaced = false;
  /** One review of `item` at `seen`. */
  const review = (item: string, right: boolean, seen: number) => {
    const known = items.get(item);
    const step = spacedReview(memory.get(item), right, seen);
    memory.set(item, step.memory);
    items.set(item, {
      item,
      box: step.box,
      due: step.due,
      seen,
      misses: (known?.misses ?? 0) + (right ? 0 : 1),
    });
  };
  for (const session of [...sessions].sort((a, b) => a.endedAt - b.endedAt)) {
    for (const outcome of session.drills) {
      if (sourceKey(outcome.source) !== key || !outcome.result) continue;
      const seen = session.endedAt;
      const missed = new Set(outcome.result.missed ?? []);
      for (const item of missed) review(item, false, seen);
      if (outcome.result.correctItems) spaced = true;
      for (const item of outcome.result.correctItems ?? []) {
        if (!missed.has(item)) review(item, true, seen);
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
export function dueReview(
  sessions: readonly SessionRecord[],
  source: DrillSource,
  now = Date.now(),
  limit = REVIEW_LIMIT,
): ScheduledItem[] {
  const { items, spaced } = reviewSchedule(sessions, source);
  if (spaced) {
    return items
      .filter((item) => item.due <= now)
      .sort((a, b) => a.box - b.box || a.due - b.due || b.misses - a.misses)
      .slice(0, limit);
  }
  const byItem = new Map(items.map((item) => [item.item, item]));
  return recentMissed([...sessions], source, limit).map((item) =>
    byItem.get(item)!,
  );
}
