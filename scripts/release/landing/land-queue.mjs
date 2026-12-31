// The land line's sign-up sheet: `land-queue/` in the shared folder (scripts/machine/shared-dir.mjs). A landing
// waiting for the land lock writes `<branch>.json` there (parts, what, Bryan's words, worktree, the commit it
// checked, its pid, since). Whoever holds the lock takes every live registration into its merge train
// (scripts/land.mjs) and, when done, writes `<branch>.result.json` for each, so each waiting process exits
// with its own result as soon as it gets the lock. A landing that never registered (older land.mjs) is never
// taken: it lands on its own when its turn comes. `<branch>.solo` marks one whose train failed its checks:
// it lands alone, so one bad branch can't sink a second train.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

/**
 * @typedef {{ branch: string, parts: string, what: string, bryanOk?: string, worktree: string, head: string, pid: number, since: string }} Waiter
 * @typedef {{ result: string, pid: number, message: string, commit?: string, branchTo?: string, train?: string[] }} Outcome
 */

/** A file name for a branch. @param {string} branch */
export const fileId = (branch) => branch.replace(/[^A-Za-z0-9._-]/g, "_");

/** @param {string} shared */
export function queueDir(shared) {
  const dir = join(shared, "land-queue");
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Whether a process is still running. @param {number} pid */
export function isAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return /** @type {NodeJS.ErrnoException} */ (e).code === "EPERM";
  }
}

/** @param {string} file @param {unknown} value */
function writeAtomic(file, value) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value) + "\n");
  renameSync(tmp, file);
}

/** @param {string} file */
function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/** Signs a waiting landing up, clearing an old result or solo mark of the branch. @param {string} shared @param {Waiter} waiter */
export function register(shared, waiter) {
  const dir = queueDir(shared);
  const id = fileId(waiter.branch);
  rmSync(join(dir, `${id}.result.json`), { force: true });
  rmSync(join(dir, `${id}.solo`), { force: true });
  writeAtomic(join(dir, `${id}.json`), waiter);
}

/** Takes the sign-up down, if it is still this process's. @param {string} shared @param {string} branch @param {number} pid */
export function unregister(shared, branch, pid) {
  const dir = queueDir(shared);
  const id = fileId(branch);
  const w = readJson(join(dir, `${id}.json`));
  if (w && w.pid === pid) {
    rmSync(join(dir, `${id}.json`), { force: true });
    rmSync(join(dir, `${id}.solo`), { force: true });
  }
}

/** @param {string} shared @param {string} branch */
export const isSolo = (shared, branch) =>
  existsSync(join(queueDir(shared), `${fileId(branch)}.solo`));

/** @param {string} shared @param {string} branch */
export function markSolo(shared, branch) {
  writeFileSync(join(queueDir(shared), `${fileId(branch)}.solo`), "");
}

/**
 * The landings a train can take, oldest first: registered, still running, not `except`, not marked solo, and
 * with no result waiting. @param {string} shared @param {string} except @param {(pid: number) => boolean} alive
 * @returns {Waiter[]}
 */
export function readWaiters(shared, except, alive = isAlive) {
  const dir = queueDir(shared);
  /** @type {Waiter[]} */
  const list = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".json") || file.endsWith(".result.json")) continue;
    const w = readJson(join(dir, file));
    if (
      !w ||
      typeof w.branch !== "string" ||
      typeof w.head !== "string" ||
      typeof w.parts !== "string" ||
      typeof w.what !== "string" ||
      typeof w.worktree !== "string" ||
      file !== `${fileId(w.branch)}.json` ||
      w.branch === except ||
      !alive(w.pid) ||
      existsSync(join(dir, `${fileId(w.branch)}.solo`)) ||
      existsSync(join(dir, `${fileId(w.branch)}.result.json`))
    )
      continue;
    list.push(w);
  }
  return list.sort((a, b) => String(a.since).localeCompare(String(b.since)));
}

/** @param {string} shared @param {string} branch @param {Outcome} outcome */
export function writeOutcome(shared, branch, outcome) {
  writeAtomic(join(queueDir(shared), `${fileId(branch)}.result.json`), outcome);
}

/**
 * What a landing finds when it gets the lock: whether it has to land alone, and the result a train left for it.
 * Its sign-up comes down with it, and the solo mark goes too, so the mark is read first.
 * @param {string} shared @param {string} branch @param {number} pid 0 when it never signed up
 * @returns {{ solo: boolean, done: Outcome | null }}
 */
export function takeTurn(shared, branch, pid) {
  const solo = isSolo(shared, branch);
  if (!pid) return { solo, done: null };
  const done = takeOutcome(shared, branch, pid);
  unregister(shared, branch, pid);
  return { solo, done };
}

/**
 * The result a train left for this landing (its pid), removed once read; null if none.
 * @param {string} shared @param {string} branch @param {number} pid @returns {Outcome | null}
 */
export function takeOutcome(shared, branch, pid) {
  const file = join(queueDir(shared), `${fileId(branch)}.result.json`);
  const o = readJson(file);
  if (!o) return null;
  rmSync(file, { force: true });
  return o.pid === pid ? o : null;
}
