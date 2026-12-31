import { afterEach, expect, it, vi } from "vitest";
import { showInTab } from "./show-in-tab";

afterEach(() => void vi.useRealTimers());

const tab = () => ({
  opener: {} as unknown,
  location: { replace: vi.fn() },
  close: vi.fn(),
});

it("opens the tab in the press, before the file is read", async () => {
  vi.useFakeTimers();
  const opened = tab();
  const open = vi.fn(() => opened as unknown as Window);
  let arrive: (blob: Blob) => void = () => {};
  const shown = showInTab(
    () => new Promise((done) => (arrive = done)),
    "text/plain",
    open,
  );
  expect(open).toHaveBeenCalled();
  expect(opened.location.replace).not.toHaveBeenCalled();
  arrive(new Blob(["x"]));
  await shown;
  expect(opened.location.replace).toHaveBeenCalledWith(
    expect.stringMatching(/^blob:/),
  );
  expect(opened.opener).toBeNull();
  vi.runAllTimers();
});

it("closes the tab when the file can't be read, and says when there is none", async () => {
  const opened = tab();
  const failed = () => Promise.reject(new Error("offline"));
  await expect(
    showInTab(failed, "text/plain", () => opened as unknown as Window),
  ).rejects.toThrow("offline");
  expect(opened.close).toHaveBeenCalled();
  await expect(showInTab(failed, "text/plain", () => null)).rejects.toThrow(
    "blocked the new tab",
  );
});
