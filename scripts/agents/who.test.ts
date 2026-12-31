import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  accountsIn,
  changedPaths,
  dashed,
  findWork,
  format,
  ownLine,
  pairUp,
  sessionFolders,
  whoLines,
} from "./who.mjs";

const HANDOFF = (lines: string) =>
  `## Now\n\n- **Who is on what** (one line each).\n  Two lines long.\n${lines}- **Next**\n  - not this\n`;

describe("reading HANDOFF.md", () => {
  it("finds the list in the real HANDOFF.md, so its heading can't drift from what the script looks for", () => {
    const real = readFileSync(
      join(import.meta.dirname, "../../HANDOFF.md"),
      "utf8",
    );
    const heading = /^- \*\*Who is on what\*\*[^\n]*\n(?: {2}[^\n]*\n)*/m;
    expect(whoLines(real.replace(heading, (h) => `${h}  - Mine\n`))).toContain(
      "Mine",
    );
  });

  it("takes the lines under Who is on what, continuations joined, and stops at the next point", () => {
    expect(whoLines(HANDOFF("  - One\n    goes on\n  - Two\n"))).toEqual([
      "One goes on",
      "Two",
    ]);
    expect(whoLines(HANDOFF(""))).toEqual([]);
    expect(whoLines("no such list")).toEqual([]);
  });

  it("uses a branch's own line, never one it started from or can't tell", () => {
    expect(ownLine(["Old", "**Mine** `x` [doc](a.md)"], ["Old"], ["b"])).toBe(
      "Mine x doc",
    );
    expect(ownLine(["A", "B on claude/b"], [], ["claude/b"])).toBe(
      "B on claude/b",
    );
    expect(ownLine(["A", "B"], [], ["claude/c"])).toBeUndefined();
    expect(ownLine(["Old"], ["Old"], ["claude/c"])).toBeUndefined();
  });
});

describe("matching", () => {
  it("finds a project folder's sessions by either path to the project, and no other project's", () => {
    const main = "/Users/b/Developer/Music Tool";
    const names = [
      "-Users-b-Developer-Music-Tool",
      "-Users-b-Documents-Music-Tool",
      "-Users-b-Developer-Music-Tool--claude-worktrees-looper",
      "-Users-b-Documents-Music-Tool--claude-worktrees-looper",
      "-Users-b-Developer-Music-Tool--claude-worktrees-looper-2",
      "-tmp-before",
    ];
    expect(sessionFolders(names, main, main)).toEqual(names.slice(0, 2));
    expect(
      sessionFolders(names, main, `${main}/.claude/worktrees/looper`),
    ).toEqual(names.slice(2, 4));
    expect(sessionFolders(names, main, "/tmp/before")).toEqual(["-tmp-before"]);
  });

  it("gives a worktree that is off its branch during a landing its branch back", () => {
    const free = [
      { branch: "claude/looper", head: "1" },
      { branch: "claude/other", head: "2" },
      { branch: "t3/alone", head: "3" },
    ];
    const work = pairUp(
      [
        { path: "/w/looper", head: "9", branch: null },
        { path: "/w/odd-name", head: "2", branch: null },
        { path: "/w/look", head: "8", branch: null },
      ],
      free,
    );
    expect(work.map((w) => [w.branch, w.folder, w.head])).toEqual([
      ["claude/looper", "/w/looper", "1"],
      ["claude/other", "/w/odd-name", "2"],
      [null, "/w/look", "8"],
      ["t3/alone", null, "3"],
    ]);
  });

  it("reads the new name of a renamed file and skips the old one", () => {
    expect(changedPaths("R  new.md\0old.md\0 M a b.md\0?? c/\0")).toEqual([
      "new.md",
      "a b.md",
      "c/",
    ]);
    expect(changedPaths("")).toEqual([]);
  });
});

