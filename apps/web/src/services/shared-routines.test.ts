import { describe, expect, it } from "vitest";
import type { CommunityRepository, PublishedTool } from "./community";
import { publishedId } from "./community";
import { newDrill } from "./routines";
import { recapFrom, toSharedDrills, UnpublishedToolsError } from "./shared-routines";

const communityWith = (ids: string[]) => ({ get: async (id: string) => (ids.includes(id) ? ({ id } as PublishedTool) : null) }) as unknown as CommunityRepository;

describe("toSharedDrills", () => {
  const template = newDrill({ kind: "template", file: "interval-ear" }, "Intervals", 5, { direction: "down" }, "minor 6ths");
  const mine = newDrill({ kind: "tool", id: "tool-1" }, "My comping drill", 10, null, "");

  it("keeps template drills with their settings and goal, and maps published tools to the community", async () => {
    const drills = await toSharedDrills([template, mine], "teacher", communityWith([publishedId("teacher", "tool-1")]));
    expect(drills[0]).toMatchObject({ source: { kind: "template", file: "interval-ear" }, settings: { direction: "down" }, goal: "minor 6ths", minutes: 5 });
    expect(drills[1]!.source).toEqual({ kind: "community", publishedId: publishedId("teacher", "tool-1") });
  });

  it("names the personal tools that need publishing first", async () => {
    await expect(toSharedDrills([template, mine], "teacher", communityWith([]))).rejects.toBeInstanceOf(UnpublishedToolsError);
    await expect(toSharedDrills([mine], "teacher", communityWith([]))).rejects.toThrow(/My comping drill/);
  });
});

describe("recapFrom", () => {
  it("sends titles, time, summaries and the note, nothing else", () => {
    const recap = recapFrom({
      id: "s1", ownerId: "student", routineId: "r", routineTitle: "Warm-up", startedAt: 0, endedAt: 600_000, updatedAt: 0, pickUp: "6ths shaky",
      drills: [{ drillId: "d", title: "Intervals", source: { kind: "template", file: "x" }, plannedMinutes: 5, seconds: 290, skipped: false, result: { summary: "8/10" } as never }],
    }, { id: "student", name: "Sam", isGuest: false }, "");
    expect(recap).toEqual({ id: "student_s1", uid: "student", name: "Sam", routineTitle: "Warm-up", endedAt: 600_000, seconds: 290, drills: [{ title: "Intervals", seconds: 290, skipped: false, summary: "8/10" }], pickUp: "6ths shaky" });
  });
});
