import { describe, expect, it } from "vitest";
import type { SessionResult } from "@practice-lab/protocol";
import { spacedReview } from "@practice-lab/sdk/spaced";
import { dueReview, reviewSchedule, reviewedOutcome } from "./review";
import { recentMissed, type DrillSource, type SessionRecord } from "./routines/routines";

const QUIZ: DrillSource = { kind: "template", file: "interval-ear" };
const OTHER: DrillSource = { kind: "template", file: "staff-writer" };
const DAY = 86_400_000;
const start = new Date(2026, 11, 1, 9, 0).getTime();

function session(
  at: number,
  result: SessionResult,
  source = QUIZ,
): SessionRecord {
  return {
    id: `s-${at}`,
    ownerId: "me",
    routineId: "r",
    routineTitle: "R",
    startedAt: at - 60_000,
    endedAt: at,
    updatedAt: at,
    pickUp: "",
    drills: [
      {
        drillId: "d",
        title: "Quiz",
        source,
        plannedMinutes: 5,
        seconds: 60,
        skipped: false,
        result,
      },
    ],
  };
}

describe("reviewSchedule", () => {
  it("replays each session as one FSRS review per item", () => {
    const history = [
      session(start, { missed: ["m6", "P4"], correctItems: ["M3"] }),
      session(start + DAY, { correctItems: ["m6", "M3"], missed: ["P4"] }),
      session(start + 2 * DAY, { correctItems: ["m6"] }),
      session(start + 3 * DAY, { missed: ["tritone"] }, OTHER),
    ];
    const { items, spaced } = reviewSchedule(history, QUIZ);
    expect(spaced).toBe(true);
    const byItem = Object.fromEntries(items.map((item) => [item.item, item]));
    expect(Object.keys(byItem).sort()).toEqual(["M3", "P4", "m6"]);
    expect(byItem.P4).toMatchObject({ box: 1, misses: 2, due: start + DAY });
    // m6: missed, then right twice. Its due date is what FSRS gives for that history.
    let memory = spacedReview(null, false, start).memory;
    memory = spacedReview(memory, true, start + DAY).memory;
    const last = spacedReview(memory, true, start + 2 * DAY);
    expect(byItem.m6).toMatchObject({
      misses: 1,
      due: last.due,
      box: last.box,
      seen: start + 2 * DAY,
    });
    // M3 was never missed, so it waits longer than m6.
    expect(byItem.M3!.due).toBeGreaterThan(start + 2 * DAY);
    expect(byItem.M3!.misses).toBe(0);
  });

  it("waits longer while an item keeps coming back right, and resets to box 1 on a miss", () => {
    const history: SessionRecord[] = [];
    let at = start;
    for (let i = 0; i < 6; i++) {
      history.push(session(at, { correctItems: ["C"] }));
      at = reviewSchedule(history, QUIZ).items[0]!.due + DAY / 2;
    }
    const known = reviewSchedule(history, QUIZ).items[0]!;
    expect(known.box).toBeGreaterThanOrEqual(4);
    history.push(session(at, { missed: ["C"] }));
    expect(reviewSchedule(history, QUIZ).items[0]).toMatchObject({
      box: 1,
      misses: 1,
      due: at,
    });
  });

  it("counts a miss when an item is reported both missed and right", () => {
    const { items } = reviewSchedule(
      [session(start, { missed: ["x"], correctItems: ["x"] })],
      QUIZ,
    );
    expect(items).toEqual([
      expect.objectContaining({ item: "x", box: 1, misses: 1 }),
    ]);
  });
});

describe("dueReview", () => {
  it("brings back only what's due, lowest box first", () => {
    const history = [
      session(start, { missed: ["a", "b", "c"] }),
      session(start + DAY, { correctItems: ["a", "b"], missed: ["c"] }),
      session(start + 2 * DAY, { correctItems: ["b"] }),
    ];
    // Right after the last session: c (missed) is due, and a, right once a day after a miss, waited
    // its one day. b, right twice in a row, still waits.
    const right = dueReview(history, QUIZ, start + 2 * DAY + 60_000);
    expect(right.map((item) => [item.item, item.box])).toEqual([
      ["c", 1],
      ["a", 2],
    ]);
    // Much later all three are due, c (box 1) first.
    const later = dueReview(history, QUIZ, start + 400 * DAY);
    expect(later[0]!.item).toBe("c");
    expect(later.map((item) => item.item).sort()).toEqual(["a", "b", "c"]);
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

  it("lets go of an old miss after five sessions without one", () => {
    const right = { attempts: 10, correct: 10 };
    const history = [
      session(start, { missed: ["perfect 4th down"] }),
      ...[1, 2, 3, 4].map((day) => session(start + day * DAY, right)),
    ];
    expect(recentMissed(history, QUIZ)).toEqual(["perfect 4th down"]);
    history.push(session(start + 5 * DAY, right));
    expect(recentMissed(history, QUIZ)).toEqual([]);
  });

  it("returns nothing for a tool with no history", () => {
    expect(dueReview([], QUIZ)).toEqual([]);
  });
});

describe("two drills of one tool in different modes", () => {
  const of = (drillId: string, at: number, result: SessionResult) => {
    const made = session(at, result);
    made.drills[0]!.drillId = drillId;
    return made;
  };
  const chords = Array.from({ length: 14 }, (_, i) => `chord ${i}`);

  it("brings back this drill's own first, however old the other's are", () => {
    const history = [
      of("chords", start, { missed: chords, correctItems: [] }),
      of("intervals", start + DAY, { missed: ["m6"], correctItems: ["P5"] }),
    ];
    const due = (drillId?: string) =>
      dueReview(history, QUIZ, start + 2 * DAY, 12, drillId).map((d) => d.item);
    expect(due("intervals")[0]).toBe("m6");
    expect(due("intervals")).toHaveLength(12);
    expect(due("chords")).not.toContain("m6");
  });

  it("also for a tool that only names misses", () => {
    const history = [
      of("intervals", start, { missed: ["m6"] }),
      ...[1, 2, 3, 4, 5].map((n) =>
        of("chords", start + n * DAY, { missed: chords }),
      ),
    ];
    const due = dueReview(history, QUIZ, start + 9 * DAY, 12, "intervals");
    expect(due[0]!.item).toBe("m6");
    expect(due).toHaveLength(12);
  });
});

describe("how the items brought back went", () => {
  it("says only what the tool reported", () => {
    expect(
      reviewedOutcome(["a", "b", "c"], {
        missed: ["a"],
        correctItems: ["a", "b"],
      }),
    ).toEqual({ still: ["a"], known: ["b"], unasked: ["c"] });
  });

  it("claims nothing about the rest when the tool names no right items, or there is no result", () => {
    const nothing = { still: [], known: [], unasked: [] };
    expect(reviewedOutcome(["a"], { attempts: 4 })).toEqual(nothing);
    expect(reviewedOutcome(["a"], null)).toEqual(nothing);
  });
});
