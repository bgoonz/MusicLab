import { expect, it, vi } from "vitest";
import { reportPracticeOpen, reportPracticeResult } from "../firebase";

// Analytics off (tests, localhost, the apps, a site with no measurement ID): the page's calls do
// nothing at all, not even a sessionStorage write, and never throw into practice.
it("does nothing when analytics is off", () => {
  const setItem = vi.spyOn(Storage.prototype, "setItem");
  const getItem = vi.spyOn(Storage.prototype, "getItem");
  expect(() => {
    reportPracticeOpen("gap-click-ramp");
    reportPracticeResult(
      "gap-click-ramp",
      { measurements: { "silent-bar cycle": 1 } },
      3,
    );
    reportPracticeOpen("not-a-template");
  }).not.toThrow();
  expect(setItem).not.toHaveBeenCalled();
  expect(getItem).not.toHaveBeenCalled();
});
