import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  STALE_MS,
  formatReport,
  formatWhen,
  isResumeName,
  loadResumeRows,
  parseResume,
  parseWorktrees,
  reportHasProblems,
} from "./resume-status.mjs";

const NOW = Date.parse("2026-12-16T15:35:00Z");

function task(body: string) {
  return `---
status: paused
updated: 2026-12-16T15:35:00Z
session: Codex
branch: main
worktree: .
---

# Example

## Goal

Ship the example.

## Next

Run the checks in this worktree.

## Done

- Merged at \`9b9b02f9\`.

## Tried

- none

## Files

- docs/plans/example.md

## Leave alone

- none

## Needs a person

- none

## Verify

- npm test
${body}`;
}

function writeTask(root: string, name: string, text: string) {
  const dir = join(root, "docs", "resume");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), text);
  return join(dir, name);
}

describe("resume files", () => {
  it("ignores the template, the folder readme and finished files", () => {
    expect(isResumeName("template-first-use.md")).toBe(true);
    expect(isResumeName("_template.md")).toBe(false);
    expect(isResumeName("README.md")).toBe(false);
  });

  it("accepts a filled file and rejects an unfilled copy of the template", () => {
    expect(parseResume(task("")).issues).toEqual([]);
    const raw = parseResume(
      task("").replace(
        "Run the checks in this worktree.",
        "Replace this sentence.",
      ),
    );
    expect(raw.issues).toContain("Next is still the template sentence");
    const blank = parseResume("# no frontmatter\n");
    expect(blank.issues.length).toBeGreaterThan(0);
  });

  it("requires a real next step while the task can still be taken", () => {
    const paused = task("").replace("Run the checks in this worktree.", "none");
    expect(parseResume(paused).issues).toContain(
      "Next must be a real step while the task is active or paused",
    );
    const done = paused.replace("status: paused", "status: done");
    expect(parseResume(done).issues).not.toContain(
      "Next must be a real step while the task is active or paused",
    );
  });

  it("reads every checkout and skips the template", () => {
    const root = mkdtempSync(join(tmpdir(), "resume-"));
    writeTask(root, "_template.md", "not a task");
    writeTask(root, "README.md", "not a task");
    const path = writeTask(root, "ship.md", task(""));
    const rows = loadResumeRows([{ path: root, branch: "main" }], NOW);
    expect(rows.map((row) => row.slug)).toEqual(["ship"]);
    expect(rows[0].absPath).toBe(path);
    expect(rows[0].issues).toEqual([]);
    expect(reportHasProblems(rows)).toBe(false);
  });

  it("marks an active file with no recent update as stale", () => {
    const root = mkdtempSync(join(tmpdir(), "resume-stale-"));
    const old = new Date(NOW - STALE_MS - 60_000)
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z");
    writeTask(
      root,
      "left.md",
      task("")
        .replace("status: paused", "status: active")
        .replace("2026-12-16T15:35:00Z", old),
    );
    const rows = loadResumeRows([{ path: root, branch: "main" }], NOW);
    expect(rows[0].stale).toBe(true);
    expect(formatReport(rows)).toContain("STALE");
    expect(formatReport(rows)).toContain(rows[0].absPath);
  });

  it("points at the newer copy when two checkouts have the same task", () => {
    const older = mkdtempSync(join(tmpdir(), "resume-old-"));
    const newer = mkdtempSync(join(tmpdir(), "resume-new-"));
    writeTask(
      older,
      "ship.md",
      task("").replace("2026-12-16T15:35:00Z", "2026-12-16T12:00:00Z"),
    );
    const newerPath = writeTask(newer, "ship.md", task(""));
    const rows = loadResumeRows(
      [
        { path: older, branch: "main" },
        { path: newer, branch: "cursor/resume-ledger" },
      ],
      NOW,
    );
    const fresh = rows.find((row) => row.absPath === newerPath);
    const staleCopy = rows.find((row) => row.absPath !== newerPath);
    expect(fresh?.duplicateNote).toMatch(/Newer than/);
    expect(staleCopy?.duplicateNote).toContain(newerPath);
  });

  it("treats two checkouts of the same version as one task", () => {
    const main = mkdtempSync(join(tmpdir(), "resume-main-"));
    const extra = mkdtempSync(join(tmpdir(), "resume-extra-"));
    const mainPath = writeTask(main, "ship.md", task(""));
    const extraPath = writeTask(extra, "ship.md", task(""));
    const rows = loadResumeRows(
      [
        { path: extra, branch: "cursor/resume-ledger" },
        { path: main, branch: "main" },
      ],
      NOW,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].absPath).toBe(mainPath);
    expect(rows[0].duplicateNote).toContain(extraPath);
  });

  it("never hides divergent handoffs stamped at the same time", () => {
    const main = mkdtempSync(join(tmpdir(), "resume-main-"));
    const other = mkdtempSync(join(tmpdir(), "resume-other-"));
    writeTask(main, "ship.md", task(""));
    writeTask(other, "ship.md", task("changed"));
    const rows = loadResumeRows(
      [
        { path: main, branch: "main" },
        { path: other, branch: "other" },
      ],
      NOW,
    );
    expect(rows).toHaveLength(2);
    expect(
      rows.every((row) =>
        row.issues.some((issue: string) => issue.includes("Different contents")),
      ),
    ).toBe(true);
  });

  it("warns when Done or Tried has grown into a diary", () => {
    const fat = task(`
## Extra

- keep me
`).replace(
      "- Merged at `9b9b02f9`.",
      ["one", "two", "three", "four", "five", "six"]
        .map((word) => `- ${word}`)
        .join("\n"),
    );
    const root = mkdtempSync(join(tmpdir(), "resume-fat-"));
    writeTask(root, "fat.md", fat);
    const rows = loadResumeRows([{ path: root, branch: "main" }], NOW);
    expect(
      rows[0].warnings.some((warning: string) =>
        warning.startsWith("Done has"),
      ),
    ).toBe(true);
    expect(rows[0].issues).toEqual([]);
  });

  it("reads git's worktree list", () => {
    expect(
      parseWorktrees(
        [
          "worktree /tmp/main",
          "HEAD abc",
          "branch refs/heads/main",
          "",
          "worktree /tmp/other",
          "HEAD def",
          "detached",
          "",
        ].join("\n"),
      ),
    ).toEqual([
      { path: "/tmp/main", branch: "main" },
      { path: "/tmp/other", branch: "" },
    ]);
  });

  it("formats the clock in UTC", () => {
    expect(formatWhen(NOW)).toBe("16 Dec 15:35 UTC");
  });

  it("says when there is nothing to resume", () => {
    expect(formatReport([])).toContain("No resume files.");
    expect(formatReport([])).toContain("scripts/agents/claim.mjs");
  });
});
