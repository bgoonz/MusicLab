// The checks scripts/deploy.mjs runs before it builds anything, so a deploy can't drop work that is
// already live (6 December 2026: a deploy built from an older commit knocked the modals release off
// the app). Small functions, tested in deploy-guard.test.ts; deploy.mjs gathers the facts and acts.
//
// A deploy goes ahead only when:
//   - the folder has no uncommitted changes to tracked files (what goes live is exactly a commit),
//   - the part's live commit is an ancestor of HEAD (nothing live is dropped),
//   - HEAD is on main or origin/main (merged first, so the next deploy from main keeps it),
//   - no other deploy of the same part is running from this computer (a lock in the git common dir).
// `--rollback "<reason>"` skips the ancestry and on-main checks, for a deliberate rollback.
// `--allow-unknown-live` lets a deploy go ahead when the live marker can't be read (the first deploy
// of a part after the marker was added, or no network).
import { execFileSync } from "node:child_process";
import {
  closeSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeSync,
} from "node:fs";
import { join } from "node:path";

/** Parts that deploy separately. Rules have no live commit: they only take the lock. */
export const PARTS = ["app", "sandbox", "worker", "rules"];
const TRACKED = new Set(["app", "sandbox", "worker"]);

/**
 * @param {string[]} argv the arguments after the script name
 * @returns {{ part: string, check: boolean, rollback: string | null, allowUnknownLive: boolean, who: string, error?: string }}
 */
export function parseArgs(argv) {
  /** @type {{ part: string, check: boolean, rollback: string | null, allowUnknownLive: boolean, who: string, error?: string }} */
  const out = {
    part: "",
    check: false,
    rollback: null,
    allowUnknownLive: false,
    who: "",
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    const value = () => {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) return null;
      i++;
      return next;
    };
    if (arg === "--check") out.check = true;
    else if (arg === "--allow-unknown-live") out.allowUnknownLive = true;
    else if (arg === "--rollback" || arg.startsWith("--rollback=")) {
      const reason = arg.includes("=")
        ? arg.slice(arg.indexOf("=") + 1)
        : value();
      if (!reason || !reason.trim())
        return {
          ...out,
          error:
            '--rollback needs a reason: --rollback "app back to 98b74c7, modals broke sign-in"',
        };
      out.rollback = reason.trim();
    } else if (arg === "--who" || arg.startsWith("--who=")) {
      out.who =
        (arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : value()) ?? "";
    } else if (arg.startsWith("--"))
      return { ...out, error: `Unknown option ${arg}` };
    else if (!out.part) out.part = arg;
    else return { ...out, error: `Unexpected argument ${arg}` };
  }
  const allowed = out.check ? [...PARTS, "all"] : PARTS;
  if (!allowed.includes(out.part))
    return { ...out, error: `Name a part: ${allowed.join("|")}` };
  return out;
}

/**
 * Reads a live marker's JSON (the app's and sandbox's deploy-meta.json, the Worker's /deploy-meta).
 * @param {unknown} body
 * @returns {string | null} the commit, or null when the marker has none
 */
export function commitFromMarker(body) {
  if (!body || typeof body !== "object") return null;
  const commit = /** @type {{ commit?: unknown }} */ (body).commit;
  return typeof commit === "string" && /^[0-9a-f]{7,40}$/.test(commit)
    ? commit
    : null;
}

/**
 * @typedef {object} Facts
 * @property {string} part
 * @property {string} head HEAD's commit
 * @property {string[]} dirty `git status --porcelain --untracked-files=no` lines
 * @property {boolean} headOnMain HEAD is an ancestor of main or origin/main
 * @property {{ commit: string | null, error?: string }} [live] the live marker (absent for rules)
 * @property {boolean} [liveKnown] the live commit exists in this repository (after a fetch)
 * @property {boolean} [liveIsAncestor] the live commit is an ancestor of HEAD
 * @property {string[]} [lost] `git log --oneline HEAD..<live>`: what this deploy would remove
 * @property {string | null} rollback
 * @property {boolean} allowUnknownLive
 */

/**
 * Decides whether a deploy may go ahead.
 * @param {Facts} f
 * @returns {{ ok: boolean, errors: string[], warnings: string[], notes: string[] }}
 */
