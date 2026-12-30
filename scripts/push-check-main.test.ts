// When main may go, and that the hook never lets a push by when the check didn't run (scripts/push-check.mjs).
import {
  chmodSync,
  cpSync,
  mkdirSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it, beforeEach } from "vitest";
import {
  ROOT,
  HOOK,
  OURS,
  NONE,
  temp,
  repo,
  hub,
  first,
  sh,
  git,
  commit,
  push,
  BRANCH,
  MAIN,
  GOES,
  onBranch,
  record,
  landed,
  pending,
  freshRepos,
} from "./test-kit/push-repo.ts";

// Each test runs git and the hook many times; a busy Mac needs longer than 5 s.
const SLOW = { timeout: 30_000 };
freshRepos();

describe("main", SLOW, () => {
  let tip = "";
  beforeEach(() => {
    tip = commit("Merge branch 'claude/tuner': Tuner");
    landed(tip);
  });
  const main = () => push(MAIN, { was: first });

  it("waits while a landing has something left to deploy, wherever the records are said to be", () => {
    record("land-pending.json", pending(tip));
    expect(main().out).toContain("isn't live yet (Tuner: app)");
    expect(
      push(MAIN, { was: first, env: { PRACTICE_LAB_SHARED_DIR: temp() } }).out,
    ).toContain("isn't live yet");
  });
  it("waits when the record is cut short, unreadable, empty, or names a commit git can't find", () => {
    for (const text of [
      pending(tip).slice(0, 60),
      "",
      "null",
      "{}",
      pending("1".repeat(40)),
      pending(tip, { parts: "app" }),
    ]) {
      record("land-pending.json", text);
      expect(main().out, text).toContain("can't be read");
    }
    // Root reads every file, whatever its permissions say.
    if (process.getuid?.() === 0) return;
    const file = record("land-pending.json", pending(tip));
    chmodSync(file, 0);
    expect(main().code).toBe(1);
    chmodSync(file, 0o600);
  });
  it("looks past a landing that stopped before main moved, to what was waiting before it", () => {
    onBranch("claude/next", tip);
    const never = commit("Never reached main");
    git("checkout", "-q", "main");
    record("land-pending.json", pending(never));
    expect(main()).toEqual(GOES);
    record(
      "land-pending.json",
      pending(never, { before: JSON.parse(pending(tip)) }),
    );
    expect(main().out).toContain("isn't live yet");
  });
  it("must end in a commit that landed", () => {
    commit("Made on main by hand");
    expect(main().out).toContain("doesn't have as landed");
    // Not a rollback row, whatever it calls itself.
    git("reset", "-q", "--hard", tip);
    commit("Rollback row: Tuner (app)", {
      "docs/rollback.md": "row",
      "app.ts": "more",
    });
    expect(main().out).toContain("doesn't have as landed");
    git("reset", "-q", "--hard", tip);
    for (const result of ["checks-failed", "deploy-failed"]) {
      landed(tip, result);
      expect(main().out, result).toContain("doesn't have as landed");
    }
  });
});

describe("how it runs", SLOW, () => {
  const SAYS = "Never use --no-verify";
  it("says in every refusal not to go round it, and to tell Bryan", () => {
    for (const out of [
      push("refs/tags/v1").out,
      push(BRANCH, { sha: NONE }).out,
      push(BRANCH, { url: "x" }).out,
    ]) {
      expect(out).toContain(SAYS);
      expect(out).toContain("tell Bryan");
    }
  });
  it("still checks when it is reached through a linked folder", () => {
    const link = join(temp(), "link");
    symlinkSync(ROOT, link);
    const { code, out } = push("refs/tags/v1", {
      path: join(link, ".githooks/pre-push"),
    });
    expect(code).toBe(1);
    expect(out).toContain("Only main and claude/... branches");
  });
  it("stops the push when it is missing, says nothing, or has no Node", () => {
    const copy = temp();
    cpSync(join(ROOT, ".githooks"), join(copy, ".githooks"), {
      recursive: true,
    });
    const path = join(copy, ".githooks/pre-push");
    mkdirSync(join(copy, "scripts"));
    onBranch();
    for (const text of [
      undefined,
      "",
      "console.log('ok')",
      "process.exit(3)",
      "syntax error(",
    ]) {
      if (text !== undefined)
        writeFileSync(join(copy, "scripts/push-check-run.mjs"), text);
      const { code, out } = push(BRANCH, { path });
      expect(code, text).toBe(1);
      if (text !== "" && text !== "console.log('ok')")
        expect(out, text).toContain(SAYS);
    }
    expect(push(BRANCH, { env: { PATH: "/nowhere" } })).toMatchObject({
      code: 1,
    });
  });
  it("stops the push when it can't finish: no such commit, or GitHub doesn't answer", () => {
    onBranch();
    commit("One");
    git("config", "--unset", `url.${hub}.insteadOf`);
    git("config", `url.${hub}-gone.insteadOf`, OURS);
    expect(push(BRANCH).out).toContain("couldn't finish");
  });
  it("is reached by git itself, from the main folder and from a new worktree", () => {
    git("config", "core.hooksPath", dirname(HOOK));
    const tree = join(temp(), "tree");
    git("worktree", "add", "-q", "-b", "claude/tuner", tree);
    git("branch", "claude/other");
    for (const [cwd, branch] of [
      [repo, "main:refs/heads/fix"],
      [tree, "claude/tuner"],
      [tree, "refs/heads/claude/*:refs/heads/claude/*"],
    ] as const) {
      const r = sh(["push", hub, branch], cwd);
      expect(r.status, branch).not.toBe(0);
      expect(r.stderr).toContain("push stopped, nothing was published");
    }
    expect(git("--git-dir", hub, "for-each-ref", "--format=%(refname)")).toBe(
      MAIN,
    );
  });
});
