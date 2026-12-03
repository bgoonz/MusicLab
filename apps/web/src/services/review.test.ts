import { describe, expect, it } from "vitest";
import type { SessionResult } from "@practice-lab/protocol";
import { LEITNER_DAYS, dueAt, dueReview, reviewSchedule } from "./review";
import { recentMissed, type DrillSource, type SessionRecord } from "./routines";

const QUIZ: DrillSource = { kind: "template", file: "interval-ear" };
const OTHER: DrillSource = { kind: "template", file: "scale-ear" };
const DAY = 86_400_000;
const start = new Date(2026, 11, 1, 9, 0).getTime();

function session(at: number, result: SessionResult, source = QUIZ): SessionRecord {
  return {
    id: `s-${at}`, ownerId: "me", routineId: "r", routineTitle: "R", startedAt: at - 60_000, endedAt: at, updatedAt: at, pickUp: "",
    drills: [{ drillId: "d", title: "Quiz", source, plannedMinutes: 5, seconds: 60, skipped: false, result }],
  };
}

describe("reviewSchedule", () => {
  it("sends misses to box 1 and moves items up a box each time they're right", () => {
    const history = [
      session(start, { missed: ["m6", "P4"], correctItems: ["M3"] }),
      session(start + DAY, { correctItems: ["m6", "M3"], missed: ["P4"] }),
      session(start + 2 * DAY, { correctItems: ["m6"] }),
      session(start + 3 * DAY, { missed: ["tritone"] }, OTHER),
    ];
    const { items, spaced } = reviewSchedule(history, QUIZ);
    expect(spaced).toBe(true);
    const box = Object.fromEntries(items.map((item) => [item.item, item.box]));
    expect(box).toEqual({ m6: 3, P4: 1, M3: 3 });
    const m6 = items.find((item) => item.item === "m6")!;
    expect(m6.misses).toBe(1);
    expect(m6.due).toBe(dueAt(3, start + 2 * DAY));
  });

  it("keeps the top box at 5 and puts a missed item straight back in box 1", () => {
    const history = Array.from({ length: 8 }, (_, i) => session(start + i * DAY, { correctItems: ["C"] }));
    expect(reviewSchedule(history, QUIZ).items[0]!.box).toBe(5);
    history.push(session(start + 9 * DAY, { missed: ["C"] }));
    expect(reviewSchedule(history, QUIZ).items[0]).toMatchObject({ box: 1, misses: 1, due: start + 9 * DAY });
  });

  it("waits whole days from the day an item was seen", () => {
    const late = new Date(2026, 11, 1, 23, 30).getTime();
    expect(dueAt(2, late)).toBe(new Date(2026, 11, 2).getTime());
    expect(dueAt(4, late)).toBe(new Date(2026, 11, 1 + LEITNER_DAYS[4]).getTime());
    expect(dueAt(1, late)).toBe(late);
  });
});

describe("dueReview", () => {
  it("brings back only what's due, lowest box first", () => {
    const history = [
      session(start, { missed: ["a", "b", "c"] }),
      session(start + DAY, { correctItems: ["a", "b"], missed: ["c"] }),
      session(start + 2 * DAY, { correctItems: ["b"] }),
    ];
    // The next morning: c (box 1) is due, a (box 2, seen a day ago) is due, b (box 3) waits three days.
    const due = dueReview(history, QUIZ, start + 3 * DAY);
    expect(due.map((item) => [item.item, item.box])).toEqual([["c", 1], ["a", 2]]);
    expect(dueReview(history, QUIZ, start + 6 * DAY).map((item) => item.item)).toEqual(["c", "a", "b"]);
  });

  it("works as before for tools that only report misses", () => {
    const history = [
      session(start, { missed: ["x"] }),
      session(start + DAY, { missed: ["y", "x"] }),
      session(start + 2 * DAY, { missed: ["y"] }),
      session(start + 3 * DAY, { missed: ["z", "y"] }),
    ];
    const due = dueReview(history, QUIZ, start + 4 * DAY);
    expect(due.map((item) => item.item)).toEqual(recentMissed(history, QUIZ));
    expect(due.every((item) => item.box === 1)).toBe(true);
  });

  it("returns nothing for a tool with no history", () => {
    expect(dueReview([], QUIZ)).toEqual([]);
  });
});
