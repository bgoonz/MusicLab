// What is live and who is in, read from the sources instead of a hand-kept list (`npm run status`):
// the three deploy markers (app, sandbox, Worker) and whether main has them, every worktree (merged or not,
// uncommitted changes or not, locked, last git activity), the claims (scripts/agents/claim.mjs), every resume file in
// every worktree (scripts/agents/resume-status.mjs), deploy and heavy-run locks, and the checks recorded on main
// (scripts/checks.mjs). This is the one command a session runs first.
//   npm run status                  compact, read only. --full includes historical copies and paths
//   npm run status -- --offline     skip the live markers
//   npm run status -- --tidy        list worktrees that can go: merged into main, clean, unlocked, unclaimed,
//                                   not this one, no git activity for 12 hours. One holding ignored work
//                                   (IGNORED_WORK) is named and kept
//   npm run status -- --tidy --yes  for each: tag `archive/<branch>`, remove the worktree, delete the merged
//                                   branch (Bryan's standing OK, 16 December; docs/rules.md)
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describeClaims, liveClaims, openStore, prune } from "./agents/claim.mjs";
import {
  formatReport,
  loadResumeRows,
  parseWorktrees as parseResumeWorktrees,
} from "./agents/resume-status.mjs";
import { describeResults, readResults } from "./checks.mjs";
import {
  PARTS,
  describeLock,
  fetchLive,
  lockPath,
  markerUrl,
  readLock,
} from "./release/deploy-guard.mjs";
import { heavyDir, lockHeld } from "./machine/lockf.mjs";
import { commonDir, git, sharedDir, topLevel } from "./machine/shared-dir.mjs";

/** @typedef {{ path: string, head: string, branch: string | null, locked: boolean, prunable: boolean }} Worktree */

