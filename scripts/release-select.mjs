// Which browser specs `npm run checks -- release` runs: the full suite, or only the specs the changes since
// the last full pass can reach. scripts/checks.mjs calls releasePlan(); docs/rules.md (Deploying) has the rules.
//   node scripts/checks.mjs plan [--base <rev>] [--full]   print the plan for HEAD, run nothing
// How it decides:
// 1. Baseline: the nearest ancestor of HEAD with a recorded passing `browser-full` run (the same test tools).
//    The changes are counted from the nearest passing release since then, full or affected (21 Dec): each
//    passing run proves every spec on its commit, the ones it ran directly and the rest through the map, so
//    a release tests only its own change, not everything merged since the last full pass.
// 2. Changed files map to specs through scripts/e2e-changed.mjs (a spec's name or text names the file), and,
//    for app and package code, through the files that import it (relative imports, `@practice-lab/*`
//    package exports, `?raw` and `import.meta.glob` into packages/): a shared component or a package
//    module reaches the pages that use it, and those pages' specs run.
// 3. The full suite runs instead when the map can't be trusted: no baseline, or one too old (LIMITS), a
//    change to a shared foundation (FOUNDATIONS, code every page loads at startup, or code the sandbox can
//    load, which every tool runs), a changed file no spec reaches, or --full. Every reason is printed.
import { readdirSync, readFileSync } from "node:fs";
// Repository paths have "/" on every system; Windows's own join would write "\" and match nothing.
import { dirname, join, normalize } from "node:path/posix";
import { specsFor } from "./e2e-changed.mjs";
import { readResults } from "./checks.mjs";
import { git } from "./shared-dir.mjs";

/** When an affected run is no longer enough and the full suite runs. */
export const LIMITS = {
  /** The last full pass is older than this (from when it was recorded). */
  hours: 24,
  /** More commits than this between the last full pass and HEAD (a release merge is often 40). */
  commits: 150,
  /** This many affected releases have passed on top of the last full pass: the next one is full. */
  affected: 3,
};

/**
 * Changes the release map refuses to narrow, beyond e2e-changed's BROAD list: they reach every page, or how
 * the suite builds and serves the app.
 */
export const FOUNDATIONS = [
  // Package code goes through the import graph (the sandbox's reach is a foundation, below); a package's
  // own settings reach all of it.
  /^packages\/[^/]+\/(package\.json|tsconfig[\w.-]*\.json|vite\.config\.ts)$/,
  /^apps\/sandbox\//,
  /^apps\/web\/[^/]+\.(ts|mts|mjs|js|json|html)$/,
  /^apps\/web\/src\/ui\//,
  /^apps\/web\/src\/i18n\/(?!locales\/)/,
  /^apps\/web\/src\/app\/(App|lazy-route|load|routes?)[.-]/,
  /^apps\/web\/src\/[^/]+\.(ts|tsx|css)$/,
  /^(package\.json|pnpm-(lock|workspace)\.yaml|tsconfig\.json)$/,
  /^playwright\.config\.ts$/,
  /^tests\/(mute\.ts|package\.json|e2e\/(helpers|origins)\.ts)$/,
  /^tests\/fixtures\//,
  /^scripts\/(e2e-run|e2e-workers|e2e-v8-guard|e2e-rerun|verify-servers|build-[\w-]+|checks|release-select|e2e-changed|heavy|shared-dir)\.(mjs|ts|sh)$/,
];

/** Changes no tests/e2e spec can reach, beyond e2e-changed's IGNORED list. */
const UNREACHED = [
  /^apps\/server\//,
  /^bench\//,
  /^(vitest\.config\.ts|eslint\.config\.mjs|\.prettier[\w.]*|\.gitignore|firebase[\w.]*\.json)$/,
  /^(firestore\.(rules|indexes\.json)|deploy\.json)$/,
];

/**
 * The translations (English lives in the code). The app loads one only for a visitor in that language, so
 * a change reaches only the specs that browse in another language.
 */
