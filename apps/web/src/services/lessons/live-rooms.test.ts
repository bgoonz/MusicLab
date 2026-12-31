import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AppUser } from "../sign-in/auth";

/** What the server has, and how it answers a write. */
let stored: Record<string, unknown> | null;
let answer: () => Promise<void>;
const written = vi.hoisted(() => vi.fn());
const removed = vi.hoisted(() => vi.fn(async () => {}));

vi.mock("firebase/firestore", () => ({
  Timestamp: { fromMillis: (ms: number) => ms },
  collection: () => ({}),
  doc: () => ({}),
  getDoc: async () => ({
    id: "room",
    exists: () => stored !== null,
    data: () => stored,
  }),
  addDoc: async (_: unknown, data: unknown) => written(data),
  setDoc: (_: unknown, data: unknown) => {
    written(data);
    return answer();
  },
  updateDoc: (_: unknown, data: unknown) => {
    written(data);
    return answer();
  },
  deleteDoc: removed,
  query: () => ({}),
  where: () => ({}),
  getDocs: async () => {
    written("read");
    return {
      empty: stored === null,
      metadata: { fromCache: false },
      docs: stored ? [{ id: "room", ref: {}, data: () => stored }] : [],
    };
  },
  writeBatch: () => ({
    delete: () => written("delete"),
    update: () => {},
    commit: async () => {},
  }),
}));

import {
  addSegment,
  createRoom,
  deleteMyRooms,
  joinRoom,
  savedTitle,
} from "./live";

const person = (id: string, name: string) =>
  ({ id, name, isGuest: false }) as AppUser;
const db = {} as never;

beforeEach(() => {
  written.mockClear();
  removed.mockClear();
  answer = async () => {};
  stored = { hostId: "ana", hostName: "Ana", guestId: null, status: "open" };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("looking at an open lesson leaves the free seat free; joining takes it", async () => {
  const ben = person("ben", "Ben");
  expect(await joinRoom(db, "room", ben, false)).toMatchObject({
    role: "guest",
    room: { guestId: null },
  });
  expect(written).not.toHaveBeenCalled();
  expect(await joinRoom(db, "room", ben)).toMatchObject({
    role: "guest",
    room: { guestId: "ben", guestName: "Ben" },
  });
  expect(written).toHaveBeenCalledTimes(1);
});

it("someone who pressed Join a moment too late is told the lesson is full", async () => {
  answer = () =>
    Promise.reject(
      Object.assign(new Error("no"), { code: "permission-denied" }),
    );
  expect(await joinRoom(db, "room", person("cy", "Cy"))).toEqual({
    error: "full",
  });
});

it("a lesson isn't started offline, nor later on when nothing answered", async () => {
  vi.stubGlobal("navigator", { onLine: false });
  await expect(createRoom(db, person("ana", "Ana"), "")).rejects.toMatchObject({
    code: "unavailable",
  });
  expect(written).not.toHaveBeenCalled();

  vi.stubGlobal("navigator", { onLine: true });
  vi.useFakeTimers();
  answer = () => new Promise(() => {});
  const start = createRoom(db, person("ana", "Ana"), "");
  const told = expect(start).rejects.toMatchObject({ code: "unavailable" });
  await vi.advanceTimersByTimeAsync(20_000);
  await told;
  expect(removed).toHaveBeenCalledTimes(1);
});

it("a lesson without a title is saved under the other person's name", async () => {
  const room = await createRoom(db, person("ana", "Ana"), " ");
  expect(savedTitle(room, "ana")).toBe("Lesson with Ana");
  const joined = { ...room, guestName: "Ben" };
  expect(savedTitle(joined, "ana")).toBe("Lesson with Ben");
  expect(savedTitle(joined, "ben")).toBe("Lesson with Ana");
  expect(savedTitle({ ...joined, title: "Thirds" }, "ana")).toBe("Thirds");
});

it("a phrase keeps the time it's given, in the host's clock", async () => {
  await addSegment(db, "room", person("ben", "Ben"), "Yes", 40_000);
  expect(written.mock.calls[0]![0]).toMatchObject({ text: "Yes", at: 40_000 });
});

it("deleting the host's account ends a lesson still open before its transcript goes", async () => {
  await deleteMyRooms(db, "ana");
  const steps = written.mock.calls.map(([step]) => step as unknown);
  const end = steps.findIndex(
    (step) => (step as { status?: string }).status === "ended",
  );
  expect(end).toBeGreaterThan(-1);
  expect(steps.indexOf("delete")).toBeGreaterThan(end);

  written.mockClear();
  stored = { ...stored, status: "ended" };
  await deleteMyRooms(db, "ana");
  expect(written).not.toHaveBeenCalledWith(
    expect.objectContaining({ status: "ended" }),
  );
});
