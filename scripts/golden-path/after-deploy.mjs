// The step scripts/deploy.mjs takes once an app or sandbox deploy is live: run the golden-path check
// (scripts/golden-path.ts) and say plainly how it went. The deploy already happened, so nothing here may
// fail it or roll anything back. GOLDEN_PATH=0 skips it; GOLDEN_PATH_LATER=<part> defers it to that part's
// deploy in the same release (scripts/release/deploy-release.mjs).
import { execFileSync } from "node:child_process";

/** The parts a musician sees; the Worker and the rules have their own checks. */
export const CHECKED_PARTS = ["app", "sandbox"];

/**
 * Longest the check may hold up the end of a deploy. The check stops itself after 10 minutes and writes its
 * report; this only catches one too stuck to do that.
 */
const LIMIT_MS = 12 * 60_000;

/**
 * @param {string} part
 * @param {{ root: string, run?: (command: string, args: string[], options: object) => unknown,
 *   env?: Record<string, string | undefined>, log?: Pick<Console, "log" | "warn"> }} options
 * @returns {"not-checked" | "skipped" | "passed" | "failed"}
 */
export function checkAfterDeploy(
  part,
  { root, run = execFileSync, env = process.env, log = console },
) {
  if (!CHECKED_PARTS.includes(part)) return "not-checked";
  // Part of a release (scripts/release/deploy-release.mjs): the check runs once, after its last checked part.
  if (env.GOLDEN_PATH_LATER) {
    log.log(
      `\nGolden-path check: once, after the ${env.GOLDEN_PATH_LATER} deploy in this release.`,
    );
    return "skipped";
  }
  if (env.GOLDEN_PATH === "0") {
    log.log(
      "\nGolden-path check skipped (GOLDEN_PATH=0). Run it: npm run golden-path",
    );
    return "skipped";
  }
  log.log(`\nThe ${part} is live. Checking the daily-five pages…`);
  try {
    // Node itself, so the time limit ends the check and not just a launcher in front of it; and not
    // `npm run golden-path`, whose heavy.sh lock a deploy may already hold.
    run(
      process.execPath,
      ["--import", "tsx", "scripts/golden-path.ts", "--after", part],
      {
        cwd: root,
        stdio: "inherit",
        timeout: LIMIT_MS,
        killSignal: "SIGKILL",
      },
    );
    return "passed";
  } catch {
    log.warn(
      `\n!!! The ${part} IS deployed, but the golden-path check failed or could not finish (see above).` +
        "\n!!! Nothing was rolled back. Run it again: npm run golden-path. To roll back: docs/rollback.md.",
    );
    return "failed";
  }
}