const CATALOG = /^apps\/web\/src\/i18n\/locales\/[\w-]+\.ts$/;
const OTHER_LANGUAGE = /\blocale:\s*["'`](?!en)|practice-lab:language/;

/** The app's entry: what it imports without `import()` loads on every page. */
export const ENTRY = "apps/web/src/main.tsx";

const SOURCE = /\.(ts|tsx|mts|mjs|js|jsx|css)$/;
/** Text files in packages/ that app code reads with `?raw` or a glob: graph nodes, never scanned. */
const PACKAGE_TEXT = /^packages\/.+\.(md|html|json)$/;
/** Where the graph's files come from. */
export const SOURCE_ROOTS = [
  "apps/web/src",
  "apps/sandbox/src",
  "packages",
  "templates",
];
/** The sandbox's entries: every tool runs in it, so whatever they can load reaches every tool. */
export const SANDBOX_ENTRY = /^apps\/sandbox\/src\/[^/]+\.ts$/;
const STATIC_IMPORT =
  /\b(?:import|export)\s+(type\s+)?(?:[^"';]*?\sfrom\s*)?["']([^"'\n]+)["']/g;
const DYNAMIC_IMPORT = /\bimport\(\s*["']([^"'\n]+)["']\s*\)/g;
const GLOB_IMPORT =
  /\bimport\.meta\.glob(?:<[^>]*>)?\(\s*(\[[^\]]*\]|["'][^"'\n]+["'])/g;
const EXTENSIONS = ["", ".ts", ".tsx", ".mts", ".mjs", ".js", ".jsx"];

/** Where a relative import in `from` lands among `sources`, or null (packages, assets, unknown). */
function resolveImport(
  /** @type {Map<string, string>} */ sources,
  /** @type {string} */ from,
  /** @type {string} */ spec,
  /** @type {Map<string, string>} */ packages = new Map(),
) {
  if (spec.startsWith("@practice-lab/"))
    return packages.get(spec.replace(/\?.*$/, "")) ?? null;
  if (!spec.startsWith(".")) return null;
  const base = normalize(join(dirname(from), spec.replace(/\?.*$/, "")));
  for (const ext of EXTENSIONS) if (sources.has(base + ext)) return base + ext;
  for (const ext of EXTENSIONS.slice(1))
    if (sources.has(`${base}/index${ext}`)) return `${base}/index${ext}`;
  return null;
}

/**
 * `@practice-lab/sdk/sheet` → `packages/sdk/src/sheet.ts`, from each package.json's exports in `sources`.
 * @param {Map<string, string>} sources @returns {Map<string, string>}
 */
export function packageExports(sources) {
  /** @type {Map<string, string>} */
  const out = new Map();
  for (const [file, text] of sources) {
    const m = /^(packages\/[^/]+)\/package\.json$/.exec(file);
    if (!m?.[1]) continue;
    try {
      const pkg = JSON.parse(text);
      const exports =
        typeof pkg.exports === "string"
          ? { ".": pkg.exports }
          : (pkg.exports ?? {});
      for (const [sub, target] of Object.entries(exports)) {
        const path =
          typeof target === "string"
            ? target
            : (target?.import ?? target?.default);
        if (typeof path !== "string") continue;
        out.set(
          sub === "." ? pkg.name : `${pkg.name}/${sub.replace(/^\.\//, "")}`,
          normalize(join(m[1], path)),
        );
      }
    } catch {
      /* A broken package.json is a foundation change anyway. */
    }
  }
  return out;
}

/** A glob pattern's regular expression (`*` within a folder, `**` across folders). @param {string} glob */
const globRegex = (glob) =>
  new RegExp(
    "^" +
      glob
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*\//g, "\u0000")
        .replace(/\*/g, "[^/]*")
        .replace(/\u0000/g, "(?:.*/)?") +
      "$",
  );

/**
 * Who imports whom among the given source files (relative imports, `@practice-lab/*` package exports, and
 * `import.meta.glob` into packages/; type-only imports carry no code).
 * @param {Map<string, string>} sources repository-relative path → text
 * @returns {{ static: Map<string, Set<string>>, importers: Map<string, Set<string>>, all: Map<string, Set<string>> }}
 *   static: file → files it imports without import(); importers: file → files that import it in any way;
 *   all: file → files it imports in any way
 */
export function importGraph(sources) {
  /** @type {Map<string, Set<string>>} */
  const statics = new Map();
  /** @type {Map<string, Set<string>>} */
  const importers = new Map();
  const link = (
    /** @type {Map<string, Set<string>>} */ map,
    /** @type {string} */ a,
    /** @type {string} */ b,
  ) => {
    if (!map.has(a)) map.set(a, new Set());
    map.get(a)?.add(b);
  };
  const packages = packageExports(sources);
  for (const [file, text] of sources) {
    if (!SOURCE.test(file)) continue;
    for (const m of text.matchAll(STATIC_IMPORT)) {
      const to = resolveImport(sources, file, m[2] ?? "", packages);
      if (!to || m[1]) continue;
      link(statics, file, to);
      link(importers, to, file);
    }
    for (const m of text.matchAll(DYNAMIC_IMPORT)) {
      const to = resolveImport(sources, file, m[1] ?? "", packages);
      if (to) link(importers, to, file);
    }
    // Globs into packages/ only: the templates and translations have their own rules below.
    for (const m of text.matchAll(GLOB_IMPORT))
      for (const g of (m[1] ?? "").match(/["'][^"']+["']/g) ?? []) {
        const pattern = normalize(join(dirname(file), g.slice(1, -1)));
        if (!pattern.startsWith("packages/")) continue;
        const re = globRegex(pattern);
        for (const to of sources.keys())
          if (re.test(to)) link(importers, to, file);
      }
  }
  return { static: statics, importers, all: invert(importers) };
}

/** file → files it imports in any way, from the importers map. @param {Map<string, Set<string>>} importers */
function invert(importers) {
  /** @type {Map<string, Set<string>>} */
  const out = new Map();
  for (const [to, froms] of importers)
    for (const from of froms) {
      if (!out.has(from)) out.set(from, new Set());
      out.get(from)?.add(to);
    }
  return out;
}

/**
 * What the sandbox can load, statically or on demand: every tool runs in it, so a change here reaches every
 * tool. @param {ReturnType<typeof importGraph>} graph @param {Map<string, string>} sources
 */
export function sandboxReach(graph, sources) {
  /** @type {Set<string>} */
  const out = new Set();
  for (const entry of sources.keys())
    if (SANDBOX_ENTRY.test(entry) && !/\.test\.[a-z]+$/.test(entry))
      for (const f of closure(graph.all, entry)) out.add(f);
  return out;
}

/** Every file reachable from `start` through `edges`, `start` included, never entering `stop`. */
export function closure(
  /** @type {Map<string, Set<string>>} */ edges,
  /** @type {string} */ start,
  /** @type {Set<string>} */ stop = new Set(),
) {
  const seen = new Set([start]);
  const queue = [start];
  for (let next = queue.pop(); next !== undefined; next = queue.pop())
    for (const to of edges.get(next) ?? [])
      if (!seen.has(to) && !stop.has(to)) {
        seen.add(to);
        queue.push(to);
      }
  return seen;
}

/** The router: <Route path=… element={…}> lines live here. */
export const ROUTER = "apps/web/src/app/App.tsx";

/**
 * The router's pages: each file that supplies a <Route>'s element, with the addresses it answers. A file the
 * router also uses outside its routes (a banner, a provider) is not a page.
 * @param {Map<string, string>} sources
 * @returns {Map<string, string[]>} page file → route paths
 */
export function routePages(sources, router = ROUTER) {
  const text = sources.get(router) ?? "";
  /** @type {Map<string, string>} */
  const named = new Map();
  /** @type {Set<string>} */
  const staticNames = new Set();
  const imports =
    /\bimport\s+(?:type\s+)?([\w$]+)?\s*,?\s*(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["'];?/g;
  for (const m of text.matchAll(imports)) {
    const file = resolveImport(sources, router, m[3] ?? "");
    if (!file) continue;
    const names = (m[2] ?? "")
      .split(",")
      .map(
        (n) =>
          n
            .trim()
            .replace(/^type\s+/, "")
            .split(/\s+as\s+/)
            .pop() ?? "",
      )
      .concat(m[1] ? [m[1]] : [])
      .filter(Boolean);
    for (const n of names) {
      named.set(n, file);
      staticNames.add(n);
    }
  }
  for (const m of text.matchAll(
    /\bconst\s+([\w$]+)\s*=[^;]*?\bimport\(\s*["']([^"']+)["']\s*\)/g,
  )) {
    const file = resolveImport(sources, router, m[2] ?? "");
    if (file && m[1]) named.set(m[1], file);
  }
  const chunks = text
    .split(/(?=<Route\b)|(?=<\/Routes>)/)
    .filter((c) => c.startsWith("<Route"));
  // What the router uses outside its routes and imports: if a file's name shows up there, it is frame.
  let outside = text.replace(imports, "");
  for (const c of chunks) outside = outside.replace(c, "");
  /** @type {Map<string, string[]>} */
  const pages = new Map();
  /** @type {Set<string>} */
  const frame = new Set();
  for (const n of staticNames)
    if (new RegExp(`\\b${n.replace(/\$/g, "\\$")}\\b`).test(outside))
      frame.add(/** @type {string} */ (named.get(n)));
  for (const chunk of chunks) {
    const path = /\bpath=["']([^"']+)["']/.exec(chunk)?.[1];
    const element = chunk.slice(chunk.indexOf("element="));
    if (!path || !chunk.includes("element=")) continue;
    for (const m of element.matchAll(/<([A-Z][\w$]*)/g)) {
      const file = named.get(m[1] ?? "");
      if (!file || frame.has(file)) continue;
      pages.set(file, [...new Set([...(pages.get(file) ?? []), path])]);
    }
  }
  return pages;
}

/**
 * The frame: what the entry loads on every page (layout, providers, services), up to but not into the
 * router's pages.
 * @param {ReturnType<typeof importGraph>} graph @param {Map<string, string[]>} pages
 */
export const frameOf = (graph, pages, entry = ENTRY) =>
  closure(graph.static, entry, new Set(pages.keys()));

/**
 * Specs that open one of these addresses exactly (`goto("/files")`, `/t/${id}`, `"/?tab=x"`); a longer address
 * is another route's.
 * @param {string[]} paths @param {Map<string, string>} specs
 */
export function specsVisiting(paths, specs) {
  const res = paths.map((path) => {
    const body = path
      .split(/(:[\w]+|\*)/)
      .map((part) =>
        part.startsWith(":") || part === "*"
          ? "[^\"'`/?#\\s]+"
          : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      )
      .join("");
    return new RegExp(`["'\`]${body}(?=["'\`?#])`);
  });
  return [...specs]
    .filter(([, text]) => res.some((re) => re.test(text)))
    .map(([s]) => s);
}

/**
 * @typedef {{ commit: string, at: string, key?: string, commits: number, affected: number, from?: string }} Baseline
 *   commit: the last full pass; commits: how many commits HEAD is past it; affected: passing affected runs
 *   recorded since it; from: the nearest passing release since it (full or affected), where the changes
 *   are counted from (the full pass itself when there is none)
 * @typedef {{
 *   changed: string[], specs: Map<string, string>, sources: Map<string, string>,
 *   baseline: Baseline | null, key: string, now: Date, full?: boolean, limits?: typeof LIMITS
 * }} PlanInput
 * @typedef {{ mode: "full" | "affected", reasons: string[], specs: string[], why: Map<string, string[]> }} Plan
 */

/** @param {string[]} files */
const few = (files) =>
  files.slice(0, 4).join(", ") +
  (files.length > 4 ? ` and ${files.length - 4} more` : "");

/**
 * The release's browser plan. Pure: the caller gathers the files, the baseline and the time.
 * @param {PlanInput} input
 * @returns {Plan}
 */
export function planBrowser(input) {
  const { changed, specs, sources, baseline, key, now } = input;
  const limits = input.limits ?? LIMITS;
  /** @type {string[]} */
  const reasons = [];
  if (input.full) reasons.push("--full was asked for");
  if (!baseline) {
    reasons.push(
      "no passing browser-full run is recorded on an ancestor of this commit",
    );
    return { mode: "full", reasons, specs: [], why: new Map() };
  }
  const short = baseline.commit.slice(0, 8);
  const hours = (now.getTime() - Date.parse(baseline.at)) / 3_600_000;
  // How stale the last full pass is matters only for a change a browser spec reaches (below).
  /** @type {string[]} */
  const stale = [];
  if (!(hours <= limits.hours))
    stale.push(
      `the last full pass (${short}) is ${Math.round(hours)} hours old (limit ${limits.hours})`,
    );
  if (baseline.commits > limits.commits)
    stale.push(
      `the last full pass (${short}) is ${baseline.commits} commits back (limit ${limits.commits})`,
    );
  if (baseline.affected >= limits.affected)
    stale.push(
      `${baseline.affected} affected releases have passed since the last full pass (${short}); every ${limits.affected + 1}th is full`,
    );
  if (baseline.key !== key)
    reasons.push(
      `the test tools (Node, Playwright, environment) changed since the last full pass (${short})`,
    );

  const graph = importGraph(sources);
  const pages = routePages(sources);
  const frame = frameOf(graph, pages);
  const sandbox = sandboxReach(graph, sources);
  /** @type {string[]} */
  const foundations = [];
  /** @type {string[]} */
  const everyPage = [];
  /** @type {string[]} */
  const everyTool = [];
  /** @type {string[]} */
  const rest = [];
  for (const file of changed) {
    if (UNREACHED.some((re) => re.test(file))) continue;
    // Unit tests reach no browser spec; a deleted spec has nothing left to run.
    if (/\.test\.[a-z]+$/.test(file)) continue;
    if (/^tests\/e2e\/[^/]+\.spec\.ts$/.test(file) && !specs.has(file))
      continue;
    if (specs.has(file)) rest.push(file);
    else if (FOUNDATIONS.some((re) => re.test(file))) foundations.push(file);
    else if (sandbox.has(file)) everyTool.push(file);
    else if (frame.has(file)) everyPage.push(file);
    else rest.push(file);
  }
  /** @type {Set<string>} */
  const chosen = new Set();
  /** @type {Map<string, string[]>} */
  const why = new Map();
  /** @type {string[]} */
  const unmatched = [];
  /** @type {string[]} */
  const broad = [];
  const sweeps = [...specs]
    .filter(([, text]) => /readdirSync\(/.test(text) && /templates/.test(text))
    .map(([spec]) => spec);
  for (const file of rest) {
    // The file and every file that imports it, up to the frame: their names, and the addresses of the
    // pages among them, find the specs.
    const users = [...closure(graph.importers, file, frame)];
    const r = specsFor(users, specs);
    // e2e-changed calls the SDK and the protocol broad; here the graph above has already sent what the
    // sandbox or every page loads to the full suite, so a package module only its pages use is narrow.
    const isBroad = r.broad.includes(file) && !file.startsWith("packages/");
    if (isBroad) broad.push(file);
    const found = new Set(r.specs);
    const paths = users.flatMap((f) => pages.get(f) ?? []);
    for (const s of specsVisiting(paths, specs)) found.add(s);
    if (CATALOG.test(file))
      for (const [spec, text] of specs)
        if (OTHER_LANGUAGE.test(text)) found.add(spec);
    // A spec that walks the templates folder opens every template.
    if (/^templates\/[^/]+\.html$/.test(file))
      for (const s of sweeps) found.add(s);
    if (found.size === 0 && !isBroad) {
      // Nothing a browser spec reaches (notes, unit tests, scripts), or nothing that names it. A package
      // file is never just a note unless it's Markdown nothing reads (a deleted module counts too).
      if (
        (file.startsWith("packages/") &&
          (sources.has(file) || !/\.md$/.test(file))) ||
        specsFor([file], new Map()).unmatched.length
      )
        unmatched.push(file);
      continue;
    }
    why.set(file, [...found].sort());
    for (const s of found) chosen.add(s);
  }
  if (foundations.length || broad.length)
    reasons.push(
      `shared foundations changed: ${few([...foundations, ...broad])}`,
    );
  if (everyTool.length)
    reasons.push(
      `code the sandbox loads for every tool changed: ${few(everyTool)}`,
    );
  if (everyPage.length)
    reasons.push(`code every page loads at startup changed: ${few(everyPage)}`);
  if (unmatched.length) reasons.push(`no spec reaches: ${few(unmatched)}`);
  // Notes, scripts and unit tests alone reach no browser spec: a stale full pass is no reason to run the
  // whole suite for them (21 Dec: a docs-only landing ran 37 minutes). The next change that reaches a spec
  // runs it.
  if (chosen.size > 0 || reasons.length) reasons.push(...stale);
  return {
    mode: reasons.length ? "full" : "affected",
    reasons,
    specs: [...chosen].sort(),
    why,
  };
}

/** Text of every app source file the import graph needs, read from the checkout. @param {string} root */
export function readSources(root) {
  const files = git(root, ["ls-files", "--", ...SOURCE_ROOTS]).split("\n");
  /** @type {Map<string, string>} */
  const sources = new Map();
  for (const file of files.filter(isGraphFile))
    try {
      sources.set(file, readFileSync(join(root, file), "utf8"));
    } catch {
      /* Deleted in the worktree: the release checkout is clean, so only in odd cases. */
    }
  return sources;
}

/** A file the import graph holds: source code (not unit tests) and the package text app code reads. */
export const isGraphFile = (/** @type {string} */ file) =>
  (SOURCE.test(file) || PACKAGE_TEXT.test(file)) &&
  !/\.test\.[a-z]+$/.test(file);

/** Every tests/e2e spec and its text. @param {string} root */
export function readSpecs(root) {
  const dir = join(root, "tests/e2e");
  return new Map(
    readdirSync(dir)
      .filter((f) => f.endsWith(".spec.ts"))
      .map((f) => [`tests/e2e/${f}`, readFileSync(join(dir, f), "utf8")]),
  );
}

/**
 * The nearest ancestor of `head` (itself excluded) with a passing browser-full run, or `base` when given.
 * @param {string} root @param {string} dir the checks folder (scripts/checks.mjs) @param {string} head
 * @param {string} [base] a revision to use instead (a replay or a deliberate choice)
 * @returns {Baseline | null}
 */
export function findBaseline(root, dir, head, base) {
  let folders;
  try {
    folders = readdirSync(join(dir, "v2"));
  } catch {
    folders = [];
  }
  const passes = new Map();
  const affected = new Set();
  /** Affected passes that ran at least one spec: only these count towards the next full run. */
  const counted = new Set();
  for (const commit of folders) {
    const results = readResults(dir, commit);
    if (results["browser-full"]?.ok === true)
      passes.set(commit, results["browser-full"]);
    const a = results["browser-affected"];
    if (a?.ok === true) {
      affected.add(commit);
      if (!Array.isArray(a.specs) || a.specs.length > 0) counted.add(commit);
    }
  }
  /** @param {string} commit */
  const since = (commit) =>
    git(root, ["rev-list", `${commit}..${head}`])
      .split("\n")
      .filter(Boolean);
  if (base) {
    const commit = git(root, [
      "rev-parse",
      "--verify",
      "--end-of-options",
      base + "^{commit}",
    ]);
    const pass = passes.get(commit);
    const after = since(commit);
    return {
      commit,
      at: pass?.at ?? git(root, ["log", "-1", "--format=%cI", commit]),
      key: pass?.key,
      commits: after.length,
      affected: after.filter((c) => counted.has(c)).length,
    };
  }
  /** @param {string} a @param {string} b */
  const isAncestor = (a, b) => {
    try {
      git(root, ["merge-base", "--is-ancestor", a, b]);
      return true;
    } catch {
      return false;
    }
  };
  /** @type {Baseline | null} */
  let best = null;
  for (const [commit, pass] of passes) {
    if (commit === head || !isAncestor(commit, head)) continue;
    const after = since(commit);
    if (!best || after.length < best.commits)
      best = {
        commit,
        at: pass.at,
        key: pass.key,
        commits: after.length,
        affected: after.filter((c) => counted.has(c)).length,
      };
  }
  if (!best) return null;
  // The nearest passing affected release on top of it, with the same test tools: the changes start there.
  const full = best;
  let from = full.commit;
  let fromDistance = full.commits;
  for (const commit of affected) {
    if (commit === head) continue;
    const pass = readResults(dir, commit)["browser-affected"];
    if (
      pass?.key !== full.key ||
      !isAncestor(full.commit, commit) ||
      !isAncestor(commit, head)
    )
      continue;
    const distance = since(commit).length;
    if (distance < fromDistance) {
      from = commit;
      fromDistance = distance;
    }
  }
  return { ...full, from };
}

/**
 * The plan for the clean checkout at `root`.
 * @param {{ root: string, dir: string, key: string, full?: boolean, base?: string, now?: Date }} o
 */
export function releasePlan(o) {
  const head = git(o.root, ["rev-parse", "HEAD"]);
  const baseline = findBaseline(o.root, o.dir, head, o.base);
  // A base chosen by hand without a recorded pass is a what-if: its test tools are taken to be today's.
  if (o.base && baseline && !baseline.key) baseline.key = o.key;
  const changed = baseline
    ? git(o.root, [
        "diff",
        "--name-only",
        "--no-renames",
        baseline.from ?? baseline.commit,
        head,
      ])
        .split("\n")
        .filter(Boolean)
    : [];
  const specs = readSpecs(o.root);
  const plan = planBrowser({
    changed,
    specs,
    sources: baseline ? readSources(o.root) : new Map(),
    baseline,
    key: o.key,
    now: o.now ?? new Date(),
    full: o.full,
  });
  return { ...plan, head, baseline, changed, total: specs.size };
}

/** Lines that say which mode runs and why. @param {ReturnType<typeof releasePlan>} p */
export function describePlan(p) {
  const b = p.baseline;
  const lines = [
    b
      ? `Last full browser pass: ${b.commit.slice(0, 8)} (${b.at.slice(0, 16).replace("T", " ")} UTC), ${b.commits} commit(s) ago, ${b.affected} affected release(s) since.` +
        (b.from && b.from !== b.commit
          ? ` Changes counted from the last passing release, ${b.from.slice(0, 8)}: ${p.changed.length} file(s).`
          : ` ${p.changed.length} changed file(s) since.`)
      : "Last full browser pass: none on an ancestor of this commit.",
  ];
  if (p.mode === "full") {
    lines.push(`Browser mode: FULL suite (${p.total} specs), because:`);
    for (const r of p.reasons) lines.push(`  - ${r}`);
  } else {
    lines.push(
      `Browser mode: AFFECTED, ${p.specs.length} of ${p.total} specs (recorded as browser-affected, not browser-full).`,
    );
    if (!p.specs.length)
      lines.push("  No browser spec reaches these changes: nothing to run.");
    for (const [file, found] of p.why)
      lines.push(
        `  ${file} → ${found.map((s) => s.replace("tests/e2e/", "")).join(", ")}`,
      );
  }
  return lines;
}
