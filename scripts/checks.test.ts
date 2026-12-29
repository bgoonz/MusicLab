import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { it, expect, afterEach } from "vitest";
import { readResults, recordResult, STANDARD } from "./checks.mjs";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "pl-checks-"));
  dirs.push(cwd);
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  git("init", "-q");
  const file = join(cwd, "sample");
  writeFileSync(file, "original");
  git("add", "sample");
  git(
    "-c",
    "user.name=fixture",
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "commit.gpgSign=false",
    "commit",
    "-qm",
    "fixture",
  );
  const dir = join(cwd, ".git", "practice-lab", "checks");
  const log = join(cwd, ".git", "calls");
  const script = join(import.meta.dirname, "checks.mjs");
  const run = (...args: string[]) =>
    promisify(execFile)(process.execPath, [script, ...args], {
      cwd,
      env: {
        ...process.env,
        PRACTICE_LAB_HEAVY_HELD: "",
        PRACTICE_LAB_SHARED_DIR: join(cwd, ".git", "practice-lab"),
      },
    });
  const check = (name = "sample", flag = "one") =>
    run(
      "run",
      name,
      "--",
      process.execPath,
      "-e",
      "require('fs').appendFileSync('.git/calls','x')",
      "--",
      flag,
    );
  return {
    git,
    check,
    run,
    dir,
    file,
    cwd,
    calls: () => readFileSync(log, "utf8"),
    commit: git("rev-parse", "HEAD"),
  };
}

it("never skips unstaged, staged or untracked edits or stores their results", async () => {
  const f = fixture();
  await f.check();
  await f.check();
  expect(f.calls()).toBe("x");
  writeFileSync(join(f.cwd, "extra"), "new");
  await f.check();
  rmSync(join(f.cwd, "extra"));
  writeFileSync(f.file, "edit");
  await f.check();
  f.git("add", "sample");
  await f.check();
  expect(f.calls()).toBe("xxxx");
}, 20000);

it("distinguishes command arguments and invalidates a pass on failure or changed inputs", async () => {
  const f = fixture();
  await f.check();
  await f.check("sample", "--force");
  expect(f.calls()).toBe("xx");
  await expect(
    f.run("run", "sample", "--", process.execPath, "-e", "process.exit(1)"),
  ).rejects.toThrow();
  expect(readResults(f.dir, f.commit).sample?.ok).toBe(false);
  await expect(
    f.run(
      "run",
      "sample",
      "--",
      process.execPath,
      "-e",
      "require('fs').writeFileSync('sample','changed')",
    ),
  ).rejects.toThrow();
  expect(readResults(f.dir, f.commit).sample?.ok).toBe(false);
  await expect(f.check("unit")).rejects.toThrow();
  await expect(f.check("browser-full")).rejects.toThrow();
  await expect(f.check("browser-affected")).rejects.toThrow();
  await expect(
    f.run("browser-affected", "--", "tests/e2e/one.spec.ts"),
  ).rejects.toThrow();
  await expect(f.run("release")).rejects.toThrow();
}, 20000);

it("keeps parallel results and coalesces identical checks", async () => {
  const f = fixture();
  await Promise.all([f.check(), f.check(), f.check("other")]);
  expect(Object.keys(readResults(f.dir, f.commit)).sort()).toEqual([
    "other",
    "sample",
  ]);
  if (["darwin", "win32"].includes(process.platform))
    expect(f.calls()).toBe("xx");
}, 20000);

it("ignores legacy passes and refuses to run standard checks without their wrapper", async () => {
  const f = fixture();
  for (const c of STANDARD)
    recordResult(f.dir, f.commit, {
      name: c.name,
      ok: true,
      at: "today",
      seconds: 1,
      commit: f.commit,
      command: c.command.join(" "),
    });
  await expect(f.run()).rejects.toThrow();
});

it("rejects partial release evidence and a moving HEAD even when the files stay clean", async () => {
  const f = fixture();
  await expect(f.run("release", "--", "--grep", "anything")).rejects.toThrow();
  await expect(
    f.run("release", "--full", "--", "--grep", "x"),
  ).rejects.toThrow();
  await expect(
    f.run(
      "run",
      "sample",
      "--",
      "git",
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgSign=false",
      "commit",
      "--allow-empty",
      "-m",
      "moved",
    ),
  ).rejects.toThrow();
  expect(f.git("rev-parse", "HEAD")).not.toBe(f.commit);
  expect(readResults(f.dir, f.commit).sample?.ok).toBe(false);
}, 20000);
