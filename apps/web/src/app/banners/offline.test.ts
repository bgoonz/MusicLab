import { describe, expect, it } from "vitest";
import {
  needsConnection,
  offlineNote,
  onlineOnlyFeature,
  pageToShow,
} from "./offline";

describe("pages that need a connection", () => {
  it("names Community and Live lessons", () => {
    expect(onlineOnlyFeature("/community")).toBe("Community");
    expect(onlineOnlyFeature("/community/abc")).toBe("Community");
    expect(onlineOnlyFeature("/discover")).toBe("Community");
    expect(onlineOnlyFeature("/u/someone")).toBe("Community");
    expect(onlineOnlyFeature("/posts/new")).toBe("Community");
    expect(onlineOnlyFeature("/profile")).toBe("Community");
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
    expect(needsConnection("Community", true)).toBe(
      "Community needs a connection. Templates and your saved tools still work offline.",
    );
    expect(offlineNote(true)).toBe(
      "Offline. Templates and your saved tools still work.",
    );
  });

  it("promises no tools on the website, which can't start one offline", () => {
    expect(needsConnection("Community", false)).toBe(
      "Community needs a connection.",
    );
    expect(offlineNote(false)).toBe(
      "Offline. An open tool still works; opening another needs a connection.",
    );
  });
});

describe("a page that needs a connection, when the connection drops", () => {
  it("stays when it was already open, and only then", () => {
    const open = pageToShow("/community/abc", true, null);
    expect(open).toBe("/community/abc");
    expect(pageToShow("/community/abc", false, open)).toBe("/community/abc");
    // Another one opened while offline says so, and going back to the first finds it closed.
    const next = pageToShow("/community/xyz", false, open);
    expect(next).toBeNull();
    expect(pageToShow("/community/abc", false, next)).toBeNull();
    expect(pageToShow("/community/abc", true, next)).toBe("/community/abc");
  });

  it("never closes a page that works offline", () => {
    expect(pageToShow("/tools", false, null)).toBe("/tools");
  });
});