export function evaluate(f) {
  const errors = [];
  const warnings = [];
  const notes = [];
  const short = (c) => c.slice(0, 7);

  if (f.dirty.length) {
    errors.push(
      `Uncommitted changes to tracked files; what goes live must be exactly a commit. Commit them (or deploy from a clean worktree of main):\n${f.dirty.map((l) => `    ${l}`).join("\n")}`,
    );
  }

  if (f.rollback) {
    warnings.push(
      `ROLLBACK: skipping the live-ancestry and on-main checks (${f.rollback}). This deploy may remove live work. Add a row to docs/rollback.md and, if the change itself is wrong, git revert it on main so the next deploy doesn't bring it back.`,
    );
  }

  if (TRACKED.has(f.part)) {
    const live = f.live ?? { commit: null, error: "no marker read" };
    if (!live.commit) {
      const why = live.error ?? "the marker has no commit";
      if (f.rollback) notes.push(`Live ${f.part} commit unknown (${why}).`);
      else if (f.allowUnknownLive)
        warnings.push(
          `Live ${f.part} commit unknown (${why}); going ahead because of --allow-unknown-live. Check docs/rollback.md for what was live.`,
        );
      else
        errors.push(
          `Can't read the live ${f.part} commit (${why}), so this can't check that nothing live is dropped. If this is the first ${f.part} deploy since the live marker was added, or you checked docs/rollback.md and the handoff, pass --allow-unknown-live.`,
        );
    } else if (!f.rollback) {
      if (!f.liveKnown) {
        errors.push(
          `The live ${f.part} commit ${live.commit} isn't in this repository, even after git fetch. It was deployed from a commit that was never pushed or merged. Find the session that deployed it (docs/session-handoff.md, docs/rollback.md), get it merged into main, then deploy from main.`,
        );
      } else if (!f.liveIsAncestor) {
        const lost = f.lost ?? [];
        errors.push(
          `Live ${f.part} is ${live.commit}, which isn't in this commit (${short(f.head)}). Deploying would remove ${lost.length || "these"} commit(s) that are live:\n${lost.map((l) => `    ${l}`).join("\n")}\n  Merge main (or ${live.commit}) into your branch, merge that into main, and deploy from main. For a deliberate rollback, use --rollback "<reason>".`,
        );
      } else {
        notes.push(`Live ${f.part} ${short(live.commit)} is in this commit.`);
      }
    }
  } else {
    notes.push(`${f.part} has no live commit; only the lock applies.`);
  }

  if (!f.rollback) {
    if (!f.headOnMain)
      errors.push(
        `This commit (${short(f.head)}) isn't on main. Merge it into main first (a hotfix too), then deploy from main's commit, so the next deploy from main can't drop it.`,
      );
    else notes.push(`${short(f.head)} is on main.`);
  }

  return { ok: errors.length === 0, errors, warnings, notes };
}

/** True when a process with this pid is running (EPERM means it runs as someone else). */
export function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return /** @type {NodeJS.ErrnoException} */ (error).code === "EPERM";
  }
}

/**
 * @typedef {{ pid: number, part: string, commit: string, startedAt: string, who?: string, cwd?: string }} LockInfo
 */

/** @param {string} gitCommonDir @param {string} part */
export const lockPath = (gitCommonDir, part) =>
  join(gitCommonDir, `deploy-${part}.lock`);

/**
 * Reads a lock file and says whether it is free, held by a running deploy, or stale.
 * @param {string} path
 * @param {(pid: number) => boolean} [alive]
 * @returns {{ state: "free" } | { state: "held" | "stale", info: LockInfo | null }}
 */
export function readLock(path, alive = pidAlive) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return { state: "free" };
  }
  /** @type {LockInfo | null} */
  let info = null;
  try {
    info = JSON.parse(text);
  } catch {
    // A half-written or corrupt lock: nobody can be holding it properly.
  }
  if (info && alive(Number(info.pid))) return { state: "held", info };
  return { state: "stale", info };
}

/** @param {LockInfo} info */
export function describeLock(info) {
  return `pid ${info.pid}${info.who ? ` (${info.who})` : ""}, commit ${String(info.commit).slice(0, 7)}, started ${info.startedAt}${info.cwd ? `, in ${info.cwd}` : ""}`;
}

/**
 * Takes the part's lock, or explains who holds it. A stale lock (its pid is gone) is taken over.
 * @param {string} path
 * @param {LockInfo} info
 * @param {(pid: number) => boolean} [alive]
 * @returns {{ ok: true, tookOver?: LockInfo | null } | { ok: false, holder: LockInfo }}
 */
