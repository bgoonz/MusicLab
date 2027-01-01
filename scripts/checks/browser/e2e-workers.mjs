// How many browsers a Playwright suite runs at once on this Mac, chosen when it starts (playwright.config.ts).
// 20 Dec: a fixed 2 left most of the Mac idle when one suite ran alone, and three suites at 2 each still
// overloaded it when other work was busy. So a suite takes about half the free capacity, measured against the
// ceiling heavy.sh's load gate uses: (1.5 x cores - 1-minute load) / 2. (Raw cores - load gave 2 on a quiet Mac:
// apps, the Simulator and the sessions keep the load at 5-7 here.) No more than its share of half the cores
// when other heavy.sh slots are held (each held slot takes a share), clamped to 2..6. `--workers` on the
// command line or PW_WORKERS wins; the factor is heavy.sh's PRACTICE_LAB_HEAVY_MAX_LOAD.
// WebKit specs run in their own project, capped at PW_WEBKIT_WORKERS (default 2).
import { readFileSync } from "node:fs";
import { availableParallelism, loadavg } from "node:os";
import { basename, join } from "node:path";
import { heavyDir, lockHeld } from "../../machine/lockf.mjs";
import { specFiles } from "../spec-files.mjs";

export const MIN_WORKERS = 2;
export const MAX_WORKERS = 6;
export const WEBKIT_WORKERS = 2;
/** heavy.sh's load ceiling, per core. */
export const MAX_LOAD = 1.5;

/**
 * The worker count for free capacity. Pure, for the tests.
 * @param {{ cores: number, load: number, others: number, maxLoad?: number }} machine
 *   others: heavy.sh slots held by runs other than this one; maxLoad: the load ceiling per core
 */
export function chooseWorkers({ cores, load, others, maxLoad = MAX_LOAD }) {
  const free = Math.floor(Math.max(0, cores * maxLoad - load) / 2);
  const share = Math.floor(cores / 2 / (1 + Math.max(0, others)));
  return Math.min(MAX_WORKERS, Math.max(MIN_WORKERS, Math.min(free, share)));
}

/** A count from PW_WORKERS or PW_WEBKIT_WORKERS: a whole number from 1, else undefined. */
export function parseWorkers(value) {
  if (value === undefined || value === "") return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw Error(`Invalid worker count: ${value}`);
  return n;
}

/** The project cap: never above the suite's own count. */
export function webkitWorkers(total, env = process.env) {
  return Math.min(total, parseWorkers(env.PW_WEBKIT_WORKERS) ?? WEBKIT_WORKERS);
}

/** A spec that opens WebKit: sets browserName "webkit" or launches it itself. */
export const opensWebkit = (source) => /browserName:\s*["']webkit["']|\bwebkit\.launch\(/.test(source);

/** The specs below a folder that open WebKit, by file name. */
export function webkitSpecFiles(dir) {
  return specFiles(dir)
    .filter((file) => opensWebkit(readFileSync(join(dir, file), "utf8")))
    .map((file) => basename(file))
    .sort();
}

/** A pattern for these file names in any folder; matches nothing for none. */
export function filePattern(names) {
  if (!names.length) return /$^/;
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`[\\\\/](${escaped.join("|")})$`);
}

/**
 * heavy.sh slots held by other runs. A slot is held when lockf can't take its lock at once; the probe holds a
 * free one for a moment only. This run's own slot (PRACTICE_LAB_HEAVY_SLOT) doesn't count.
 */
export function otherHeldSlots(env = process.env) {
  if (process.platform !== "darwin" && process.platform !== "win32") return 0;
  const slots = parseWorkers(env.PRACTICE_LAB_HEAVY_SLOTS) ?? 3;
  const dir = heavyDir(env);
  let held = 0;
  for (let i = 1; i <= slots; i++) {
    if (String(i) === env.PRACTICE_LAB_HEAVY_SLOT) continue;
    const file = join(dir, i === 1 ? "practice-lab-heavy.lock" : `practice-lab-heavy-${i}.lock`);
    if (lockHeld(file)) held++;
  }
  return held;
}

/** This Mac now, for chooseWorkers. */
const machineNow = (env = process.env) => ({
  cores: availableParallelism(),
  load: loadavg()[0],
  others: otherHeldSlots(env),
  maxLoad: Number(env.PRACTICE_LAB_HEAVY_MAX_LOAD) || MAX_LOAD,
});

/** Set by checks.mjs for a release's suite: how many of the other heavy runs waitForRoom found light. */
export const LIGHT_RUNS = "PRACTICE_LAB_LIGHT_RUNS";
/** The most browsers a suite takes beside light runs. */
export const LIGHT_WORKERS = 5;

/** The most a release waits for a clearer Mac, how long it looks for one browser more, and between looks (ms). */
export const ROOM = { most: 8 * 60_000, settle: 90_000, every: 10_000 };

