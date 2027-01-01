import type { ReviewItem, SessionResult } from "@practice-lab/protocol";
import { spacedReview, type SpacedMemory } from "@practice-lab/sdk/spaced";
import {
  recentMissed,
  sourceKey,
  type DrillSource,
  type SessionRecord,
} from "./routines/routines";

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

/** What each past outcome of this very drill named, right or missed: its settings are the ones asked for now. */
function askedBy(sessions: readonly SessionRecord[], drillId: string) {
  return new Set(
    sessions.flatMap((session) =>
      session.drills
        .filter((outcome) => outcome.drillId === drillId)
        .flatMap(({ result }) => [
          ...(result?.missed ?? []),
          ...(result?.correctItems ?? []),
        ]),
    ),
  );
}

/**
 * What a drill brings back this time. For tools that report correctItems: the items due now, lowest
 * box first, then the longest overdue. For tools that only report misses: what they missed most in
 * their last few sessions, as before (all in box 1).
 * What this drill itself asked before comes first (`drillId`): another drill of the same tool may be in a mode this
 * one can't ask about (chords, for a drill on intervals).
 */
export function dueReview(
  sessions: readonly SessionRecord[],
  source: DrillSource,
  now = Date.now(),
  limit = REVIEW_LIMIT,
  drillId?: string,
): ScheduledItem[] {
  const { items, spaced } = reviewSchedule(sessions, source);
  if (spaced) {
    const own = drillId ? askedBy(sessions, drillId) : new Set<string>();
    return items
      .filter((item) => item.due <= now)
      .sort(
        (a, b) =>
          Number(own.has(b.item)) - Number(own.has(a.item)) ||
          a.box - b.box ||
          a.due - b.due ||
          b.misses - a.misses,
      )
      .slice(0, limit);
  }
  const byItem = new Map(items.map((item) => [item.item, item]));
  const own = sessions.map((session) => ({
    ...session,
    drills: session.drills.filter((outcome) => outcome.drillId === drillId),
  }));
  const missed = new Set([
    ...recentMissed(own, source, limit),
    ...recentMissed([...sessions], source, limit),
  ]);
  return [...missed].slice(0, limit).map((item) => byItem.get(item)!);
}

/** The most right items a result holds (protocol, SessionResultSchema): a full list may have left some out. */
const RIGHT_ITEMS_MOST = 60;

/** How the items a drill brought back went, by what its tool reported: only what it says itself. */
export function reviewedOutcome(
  reviewed: readonly string[],
  result: SessionResult | null,
): { still: string[]; known: string[]; unasked: string[] } {
  const missed = new Set(result?.missed);
  const right = new Set(result?.correctItems);
  const rest = reviewed.filter((item) => !missed.has(item) && !right.has(item));
  return {
    still: reviewed.filter((item) => missed.has(item)),
    known: reviewed.filter((item) => right.has(item) && !missed.has(item)),
    // A tool that names no right items can't tell one that went well from one it never asked.
    unasked: right.size && right.size < RIGHT_ITEMS_MOST ? rest : [],
  };
}
