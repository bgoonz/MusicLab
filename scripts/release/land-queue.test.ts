import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  fileId,
  markSolo,
  readWaiters,
  register,
  takeOutcome,
  unregister,
  writeOutcome,
} from "./land-queue.mjs";

describe("the land queue", () => {
  const made: string[] = [];
  afterEach(() => {
    for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const waiter = (branch: string, pid: number, since: string) => ({
    branch,
    parts: "app",
    what: branch,
    worktree: "/wt",
    head: "abc",
    pid,
    since,
  });

  it("lists live, unfinished, not-solo sign-ups oldest first, never the holder", () => {
    const shared = mkdtempSync(join(tmpdir(), "pl-land-queue-"));
    made.push(shared);
    const alive = (pid: number) => pid !== 99;
    register(shared, waiter("claude/b", 2, "2026-12-21T02:00:00Z"));
    register(shared, waiter("claude/a", 1, "2026-12-21T01:00:00Z"));
    register(shared, waiter("claude/dead", 99, "2026-12-21T00:00:00Z"));
    register(shared, waiter("claude/solo", 3, "2026-12-21T00:00:00Z"));
    register(shared, waiter("claude/done", 4, "2026-12-21T00:00:00Z"));
    register(shared, waiter("claude/me", 5, "2026-12-21T00:00:00Z"));
    markSolo(shared, "claude/solo");
    writeOutcome(shared, "claude/done", {
      result: "live",
      pid: 4,
      message: "m",
    });
    expect(
      readWaiters(shared, "claude/me", alive).map((w) => w.branch),
    ).toEqual(["claude/a", "claude/b"]);
    expect(fileId("claude/a b")).toBe("claude_a_b");
  });

  it("hands a result only to the process it was for, once; signing up again clears old marks", () => {
    const shared = mkdtempSync(join(tmpdir(), "pl-land-queue-"));
    made.push(shared);
    register(shared, waiter("x", 7, "t"));
    writeOutcome(shared, "x", { result: "live", pid: 7, message: "ok" });
    expect(takeOutcome(shared, "x", 8)).toBeNull();
    writeOutcome(shared, "x", { result: "live", pid: 7, message: "ok" });
    expect(takeOutcome(shared, "x", 7)?.result).toBe("live");
    expect(takeOutcome(shared, "x", 7)).toBeNull();
    markSolo(shared, "x");
    register(shared, waiter("x", 9, "t"));
    expect(readWaiters(shared, "", () => true)).toHaveLength(1);
    unregister(shared, "x", 1);
    expect(readWaiters(shared, "", () => true)).toHaveLength(1);
    unregister(shared, "x", 9);
    expect(readWaiters(shared, "", () => true)).toHaveLength(0);
  });
});
