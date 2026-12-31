import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addSlot,
  changeWeek,
  emptyWeek,
  withDay,
  type CalendarWeek,
} from "./calendar";

/** What the calendar sends to the account (firestore-rules.test.ts sends the same to the real rules). */
const sent = vi.fn();
let stored: unknown;
vi.mock("firebase/firestore", () => ({
  collection: () => ({}),
  doc: (_parent: unknown, id: string) => id,
  getDoc: async () => ({
    exists: () => stored !== undefined,
    data: () => stored,
  }),
  arrayUnion: (...items: unknown[]) => ({ add: items }),
  runTransaction: async () => {
    throw Object.assign(new Error("offline"), { code: "unavailable" });
  },
  setDoc: async (...write: unknown[]) => void sent("set", ...write),
  updateDoc: async (...write: unknown[]) => void sent("update", ...write),
}));

const { FirestoreRecords } = await import("../../firestore/firestore");

const planMonday = () =>
  changeWeek(
    new FirestoreRecords<CalendarWeek>({} as never, "u", "calendar"),
    "2026-W49",
    "u",
    (week) => withDay(week, "2026-11-30", (day) => addSlot(day, "etude")),
  );
const MONDAY = { slots: [{ routineId: "etude" }], rest: false, note: "" };

describe("a change to a week with no answer from the account", () => {
  beforeEach(() => sent.mockClear());

  it("sends the one day", async () => {
    stored = emptyWeek("2026-W49", "u");
    await planMonday();
    expect(sent.mock.calls).toEqual([
      [
        "update",
        "2026-W49",
        { "days.mon": MONDAY, updatedAt: expect.any(Number) },
      ],
    ]);
  });

  it("adds to a new week, and makes a whole one where there is none", async () => {
    stored = undefined;
    await planMonday();
    const nothing = { add: [] };
    const other = { slots: nothing };
    expect(sent.mock.calls).toEqual([
      [
        "set",
        "2026-W49",
        {
          id: "2026-W49",
          ownerId: "u",
          updatedAt: expect.any(Number),
          chat: nothing,
          days: {
            mon: MONDAY,
            tue: other,
            wed: other,
            thu: other,
            fri: other,
            sat: other,
            sun: other,
          },
        },
        { merge: true },
      ],
    ]);
  });
});