/**
 * A release's browser run keeps the count it starts with, so it waits for a good one (29 Dec): releases that
 * began beside other heavy runs got 2 browsers and took 37-41 minutes instead of 18, though most of those runs
 * ended within minutes. It goes at 5 browsers, or at 4 when the load has had time to settle, or after
 * ROOM.most whatever the count. A held slot costs a share however little its run does (a layout suite with one
 * browser kept a release waiting 8 minutes on an idle Mac), so when the load alone leaves room for 5 for
 * ROOM.settle, those runs are light and it goes: suiteWorkers then gives them no share. A run that joins starts
 * that time afresh, as its load doesn't show yet. The count itself is still suiteWorkers', with the same limits.
 * @param {{ look?: () => { workers: number, byLoad: number, others: number, note: string }, now?: () => number, sleep?: (ms: number) => Promise<unknown>, say?: (line: string) => void }} [on]
 *   stand-ins for the tests
 * @returns {Promise<{ waited: number, workers: number, light: number }>} waited in ms; light: how many of the other
 *   heavy runs were found light, for LIGHT_RUNS
 */
export async function waitForRoom({
  look = () => {
    const machine = machineNow();
    return {
      workers: chooseWorkers(machine),
      byLoad: chooseWorkers({ ...machine, others: 0 }),
      others: machine.others,
      note: `load ${machine.load.toFixed(1)}, ${machine.others} other heavy run${machine.others === 1 ? "" : "s"}`,
    };
  },
  now = Date.now,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  say = console.log,
} = {}) {
  const started = now();
  /** @type {number | undefined} */
  let fourSince;
  /** @type {number | undefined} */
  let lightSince;
  let before = 0;
  for (let first = true; ; first = false) {
    const { workers, byLoad, others, note } = look();
    const waited = now() - started;
    if (workers < 4) fourSince = undefined;
    else fourSince ??= now();
    if (byLoad < LIGHT_WORKERS || others > before) lightSince = undefined;
    if (byLoad >= LIGHT_WORKERS) lightSince ??= now();
    before = others;
    if (workers < LIGHT_WORKERS && lightSince !== undefined && now() - lightSince >= ROOM.settle) {
      say(
        `checks: waited ${Math.round(waited / 1000)}s for the Mac; the runs beside this one are light, ` +
          `so room for ${LIGHT_WORKERS} browsers (${note}).`,
      );
      return { waited, workers: LIGHT_WORKERS, light: others };
    }
    const go =
      workers >= 5 ||
      (fourSince !== undefined && now() - fourSince >= ROOM.settle) ||
      waited >= ROOM.most;
    if (go) {
      if (!first) say(`checks: waited ${Math.round(waited / 1000)}s for the Mac; room for ${workers} browsers (${note}).`);
      return { waited, workers, light: 0 };
    }
    if (first)
      say(`checks: room for only ${workers} browsers now (${note}); waiting up to ${ROOM.most / 60_000} minutes for more.`);
    await sleep(ROOM.every);
  }
}

/**
 * The suite's worker count, or undefined when the command line gives one (Playwright uses that). Worked out
 * once, in the runner: the result is kept in PL_E2E_WORKERS_CHOSEN, which the test workers inherit.
 * @returns {{ workers: number | undefined, note?: string }}
 */
export function suiteWorkers(argv = process.argv, env = process.env) {
  // A test worker (Playwright sets TEST_WORKER_INDEX) loads the config too, but only the runner's count
  // matters: never probe or print there.
  if (env.TEST_WORKER_INDEX !== undefined) return { workers: parseWorkers(env.PL_E2E_WORKERS_CHOSEN) };
  if (argv.some((a) => a === "-j" || a.startsWith("-j") || a === "--workers" || a.startsWith("--workers=")))
    return { workers: undefined };
  // Already chosen in this run (the config loads again in every test worker): no second note.
  const chosen = parseWorkers(env.PL_E2E_WORKERS_CHOSEN);
  if (chosen) return { workers: chosen };
  const fixed = parseWorkers(env.PW_WORKERS);
  if (fixed) {
    env.PL_E2E_WORKERS_CHOSEN = String(fixed);
    return { workers: fixed, note: `PW_WORKERS=${fixed}` };
  }
  const machine = machineNow(env);
  // Runs found light take no share; the load is measured again, and a run that joined since takes its share.
  const light = Math.min(parseWorkers(env[LIGHT_RUNS]) ?? 0, machine.others);
  const workers = Math.min(
    light ? LIGHT_WORKERS : MAX_WORKERS,
    chooseWorkers({ ...machine, others: machine.others - light }),
  );
  env.PL_E2E_WORKERS_CHOSEN = String(workers);
  return {
    workers,
    note: `${machine.cores} cores, load ${machine.load.toFixed(1)}, ${machine.others} other heavy run${machine.others === 1 ? "" : "s"}${light ? `, ${light} light` : ""} (PW_WORKERS sets it)`,
  };
}
