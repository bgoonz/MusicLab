import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  denialText,
  describeClaims,
  isExempt,
  liveClaims,
  openStore,
  overlaps,
  release,
  take,
} from "./claim.mjs";
import { shellWords, writtenFiles } from "./claim-hook.mjs";
import { boardClaims, feedTail } from "./board.mjs";
import { describeResults, readResults, recordResult } from "../checks.mjs";
import { planStatus } from "../plans.mjs";
import {
  buildRow,
  insertRow,
  parseRowArgs,
  subjectPart,
  whenCell,
} from "../release/rollback-row.mjs";
import { ignoredWork, parseWorktrees, removeWorktree } from "../status.mjs";

const root = join(import.meta.dirname, "../..");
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

// Agent Skills (agentskills.io): Claude Code reads .claude/skills; Codex, Cursor, Gemini CLI and Copilot
// read .agents/skills, so each skill is linked there. Only a skill's name and description stay in every
// session's context (the body is read when the task needs it), so the description is kept short.
describe("agent skills", () => {
  const skillsDir = join(root, ".claude/skills");
  const linksDir = join(root, ".agents/skills");
  const skills = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  /** The frontmatter `description`, plain or folded (`>-`) over indented lines. */
  function description(frontmatter: string) {
    const lines = frontmatter.split("\n");
    const at = lines.findIndex((line) => line.startsWith("description:"));
    if (at < 0) return "";
    const first = lines[at]!.slice("description:".length).trim();
    const rest: string[] = [];
    for (const line of lines.slice(at + 1)) {
      if (!/^\s+\S/.test(line)) break;
      rest.push(line.trim());
    }
    return [/^[>|]-?$/.test(first) ? "" : first, ...rest].join(" ").trim();
  }

  it.each(skills)(
    "%s: a valid skill, linked for other agents, with a short description",
    (name) => {
      const text = readFileSync(join(skillsDir, name, "SKILL.md"), "utf8");
      const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "";
      expect(frontmatter, "name must match the folder").toMatch(
        new RegExp(`^name: ${name}$`, "m"),
      );
      expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      const said = description(frontmatter);
      expect(said.length, `${name}'s description`).toBeGreaterThan(20);
      expect(
        said.length,
        `${name}'s description is in every session's context: keep it to 300 characters`,
      ).toBeLessThanOrEqual(300);
      expect(
        realpathSync(join(linksDir, name)),
        `link it: ln -s ../../.claude/skills/${name} .agents/skills/${name}`,
      ).toBe(realpathSync(join(skillsDir, name)));
    },
  );

  it("links only skills that exist", () => {
    const stale = readdirSync(linksDir).filter(
      (name) => !skills.includes(name),
    );
    expect(stale, "remove links to retired skills").toEqual([]);
  });
});

