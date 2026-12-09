import { describe, expect, it } from "vitest";
import { needsConnection, onlineOnlyFeature } from "./offline";

describe("pages that need a connection", () => {
  it("names Community and Live lessons", () => {
    expect(onlineOnlyFeature("/community")).toBe("Community");
    expect(onlineOnlyFeature("/community/abc")).toBe("Community");
    expect(onlineOnlyFeature("/discover")).toBe("Community");
    expect(onlineOnlyFeature("/u/someone")).toBe("Community");
    expect(onlineOnlyFeature("/posts/new")).toBe("Community");
    expect(onlineOnlyFeature("/live")).toBe("Live lessons");
    expect(onlineOnlyFeature("/live/room1")).toBe("Live lessons");
  });

  it("leaves the pages that work offline alone", () => {
    for (const path of [
      "/",
      "/tools",
      "/templates",
      "/templates/metronome",
      "/t/abc",
      "/practice/two-minute-drill",
      "/settings",
      "/lessons",
      "/liveliness",
      "/user",
    ])
      expect(onlineOnlyFeature(path)).toBeNull();
  });

  it("says it plainly", () => {
    expect(needsConnection("Community")).toBe(
      "Community needs a connection. Templates and your saved tools still work offline.",
    );
  });
});