describe("findWork on a made-up project", () => {
  const now = Date.now();
  const HOUR = 3_600_000;
  let top = "";
  let main = "";
  let accounts: ReturnType<typeof accountsIn> = [];
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" });
  const commit = (cwd: string, subject: string, hoursAgo: number) => {
    const date = new Date(now - hoursAgo * HOUR).toISOString();
    git(cwd, "add", "HANDOFF.md");
    execFileSync("git", ["commit", "--allow-empty", "-qm", subject], {
      cwd,
      env: {
        ...process.env,
        GIT_AUTHOR_DATE: date,
        GIT_COMMITTER_DATE: date,
      },
    });
  };
  const age = (path: string, hoursAgo: number) => {
    const at = new Date(now - hoursAgo * HOUR);
    utimesSync(path, at, at);
  };
  const tree = (name: string, branch: string, hoursAgo: number) => {
    const path = join(main, ".claude", "worktrees", name);
    git(main, "worktree", "add", "-q", "-b", branch, path);
    age(join(path, ".git"), hoursAgo);
    return path;
  };
  const session = (
    home: string,
    folder: string,
    file: string,
    hoursAgo: number,
  ) => {
    const path = join(top, home, "projects", dashed(folder), file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "PRIVATE");
    age(path, hoursAgo);
  };

  beforeAll(() => {
    top = realpathSync(mkdtempSync(join(tmpdir(), "pl-who-")));
    main = join(top, "Music Tool");
    accounts = accountsIn(top);
    mkdirSync(main);
    git(main, "init", "-q", "-b", "main");
    git(main, "config", "user.name", "Test");
    git(main, "config", "user.email", "test@example.com");
    git(main, "config", "core.hooksPath", "none");
    writeFileSync(join(main, "HANDOFF.md"), HANDOFF("  - Old line\n"));
    writeFileSync(join(main, ".gitignore"), ".claude/\n");
    git(main, "add", ".gitignore");
    commit(main, "Start", 200);

    // app was here last; T3 earlier. Its own line says what it is.
    const looper = tree("looper", "claude/looper", 9);
    writeFileSync(
      join(looper, "HANDOFF.md"),
      HANDOFF("  - Old line\n  - Looper count-in, `claude/looper`\n"),
    );
    commit(looper, "Looper work", 8);
    session(".claude", looper, "a.jsonl", 0.05);
    session(".claude-t3", looper, "b.jsonl", 5);

    // T3 was last; an uncommitted file.
    const sheet = tree("sheet", "claude/sheet", 9);
    commit(sheet, "Sheet music", 7);
    writeFileSync(join(sheet, "new.txt"), "x");
    age(join(sheet, "new.txt"), 3);
    session(".claude", sheet, "a.jsonl", 6);
    session(".claude-t3", sheet, "b.jsonl", 2);

    // Nobody's session folder.
    commit(tree("nobody", "codex/nobody", 9), "Codex work", 4);

    // A subagent's worktree, told by its file under a chat in the main checkout.
    commit(tree("agent-abc123", "claude/helper", 30), "Helper", 29);
    session(".claude-t3", main, "c.jsonl", 20);
    session(".claude-t3", main, "c/subagents/agent-abc123.jsonl", 28);

    // A branch without a worktree, a worktree whose folder is gone, one only looking at main, a landed branch.
    git(main, "branch", "landed");
    git(main, "checkout", "-q", "-b", "t3/old");
    commit(main, "Old T3 work", 100);
    git(main, "checkout", "-q", "main");
    const gone = tree("gone", "claude/gone", 90);
    commit(gone, "Folder deleted", 90);
    rmSync(gone, { recursive: true });
    git(main, "worktree", "add", "-q", "--detach", join(top, "release"));

    const queue = join(main, ".git", "practice-lab", "land-queue");
    mkdirSync(queue, { recursive: true });
    for (const [branch, pid] of [
      ["claude/sheet", 1],
      ["codex/nobody", 2],
    ])
      writeFileSync(
        join(queue, `${String(branch).replace("/", "_")}.json`),
        JSON.stringify({ branch, pid }),
      );
  });
  afterAll(() => rmSync(top, { recursive: true, force: true }));

  const find = (homes = accounts) =>
    findWork(main, { accounts: homes, now, alive: (pid) => pid === 1 });

  it("lists what is unfinished, newest first, with its account and what it is about", async () => {
    const { rows, mainChats } = await find();
    expect(
      rows.map((r) => [r.branch, r.account, r.ahead, r.uncommitted, r.about]),
    ).toEqual([
      ["claude/looper", "app", 1, 0, "Looper count-in, claude/looper"],
      ["claude/sheet", "T3", 1, 1, "Sheet music"],
      ["codex/nobody", "unknown", 1, 0, "Codex work"],
      ["claude/helper", "T3", 1, 0, "Helper"],
      ["claude/gone", "unknown", 1, 0, "Folder deleted"],
      ["t3/old", "unknown", 1, 0, "Old T3 work"],
    ]);
    expect(rows.map((r) => r.active)).toEqual([true, ...Array(5).fill(false)]);
    expect(rows.map((r) => r.quiet)).toEqual([
      ...Array(4).fill(false),
      true,
      true,
    ]);
    expect(mainChats).toMatchObject([
      { account: "T3", lastDay: 1, active: false },
    ]);
  });

  it("says who is signed up to land, not a sign-up whose process is gone", async () => {
    const { rows } = await find();
    expect(rows.filter((r) => r.landing).map((r) => r.branch)).toEqual([
      "claude/sheet",
    ]);
  });

  it("works with one account or none on this computer", async () => {
    const one = await find(accounts.slice(0, 1));
    expect(one.rows.map((r) => r.account)).toContain("app");
    expect(one.mainChats).toEqual([]);
    const none = await find([]);
    expect(new Set(none.rows.map((r) => r.account))).toEqual(
      new Set(["unknown"]),
    );
  });

  it("writes nothing and shows nothing from inside a session file", async () => {
    const files = () =>
      readdirSync(top, { recursive: true }).map(String).sort();
    const before = files();
    const text = format(await find(), now, 60);
    expect(files()).toEqual(before);
    expect(text).not.toContain("PRIVATE");
    expect(text).toContain(
      "T3 · 2 h ago · 1 ahead · 1 uncommitted · signed up",
    );
    expect(text.indexOf("Quiet for over two days: 2")).toBeGreaterThan(
      text.indexOf("claude/helper"),
    );
    expect(Math.max(...text.split("\n").map((l) => l.length))).toBeLessThan(80);
  });
});
