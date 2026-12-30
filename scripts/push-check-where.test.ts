// Where a push may go (scripts/push-check.mjs), through the real hook.
import { describe, expect, it } from "vitest";
import {
  NONE,
  KEY,
  OLD_KEY,
  first,
  git,
  commit,
  onGitHub,
  hook,
  push,
  BRANCH,
  MAIN,
  GOES,
  onBranch,
  landed,
  freshRepos,
} from "./test-kit/push-repo.ts";

// Each test runs git and the hook many times; a busy Mac needs longer than 5 s.
const SLOW = { timeout: 30_000 };
freshRepos();

describe("what may go", SLOW, () => {
  it("lets an ordinary push of main through: landed merges, and the rollback row on top", () => {
    onBranch();
    commit("Tuner", { "tuner.ts": "new" });
    git("checkout", "-q", "main");
    git(
      "merge",
      "-q",
      "--no-ff",
      "-m",
      "Merge branch 'claude/tuner'",
      "claude/tuner",
    );
    landed(git("rev-parse", "HEAD"), "live");
    expect(push(MAIN, { was: first })).toEqual(GOES);
    commit("Rollback row: Tuner (app)", { "docs/rollback.md": "row" });
    expect(push(MAIN, { was: first })).toEqual(GOES);
  });
  it("lets a claude/ branch through: new without an upstream, and again with more on it", () => {
    onBranch();
    const one = commit("One", { "b.txt": "b" });
    expect(push(BRANCH)).toEqual(GOES);
    onGitHub("claude/tuner", one);
    commit("Two");
    expect(push(BRANCH, { was: one })).toEqual(GOES);
  });
  it("lets a made-up key GitHub already shows be edited, and a push with nothing new", () => {
    onBranch();
    commit("Edit the test", { "old.test.ts": `${OLD_KEY} // more` });
    expect(push(BRANCH)).toEqual(GOES);
    expect(hook("")).toEqual(GOES);
  });
  it("takes a date in a branch's name for a date", () => {
    onBranch("claude/release-20261220");
    commit("Notes");
    expect(push("refs/heads/claude/release-20261220")).toEqual(GOES);
    onBranch("claude/release-browser-count");
    expect(push("refs/heads/claude/release-browser-count")).toEqual(GOES);
  });
});

describe("where it goes", SLOW, () => {
  it("stops another address", () => {
    expect(
      push(BRANCH, { url: "https://github.com/someone/MusicLab.git" }).out,
    ).toContain("somewhere other than Practice Lab's own");
  });
  it("stops tags, other branches and a branch with no name", () => {
    for (const to of [
      "refs/tags/v1",
      "refs/heads/fix",
      "refs/heads/claude/",
      "refs/heads/main2",
      "refs/heads/Main",
    ])
      expect(push(to).out, to).toContain("Only main and claude/... branches");
  });
  it("stops a delete", () => {
    expect(push(BRANCH, { sha: NONE, was: first }).out).toContain(
      "would delete claude/tuner",
    );
  });
  it("stops a forced push, and one over work this computer has never seen", () => {
    onBranch();
    const old = commit("On GitHub");
    onBranch();
    commit("Rewritten");
    expect(push(BRANCH, { was: old }).out).toContain("a forced push");
    expect(push(BRANCH, { was: "1".repeat(40) }).out).toContain(
      "Run git fetch",
    );
  });
  it("stops more than one branch at a time, such as every claude/ branch", () => {
    const line = (to: string) => `refs/heads/x ${first} ${to} ${NONE}\n`;
    expect(hook(line(BRANCH) + line("refs/heads/claude/other")).out).toContain(
      "publish 2 branches at once",
    );
  });
  it("sends a branch only under its own name", () => {
    onBranch();
    commit("Mine");
    git("branch", "claude/other", first);
    expect(push("refs/heads/claude/other").out).toContain(
      "isn't this computer's claude/other",
    );
    expect(push("refs/heads/claude/never-made").out).toContain(
      "under its own name",
    );
    expect(push(MAIN, { was: first }).out).toContain("Land the work first");
  });
  it("keeps release-<commit> for a release tested on GitHub, which no release is yet", () => {
    for (const name of [
      "claude/release-abcdef12",
      `claude/release-${first.slice(0, 8)}`,
    ]) {
      onBranch(name);
      expect(push(`refs/heads/${name}`).out, name).toContain(
        "a release being tested on GitHub, and no release is",
      );
    }
  });
  it("stops a branch whose name holds a key", () => {
    onBranch(`claude/${KEY}`);
    const { out } = push(`refs/heads/claude/${KEY}`);
    expect(out).toContain("The branch's name has text that looks like a key");
    expect(out).not.toContain(KEY);
  });
});
