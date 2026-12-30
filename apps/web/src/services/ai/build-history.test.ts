import { describe, expect, it } from "vitest";
import {
  MAX_ENTRIES,
  STALE_MS,
  normalize,
  update,
  type BuildEntry,
} from "./build-history";

const entry = (
  id: string,
  startedAt: number,
  status: BuildEntry["status"] = "done",
): BuildEntry => ({
  id,
  mode: "create",
  prompt: "a drone",
  model: "m",
  status,
  startedAt,
  finishedAt: null,
  toolId: null,
  title: null,
  error: null,
});

describe("build history", () => {
  it("sorts newest first and keeps at most MAX_ENTRIES", () => {
    const many = Array.from({ length: MAX_ENTRIES + 5 }, (_, i) =>
      entry(`b${i}`, i),
    );
    const result = normalize(many, 1000);
    expect(result).toHaveLength(MAX_ENTRIES);
    expect(result[0]!.id).toBe(`b${MAX_ENTRIES + 4}`);
  });

  it("marks a run that was cut off as failed, and leaves a recent one running", () => {
    const now = 10 * STALE_MS;
    const [recent, old] = normalize(
      [entry("old", 0, "running"), entry("recent", now - 1000, "running")],
      now,
    );
    expect(recent!.status).toBe("running");
    expect(old).toMatchObject({
      status: "failed",
      error: "Interrupted (the page was closed).",
    });
  });

  it("changes only the named entry", () => {
    const result = update([entry("a", 1), entry("b", 2)], "b", {
      status: "failed",
      error: "x",
    });
    expect(result.map((e) => e.status)).toEqual(["done", "failed"]);
  });
});
