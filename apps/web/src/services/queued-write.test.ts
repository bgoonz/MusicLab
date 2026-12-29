import { describe, expect, it } from "vitest";
import { sentOrQueued } from "./queued-write";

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
