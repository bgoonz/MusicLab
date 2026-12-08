import { describe, expect, it } from "vitest";
import { ADS_ISSUES, ADS_LINKS, ADS_REVIEW } from "./advertising";

describe("advertising snapshot", () => {
  it("stays a dated manual review, with dashboards rather than a live feed", () => {
    expect(ADS_REVIEW.checked).toBe("December 7, 2026");
    expect(ADS_REVIEW.account).toBe("541-016-8637");
    expect(ADS_REVIEW.campaign).toBe("Practice Lab Campaign");
    expect(ADS_REVIEW.budget).toBe("$50 campaign total");
    expect(ADS_REVIEW.status).toContain("Enabled");
    expect(ADS_REVIEW.status).toContain("Search only");
    expect(ADS_ISSUES.map((issue) => issue.title)).toContain(
      "Ad now lands on the silent-bar drill",
    );
    expect(ADS_LINKS.every((link) => link.url.startsWith("https://"))).toBe(
      true,
    );
    expect(ADS_LINKS[0]).toMatchObject({
      label: "Campaigns — status, budget and pause",
      url: "https://ads.google.com/aw/campaigns?ocid=667684736",
    });
    expect(ADS_LINKS.some((link) => link.label.startsWith("Billing"))).toBe(
      true,
    );
  });
});
