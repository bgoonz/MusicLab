import { describe, expect, it } from "vitest";
import {
  spaced,
  spacedBox,
  spacedFromBox,
  spacedRecall,
  spacedReview,
  MAXIMUM_DAYS,
} from "./spaced";

const DAY = 86_400_000;
const start = new Date(2026, 11, 1, 9, 0).getTime();

/** Answer right on each due date, `times` times; the waits in days. */
function waits(times: number) {
  let memory = null;
  let now = start;
  const days: number[] = [];
  for (let i = 0; i < times; i++) {
    const step = spacedReview(memory, true, now);
    memory = step.memory;
    days.push(step.days);
    now = step.due + 10 * 3_600_000;
  }
  return days;
}

describe("spacedReview", () => {
  it("makes an item wait longer each time it comes back right", () => {
    const days = waits(5);
    for (let i = 1; i < days.length; i++)
      expect(days[i]).toBeGreaterThan(days[i - 1]!);
    expect(days[0]).toBeGreaterThanOrEqual(1);
  });

  it("brings a missed item back straight away, in box 1", () => {
    const known = spacedReview(
      spacedReview(null, true, start).memory,
      true,
      start + 5 * DAY,
    );
    const miss = spacedReview(known.memory, false, start + 30 * DAY);
    expect(miss).toMatchObject({ due: start + 30 * DAY, days: 0, box: 1 });
    expect(miss.memory.s).toBeLessThan(known.memory.s);
    // After a miss the next right answer waits less than it did before the miss.
    const again = spacedReview(miss.memory, true, start + 30 * DAY + 60_000);
    expect(again.days).toBeLessThan(known.days);
  });

  it("waits whole days from the start of the day it was seen", () => {
    const late = new Date(2026, 11, 1, 23, 30).getTime();
    const step = spacedReview(null, true, late);
    expect(step.due).toBe(new Date(2026, 11, 1 + step.days).getTime());
  });

  it("is due at the start of a day when the clocks change on the way", () => {
    const zone = process.env.TZ;
    process.env.TZ = "America/New_York";
    try {
      for (const seen of [new Date(2026, 10, 1, 9), new Date(2026, 2, 8, 0)]) {
        const step = spacedReview(null, true, seen.getTime());
        const due = new Date(step.due);
        expect([due.getDate(), due.getHours()]).toEqual([
          new Date(
            seen.getFullYear(),
            seen.getMonth(),
            seen.getDate() + step.days,
          ).getDate(),
          0,
        ]);
      }
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it("never waits longer than the maximum", () => {
    expect(Math.max(...waits(20))).toBeLessThanOrEqual(MAXIMUM_DAYS);
  });

  it("treats unreadable memory as a new item", () => {
    const fresh = spacedReview(null, true, start);
    expect(
      spacedReview({ s: Number.NaN, f: 1, d: 5, last: 0 }, true, start),
    ).toEqual(fresh);
    expect(spacedReview("junk" as never, true, start)).toEqual(fresh);
  });

  it("keeps memory as plain numbers", () => {
    const { memory } = spacedReview(null, true, start);
    expect(JSON.parse(JSON.stringify(memory))).toEqual(memory);
  });
});

describe("boxes and recall", () => {
  it("groups waits into boxes 1 to 5", () => {
    expect(
      [0, 1, 2, 3, 7, 8, 30, 31, 200].map((days) => spacedBox(days)),
    ).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(spacedBox(10, false)).toBe(1);
  });

  it("carries an old Leitner box over as memory of about that many days", () => {
    const fromBox4 = spacedReview(
      spacedFromBox(4, start),
      true,
      start + 7 * DAY,
    );
    const fromBox2 = spacedReview(spacedFromBox(2, start), true, start + DAY);
    expect(fromBox4.days).toBeGreaterThan(fromBox2.days);
  });

  it("estimates recall falling over time", () => {
    const { memory } = spacedReview(null, true, start);
    const soon = spacedRecall(memory, start + DAY);
    const later = spacedRecall(memory, start + 30 * DAY);
    expect(soon).toBeGreaterThan(later);
    expect(soon).toBeLessThanOrEqual(1);
    expect(spacedRecall(null)).toBe(0);
  });

  it("is what tools get as lab.spaced", () => {
    expect(Object.isFrozen(spaced)).toBe(true);
    expect(Object.keys(spaced).sort()).toEqual([
      "box",
      "fromBox",
      "recall",
      "review",
    ]);
  });
});
