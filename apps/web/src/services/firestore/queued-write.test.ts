import { afterEach, describe, expect, it, vi } from "vitest";
import {
  inTurn,
  known,
  readInTime,
  sendNow,
  sentOrQueued,
  stillThere,
} from "./queued-write";

describe("waiting for a write (Firestore answers only once the server has it)", () => {
  it("goes on when the server doesn't answer, as offline, and says it's still on its way", async () => {
    expect(await sentOrQueued(new Promise(() => {}), 5)).toBe(false);
  });

  it("says a write was sent, and passes on a refusal", async () => {
    expect(await sentOrQueued(Promise.resolve("x"), 1000)).toBe(true);
    await expect(
      sentOrQueued(Promise.reject(new Error("denied")), 1000),
    ).rejects.toThrow("denied");
  });

  it("a refusal after the wait is nobody's unhandled error", async () => {
    const late = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("late")), 15),
    );
    expect(await sentOrQueued(late, 2)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
});

describe("a read before a write", () => {
  it("is null when it fails, takes too long, or the page closes before it answers", async () => {
    const never = new Promise<string>(() => {});
    expect(await readInTime(Promise.resolve("x"), 1000).answer).toBe("x");
    expect(
      await readInTime(Promise.reject(new Error("offline")), 1000).answer,
    ).toBeNull();
    expect(await readInTime(never, 5).answer).toBeNull();
    const closing = readInTime(never, 60_000);
    closing.stop();
    expect(await closing.answer).toBeNull();
  });
});

describe("writes in order", () => {
  it("queues the rest at once after the first that gets no answer, and can wait for ever", async () => {
    const never = vi.fn(() => new Promise(() => {}));
    await inTurn([async () => {}, never, never, never], 5);
    expect(never).toHaveBeenCalledTimes(3);
    let done = false;
    void inTurn([never], Infinity).then(() => (done = true));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(done).toBe(false);
  });

  it("stops at one the server refuses", async () => {
    const after = vi.fn(async () => {});
    const refused = () => Promise.reject(new Error("denied"));
    await expect(inTurn([refused, after], 1000)).rejects.toThrow("denied");
    expect(after).not.toHaveBeenCalled();
  });
});

describe("a write other people see", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("is refused offline instead of passing for done", async () => {
    const write = vi.fn(async () => {});
    vi.stubGlobal("navigator", { onLine: false });
    await expect(sendNow(write)).rejects.toMatchObject({ code: "unavailable" });
    expect(write).not.toHaveBeenCalled();
    vi.stubGlobal("navigator", { onLine: true });
    await sendNow(write);
    expect(write).toHaveBeenCalledOnce();
  });
});

it("an empty list from this device alone isn't 'there are none'", () => {
  const list = (empty: boolean, fromCache: boolean) => ({
    empty,
    metadata: { fromCache },
  });
  expect(() => known(list(true, true))).toThrow(
    expect.objectContaining({ code: "unavailable" }),
  );
  for (const [empty, fromCache] of [
    [true, false],
    [false, true],
  ] as const) {
    const one = list(empty, fromCache);
    expect(known(one)).toBe(one);
  }
});

it("a record deleted elsewhere since isn't there to edit; one that can't be read is", async () => {
  const mine = { id: "a", title: "Mine" };
  const stored = { id: "a", title: "Theirs" };
  expect(await stillThere({ get: async () => stored }, mine)).toBe(stored);
  expect(await stillThere({ get: async () => null }, mine)).toBeNull();
  const offline = { get: () => Promise.reject(new Error("offline")) };
  expect(await stillThere(offline, mine)).toBe(mine);
});
