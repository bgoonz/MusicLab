import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { addClaim, clearClaims, describeClaims, readClaims } from "./claim.mjs";
import { describeResults, readResults, recordResult } from "./checks.mjs";
import { planStatus } from "./plans.mjs";
import {
  buildRow,
  insertRow,
  parseRowArgs,
  subjectPart,
  whenCell,
} from "./rollback-row.mjs";
import { parseWorktrees } from "./status.mjs";

const root = join(import.meta.dirname, "..");
const dirs: string[] = [];
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), "coordination-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

describe("the docs layout (docs/status.md and the split handoff)", () => {
  it("keeps docs/status.md under 10 KB", () => {
    const size = statSync(join(root, "docs/status.md")).size;
    expect(
      size,
      `docs/status.md is ${size} bytes; keep it under 10 KB: replace stale lines, move detail to a plan, the log or docs/gotchas`,
    ).toBeLessThanOrEqual(10 * 1024);
  });

  it("keeps the old handoff a short pointer", () => {
    const text = readFileSync(join(root, "docs/session-handoff.md"), "utf8");
    expect(
      text.length,
      "docs/session-handoff.md is retired: status goes in docs/status.md, gotchas in docs/gotchas/, log entries in docs/log/",
    ).toBeLessThan(2000);
  });

  it("names log files by date and topic", () => {
    const bad = readdirSync(join(root, "docs/log")).filter(
      (f) =>
        f !== "README.md" &&
        !/^archive-/.test(f) &&
        !/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(f),
    );
    expect(bad, "docs/log files are named YYYY-MM-DD-<topic>.md").toEqual([]);
  });
});

describe("claims", () => {
  it("adds, lists and clears claims", () => {
    const dir = temp();
    const a = addClaim(dir, {
      who: "Claude, tuner",
      what: "templates/tuner.html",
      branch: "claude/tuner",
      worktree: "/nowhere/a",
    });
    addClaim(dir, {
      who: "Codex",
      what: "docs/plans/x.md",
      branch: "codex/x",
      worktree: dir,
    });
    expect(readClaims(dir)).toHaveLength(2);
    expect(a.id).toMatch(/^\d{4}-\d{2}-\d{2}-claude-tuner-[a-z0-9]+$/);
    expect(describeClaims(readClaims(dir)).join("\n")).toContain(
      "(worktree gone)",
    );
    expect(clearClaims(dir, (c) => c.worktree === "/nowhere/a")).toHaveLength(
      1,
    );
    expect(readClaims(dir).map((c) => c.who)).toEqual(["Codex"]);
    expect(describeClaims([])).toEqual(["(no claims)"]);
  });
});

describe("recorded checks", () => {
  it("keeps one result per check name for a tree", () => {
    const dir = temp();
    const result = {
      name: "unit",
      ok: false,
      commit: "abc1234def",
      at: "2026-12-16T18:00:00.000Z",
      command: "npx vitest run",
      seconds: 90,
    };
    recordResult(dir, "tree1", result);
    recordResult(dir, "tree1", { ...result, ok: true });
    expect(readResults(dir, "tree1").unit?.ok).toBe(true);
    expect(readResults(dir, "other")).toEqual({});
    expect(describeResults(readResults(dir, "tree1"))[0]).toMatch(
      /^passed\s+unit/,
    );
  });
});

describe("the rollback row", () => {
  it("formats the time and the row", () => {
    const when = new Date("2026-12-16T07:05:00Z");
    expect(whenCell(when)).toBe("16 Dec 07:05 UTC");
    const row = buildRow({
      when,
      what: "Fix | the tuner",
      parts: ["sandbox", "rules"],
      head: "1234567890abcdef",
      live: { sandbox: "abcdef1234567890" },
    });
    expect(row).toBe(
      '| 16 Dec 07:05 UTC | Fix \\| the tuner | sandbox, rules | `12345678` + this row | sandbox `abcdef12`, rules: the previous release (no marker; Firebase console › Firestore › Rules history) | Roll back with `node scripts/deploy.mjs <part> --rollback "<reason>"` from a checkout of the old commit, the app first. |',
    );
  });

  it("puts the row at the top of the Deploys table", () => {
    const md = "# R\n\n## Deploys\n\n| a | b |\n|---|---|\n| old | row |\n";
    expect(insertRow(md, "| new | row |")).toBe(
      "# R\n\n## Deploys\n\n| a | b |\n|---|---|\n| new | row |\n| old | row |\n",
    );
    expect(() => insertRow("# nothing", "| x |")).toThrow(/Deploys table/);
    // The real file still has the table.
    expect(() =>
      insertRow(readFileSync(join(root, "docs/rollback.md"), "utf8"), "| x |"),
    ).not.toThrow();
  });

  it("keeps the commit subject short and whole", () => {
    expect(subjectPart("Admin chat follows the split (a58bbe70): more")).toBe(
      "Admin chat follows the split",
    );
    const long = subjectPart("word ".repeat(30));
    expect(long.length).toBeLessThanOrEqual(61);
    expect(long.endsWith("word…")).toBe(true);
  });

  it("parses its arguments", () => {
    expect(parseRowArgs(["app,worker", "Fix", "--notes", "n"])).toEqual({
      parts: ["app", "worker"],
      what: "Fix",
      notes: "n",
    });
    expect(parseRowArgs(["app,web", "Fix"])).toEqual({
      error: "Unknown part: web",
    });
    expect(parseRowArgs(["app"])).toHaveProperty("error");
  });
});

describe("status and plans", () => {
  it("parses git worktree list --porcelain", () => {
    const text = [
      "worktree /repo\nHEAD aaa\nbranch refs/heads/main",
      "worktree /repo/.claude/worktrees/x\nHEAD bbb\ndetached",
      "worktree /repo/.claude/worktrees/y\nHEAD ccc\nbranch refs/heads/claude/y\nlocked claude agent",
    ].join("\n\n");
    expect(parseWorktrees(text)).toEqual([
      {
        path: "/repo",
        head: "aaa",
        branch: "main",
        locked: false,
        prunable: false,
      },
      {
        path: "/repo/.claude/worktrees/x",
        head: "bbb",
        branch: null,
        locked: false,
        prunable: false,
      },
      {
        path: "/repo/.claude/worktrees/y",
        head: "ccc",
        branch: "claude/y",
        locked: true,
        prunable: false,
      },
    ]);
  });

  it("reads a plan's status from the paragraph under its title", () => {
    expect(
      planStatus("# Plan A\n\nStatus: built,\nnot merged.\n\n## Steps\n"),
    ).toEqual({
      title: "Plan A",
      status: "Status: built, not merged.",
    });
    expect(planStatus("# B\n\n## Steps\n").status).toBe("(no status line)");
  });
});
