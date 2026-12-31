import { afterEach, describe, expect, it, vi } from "vitest";
import {
  currentUndo,
  dismissUndo,
  pressUndo,
  runUndo,
  showNotice,
  showUndo,
  showUndoFirst,
  subscribeUndo,
  undoInTime,
  undoWork,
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

it("lets a failed undo be pressed again, and then only until it worked", async () => {
  const onUndo = vi
    .fn(async () => {})
    .mockRejectedValueOnce(new Error("offline"));
  showUndo({ message: "Removed A", onUndo });
  const note = currentUndo()!;
  await expect(undoInTime(note, () => {})).rejects.toThrow("offline");
  expect(await undoInTime(note, () => {})).toBe(true);
  expect(await undoInTime(note, () => {})).toBe(false);
  expect(onUndo).toHaveBeenCalledTimes(2);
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

it("keeps how Undo is doing with the message, for whichever place it is drawn in", async () => {
  let fail = (_: Error) => {};
  const onUndo = () => new Promise<void>((_, reject) => (fail = reject));
  showUndo({ message: "Removed A", onUndo });
  const late = vi.fn();
  const pressed = pressUndo(currentUndo()!, late);
  expect(undoWork()).toBe("busy");
  fail(new Error("denied"));
  await pressed;
  expect(undoWork()).toBe("failed");
  expect(late).not.toHaveBeenCalled();
  // Another message starts afresh.
  showUndo({ message: "Removed B", onUndo });
  expect(undoWork()).toBe("");
  // Closed while at work: told apart from it.
  const closed = pressUndo(currentUndo()!, late);
  dismissUndo();
  fail(new Error("denied"));
  await closed;
  expect(late).toHaveBeenCalledOnce();
  expect(undoWork()).toBe("");
});

describe("a removal nothing can bring back", () => {
  const removal = () => {
    const options = { message: "Gone", onUndo: vi.fn(), forGood: vi.fn() };
    showUndoFirst(options);
    return options;
  };

  it("waits for Undo to go, however it goes", () => {
    const closed = removal();
    expect(closed.forGood).not.toHaveBeenCalled();
    dismissUndo();
    expect(closed.forGood).toHaveBeenCalledOnce();
    const replaced = removal();
    showNotice("Something else");
    expect(replaced.forGood).toHaveBeenCalledOnce();
    expect(closed.forGood).toHaveBeenCalledOnce();
  });

  it("never happens after an Undo that failed either", async () => {
    const { onUndo, forGood } = removal();
    onUndo.mockRejectedValueOnce(new Error("no"));
    await runUndo(currentUndo()!).catch(() => {});
    dismissUndo();
    expect(forGood).not.toHaveBeenCalled();
  });

  it("never happens after Undo", async () => {
    const { onUndo, forGood } = removal();
    await runUndo(currentUndo()!);
    dismissUndo();
    expect(onUndo).toHaveBeenCalledOnce();
    expect(forGood).not.toHaveBeenCalled();
  });
});
