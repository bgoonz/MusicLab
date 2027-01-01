import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { lockHeld, parseLockArgs } from "./lockf.mjs";
import { findPnpm, samePath, useReleaseTools } from "./windows.mjs";

const script = join(import.meta.dirname, "lockf.mjs");
const root = join(import.meta.dirname, "../..");
const dirs: string[] = [];
const started: ChildProcess[] = [];
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), "pl-lockf-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const child of started.splice(0)) child.kill("SIGKILL");
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

describe("lockf's arguments", () => {
  it("reads the flags the release scripts use, then the file and its command", () => {
    expect(
      parseLockArgs(["-k", "-s", "-t", "0", "a.lock", "node", "-k"]),
    ).toEqual({ file: "a.lock", command: ["node", "-k"], silent: true, wait: 0 });
    expect(parseLockArgs(["a.lock", "true"])?.wait).toBe(Infinity);
    expect(parseLockArgs(["-t", "soon", "a.lock"])).toBeNull();
    expect(parseLockArgs(["-x", "a.lock"])).toBeNull();
    expect(parseLockArgs([])).toBeNull();
  });
});

describe.runIf(process.platform === "win32")("the Windows lock", { timeout: 30_000 }, () => {
  const lockf = (...args: string[]) =>
    spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  /** Holds the lock until killed; resolves once the command inside runs, with that command's pid. */
  const hold = async (file: string) => {
    const child = spawn(
      process.execPath,
      [
        ...[script, "-k", file, process.execPath, "-e"],
        "console.log(process.pid); setInterval(() => {}, 1000)",
      ],
      { stdio: ["ignore", "pipe", "ignore"] },
    );
    started.push(child);
    const pid = await new Promise<number>((resolve) =>
      child.stdout.once("data", (chunk) => resolve(Number(String(chunk)))),
    );
    return { child, pid };
  };
  const alive = (pid: number) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };

  it("gives the command's own exit code and output, 75 included", () => {
    const file = join(temp(), "a.lock");
    for (const code of [0, 1, 3, 75])
      expect(
        lockf("-k", file, process.execPath, "-e", `process.exit(${code})`).status,
      ).toBe(code);
    const said = lockf("-k", file, process.execPath, "-p", '"a \\"b\\" c"');
    expect(said.stdout.trim()).toBe('a "b" c');
    expect(lockf("-k", file, "no-such-program-here").status).toBe(1);
  });

  it("refuses a second holder with 75, however the path is written, but not another file", async () => {
    const dir = temp();
    const file = join(dir, "a.lock");
    expect(lockHeld(file)).toBe(false);
    await hold(file);
    const refused = lockf("-k", "-t", "0", file, process.execPath, "-e", "console.log('ran')");
    expect(refused.status).toBe(75);
    expect(refused.stdout).toBe("");
    expect(refused.stderr).toContain("already locked");
    expect(lockf("-k", "-s", "-t", "0", file).stderr).toBe("");
    expect(lockHeld(file)).toBe(true);
    expect(lockHeld(file.replaceAll("\\", "/").toUpperCase())).toBe(true);
    expect(lockf("-t", "0", join(dir, "b.lock")).status).toBe(0);
  });

  it("waits up to -t seconds, and takes the lock as soon as it is free", async () => {
    const file = join(temp(), "a.lock");
    const { child } = await hold(file);
    const from = Date.now();
    expect(lockf("-s", "-t", "1", file).status).toBe(75);
    expect(Date.now() - from).toBeGreaterThanOrEqual(1000);
    const waiting = spawn(process.execPath, [script, "-t", "20", file], {
      stdio: "ignore",
    });
    started.push(waiting);
    const done = new Promise((resolve) => waiting.once("exit", resolve));
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(waiting.exitCode).toBeNull();
    child.kill("SIGKILL");
    expect(await done).toBe(0);
  });

  it("frees the lock and ends the command when the holder is killed", async () => {
    const file = join(temp(), "a.lock");
    const { child, pid } = await hold(file);
    expect(alive(pid)).toBe(true);
    child.kill("SIGKILL");
    await expect.poll(() => alive(pid), { timeout: 5000 }).toBe(false);
    expect(lockHeld(file)).toBe(false);
  });

  it("never lets two in at once", async () => {
    const dir = temp();
    const file = join(dir, "a.lock");
    const inside = join(dir, "inside");
    const log = join(dir, "log");
    // Each enters by making a folder that must not exist yet, stays a moment and leaves.
    const body = `const fs = require("fs"); fs.mkdirSync(${JSON.stringify(inside)});
      setTimeout(() => { fs.rmdirSync(${JSON.stringify(inside)}); fs.appendFileSync(${JSON.stringify(log)}, "x"); }, 60)`;
    const codes = await Promise.all(
      Array.from({ length: 5 }, () => {
        const child = spawn(
          process.execPath,
          [script, "-t", "25", file, process.execPath, "-e", body],
          { stdio: "ignore" },
        );
        started.push(child);
        return new Promise((resolve) => child.once("exit", resolve));
      }),
    );
    expect(codes).toEqual([0, 0, 0, 0, 0]);
    expect(readFileSync(log, "utf8")).toBe("xxxxx");
  });
});

describe.runIf(process.platform === "win32")("Windows release tools", () => {
  it("finds only the pinned pnpm, on the PATH or in npx's cache", () => {
    const dir = temp();
    const make = (path: string, version: string) => {
      mkdirSync(path, { recursive: true });
      writeFileSync(join(path, "pnpm.exe"), "");
      writeFileSync(
        join(path, "package.json"),
        JSON.stringify({ name: "pnpm", version }),
      );
      return path;
    };
    const old = make(join(dir, "old"), "9.12.2");
    const env = { PATH: old, npm_config_cache: join(dir, "cache") };
    expect(findPnpm("12.29.0", env)).toBeNull();
    const cached = make(
      join(dir, "cache/_npx/abc/node_modules/pnpm"),
      "12.29.0",
    );
    expect(findPnpm("12.29.0", env)).toBe(cached);
    const own = make(join(dir, "own"), "12.29.0");
    expect(
      findPnpm("12.29.0", { ...env, PATH: [old, own].join(delimiter) }),
    ).toBe(own);
  });

  it("puts this Node, the pinned pnpm and sh on the PATH, once", () => {
    const system = process.env.SystemRoot!;
    const git = spawnSync("where.exe", ["git"], { encoding: "utf8" });
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: [join(system, "System32"), join(git.stdout.split(/\r?\n/)[0]!, "..")].join(delimiter),
    };
    for (const key of Object.keys(env))
      if (key !== "PATH" && key.toUpperCase() === "PATH") delete env[key];
    useReleaseTools(root, env);
    const once = env.PATH;
    useReleaseTools(root, env);
    expect(env.PATH).toBe(once);
    const run = (cmd: string, ...args: string[]) =>
      spawnSync("sh", ["-c", [cmd, ...args].join(" ")], {
        env,
        encoding: "utf8",
      }).stdout.trim();
    expect(run("node", "-v")).toBe(process.version);
    const { packageManager } = JSON.parse(
      readFileSync(join(root, "package.json"), "utf8"),
    );
    expect(`pnpm@${run("pnpm", "--version")}`).toBe(packageManager);
  });

  it("sees one folder behind two spellings", () => {
    const dir = temp();
    expect(samePath(dir, dir.replaceAll("\\", "/").toUpperCase())).toBe(true);
    expect(samePath(dir, join(dir, "missing"))).toBe(false);
    expect(existsSync(dir)).toBe(true);
  });
});
