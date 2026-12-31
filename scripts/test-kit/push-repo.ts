// Throwaway repositories for the push check's tests, run as git runs it: the real hook. GitHub is a bare repository
// beside each one, which git is told to use for GitHub's address, so nothing leaves this computer.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeEach } from "vitest";

export const ROOT = join(import.meta.dirname, "../..");
export const HOOK = join(ROOT, ".githooks/pre-push");
export const OURS = "https://github.com/bgoonz/MusicLab.git";
export const NONE = "0".repeat(40);
// In two pieces, so this file doesn't trip the check it tests.
export const KEY = "sk_" + "live_" + "a1b2c3d4e5f6g7h8";
export const OLD_KEY = "sk_" + "live_" + "madeUpForATest00";

const made: string[] = [];
export const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), "pl-push-"));
  made.push(dir);
  return dir;
};
afterAll(() => {
  for (const d of made)
    rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});
const clean = {
  PATH: process.env.PATH ?? "",
  HOME: tmpdir(),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "T",
  GIT_AUTHOR_EMAIL: "t@example.test",
  GIT_COMMITTER_NAME: "T",
  GIT_COMMITTER_EMAIL: "t@example.test",
};

export let repo = "";
export let hub = "";
export let first = "";
export const sh = (args: string[], cwd = repo, env = {}) =>
  spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...clean, ...env },
  });
export const git = (...args: string[]) => {
  const r = sh(args);
  if (r.status !== 0) throw Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
export const commit = (
  message: string,
  files: Record<string, string | Buffer> = {},
) => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
    git("add", "-f", path);
  }
  git("commit", "-q", "--allow-empty", "-m", message);
  return git("rev-parse", "HEAD");
};
/** GitHub has this commit on this branch. */
export const onGitHub = (branch: string, sha: string) =>
  git("push", "-q", "-f", hub, `${sha}:refs/heads/${branch}`);
export const hook = (
  input: string,
  { url = OURS, env = {}, cwd = repo, path = HOOK } = {},
) => {
  const r = spawnSync("/bin/sh", [path, "origin", url], {
    cwd,
    input,
    encoding: "utf8",
    env: { ...clean, ...env },
  });
  return { code: r.status, out: r.stderr };
};
export type Options = { sha?: string; was?: string } & Parameters<
  typeof hook
>[1];
export const push = (
  to: string,
  { sha = git("rev-parse", "HEAD"), was = NONE, ...rest }: Options = {},
) => hook(`refs/heads/x ${sha} ${to} ${was}\n`, rest);
export const BRANCH = "refs/heads/claude/tuner";
export const MAIN = "refs/heads/main";
export const GOES = { code: 0, out: "" };
export const onBranch = (name = "claude/tuner", at = first) =>
  git("checkout", "-q", "-B", name, at);

export const record = (name: string, text: string) => {
  mkdirSync(join(repo, ".git/practice-lab"), { recursive: true });
  const file = join(repo, ".git/practice-lab", name);
  writeFileSync(file, text);
  return file;
};
export const landed = (sha: string, result = "landed") =>
  record("land.jsonl", JSON.stringify({ result, commit: sha }) + "\n");
export const pending = (sha: string, more = {}) =>
  JSON.stringify({
    commit: sha,
    parts: ["app"],
    what: "Tuner",
    notes: [],
    row: true,
    ...more,
  });

/** A fresh repository, with GitHub beside it, for each test of a file. */
export const freshRepos = () =>
  beforeEach(() => {
    const dir = temp();
    repo = join(dir, "repo");
    hub = join(dir, "hub.git");
    spawnSync("git", ["init", "-q", "--bare", "-b", "main", hub], {
      env: clean,
    });
    spawnSync("git", ["init", "-q", "-b", "main", repo], { env: clean });
    git("remote", "add", "origin", OURS);
    git("config", `url.${hub}.insteadOf`, OURS);
    first = commit("First", { "a.txt": "a", "old.test.ts": OLD_KEY });
    onGitHub("main", first);
  });
