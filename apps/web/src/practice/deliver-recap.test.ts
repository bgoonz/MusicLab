import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { currentRetries } from "../app/interaction/undo-and-retry/retry-notice";
import { currentUndo, dismissUndo } from "../app/interaction/undo-and-retry/undo";
import { deliverRecap, recapMissed } from "./deliver-recap";

const refused = () =>
  Object.assign(new Error("no"), { code: "permission-denied" });
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

const clear = () => {
  dismissUndo();
  for (const note of currentRetries()) note.close();
};
beforeEach(clear);
afterEach(clear);

it("a recap that arrives says nothing", async () => {
  await deliverRecap(async () => {}, "Ana");
  expect(currentUndo()).toBeNull();
  expect(currentRetries()).toEqual([]);
});

it("a recap refused while the student waits is thrown, for the page to say", async () => {
  await expect(
    deliverRecap(() => Promise.reject(refused()), "Ana"),
  ).rejects.toMatchObject({ code: "permission-denied" });
  expect(recapMissed("Ana", refused())).toMatch(
    /^Your practice is saved, but the recap didn't reach Ana\. \S/,
  );
});

it("a recap still on its way says it hasn't arrived yet", async () => {
  await deliverRecap(() => new Promise(() => {}), "Ana", 0);
  expect(currentUndo()?.message).toContain("hasn't reached Ana yet");
  expect(currentRetries()).toEqual([]);
});

it("refused after the student left, one press sends the same recap again", async () => {
  let refuse = (_: Error) => {};
  const send = vi
    .fn<() => Promise<unknown>>()
    .mockImplementationOnce(() => new Promise((_, no) => (refuse = no)))
    .mockRejectedValueOnce(refused())
    .mockResolvedValueOnce(undefined);
  await deliverRecap(send, "Ana", 0);
  refuse(refused());
  await settle();
  expect(currentRetries()).toHaveLength(1);
  expect(currentRetries()[0]!.message).toContain("didn't reach Ana");

  // Refused again: still said, once. Then it goes.
  currentRetries()[0]!.retry();
  await settle();
  expect(currentRetries()).toHaveLength(1);
  currentRetries()[0]!.retry();
  await settle();
  expect(currentRetries()).toEqual([]);
  expect(send).toHaveBeenCalledTimes(3);
});
