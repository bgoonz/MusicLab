// How many browsers a Playwright suite runs at once on this Mac, chosen when it starts (playwright.config.ts).
// 20 Dec: a fixed 2 left most of the Mac idle when one suite ran alone, and three suites at 2 each still
// overloaded it when other work was busy. So a suite takes about half the free capacity, measured against the
// ceiling heavy.sh's load gate uses: (1.5 x cores - 1-minute load) / 2. (Raw cores - load gave 2 on a quiet Mac:
// apps, the Simulator and the sessions keep the load at 5-7 here.) No more than its share of half the cores
// when other heavy.sh slots are held (each held slot takes a share), clamped to 2..6. `--workers` on the
// command line or PW_WORKERS wins; the factor is heavy.sh's PRACTICE_LAB_HEAVY_MAX_LOAD.
// WebKit specs run in their own project, capped at PW_WEBKIT_WORKERS (default 2).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { availableParallelism, loadavg } from "node:os";
import { join } from "node:path";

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

/** The spec files in a folder that open WebKit, by file name. */
export function webkitSpecFiles(dir) {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".spec.ts") && opensWebkit(readFileSync(join(dir, name), "utf8")))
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
  if (process.platform !== "darwin") return 0;
  const slots = parseWorkers(env.PRACTICE_LAB_HEAVY_SLOTS) ?? 3;
  const dir = env.PRACTICE_LAB_HEAVY_DIR || "/tmp";
  let held = 0;
  for (let i = 1; i <= slots; i++) {
    if (String(i) === env.PRACTICE_LAB_HEAVY_SLOT) continue;
    const file = join(dir, i === 1 ? "practice-lab-heavy.lock" : `practice-lab-heavy-${i}.lock`);
    if (!existsSync(file)) continue;
    const probe = spawnSync("lockf", ["-k", "-s", "-t", "0", file, "true"], { stdio: "ignore" });
    if (probe.status === 75) held++;
  }
  return held;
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
  const maxLoad = Number(env.PRACTICE_LAB_HEAVY_MAX_LOAD) || MAX_LOAD;
  const machine = { cores: availableParallelism(), load: loadavg()[0], others: otherHeldSlots(env), maxLoad };
  const workers = chooseWorkers(machine);
  env.PL_E2E_WORKERS_CHOSEN = String(workers);
  return {
    workers,
    note: `${machine.cores} cores, load ${machine.load.toFixed(1)}, ${machine.others} other heavy run${machine.others === 1 ? "" : "s"} (PW_WORKERS sets it)`,
  };
}