/** Parses `git worktree list --porcelain`. @param {string} text @returns {Worktree[]} */
export function parseWorktrees(text) {
  return text
    .split(/\n\n+/)
    .filter((block) => block.startsWith("worktree "))
    .map((block) => {
      const lines = block.split("\n");
      const value = (key) =>
        lines
          .find((l) => l === key || l.startsWith(`${key} `))
          ?.slice(key.length + 1);
      const branch = value("branch");
      return {
        path: value("worktree") ?? "",
        head: value("HEAD") ?? "",
        branch: branch ? branch.replace(/^refs\/heads\//, "") : null,
        locked: lines.some((l) => l === "locked" || l.startsWith("locked ")),
        prunable: lines.some((l) => l.startsWith("prunable")),
      };
    });
}

/** @param {string} cwd @param {string[]} args */
const gitOk = (cwd, args) =>
  spawnSync("git", args, { cwd, stdio: "ignore" }).status === 0;

/**
 * Facts about one worktree.
 * @param {string} root the checkout status runs in
 * @param {Worktree} w
 * @param {string} common
 */
export function inspectWorktree(root, w, common) {
  const exists = existsSync(w.path);
  const merged = gitOk(root, ["merge-base", "--is-ancestor", w.head, "main"]);
  let changes = /** @type {number | null} */ (null);
  if (exists) {
    try {
      changes = execFileSync("git", ["status", "--porcelain"], {
        cwd: w.path,
        encoding: "utf8",
        timeout: 20000,
      })
        .split("\n")
        .filter(Boolean).length;
    } catch {
      changes = null;
    }
  }
  // Last git activity: the worktree's HEAD reflog changes on every commit, checkout, merge or reset. (Not
  // the index: `git status`, this script included, rewrites it.)
  let lastActivity = 0;
  try {
    const gitFile = join(w.path, ".git");
    const gitDir = statSync(gitFile).isDirectory()
      ? gitFile
      : readFileSync(gitFile, "utf8")
          .replace(/^gitdir:\s*/, "")
          .trim();
    const reflog = join(gitDir, "logs", "HEAD");
    lastActivity = statSync(
      existsSync(reflog) ? reflog : join(gitDir, "HEAD"),
    ).mtimeMs;
  } catch {
    // missing worktree or index
  }
  const isMain = exists && w.path === join(common, "..");
  return { ...w, exists, merged, changes, lastActivity, isMain };
}

/**
 * Ignored folders that hold someone's work, not something a build makes again: tools pulled for editing
 * (scripts/tool.ts), benchmark runs, private notes. `git status` calls a worktree clean with these in it, and
 * `git worktree remove` deletes them without a word.
 */
const IGNORED_WORK = [".tool-edits", "bench/results", "docs/notes", ".local"];

/** The IGNORED_WORK folders with files in them in this worktree. @param {string} path */
export function ignoredWork(path) {
  const args = ["status", "--porcelain", "--ignored", "--", ...IGNORED_WORK];
  // "!! bench/results/": two status letters, a space, the path.
  const found = git(path, args)
    .split("\n")
    .map((line) => line.slice(3));
  return IGNORED_WORK.filter((folder) =>
    found.some((file) => file.startsWith(`${folder}/`)),
  );
}

/**
 * Removes a worktree and deletes its merged branch. From the main checkout: `git branch -d` compares with the
 * branch checked out where it runs, so a worktree behind main refuses. False if git still kept the branch.
 * @param {string} mainRoot the main checkout @param {{ path: string, branch: string | null }} w
 */
export function removeWorktree(mainRoot, w) {
  git(mainRoot, ["worktree", "remove", w.path]);
  return gitOk(mainRoot, ["branch", "-d", /** @type {string} */ (w.branch)]);
}

/** @param {number} ms */
const ago = (ms) => {
  if (!ms) return "?";
  const hours = (Date.now() - ms) / 3_600_000;
  return hours < 1
    ? `${Math.round(hours * 60)}m ago`
    : hours < 48
      ? `${Math.round(hours)}h ago`
      : `${Math.round(hours / 24)}d ago`;
};

/** How many of heavy.sh's slots are held (slot 1 is the old single lock file). */
function heavySlotsBusy() {
  // heavy.sh holds a lockf lock on a slot file while a heavy run goes; `lockf -t 0` fails if it's held.
  const slots = Number(process.env.PRACTICE_LAB_HEAVY_SLOTS) || 3;
  let busy = 0;
  for (let i = 1; i <= slots; i++) {
    const name =
      i === 1 ? "practice-lab-heavy.lock" : `practice-lab-heavy-${i}.lock`;
    if (lockHeld(join(heavyDir(), name))) busy++;
  }
  return { busy, slots };
}

function heavyLine() {
  const { busy, slots } = heavySlotsBusy();
  return busy ? `${busy} of ${slots} slots busy` : `free (${slots} slots)`;
}

/** @param {string[]} argv @param {string} cwd */
async function main(argv, cwd) {
  const root = topLevel(cwd);
  const common = commonDir(cwd);
  const here = root;
  const config = JSON.parse(readFileSync(join(root, "deploy.json"), "utf8"));

  const full = argv.includes("--full") || argv.includes("--tidy");
  const brief = argv.includes("--brief") && !full;
  const commit = git(root, ["rev-parse", "main"]);
  const mainHead = commit.slice(0, 8);
  let origin = "";
  try {
    origin = git(root, ["rev-parse", "--short", "origin/main"]);
  } catch {
    // no remote ref
  }
  console.log(
    `main ${mainHead}${origin ? `, origin/main ${origin} (as of the last fetch)` : ""}`,
  );

  if (!argv.includes("--offline")) {
    console.log("\nLive (deploy markers):");
    const markers = await Promise.all(
      ["app", "sandbox", "worker"].map(async (part) => {
        const url = markerUrl(part, config);
        const live = url
          ? await fetchLive(url)
          : { commit: null, error: "no URL" };
        return { part, live };
      }),
    );
    for (const { part, live } of markers) {
      if (!live.commit) {
        console.log(`  ${part.padEnd(8)} unknown: ${live.error}`);
        continue;
      }
      const onMain = gitOk(root, [
        "merge-base",
        "--is-ancestor",
        live.commit,
        "main",
      ]);
      const behind = onMain
        ? git(root, ["rev-list", "--count", `${live.commit}..main`])
        : null;
      console.log(
        `  ${part.padEnd(8)} ${live.commit.slice(0, 8)}${live.deployedAt ? `, deployed ${live.deployedAt}` : ""}, ${onMain ? `main is ${behind} commits ahead` : "NOT on local main (git fetch?)"}`,
      );
    }
  }

  const porcelain = git(root, ["worktree", "list", "--porcelain"]);
  const worktrees = parseWorktrees(porcelain).map((w) =>
    inspectWorktree(root, w, common),
  );
  const store = openStore(sharedDir(cwd));
  prune(store);
  const claims = liveClaims(store);
  store.close();
  console.log(`\nWorktrees (${worktrees.length}):`);
  for (const w of worktrees) {
    const flags = [
      w.isMain ? "main checkout" : null,
      w.merged ? "merged" : "NOT merged",
      !w.exists
        ? "MISSING"
        : w.changes === null
          ? "status unreadable"
          : w.changes
            ? `${w.changes} uncommitted`
            : "clean",
      w.locked ? "locked" : null,
      claims.some((c) => c.worktree === w.path) ? "claimed" : null,
      w.path === here ? "this one" : null,
      `git ${ago(w.lastActivity)}`,
    ].filter(Boolean);
    if (!full) {
      if (
        !w.merged ||
        w.changes !== 0 ||
        w.locked ||
        !w.exists ||
        w.isMain ||
        w.path === here ||
        claims.some((c) => c.worktree === w.path)
      )
        console.log(
          "  " + (w.branch ?? w.head.slice(0, 8)) + " " + flags.join(", "),
        );
      continue;
    }
    console.log(
      `  ${w.branch ?? `(detached ${w.head.slice(0, 8)})`}  ${w.path}\n      ${flags.join(", ")}`,
    );
  }

  console.log(
    "\nClaims (scripts/agents/claim.mjs; follow them live with `node scripts/agents/claim.mjs feed`):",
  );
  const rows = loadResumeRows(parseResumeWorktrees(porcelain + "\n"));
  if (full) {
    for (const line of describeClaims(claims)) console.log("  " + line);
    console.log("\nResume files:");
    console.log(formatReport(rows));
  } else {
    for (const group of Map.groupBy(claims, (c) => c.holder).values()) {
      const first = group[0];
      if (brief) {
        console.log(
          "  " +
            first.branch +
            " · " +
            first.label +
            " · " +
            group.length +
            (group.length === 1 ? " path" : " paths"),
        );
        continue;
      }
      console.log("  " + first.branch + " · " + first.label);
      for (const [intent, items] of Map.groupBy(group, (c) => c.intent))
        console.log(
          "    " +
            (intent ? intent + " → " : "") +
            items.map((c) => c.path).join(", "),
        );
    }
    console.log(
      "\nResumes (docs/resume/<task>.md). Use npm run status -- --full for worktree paths, older copies and details.",
    );
    const mainPath = worktrees.find((w) => w.isMain)?.path;
    const archived = [];
    for (const [slug, versions] of Map.groupBy(rows, (row) => row.slug)) {
      if (
        mainPath &&
        existsSync(join(mainPath, "docs/resume/done", slug + ".md")) &&
        !existsSync(join(mainPath, "docs/resume", slug + ".md")) &&
        versions.every(
          (v) => v.metaBranch !== v.foundBranch && !v.issues.length,
        )
      ) {
        archived.push(slug);
        continue;
      }
      const newest = Math.max(...versions.map((row) => row.updatedMs));
      for (const r of versions.filter((row) => row.updatedMs === newest)) {
        const flags = [r.stale ? "STALE" : "", ...r.issues].filter(Boolean);
        console.log(
          "  " +
            slug +
            " [" +
            r.status +
            "] " +
            (r.metaBranch || r.foundBranch || "detached") +
            " " +
            (flags.length
              ? flags.join(", ") + " " + r.absPath
              : r.next.slice(0, brief ? 48 : 95)),
        );
      }
    }
    if (archived.length)
      console.log(
        "  Archived on main, copies elsewhere: " + archived.join(", "),
      );
    if (brief)
      console.log("  Check paths with node scripts/agents/claim.mjs before editing.");
  }

  console.log("\nLocks:");
  for (const part of PARTS) {
    const lock = readLock(lockPath(common, part));
    if (lock.state !== "free")
      console.log(
        `  deploy ${part}: ${lock.state}${lock.info ? `, ${describeLock(lock.info)}` : ""}`,
      );
  }
  console.log(`  heavy.sh: ${heavyLine()}`);

  console.log(`\nChecks recorded on main (${mainHead}):`);
  for (const line of describeResults(
    readResults(sharedDir(cwd, "checks"), commit),
  ))
    console.log(`  ${line}`);

  if (argv.includes("--tidy")) {
    const cutoff = Date.now() - 12 * 3_600_000;
    const quiet = worktrees.filter(
      (w) =>
        w.exists &&
        !w.isMain &&
        w.path !== here &&
        w.branch &&
        w.branch !== "main" &&
        w.merged &&
        w.changes === 0 &&
        !w.locked &&
        !claims.some((c) => c.worktree === w.path) &&
        w.lastActivity > 0 &&
        w.lastActivity < cutoff,
    );
    /** @type {typeof quiet} */
    const candidates = [];
    for (const w of quiet) {
      const work = ignoredWork(w.path);
      if (work.length)
        console.log(
          `\nKept ${w.branch}: ${work.join(", ")} in ${w.path} would be deleted with it (git ignores those files). Move or delete them first.`,
        );
      else candidates.push(w);
    }
    console.log(
      `\nCan go (merged, clean, unlocked, unclaimed, quiet 12 h): ${candidates.length}`,
    );
    for (const w of candidates) {
      console.log(`  ${w.branch}  ${w.path}`);
      if (!argv.includes("--yes")) continue;
      const tag = `archive/${w.branch}`;
      if (
        gitOk(root, ["rev-parse", "--verify", "--quiet", `refs/tags/${tag}`])
      ) {
        if (git(root, ["rev-parse", `${tag}^{commit}`]) !== w.head) {
          console.log(`    skipped: tag ${tag} exists at another commit`);
          continue;
        }
      } else git(root, ["tag", tag, w.head]);
      const mainRoot = worktrees.find((m) => m.isMain)?.path ?? root;
      console.log(
        removeWorktree(mainRoot, w)
          ? `    tagged ${tag}, worktree removed, branch deleted (restore: git branch ${w.branch} ${tag})`
          : `    tagged ${tag}, worktree removed; git kept the branch (its pushed copy may be behind)`,
      );
    }
    if (candidates.length && !argv.includes("--yes"))
      console.log("  Add --yes to tag and remove them.");
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(await main(process.argv.slice(2), process.cwd()));
