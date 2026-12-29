// The everyday browser-test run: only the Playwright specs a change can reach, not all of tests/e2e.
//   npm run e2e:changed                      specs for what changed since main (commits, staged, unstaged
//                                            and untracked files)
//   npm run e2e:changed -- --base <rev>      against another commit
//   npm run e2e:changed -- --list            only print the map, run nothing
//   npm run e2e:changed -- -- --project x    anything after a second `--` goes to playwright test
// How a changed file finds its specs: a changed spec runs itself; a changed helper in tests/ runs the specs
// that import it; any other file runs the specs whose name or text mentions its name (a template's slug,
// a file's stem as written and in kebab-case). Files that reach everything (the SDK, the protocol,
// configs, the lockfile, the shared helpers) are flagged as broad: run the full suite for those.
// This is a fast guess for while you work; more than a few specs go through scripts/heavy.sh. Before a
// deploy, `npm run checks -- release` uses the same map with stricter fallbacks (scripts/release-select.mjs).
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { git, topLevel } from "./shared-dir.mjs";
import { shellScript, useReleaseTools } from "./windows.mjs";

const SPEC_DIR = "tests/e2e";

/** Changes that can reach every page: the map can't narrow these, so the full suite is the check. */
const BROAD = [
  /^package\.json$/,
  /^pnpm-(lock|workspace)\.yaml$/,
  /^playwright\.config\.ts$/,
  /^tests\/mute\.ts$/,
  /^tests\/e2e\/(helpers|origins)\.ts$/,
  /^packages\/(sdk|protocol)\//,
  /^apps\/sandbox\/src\//,
  /^apps\/web\/(index\.html|vite\.config\.ts|src\/main\.tsx|src\/global\.css)$/,
  /^apps\/web\/src\/app\/(app|App|routes?)\.tsx?$/,
];

/**
 * No spec of tests/e2e reaches these: notes, unit tests, scripts, other test configs, and parts with their
 * own tests (the Worker's vitest, the phone apps, the Python services, the benches).
 */
const IGNORED = [
  /^docs\//,
  /\.md$/,
  /\.test\.(ts|tsx|mjs|js)$/,
  /^\.(github|claude|githooks)\//,
  /^playwright\.[a-z-]+\.config\.ts$/,
  /^scripts\//,
  /^apps\/(worker|mobile)\//,
  /^services\//,
  /^tests\/(bench|app|acceptance|live)\//,
  /^infra\//,
];

/** Names too common to say which page a file belongs to. */
const GENERIC = new Set(
  "index main app apps src lib util utils types type styles style shared common config constants helpers hooks ui components services messages module tool tools page pages state store test spec data".split(
    " ",
  ),
);

/** `KeepScore.module.css` → ["KeepScore", "keep-score"]. @param {string} file @returns {string[]} */
export function namesOf(file) {
  const stem = basename(file).replace(
    /(\.(module|messages|test|spec|d))*\.[a-z]+$/i,
    "",
  );
  /** @type {string[]} */
  const names = [];
  const add = (/** @type {string} */ name) => {
    if (
      name.length >= 4 &&
      !GENERIC.has(name.toLowerCase()) &&
      !names.includes(name)
    )
      names.push(name);
  };
  // A template's slug is its file name (templates/<slug>.html) or its folder (templates/<slug>/…).
  const parts = file.split("/");
  if (parts[0] === "templates" && parts.length > 2)
    add(/** @type {string} */ (parts[1]));
  add(stem);
  const kebab = stem.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  add(kebab);
  // `my-files-page` → `my-files`: the spec is usually named for the feature, not the component.
  const words = kebab.split(/[-_]/);
  for (let n = words.length - 1; n >= 2; n--) add(words.slice(0, n).join("-"));
  if (["index", "page"].includes(stem.toLowerCase()))
    add(basename(dirname(file)));
  return names;
}

/**
 * Words matched against spec file names only (too common in spec text): the app folder
 * (`apps/web/src/files/x.ts` → "files") and a file's first word (`SettingsPage.tsx` → "settings").
 * @param {string} file @returns {string[]}
 */
export function nameWordsOf(file) {
  const words = [];
  const m = /^apps\/web\/src\/([a-z-]+)\//.exec(file);
  if (m?.[1]) words.push(m[1]);
  const first = basename(file)
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .split(/[-_.]/)[0];
  if (first) words.push(first);
  return words.filter((w) => w.length >= 5 && !GENERIC.has(w));
}

/**
 * Which specs a set of changed files reaches.
 * @param {string[]} changed repository-relative paths
 * @param {Map<string, string>} specs spec path → its text
 * @returns {{ specs: string[], broad: string[], unmatched: string[], why: Map<string, string[]> }}
 */
