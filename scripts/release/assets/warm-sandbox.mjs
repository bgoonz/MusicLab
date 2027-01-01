// After a sandbox deploy, before the golden-path check: ask the live sandbox for every page and script a
// tool needs to start, until each answers from the new deployment, and say how long that took.
//
// Why (16 December): the first golden path after a sandbox deploy often had one tool whose frame never
// started ("the tool frame never appeared", or Play never ready with no tool frame left), while every later
// run was clean. A new Cloudflare Pages deployment takes a while to reach every edge machine; until then a
// request can still get the old deployment's run page, or miss a new script, and the tool doesn't start
// within the app's 15 s (it then shows "This tool couldn't start" with Restart tool). Asking for each file
// here first means the check measures the tools, not the rollout, and the deploy log shows how long the
// rollout took and which files were late. It only reads, and it never fails the deploy.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { MANIFEST } from "./carry-sandbox-assets.mjs";

/** Longest the warm-up waits for the new deployment before handing over to the golden path anyway. */
export const WARM_LIMIT_MS = 120_000;
const RETRY_MS = 2_000;

/**
 * The sandbox paths a tool needs, from the built folder: the pages (Pages serves `run.html` at `/run`) and
 * every built script and style. Source maps, sounds and scores are left out: nothing waits on them to start.
 * @param {string} dist the built sandbox (apps/sandbox/dist-prod)
 * @returns {{ path: string, file: string }[]}
 */
export function sandboxFiles(dist) {
  // Files carried from earlier deployments (scripts/release/assets/carry-sandbox-assets.mjs) are in the old one too, so
  // only this build's own are worth waiting for: the newest entry of the list the deploy wrote.
  let own = null;
  try {
    const { deploys } = JSON.parse(readFileSync(join(dist, MANIFEST), "utf8"));
    own = new Set(deploys[0].files);
  } catch {
    // No list: every file is this build's.
  }
  const pages = readdirSync(dist)
    .filter((name) => name.endsWith(".html"))
    .sort((a, b) => (a === "run.html" ? -1 : b === "run.html" ? 1 : 0))
    .map((name) => ({ path: `/${name.replace(/\.html$/, "")}`, file: name }));
  const assets = readdirSync(join(dist, "assets"))
    .filter((name) => /\.(m?js|css)$/.test(name) && (!own || own.has(name)))
    .sort()
    .map((name) => ({ path: `/assets/${name}`, file: `assets/${name}` }));
  return [...pages, ...assets];
}

/**
 * @typedef {{ path: string, ok: boolean, ms: number, firstProblem?: string }} Warmed
 * @param {{ origin: string, dist: string, commit: string, fetch?: typeof fetch,
 *   sleep?: (ms: number) => Promise<void>, now?: () => number, limitMs?: number,
 *   log?: Pick<Console, "log" | "warn"> }} options
 * @returns {Promise<{ ok: boolean, ms: number, files: Warmed[] }>}
 */
export async function warmSandbox({
  origin,
  dist,
  commit,
  fetch: get = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now = Date.now,
  limitMs = WARM_LIMIT_MS,
  log = console,
}) {
  const started = now();
  const deadline = started + limitMs;
  const base = origin.replace(/\/$/, "");
  /** One request; null when it answered as the new deployment should, else what was wrong. */
  const problem = async (path, expected) => {
    try {
      const response = await get(`${base}${path}`, {
        cache: "no-store",
        redirect: "follow",
      });
      if (!response.ok) return `${response.status}`;
      if (expected === undefined) {
        await response.arrayBuffer();
        return null;
      }
      const body = await response.text();
      return expected(body) ? null : "an older deployment";
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };

  // The marker first: until it names this commit, nothing else can be the new deployment.
  const marker = await untilOk(
    () =>
      problem("/deploy-meta.json", (body) => {
        try {
          return JSON.parse(body).commit === commit;
        } catch {
          return false;
        }
      }),
    { sleep, now, deadline },
  );
  const pages = sandboxFiles(dist).map(({ path, file }) => {
    // A page must be the one just built: an older run page names scripts the new one doesn't.
    const expected = path.startsWith("/assets/")
      ? undefined
      : (() => {
          const built = readFileSync(join(dist, file), "utf8");
          return (body) => body === built;
        })();
    return untilOk(() => problem(path, expected), {
      sleep,
      now,
      deadline,
    }).then((result) => ({ path, ...result, ms: result.at - started }));
  });
  const files = [
    { path: "/deploy-meta.json", ...marker, ms: marker.at - started },
    ...(await Promise.all(pages)),
  ].map(({ at: _at, ...file }) => file);
  const ms = now() - started;
  const late = files.filter((file) => file.firstProblem);
  const failed = files.filter((file) => !file.ok);
  const describe = (file) =>
    `${file.path} (${file.firstProblem}${file.ok ? `, ok after ${(file.ms / 1000).toFixed(1)} s` : ", still"})`;
  if (failed.length)
    log.warn(
      `\n!!! The sandbox still isn't all served from this deployment after ${Math.round(ms / 1000)} s: ${failed.map(describe).join("; ")}. The golden path may find a tool that doesn't start.`,
    );
  else
    log.log(
      `\nSandbox warm: ${files.length} files from this deployment in ${(ms / 1000).toFixed(1)} s${late.length ? `; late at first: ${late.map(describe).join("; ")}` : ""}.`,
    );
  return { ok: failed.length === 0, ms, files };
}

/**
 * Asks until the answer is right or the deadline passes.
 * @returns {Promise<{ ok: boolean, at: number, firstProblem?: string }>}
 */
async function untilOk(attempt, { sleep, now, deadline }) {
  let firstProblem;
  for (;;) {
    const problem = await attempt();
    if (problem === null)
      return { ok: true, at: now(), ...(firstProblem ? { firstProblem } : {}) };
    firstProblem ??= problem;
    if (now() + RETRY_MS > deadline)
      return { ok: false, at: now(), firstProblem };
    await sleep(RETRY_MS);
  }
}
