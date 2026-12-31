import { describe, expect, it } from "vitest";
import { lastPracticedByTool, lastUse } from "./practiced";
import type { SessionRecord } from "./routines/routines";

const session = (
  id: string,
  endedAt: number,
  freePlay?: { tool: string; title: string; seconds: number },
): SessionRecord =>
  ({
    id,
    ownerId: "u1",
    updatedAt: endedAt,
    routineId: freePlay ? "" : "r1",
    routineTitle: "x",
    startedAt: endedAt - 1000,
    endedAt,
    drills: [],
    pickUp: "",
    ...(freePlay ? { freePlay } : {}),
  }) as SessionRecord;

describe("lastPracticedByTool", () => {
  it("keeps the latest sitting's end for each tool", () => {
    const map = lastPracticedByTool([
      session("1", 100, { tool: "tool:a", title: "A", seconds: 90 }),
      session("2", 300, { tool: "tool:a", title: "A", seconds: 90 }),
      session("3", 200, {
        tool: "template:metronome",
        title: "M",
        seconds: 90,
      }),
    ]);
    expect(map.get("tool:a")).toBe(300);
    expect(map.get("template:metronome")).toBe(200);
  });

  it("ignores a routine's session: it names no tool", () => {
    expect(lastPracticedByTool([session("1", 100)]).size).toBe(0);
  });
});

describe("lastUse", () => {
  it("says Practiced only when practice was recorded", () => {
    expect(lastUse(500, 900)).toEqual({ kind: "practiced", at: 500 });
  });
  it("says Opened for a tool that was only opened", () => {
    expect(lastUse(undefined, 900)).toEqual({ kind: "opened", at: 900 });
  });
  it("says nothing for a tool never used here", () => {
    expect(lastUse(undefined, undefined)).toBeNull();
    expect(lastUse(undefined, 0)).toBeNull();
  });
});
