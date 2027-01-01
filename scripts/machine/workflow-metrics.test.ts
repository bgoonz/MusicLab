import { it, expect } from "vitest";
import { summary } from "./workflow-metrics.mjs";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

it("distinguishes queue and execution time across successful and unsuccessful attempts", () => {
  expect(
    summary([
      { job: "checks", queue: 6, run: 2, code: 0 },
      { job: "checks", queue: 0, run: 7, code: 1 },
    ]),
  ).toEqual([
    "checks 2 runs, 1 unsuccessful, queue p50/p90 0/6s, run p50/p90 2/7s",
  ]);
});
it.runIf(process.platform === "darwin")(
  "preserves the exit code and logs no arguments, including nested calls",
  () => {
    const dir = mkdtempSync(join(tmpdir(), "heavy-test-"));
    try {
      const wrapper = join(import.meta.dirname, "../heavy.sh");
      const env = {
        ...process.env,
        PRACTICE_LAB_SHARED_DIR: dir,
        PRACTICE_LAB_HEAVY_DIR: dir,
        PRACTICE_LAB_HEAVY_HELD: "",
        PRACTICE_LAB_HEAVY_MIN_FREE: "0",
        // Not the load gate's test (heavy.test.ts): a busy Mac mustn't make this one wait.
        PRACTICE_LAB_HEAVY_MAX_LOAD: "1000",
        PRACTICE_LAB_HEAVY_SLOTS: "1",
      };
      const result = spawnSync(
        wrapper,
        [wrapper, "sh", "-c", "exit 75", "never-log-me"],
        { env, timeout: 8000 },
      );
      expect(result.status).toBe(75);
      const text = readFileSync(join(dir, "heavy.jsonl"), "utf8").trim();
      expect(text).not.toContain("never-log-me");
      expect(JSON.parse(text)).toMatchObject({
        job: "other",
        slot: 1,
        code: 75,
      });
      expect(
        execFileSync(
          process.execPath,
          [join(import.meta.dirname, "workflow-metrics.mjs")],
          { env, encoding: "utf8" },
        ),
      ).toContain("1 unsuccessful");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  12000,
);