export function acquireLock(path, info, alive = pidAlive) {
  /** @type {LockInfo | null | undefined} */
  let tookOver;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const fd = openSync(path, "wx");
      writeSync(fd, `${JSON.stringify(info, null, 2)}\n`);
      closeSync(fd);
      return tookOver === undefined ? { ok: true } : { ok: true, tookOver };
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code !== "EEXIST")
        throw error;
    }
    const current = readLock(path, alive);
    if (current.state === "held")
      return { ok: false, holder: /** @type {LockInfo} */ (current.info) };
    if (current.state === "stale") {
      tookOver = current.info;
      try {
        unlinkSync(path);
      } catch {
        // another deploy removed it first; try again
      }
    }
  }
  const current = readLock(path, alive);
  if (current.state === "held")
    return { ok: false, holder: /** @type {LockInfo} */ (current.info) };
  throw new Error(`Couldn't take the deploy lock ${path}`);
}

/** Removes the lock only if it is still ours. @param {string} path @param {number} pid */
export function releaseLock(path, pid) {
  try {
    const info = JSON.parse(readFileSync(path, "utf8"));
    if (Number(info.pid) !== pid) return false;
    unlinkSync(path);
    return true;
  } catch {
    return false;
  }
}

/** Runs git in `cwd` and returns trimmed stdout. @param {string} cwd @param {string[]} args */
export function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** @param {string} cwd @param {string[]} args */
function gitOk(cwd, args) {
  try {
    execFileSync("git", args, { cwd, stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** @param {string} cwd @param {string} commit */
const commitExists = (cwd, commit) =>
  gitOk(cwd, ["cat-file", "-e", `${commit}^{commit}`]);

/**
 * Gathers the git facts for evaluate(). `fetch` runs when the live commit isn't known locally.
 * @param {string} cwd
 * @param {string | null} liveCommit
 * @param {{ fetch?: () => void }} [options]
 */
export function gitFacts(cwd, liveCommit, options = {}) {
  const head = git(cwd, ["rev-parse", "HEAD"]);
  // Not git(): its trim() would eat the first line's leading status column.
  const dirty = execFileSync(
    "git",
    ["status", "--porcelain", "--untracked-files=no"],
    { cwd, encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
  const onBranch = (ref) =>
    gitOk(cwd, ["rev-parse", "--verify", "--quiet", ref]) &&
    gitOk(cwd, ["merge-base", "--is-ancestor", "HEAD", ref]);
  const headOnMain =
    onBranch("refs/heads/main") || onBranch("refs/remotes/origin/main");
  /** @type {{ head: string, dirty: string[], headOnMain: boolean, liveKnown?: boolean, liveIsAncestor?: boolean, lost?: string[] }} */
  const facts = { head, dirty, headOnMain };
  if (liveCommit) {
    let known = commitExists(cwd, liveCommit);
    if (!known && options.fetch) {
      options.fetch();
      known = commitExists(cwd, liveCommit);
    }
    facts.liveKnown = known;
    if (known) {
      facts.liveIsAncestor = gitOk(cwd, [
        "merge-base",
        "--is-ancestor",
        liveCommit,
        "HEAD",
      ]);
      facts.lost = facts.liveIsAncestor
        ? []
        : git(cwd, ["log", "--oneline", "--no-decorate", `HEAD..${liveCommit}`])
            .split("\n")
            .filter(Boolean);
    }
  }
  return facts;
}

/**
 * Where each part's live marker is served, from deploy.json.
 * @param {string} part
 * @param {{ siteUrl?: string, sandboxOrigin?: string, freeApi?: string }} config
 */
export function markerUrl(part, config) {
  const base = {
    app: config.siteUrl,
    sandbox: config.sandboxOrigin,
    worker: config.freeApi,
  }[part];
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/${part === "worker" ? "deploy-meta" : "deploy-meta.json"}`;
}

/**
 * Fetches a part's live marker, uncached.
 * @param {string} url
 * @returns {Promise<{ commit: string | null, error?: string, deployedAt?: string }>}
 */
export async function fetchLive(url) {
  try {
    const response = await fetch(`${url}?t=${Date.now()}`, {
      cache: "no-store",
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok)
      return { commit: null, error: `${url} answered ${response.status}` };
    const body = await response.json().catch(() => null);
    const commit = commitFromMarker(body);
    const deployedAt =
      body && typeof body.deployedAt === "string" ? body.deployedAt : undefined;
    if (!commit) return { commit: null, error: `${url} has no commit` };
    return deployedAt ? { commit, deployedAt } : { commit };
  } catch (error) {
    return {
      commit: null,
      error: `couldn't fetch ${url}: ${/** @type {Error} */ (error).message}`,
    };
  }
}
