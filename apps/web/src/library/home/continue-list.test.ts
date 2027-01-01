import { describe, expect, it } from "vitest";
import type { SessionRecord } from "../../services/practice/routines/routines";
import { continueList, pathForToolKey, toolKeyForPath } from "./continue-list";

const DAY = 86_400_000;
const NOW = 100 * DAY;

function played(tool: string, title: string, endedAt: number): SessionRecord {
  return {
    id: `s-${tool}-${endedAt}`,
    ownerId: "guest",
    routineId: "",
    routineTitle: "",
    startedAt: endedAt - 120_000,
    endedAt,
    drills: [],
    pickUp: "",
    updatedAt: endedAt,
    freePlay: { tool, title, seconds: 120 },
  };
}

describe("Continue on the home page (U4)", () => {
  it("names each tool address the way the practice record does", () => {
    expect(toolKeyForPath("/practice/online-metronome")).toBe(
      "template:standard-metronome",
    );
    expect(toolKeyForPath("/templates/standard-metronome?settings=x")).toBe(
      "template:standard-metronome",
    );
    expect(toolKeyForPath("/t/abc")).toBe("tool:abc");
    expect(toolKeyForPath("/community/xyz")).toBe("community:xyz");
    expect(toolKeyForPath("/settings")).toBeNull();
    expect(toolKeyForPath("/practice/not-a-page")).toBeNull();
    expect(pathForToolKey("template:standard-metronome")).toBe(
      "/practice/online-metronome",
    );
    expect(pathForToolKey("tool:abc")).toBe("/t/abc");
  });

  it("lists the newest four, one per tool, practiced or opened", () => {
    const list = continueList(
      [
        { path: "/practice/online-metronome", title: "Standard Metronome", at: NOW - DAY },
        { path: "/templates/standard-metronome", title: "Standard Metronome", at: NOW - 3 * DAY },
        { path: "/t/mine", title: "My Drill", at: NOW - 2 * DAY },
        { path: "/practice/chromatic-tuner", title: "Tuner and Drone", at: NOW - 4 * DAY },
        { path: "/practice/online-looper-pedal", title: "Looper Pedal", at: NOW - 6 * DAY },
        { path: "/about", title: "About", at: NOW },
      ],
      [
        played("template:chord-play-along", "Chord Play-Along", NOW - 5 * DAY),
        played("template:chromatic-tuner", "Tuner and Drone", NOW - 4 * DAY - 1000),
      ],
    );
    expect(list.map((item) => item.title)).toEqual([
      "Standard Metronome",
      "My Drill",
      "Tuner and Drone",
      "Chord Play-Along",
    ]);
    expect(list[0]).toMatchObject({
      path: "/practice/online-metronome",
      kind: "opened",
      at: NOW - DAY,
    });
    // Practiced, then opened again later: it says when it was practiced, and sorts by the open.
    expect(list[2]).toMatchObject({ kind: "practiced", at: NOW - 4 * DAY - 1000 });
    // Practiced on another device: opens at its practice page.
    expect(list[3]).toMatchObject({
      path: "/practice/chord-progression-play-along",
      kind: "practiced",
    });
  });

  it("leaves out tools that are gone", () => {
    const list = continueList(
      [{ path: "/t/deleted", title: "Gone", at: NOW }],
      [],
      (key) => key !== "tool:deleted",
    );
    expect(list).toEqual([]);
  });
});
