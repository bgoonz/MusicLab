import { describe, expect, it } from "vitest";
import { settleInterrupted, sortNewest, type BuildEntry } from "./builds";

const entry = (id: string, status: BuildEntry["status"], createdAt = 1): BuildEntry =>
  ({ id, ownerId: "guest", updatedAt: createdAt, createdAt, prompt: `prompt ${id}`, status });

describe("build history", () => {
  it("marks builds that were running when the page closed as canceled, and keeps running ones", () => {
    const entries = [entry("a", "building"), entry("b", "building"), entry("c", "built"), entry("d", "failed")];
    const settled = settleInterrupted(entries, new Set(["b"]));
    expect(settled.map((e) => e.status)).toEqual(["canceled", "building", "built", "failed"]);
    expect(settled[0]!.error).toMatch(/closed or reloaded/);
    expect(settled[0]!.prompt).toBe("prompt a");
    // Unchanged entries are the same objects, so only changed ones are written back.
    expect(settled[2]).toBe(entries[2]);
  });

  it("lists newest first", () => {
    expect([entry("old", "built", 1), entry("new", "built", 3), entry("mid", "built", 2)].sort(sortNewest).map((e) => e.id)).toEqual(["new", "mid", "old"]);
  });
});
