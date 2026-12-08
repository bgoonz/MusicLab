import { describe, expect, it } from "vitest";
import { announcementLive } from "./announcement";
import { budgetLevel } from "./moderation";

describe("announcementLive", () => {
  const base = {
    text: "Maintenance tonight",
    tone: "info" as const,
    until: null,
    updatedAt: 1,
  };
  it("shows an announcement with text and no end", () =>
    expect(announcementLive(base, 10)).toBe(true));
  it("hides one past its end time", () =>
    expect(announcementLive({ ...base, until: 5 }, 10)).toBe(false));
  it("hides empty text and no announcement", () => {
    expect(announcementLive({ ...base, text: "  " }, 10)).toBe(false);
    expect(announcementLive(null, 10)).toBe(false);
  });
});

describe("budgetLevel", () => {
  it("warns past 80% of the cap and is urgent past 95%", () => {
    expect(budgetLevel(5, 0, 10)).toBe("ok");
    expect(budgetLevel(7, 1, 10)).toBe("warning");
    expect(budgetLevel(9, 0.6, 10)).toBe("urgent");
    expect(budgetLevel(0, 0, 0)).toBe("urgent");
  });
});
