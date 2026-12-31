import { afterEach, expect, it, vi } from "vitest";
import { currentUndo, dismissUndo, runUndo, showUndo } from "../../app/interaction/undo-and-retry/undo";
import { isLeaving, removeRecording } from "./remove-recording";

afterEach(() => dismissUndo());

function remove(id: string, erase = vi.fn(async (_id: string) => {})) {
  const changed = vi.fn();
  removeRecording(id, changed, erase);
  return { changed, erase };
}

it("takes a recording off the list at once, and erases it only when Undo has gone", async () => {
  const { changed, erase } = remove("a");
  expect(isLeaving("a")).toBe(true);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(erase).not.toHaveBeenCalled();
  dismissUndo();
  expect(erase).toHaveBeenCalledWith("a");
  await vi.waitFor(() => expect(isLeaving("a")).toBe(false));
});

it("erases it when another message takes Undo's place", () => {
  const { erase } = remove("b");
  showUndo({ message: "Something else", onUndo: () => {} });
  expect(erase).toHaveBeenCalledTimes(1);
});

it("brings it back with Undo, and never erases it", async () => {
  const { changed, erase } = remove("c");
  await runUndo(currentUndo()!);
  expect(isLeaving("c")).toBe(false);
  expect(changed).toHaveBeenCalledTimes(2);
  dismissUndo();
  expect(erase).not.toHaveBeenCalled();
});

it("lists it again and says so when it couldn't be erased", async () => {
  remove(
    "d",
    vi.fn(() => Promise.reject(new Error("blocked"))),
  );
  dismissUndo();
  await vi.waitFor(() =>
    expect(currentUndo()?.message).toContain("Couldn't delete the recording."),
  );
  expect(isLeaving("d")).toBe(false);
});
