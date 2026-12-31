import { expect, it } from "vitest";
import { takeDate } from "./TakesPanel";

it("gives a take's year once it isn't this one", () => {
  const recorded = new Date(2026, 11, 31, 10, 12).getTime();
  expect(takeDate(recorded, new Date(2026, 11, 31, 23))).not.toContain("2026");
  expect(takeDate(recorded, new Date(2027, 0, 1, 1))).toContain("2026");
});
