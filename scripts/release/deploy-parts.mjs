// Which live parts a change must deploy (21 Dec): scripts/land.mjs refuses to put work on main that the
// parts it names don't ship, so main never holds work that isn't live ("what ships together" in
// docs/rules.md). Paths decide for apps/ and templates/; package code goes where the import graph
// (scripts/checks/release-select.mjs) says it's bundled: the app, the sandbox, or both. Most of the SDK is in both:
// the app also carries the player that downloaded tools inline. Pure, for the tests.
import { closure, ENTRY, importGraph, sandboxReach } from "../checks/release-select.mjs";

export const PARTS = ["rules", "sandbox", "worker", "app"];

const UNIT_TEST = /\.test\.[a-z]+$/;

/** What the Worker bundles beyond apps/worker: its imports of the generator, the protocol and the docs. */
const WORKER_READS = [
  /^packages\/(generator|protocol)\/(src|examples)\//,
  /^packages\/(generator|protocol)\/package\.json$/,
  /^packages\/sdk\/REFERENCE\.md$/,
  // The tools too: the AI builder's examples, and the list the planner and page help know (ai/sources.ts).
  /^templates\/(README\.md|[\w-]+\.html|catalog-status\.[a-z]+|feature-flags\.[a-z]+)$/,
  // Ask AI's list of services (apps/worker/src/admin/admin-docs.ts).
  /^apps\/web\/src\/admin\/system\/services\.ts$/,
];

/**
 * What the app shares with the Worker from templates/: which tools are on (feature-flags, catalog-status) and
 * the README, which the app gives the model when someone builds with their own key.
 */
const APP_READS = /^templates\/(README\.md|[\w-]+\.ts)$/;

/**
 * The player a downloaded tool inlines (scripts/build-standalone.mjs), which the app build puts on the site:
 * its entry, and the file that stands in for the score engine there (apps/web/standalone.config.ts).
 */
const PLAYER = [
  "packages/sdk/src/standalone.ts",
  "packages/sdk/src/score/sheet-standalone-stub.ts",
];

/**
 * Changes only Bryan can let go live (docs/rules.md, Secrets, money and live data): a D1 migration changes
 * the live database, and services/ are paid GPU services on Modal.
 */
export const NEEDS_BRYAN = [/^apps\/worker\/migrations\//, /^services\//];

/**
 * @param {string[]} changed files main gains
 * @param {Map<string, string>} sources the import graph's files (release-select's readSources)
 * @returns {{ parts: string[], why: Map<string, string[]>, needsBryan: string[] }}
 *   why: part → the first few files that need it
 */
export function partsFor(changed, sources) {
  const graph = importGraph(sources);
  const sandbox = sandboxReach(graph, sources);
  const app = new Set(
    [ENTRY, ...PLAYER].flatMap((entry) => [...closure(graph.all, entry)]),
  );
  /** @type {Map<string, string[]>} */
  const why = new Map();
  const need = (/** @type {string} */ part, /** @type {string} */ file) => {
    if (!why.has(part)) why.set(part, []);
    why.get(part)?.push(file);
  };
  /** @type {string[]} */
  const needsBryan = [];
  for (const file of changed) {
    if (NEEDS_BRYAN.some((re) => re.test(file))) needsBryan.push(file);
    if (UNIT_TEST.test(file)) continue;
    if (/^firestore\.(rules|indexes\.json)$/.test(file)) need("rules", file);
    if (/^apps\/sandbox\//.test(file) && !/\.md$/.test(file)) need("sandbox", file);
    // The addresses that may open tools are built into the sandbox (scripts/build-prod.mjs).
    if (file === "deploy.json") need("sandbox", file);
    // Migrations too: the Worker's deploy is what applies them.
    if (/^apps\/worker\//.test(file) && !/\.md$/.test(file)) need("worker", file);
    if (WORKER_READS.some((re) => re.test(file))) need("worker", file);
    if (/^(apps\/web\/|templates\/[^/]+\.html$|deploy\.json$|firebase\.json$)/.test(file) && !/\.md$/.test(file))
      need("app", file);
    if (APP_READS.test(file)) need("app", file);
    if (file.startsWith("packages/")) {
      if (/^packages\/[^/]+\/package\.json$/.test(file)) {
        need("app", file);
        need("sandbox", file);
      }
      if (sandbox.has(file)) need("sandbox", file);
      if (app.has(file)) need("app", file);
    }
  }
  return { parts: PARTS.filter((p) => why.has(p)), why, needsBryan };
}

/**
 * The parts named on the command line ("none", or a comma list) against the parts the change needs.
 * @param {string} named @param {string[]} needed
 * @returns {{ parts: string[], missing: string[], error?: string }}
 */
export function checkParts(named, needed) {
  const list =
    named === "none"
      ? []
      : [...new Set(named.split(",").map((p) => p.trim()).filter(Boolean))];
  const unknown = list.filter((p) => !PARTS.includes(p));
  if (!named || unknown.length)
    return {
      parts: [],
      missing: [],
      error: `Name the parts to deploy, comma-separated (${PARTS.join(",")}), or "none"${unknown.length ? `; not a part: ${unknown.join(", ")}` : ""}.`,
    };
  return {
    parts: PARTS.filter((p) => list.includes(p)),
    missing: needed.filter((p) => !list.includes(p)),
  };
}
