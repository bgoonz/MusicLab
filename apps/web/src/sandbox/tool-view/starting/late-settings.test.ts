import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LATE_SETTINGS_MS, createLateSettings } from "./late-settings";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("holds nothing up once the settings are there", () => {
  const settings = createLateSettings();
  settings.set(true);
  expect(settings.wait()).toBeNull();
});

it("waits for settings on their way, and only for a moment", async () => {
  const settings = createLateSettings();
  const came = vi.fn();
  void settings.wait()!.then(came);
  await vi.advanceTimersByTimeAsync(100);
  expect(came).not.toHaveBeenCalled();
  settings.set(true);
  await vi.advanceTimersByTimeAsync(0);
  expect(came).toHaveBeenCalledOnce();

  // Another account's now, which never come.
  settings.set(false);
  const late = vi.fn();
  void settings.wait()!.then(late);
  await vi.advanceTimersByTimeAsync(LATE_SETTINGS_MS);
  expect(late).toHaveBeenCalledOnce();
});