describe("the docs layout", () => {
  it("keeps retired docs retired", () => {
    // Their work moved to HANDOFF.md and docs/archive (Bryan, 19 December 2026).
    const back = [
      "docs/status.md",
      "docs/session-handoff.md",
      "docs/resume",
      "docs/history",
    ].filter((path) => statSync(join(root, path), { throwIfNoEntry: false }));
    expect(
      back,
      "status goes in HANDOFF.md, finished docs in docs/archive",
    ).toEqual([]);
  });

  it("names log files by date and topic", () => {
    const bad = readdirSync(join(root, "docs/log"), {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter(
        (f) =>
          f !== "README.md" &&
          !/^archive-/.test(f) &&
          !/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(f),
      );
    expect(bad, "docs/log files are named YYYY-MM-DD-<topic>.md").toEqual([]);
  });
});

describe("claims", () => {
  const who = (holder: string, worktree = "/") => ({
    holder,
    label: holder,
    worktree,
    branch: "b",
    intent: "",
    leaseMs: 3_600_000,
  });

  it("grants, refreshes, refuses an overlap and releases", () => {
    const db = openStore(temp());
    const now = 1_000_000;
    expect(take(db, who("a"), ["templates/Looper.html"], now)).toEqual({
      ok: true,
      taken: ["templates/looper.html"],
    });
    // The same holder again only refreshes.
    expect(take(db, who("a"), ["templates/looper.html"], now + 5)).toEqual({
      ok: true,
      taken: [],
    });
    // Another holder: refused, case folded, folder claims overlap files under them.
    const refused = take(db, who("b"), ["TEMPLATES/"], now);
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(denialText(refused.conflicts)).toMatch(
        /claimed by a .*release templates\/looper\.html/,
      );
    }
    // Shared notes are never claimed, so never refused.
    expect(
      take(db, who("b"), ["docs/status.md", "docs/log/x.md"], now),
    ).toEqual({ ok: true, taken: [] });
    // Expired claims and claims whose worktree is gone don't count.
    expect(
      take(db, who("b"), ["templates/looper.html"], now + 3_600_010).ok,
    ).toBe(true);
    take(db, who("c", "/no/such/worktree"), ["a.ts"], now);
    expect(take(db, who("d"), ["a.ts"], now).ok).toBe(true);
    expect(release(db, (c) => c.holder === "b").map((c) => c.path)).toEqual([
      "templates/looper.html",
    ]);
    expect(liveClaims(db).map((c) => c.holder)).toEqual(["d"]);
    expect(describeClaims([])).toEqual(["(no claims)"]);
    db.close();
  });

  it("feeds the board: cleared stale claims are logged, and the board reads without changing", () => {
    const dir = temp();
    const db = openStore(dir);
    take(db, who("old", "/no/such/worktree"), ["a.ts"], 1000);
    take(db, who("new"), ["b.ts"], 2000);
    // Taking b.ts pruned the claim whose worktree is gone, and said so.
    expect(boardClaims(dir, 2000).map((c) => [c.path, c.stale])).toEqual([
      ["b.ts", false],
    ]);
    expect(feedTail(dir)).toEqual([
      expect.stringMatching(/cleared {2}a\.ts \(old\): its worktree is gone$/),
    ]);
    db.close();
  });

  it("matches paths the way the Mac does", () => {
    expect(overlaps("src/", "SRC/a.ts")).toBe(true);
    expect(overlaps("src/a.ts", "src/ab.ts")).toBe(false);
    expect(isExempt("docs/status.md")).toBe(true);
    expect(isExempt("docs/")).toBe(false);
  });

  it("finds the files a shell command writes", () => {
    expect(shellWords(`echo "a b" > 'x y.txt'`)).toEqual([
      "echo",
      "a b",
      ">",
      "x y.txt",
    ]);
    expect(writtenFiles("npm test 2>&1 | tee out.log")).toEqual(["out.log"]);
    expect(
      writtenFiles("sed -i '' 's/a/b/' a.ts b.ts && cat c.ts > d.ts"),
    ).toEqual(["a.ts", "b.ts", "d.ts"]);
    expect(writtenFiles("sed -i 's/a/b/' a.ts")).toEqual(["a.ts"]);
    expect(writtenFiles("cp src.ts dest.ts; rm -f old.ts")).toEqual([
      "dest.ts",
      "old.ts",
    ]);
    expect(writtenFiles("git checkout main")).toEqual([]);
    expect(writtenFiles("git restore -- a.ts")).toEqual(["a.ts"]);
    expect(writtenFiles("npx vitest run > /dev/null")).toEqual([]);
    expect(writtenFiles("echo $X > $FILE")).toEqual([]);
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

  it(
    "finds the ignored work that removing a worktree would delete",
    { timeout: 30_000 },
    () => {
      const dir = temp();
      execFileSync("git", ["init", "-q", dir]);
      writeFileSync(
        join(dir, ".gitignore"),
        "dist/\n.tool-edits/\nbench/results/\n",
      );
      mkdirSync(join(dir, "dist"));
      writeFileSync(join(dir, "dist/app.js"), "");
      mkdirSync(join(dir, ".tool-edits"));
      expect(ignoredWork(dir)).toEqual([]);
      writeFileSync(join(dir, ".tool-edits/looper.html"), "edited");
      mkdirSync(join(dir, "bench/results"), { recursive: true });
      writeFileSync(join(dir, "bench/results/run.json"), "{}");
      expect(ignoredWork(dir)).toEqual([".tool-edits", "bench/results"]);
    },
  );

  it(
    "removes a merged worktree and its branch, whatever the worktree it is run from holds",
    { timeout: 30_000 },
    () => {
      const base = realpathSync(temp());
      const main = join(base, "main");
      const git = (cwd: string, ...args: string[]) =>
        execFileSync(
          "git",
          ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args],
          { cwd, encoding: "utf8" },
        ).trim();
      git(base, "init", "-q", "-b", "main", main);
      git(main, "commit", "-q", "--allow-empty", "-m", "start");
      const done = join(base, "done");
      git(main, "worktree", "add", "-q", "-b", "done", done);
      git(done, "commit", "-q", "--allow-empty", "-m", "work");
      git(main, "merge", "-q", "--ff-only", "done");
      const list = () =>
        parseWorktrees(git(main, "worktree", "list", "--porcelain"));
      expect(removeWorktree(main, { path: done, branch: "done" })).toBe(true);
      expect(list().map((w) => w.branch)).toEqual(["main"]);
      expect(git(main, "branch", "--list", "done")).toBe("");

      // A branch git won't delete is kept, and said, so the rest of the list still goes.
      const ahead = join(base, "ahead");
      git(main, "worktree", "add", "-q", "-b", "ahead", ahead);
      git(ahead, "commit", "-q", "--allow-empty", "-m", "more");
      expect(removeWorktree(main, { path: ahead, branch: "ahead" })).toBe(
        false,
      );
      expect(git(main, "branch", "--list", "ahead")).toContain("ahead");
    },
  );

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
