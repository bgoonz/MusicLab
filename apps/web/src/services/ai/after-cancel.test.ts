import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServerError } from "../credits/paid-limit";
import { afterCancel, noteCancel } from "./after-cancel";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const busy = () => new ServerError("Another request is running.", "busy");
const going = () => new AbortController().signal;

it("a request refused because the cancelled one is still stopping is asked again", async () => {
  noteCancel();
  const ask = vi.fn(async () => "notes");
  ask.mockRejectedValueOnce(busy()).mockRejectedValueOnce(busy());
  const answer = afterCancel(going(), ask);
  await vi.advanceTimersByTimeAsync(4_000);
  expect(await answer).toBe("notes");
  expect(ask).toHaveBeenCalledTimes(3);
});

it("gives up after three more tries, and at once when nothing was cancelled lately or for another reason", async () => {
  noteCancel();
  const ask = vi.fn(async () => Promise.reject(busy()));
  const answer = afterCancel(going(), ask).catch((e: Error) => e.message);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await answer).toBe("Another request is running.");
  expect(ask).toHaveBeenCalledTimes(4);

  const other = vi.fn(async () => Promise.reject(new Error("no")));
  await expect(afterCancel(going(), other)).rejects.toThrow("no");
  expect(other).toHaveBeenCalledTimes(1);

  await vi.advanceTimersByTimeAsync(30_000);
  ask.mockClear();
  await expect(afterCancel(going(), ask)).rejects.toThrow("Another");
  expect(ask).toHaveBeenCalledTimes(1);
});