export function specsFor(changed, specs) {
  /** @type {Set<string>} */
  const chosen = new Set();
  /** @type {string[]} */
  const broad = [];
  /** @type {string[]} */
  const unmatched = [];
  /** @type {Map<string, string[]>} */
  const why = new Map();
  const choose = (
    /** @type {string} */ file,
    /** @type {string[]} */ found,
  ) => {
    for (const spec of found) chosen.add(spec);
    why.set(file, found);
  };
  for (const file of changed) {
    if (specs.has(file)) {
      choose(file, [file]);
      continue;
    }
    if (BROAD.some((re) => re.test(file))) {
      broad.push(file);
      continue;
    }
    if (IGNORED.some((re) => re.test(file))) continue;
    /** @type {string[]} */
    let found = [];
    if (file.startsWith("tests/")) {
      // A helper: the specs that import it.
      const stem = basename(file).replace(/\.[a-z]+$/, "");
      found = [...specs]
        .filter(([, text]) =>
          new RegExp(`from ["'][./a-z-]*/${stem}["']`).test(text),
        )
        .map(([s]) => s);
    } else {
      const names = namesOf(file).map((n) => n.toLowerCase());
      const words = nameWordsOf(file);
      found = [...specs]
        .filter(([spec, text]) => {
          const hay = `${basename(spec)}\n${text}`.toLowerCase();
          return (
            names.some((n) => hay.includes(n)) ||
            words.some((w) => basename(spec).includes(w))
          );
        })
        .map(([s]) => s);
    }
    if (found.length === 0) unmatched.push(file);
    else choose(file, found);
  }
  return { specs: [...chosen].sort(), broad, unmatched, why };
}

/** @param {string} root @param {string} base @returns {string[]} */
export function changedFiles(root, base) {
  const since = git(root, ["merge-base", base, "HEAD"]);
  const tracked = git(root, ["diff", "--name-only", since]).split("\n");
  const untracked = git(root, [
    "ls-files",
    "--others",
    "--exclude-standard",
  ]).split("\n");
  return [...new Set([...tracked, ...untracked].filter(Boolean))].sort();
}

/** @param {string} root @returns {Map<string, string>} */
function readSpecs(root) {
  const dir = join(root, SPEC_DIR);
  return new Map(
    readdirSync(dir)
      .filter((f) => f.endsWith(".spec.ts"))
      .map((f) => [`${SPEC_DIR}/${f}`, readFileSync(join(dir, f), "utf8")]),
  );
}

// For large selections, return feedback from edited specs first. Never split
// a filtered invocation (e.g. a shard), or discard the rest on early failure.
export function batches(selected, changed, extra) {
  if (selected.length < 16 || extra.length) return [selected];
  const edits = new Set(changed);
  const first = selected.filter((s) => edits.has(s));
  if (!first.length || first.length === selected.length) return [selected];
  return [first, selected.filter((s) => !edits.has(s))];
}

/** Above this many specs the run goes through heavy.sh, like the full suite. */
const HEAVY_FROM = 4;

/** @param {string[]} argv @param {string} cwd @returns {number} */
function main(argv, cwd) {
  const root = topLevel(cwd);
  useReleaseTools(root);
  const heavy = shellScript(join(root, "scripts/heavy.sh"));
  const dash = argv.indexOf("--");
  const own = dash >= 0 ? argv.slice(0, dash) : argv;
  const extra = dash >= 0 ? argv.slice(dash + 1) : [];
  const baseAt = own.indexOf("--base");
  const base = baseAt >= 0 ? (own[baseAt + 1] ?? "main") : "main";
  const changed = changedFiles(root, base);
  const result = specsFor(changed, readSpecs(root));
  console.log(`e2e:changed: ${changed.length} file(s) changed since ${base}.`);
  for (const [file, found] of result.why)
    console.log(`  ${file} → ${found.map((s) => basename(s)).join(", ")}`);
  for (const file of result.unmatched)
    console.log(`  ${file} → no spec names it`);
  if (result.broad.length > 0) {
    console.log(
      `\n!!! Broad change (${result.broad.join(", ")}): it can reach every page. Run the full suite:\n!!!   npm run test:e2e`,
    );
  }
  if (
    result.broad.length &&
    !own.includes("--list") &&
    !own.includes("--focused")
  ) {
    if (extra.length) {
      console.error(
        "Use --focused before -- to explicitly select a partial browser run.",
      );
      return 2;
    }
    return (
      spawnSync(
        heavy[0],
        [
          ...heavy.slice(1),
          process.execPath,
          join(root, "scripts/e2e-run.mjs"),
        ],
        { cwd: root, stdio: "inherit" },
      ).status ?? 1
    );
  }
  if (result.specs.length === 0) {
    console.log(
      result.broad.length || result.unmatched.length
        ? "No focused match. No browser coverage demonstrated."
        : "No spec to run for this change.",
    );
    return !own.includes("--list") &&
      (result.broad.length || result.unmatched.length)
      ? 2
      : 0;
  }
  console.log(
    `\n${result.specs.length} spec(s): ${result.specs.map((s) => basename(s)).join(" ")}`,
  );
  if (own.includes("--list")) return 0;
  let status = 0;
  for (const batch of batches(result.specs, changed, extra)) {
    const command = [
      process.execPath,
      join(root, "scripts/e2e-run.mjs"),
      ...batch,
      ...extra,
    ];
    if (batch.length >= HEAVY_FROM)
      command.unshift(...heavy);
    const [file, ...args] = command;
    const run = spawnSync(file, args, { cwd: root, stdio: "inherit" });
    if (run.signal || run.error) return 1;
    status ||= run.status ?? 1;
  }
  return status;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(main(process.argv.slice(2), process.cwd()));
