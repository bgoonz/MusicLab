// Several parts in one release: `node scripts/deploy.mjs release sandbox,app [--who "<label>"]`. Each part
// is the same `node scripts/deploy.mjs <part>` as on its own (preflight, lock, build, publish), in the
// rules' order (rules → sandbox → worker → app), stopping at the first that fails. The golden-path check
// runs once, after the last part a musician sees (app or sandbox), instead of after each of them: the
// check opens the live pages, which use both, so one run after the last covers the release. If the release
// stops after a part whose check was deferred went live, the check runs for that part then.
import { spawnSync } from "node:child_process";
import {
  CHECKED_PARTS,
  checkAfterDeploy,
} from "../golden-path/after-deploy.mjs";

/** The order docs/rules.md gives: rules → sandbox → Worker → app. */
export const ORDER = ["rules", "sandbox", "worker", "app"];

/**
 * @param {string} list comma-separated parts, e.g. "app,sandbox"
 * @returns {{ steps: { part: string, goldenPathAfter: string | null }[], error?: string }}
 *   goldenPathAfter: null where this step runs the check itself, else the part whose deploy runs it.
 */
export function releasePlan(list) {
  const parts = [
    ...new Set(
      list
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean),
    ),
  ];
  const unknown = parts.filter((p) => !ORDER.includes(p));
  if (parts.length === 0 || unknown.length > 0)
    return {
      steps: [],
      error: `Name the parts, comma-separated: ${ORDER.join(",")}${unknown.length ? ` (not a part: ${unknown.join(", ")})` : ""}`,
    };
  const ordered = ORDER.filter((p) => parts.includes(p));
  const last = ordered.filter((p) => CHECKED_PARTS.includes(p)).at(-1) ?? null;
  return {
    steps: ordered.map((part) => ({
      part,
      goldenPathAfter:
        CHECKED_PARTS.includes(part) && part !== last ? last : null,
    })),
  };
}

/**
 * @param {string[]} argv after "release": the parts, then options passed to each part's deploy
 * @param {{ root: string, run?: typeof spawnSync, env?: NodeJS.ProcessEnv, log?: Pick<Console, "log" | "error">,
 *   check?: (part: string) => unknown }} options
 * @returns {number} exit code
 */
export function runRelease(
  argv,
  {
    root,
    run = spawnSync,
    env = process.env,
    log = console,
    check = (part) => checkAfterDeploy(part, { root, env }),
  },
) {
  const [list = "", ...options] = argv;
  if (options.some((o) => o === "--rollback" || o.startsWith("--rollback="))) {
    log.error(
      'A rollback goes one part at a time: node scripts/deploy.mjs <part> --rollback "<reason>".',
    );
    return 1;
  }
  const plan = releasePlan(list);
  if (plan.error) {
    log.error(plan.error);
    return 1;
  }
  log.log(`Release: ${plan.steps.map((s) => s.part).join(" → ")}`);
  for (const [i, step] of plan.steps.entries()) {
    log.log(`\n=== ${step.part} (${i + 1} of ${plan.steps.length}) ===`);
    const result = run(
      process.execPath,
      ["scripts/deploy.mjs", step.part, ...options],
      {
        cwd: root,
        stdio: "inherit",
        env: step.goldenPathAfter
          ? { ...env, GOLDEN_PATH_LATER: step.goldenPathAfter }
          : env,
      },
    );
    if (result.status !== 0) {
      const rest = plan.steps.slice(i + 1).map((s) => s.part);
      log.error(
        `\nRelease stopped: the ${step.part} deploy failed.${rest.length ? ` Not deployed: ${rest.join(", ")}.` : ""}` +
          (i > 0
            ? ` Already live: ${plan.steps
                .slice(0, i)
                .map((s) => s.part)
                .join(", ")}.`
            : ""),
      );
      // A part already live whose check waited for this one: check it now.
      const waiting = plan.steps
        .slice(0, i)
        .filter((s) => s.goldenPathAfter)
        .at(-1);
      if (waiting) check(waiting.part);
      return result.status ?? 1;
    }
  }
  log.log(`\nRelease done: ${plan.steps.map((s) => s.part).join(", ")}.`);
  return 0;
}
