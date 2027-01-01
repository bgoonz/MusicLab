// macOS's `lockf` for Windows, which has none: runs a command while holding a lock, for the release scripts
// (land.mjs, checks.mjs, heavy.sh). On the Mac those scripts still call `lockf` itself (lockCommand below).
//   node scripts/machine/lockf.mjs [-k] [-s] [-t <seconds>] <file> [command [args...]]
// The same promises as `lockf -k`:
//   - one holder at a time for a file, whichever folder or shell asks;
//   - it waits for the lock (for ever, or -t seconds; -t 0 tries once) and exits 75 when it can't have it;
//   - else it exits with the command's own code (70 if a signal ended it);
//   - the lock goes when the holder exits, crashes or is killed. The lock is a named pipe, which Windows gives
//     to one process and takes back when that process ends, so there is never a stale lock to clean up. Windows
//     also ends the command with a killed holder (Node puts its children in a job), so it can't run on unlocked.
// The file only names the lock and is kept (-k, always). With no command it takes the lock and lets go: a probe.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** lockf's exit code when the lock is taken (EX_TEMPFAIL). */
export const BUSY = 75;
const USAGE = 64;
const SOFTWARE = 70;
const CANT_CREATE = 73;
/** How often a waiting run tries again. */
const RETRY_MS = 200;

const windows = process.platform === "win32";

/** `lockf <args>` as this computer runs it: the program, then its arguments. @param {string[]} args */
export const lockCommand = (args) =>
  windows
    ? [process.execPath, import.meta.filename, ...args]
    : ["lockf", ...args];

/** Whether another process holds the lock now. A free lock is held for a moment only. @param {string} file */
export function lockHeld(file) {
  if (!existsSync(file)) return false;
  const [cmd = "", ...args] = lockCommand([
    ...["-k", "-s", "-t", "0", file],
    ...(windows ? [] : ["true"]),
  ]);
  return spawnSync(cmd, args, { stdio: "ignore" }).status === BUSY;
}

// Says it has the lock (its pid, in a file), then keeps it until it is ended or its parent goes.
const KEEP = `const fs = require("node:fs"), f = process.argv[1];
fs.writeFileSync(f + ".tmp", String(process.pid)); fs.renameSync(f + ".tmp", f);
process.stdin.on("end", () => process.exit()).on("error", () => process.exit()).resume();`;

/**
 * Takes a lock for part of a script, waiting up to `seconds`; null when it can't have it. A helper process
 * holds it, tied to this one by a pipe, so the lock goes when this process exits, crashes or is killed.
 * @param {string} file @param {number} seconds @returns {{ letGo: () => void } | null}
 */
export function holdLock(file, seconds) {
  const dir = mkdtempSync(join(tmpdir(), "pl-lock-"));
  const ready = join(dir, "pid");
  const [cmd = "", ...args] = lockCommand([
    ...["-k", "-s", "-t", String(seconds), file],
    ...[process.execPath, "-e", KEEP, ready],
  ]);
  const helper = spawn(cmd, args, { stdio: ["pipe", "ignore", "inherit"] });
  helper.on("error", () => {});
  helper.stdin.on("error", () => {});
  try {
    const until = Date.now() + seconds * 1000 + 2_000;
    while (!existsSync(ready)) {
      if (Date.now() > until || helper.pid === undefined) {
        helper.stdin.destroy();
        helper.kill();
        return null;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
    const pid = Number(readFileSync(ready, "utf8"));
    let held = true;
    return {
      letGo() {
        if (!held) return;
        held = false;
        try {
          process.kill(pid);
        } catch {
          /* already gone */
        }
      },
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The folder of heavy.sh's slot files (the same choice as slot_file there). */
export const heavyDir = (env = process.env) =>
  env.PRACTICE_LAB_HEAVY_DIR ||
  (!windows
    ? "/tmp"
    : env.LOCALAPPDATA
      ? join(env.LOCALAPPDATA, "Temp")
      : tmpdir());

/**
 * @param {string[]} argv
 * @returns {{ file: string, command: string[], silent: boolean, wait: number } | null}
 */
export function parseLockArgs(argv) {
  let wait = Infinity;
  let silent = false;
  let i = 0;
  for (; argv[i]?.startsWith("-"); i++) {
    if (argv[i] === "-k") continue;
    if (argv[i] === "-s") silent = true;
    else if (argv[i] === "-t") {
      const value = argv[++i] ?? "";
      if (!/^\d+$/.test(value)) return null;
      wait = Number(value);
    } else return null;
  }
  const [file, ...command] = argv.slice(i);
  return file ? { file, command, silent, wait } : null;
}

/** One name per file, however its path is written (short names, slashes, capitals). @param {string} file */
function pipeName(file) {
  const path = realpathSync.native(file).toLowerCase();
  const id = createHash("sha256").update(path).digest("hex").slice(0, 32);
  return `\\\\.\\pipe\\practice-lab-lock-${id}`;
}

/** Takes the pipe name, or says it's taken. @param {string} path @returns {Promise<boolean>} */
const take = (path) =>
  new Promise((resolve, reject) => {
    const server = createServer((socket) => socket.destroy());
    server.once("error", (error) => {
      const { code } = /** @type {NodeJS.ErrnoException} */ (error);
      if (code === "EADDRINUSE") resolve(false);
      else reject(error);
    });
    // Never closed: the lock lasts as long as this process.
    server.listen(path, () => resolve(true));
  });

/** @param {string[]} argv @returns {Promise<number>} */
async function main(argv) {
  const args = parseLockArgs(argv);
  if (!args) {
    console.error("usage: lockf.mjs [-ks] [-t seconds] file [command [args]]");
    return USAGE;
  }
  let path = "";
  try {
    closeSync(openSync(args.file, "a"));
    path = pipeName(args.file);
  } catch (error) {
    console.error(`lockf: ${error instanceof Error ? error.message : error}`);
    return CANT_CREATE;
  }
  const until = Date.now() + args.wait * 1000;
  while (!(await take(path))) {
    const left = until - Date.now();
    if (left <= 0) {
      if (!args.silent) console.error(`lockf: ${args.file}: already locked`);
      return BUSY;
    }
    await new Promise((done) => setTimeout(done, Math.min(RETRY_MS, left)));
  }
  const [cmd, ...rest] = args.command;
  if (cmd === undefined) return 0;
  // Ctrl-C reaches the command too: keep the lock until the command has ended.
  process.on("SIGINT", () => {});
  return new Promise((resolve) => {
    const child = spawn(cmd, rest, { stdio: "inherit" });
    child.once("error", (error) => {
      console.error(`lockf: ${cmd}: ${error.message}`);
      resolve(1);
    });
    child.once("exit", (code) => resolve(code ?? SOFTWARE));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(await main(process.argv.slice(2)));
