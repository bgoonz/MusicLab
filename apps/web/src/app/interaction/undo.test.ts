import { afterEach, describe, expect, it, vi } from "vitest";
import {
  currentUndo,
  dismissUndo,
  showNotice,
  showUndo,
  subscribeUndo,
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
