import { afterEach, describe, expect, it, vi } from "vitest";
import {
  currentUndo,
  dismissUndo,
  runUndo,
  showNotice,
  showUndo,
  subscribeUndo,
  undoInTime,
} from "./undo";

afterEach(() => dismissUndo());

describe("the Undo message", () => {
  it("shows one message at a time and tells listeners", () => {
    const heard = vi.fn();
    const stop = subscribeUndo(heard);
    const first = showUndo({ message: "Removed A", onUndo: () => {} });
    expect(currentUndo()).toMatchObject({
      id: first,
      message: "Removed A",
      tone: "undo",
    });
    const second = showNotice("It didn't save");
    expect(currentUndo()).toMatchObject({ id: second, tone: "notice" });
    expect(currentUndo()?.onUndo).toBeUndefined();
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
  });

  it("dismisses only the message it was asked about", () => {
    const first = showUndo({ message: "A", onUndo: () => {} });
    const second = showUndo({ message: "B", onUndo: () => {} });
    dismissUndo(first);
    expect(currentUndo()?.id).toBe(second);
    dismissUndo(second);
    expect(currentUndo()).toBeNull();
  });
});

it("runs the undo once, however often its button is pressed", async () => {
  const onUndo = vi.fn(async () => {});
  showUndo({ message: "Replaced it", onUndo });
  const note = currentUndo()!;
  expect(await Promise.all([runUndo(note), runUndo(note)])).toEqual([
    true,
    false,
  ]);
  expect(onUndo).toHaveBeenCalledOnce();
});

it("passes a failed undo on, so the message can say so", async () => {
  showUndo({
    message: "Removed A",
    onUndo: () => Promise.reject(new Error("offline")),
  });
  await expect(runUndo(currentUndo()!)).rejects.toThrow("offline");
});

it("doesn't wait for ever for an undo the server hasn't answered, and says so if it fails later", async () => {
  let fail = (_: Error) => {};
  showUndo({
    message: "Removed A",
    onUndo: () => new Promise((_, reject) => (fail = reject)),
  });
  const late = vi.fn();
  expect(await undoInTime(currentUndo()!, late, 5)).toBe(true);
  expect(late).not.toHaveBeenCalled();
  fail(new Error("denied"));
  await vi.waitFor(() => expect(late).toHaveBeenCalledOnce());
});
