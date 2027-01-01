// Path claims: who holds which files right now, on this computer. A claim is a row in one SQLite file in the
// shared git folder (`<git common dir>/practice-lab/claims.db`, see scripts/machine/shared-dir.mjs), so every worktree
// sees it at once and nothing is committed. Taking a claim is one transaction: a path another holder has a live
// claim on is refused, naming the holder.
//
// Claims are taken two ways:
//   - by hand, before you start:  node scripts/agents/claim.mjs add "<session label>" <path or dir/>... [--intent "<why>"] [--hours 12]
//   - by the edit hook (scripts/agents/claim-hook.mjs), before each file edit: it takes or refreshes a 2-hour lease on
//     the file, or refuses the edit when someone else holds it.
// Other commands:
//   node scripts/agents/claim.mjs                     list live claims (same as `list`)
//   node scripts/agents/claim.mjs clear               release this worktree's claims (main checkout: give --label or --holder)
//   node scripts/agents/claim.mjs release <path>...   release claims on these paths, whoever holds them (the holder is done
//                                              or gone; say so to them or Bryan)
//   node scripts/agents/claim.mjs release --gone      release claims whose worktree no longer exists, and expired ones
//   node scripts/agents/claim.mjs feed                follow the one-line feed of claims, refusals and releases (tail -f)
//
// Who is a holder: one worktree is one agent, so a claim made in a worktree belongs to that worktree. In the main
// checkout, which many sessions share, it belongs to the session (the hook's session id) or the label given.
// Paths are repository-relative and compared case-insensitively (the Mac's volume is). A path ending in "/"
// claims everything under it. Shared notes are never claimed: docs/status.md, docs/human-tasks.md,
// docs/rollback.md and docs/log/ (see EXEMPT).
import { spawn } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { commonDir, git, sharedDir, topLevel } from "../machine/shared-dir.mjs";

/** Shared notes everybody edits; never claimed. Repository-relative, lower case. */
export const EXEMPT = [
  "docs/status.md",
  "docs/human-tasks.md",
  "docs/rollback.md",
  "docs/log/",
];

export const HOOK_LEASE_MS = 2 * 3_600_000;
export const MANUAL_LEASE_MS = 12 * 3_600_000;

/**
 * @typedef {{ path: string, holder: string, label: string, worktree: string, branch: string, intent: string,
 *   created: number, expires: number }} Claim
 */

/** @param {string} path */
export const normalize = (path) =>
  path
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/{2,}/g, "/")
    .toLowerCase();

/** True when two claimed paths overlap: equal, or one is a folder ("x/") the other is inside. */
export function overlaps(a, b) {
  const x = normalize(a);
  const y = normalize(b);
  if (x === y) return true;
  if (x.endsWith("/") && y.startsWith(x)) return true;
  if (y.endsWith("/") && x.startsWith(y)) return true;
  return false;
}

/** A shared note (or a file in a shared notes folder); claiming `docs/` as a whole is still allowed. @param {string} path */
export const isExempt = (path) => {
  const p = normalize(path);
  return EXEMPT.some((e) => p === e || (e.endsWith("/") && p.startsWith(e)));
};

/** Each open store's folder, so pruning can say in the feed what it cleared. */
const storeDirs = new WeakMap();

/** Opens (and creates) the store. @param {string} dir */
export function openStore(dir) {
  const db = new DatabaseSync(join(dir, "claims.db"), { timeout: 1500 });
  db.exec(`CREATE TABLE IF NOT EXISTS claims (
    path TEXT NOT NULL, holder TEXT NOT NULL, label TEXT NOT NULL, worktree TEXT NOT NULL,
    branch TEXT NOT NULL, intent TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
    PRIMARY KEY (path, holder))`);
  storeDirs.set(db, dir);
  return db;
}

/** Appends one line to the feed Bryan can follow. Never throws. @param {string} dir @param {string} line */
export function feed(dir, line, now = Date.now()) {
  try {
    appendFileSync(
      join(dir, "claims-feed.log"),
      `${new Date(now).toISOString().slice(0, 19)}Z ${line}\n`,
    );
  } catch {
    // the feed is for watching; never fail an edit over it
  }
}

/** Drops expired claims and claims whose worktree is gone. @param {DatabaseSync} db */
export function prune(db, now = Date.now()) {
  const dead = /** @type {Claim[]} */ (
    db.prepare("SELECT * FROM claims").all()
  ).filter((c) => c.expires <= now || !existsSync(c.worktree));
  const del = db.prepare("DELETE FROM claims WHERE path = ? AND holder = ?");
  for (const c of dead) del.run(c.path, c.holder);
  const dir = storeDirs.get(db);
  if (dir)
    for (const c of dead)
      feed(
        dir,
        `cleared  ${c.path} (${c.label}): ${c.expires <= now ? "expired" : "its worktree is gone"}`,
        now,
      );
  return dead;
}

/** @param {DatabaseSync} db @returns {Claim[]} */
export const liveClaims = (db) =>
  /** @type {Claim[]} */ (
    db.prepare("SELECT * FROM claims ORDER BY created").all()
  );

/**
 * Takes or refreshes claims on `paths` for one holder, in one transaction. Refuses all of them if any overlaps
 * another holder's live claim.
 * @param {DatabaseSync} db
 * @param {{ holder: string, label: string, worktree: string, branch: string, intent: string, leaseMs: number }} who
 * @param {string[]} paths repository-relative
 * @returns {{ ok: true, taken: string[] } | { ok: false, conflicts: { path: string, claim: Claim }[] }}
 */
export function take(db, who, paths, now = Date.now()) {
  const wanted = [...new Set(paths.map(normalize))].filter(
    (p) => p && !isExempt(p),
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    prune(db, now);
    const others = liveClaims(db).filter((c) => c.holder !== who.holder);
    const conflicts = [];
    for (const path of wanted)
      for (const claim of others)
        if (overlaps(path, claim.path)) conflicts.push({ path, claim });
    if (conflicts.length) {
      db.exec("COMMIT");
      return { ok: false, conflicts };
    }
    const mine = liveClaims(db).filter((c) => c.holder === who.holder);
    const upsert =
      db.prepare(`INSERT INTO claims (path, holder, label, worktree, branch, intent, created, expires)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (path, holder) DO UPDATE SET expires = MAX(expires, excluded.expires)`);
    const taken = [];
    for (const path of wanted) {
      // A folder claim of mine already covers a file under it: refresh that one instead.
      const covering = mine.find(
        (c) => c.path.endsWith("/") && overlaps(c.path, path),
      );
      const target = covering ? covering.path : path;
      if (!mine.some((c) => c.path === target)) taken.push(target);
      upsert.run(
        target,
        who.holder,
        who.label,
        who.worktree,
        who.branch,
        who.intent,
        now,
        now + who.leaseMs,
      );
    }
    db.exec("COMMIT");
    return { ok: true, taken };
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // nothing to roll back
    }
    throw error;
  }
}

/** Removes claims for which `pick` is true; returns them. @param {DatabaseSync} db @param {(c: Claim) => boolean} pick */
export function release(db, pick) {
  const gone = liveClaims(db).filter(pick);
  const del = db.prepare("DELETE FROM claims WHERE path = ? AND holder = ?");
  for (const c of gone) del.run(c.path, c.holder);
  return gone;
}

/** How long, short. @param {number} ms */
const span = (ms) => {
  const m = Math.round(Math.abs(ms) / 60000);
  return m < 90 ? `${m}m` : `${Math.round(m / 60)}h`;
};

/** One line per claim, for `list` and `npm run status`. @param {Claim[]} claims */
export function describeClaims(claims, now = Date.now()) {
  if (claims.length === 0) return ["(no claims)"];
  return claims.map(
    (c) =>
      `${c.path}  ${c.label} (${c.branch}, ${c.worktree})${c.intent ? ` | ${c.intent}` : ""} | ${span(now - c.created)} old, ${span(c.expires - now)} left${existsSync(c.worktree) ? "" : " (worktree gone)"}`,
  );
}

/** The denial an agent sees. @param {{ path: string, claim: Claim }[]} conflicts */
export function denialText(conflicts) {
  const lines = conflicts.map(
    ({ path, claim }) =>
      `${path} is claimed by ${claim.label} (branch ${claim.branch}, worktree ${claim.worktree})${claim.intent ? ` for "${claim.intent}"` : ""}, until ${new Date(claim.expires).toISOString().slice(11, 16)} UTC.`,
  );
  return `${lines.join(" ")} Don't edit it: ask that session (or Bryan) to finish or release it, or work on other files. If that session is done or gone, release it with: node scripts/agents/claim.mjs release ${conflicts[0]?.claim.path}`;
}

/**
 * Who holds claims made from `cwd`: the worktree, or in the main checkout the session or label.
 * @param {string} cwd
 * @param {{ sessionId?: string, label?: string }} [opts]
 */
export function holderFor(cwd, opts = {}) {
  const worktree = topLevel(cwd);
  const main = dirname(commonDir(cwd));
  let branch = "(detached)";
  try {
    branch = git(cwd, ["symbolic-ref", "--short", "HEAD"]);
  } catch {
    // detached HEAD
  }
  const holder =
    worktree !== main
      ? `wt:${worktree}`
      : opts.sessionId
        ? `session:${opts.sessionId}`
        : `label:${opts.label ?? "main checkout"}`;
  return { holder, worktree, branch };
}

/** Removes `--name value` from argv and returns the value. @param {string[]} argv @param {string} name */
function option(argv, name) {
  const i = argv.indexOf(name);
  if (i < 0) return undefined;
  const value = argv[i + 1];
  argv.splice(i, 2);
  return value;
}

/** @param {string[]} argv @param {string} cwd @returns {number | null} */
function main(argv, cwd) {
  const dir = sharedDir(cwd);
  const [command = "list", ...rest] = argv;
  if (command === "feed") {
    const file = join(dir, "claims-feed.log");
    appendFileSync(file, "");
    spawn("tail", ["-n", "30", "-f", file], { stdio: "inherit" });
    return null;
  }
  const db = openStore(dir);
  try {
    if (command === "list") {
      prune(db);
      for (const line of describeClaims(liveClaims(db))) console.log(line);
      return 0;
    }
    if (command === "add") {
      const intentOpt = option(rest, "--intent");
      const hours = Number(
        option(rest, "--hours") ?? MANUAL_LEASE_MS / 3_600_000,
      );
      const [label, ...items] = rest;
      // The older form, add "<label>" "<files or area>": words with spaces are the intent, not a path.
      const paths = items.filter((i) => !/\s/.test(i));
      const intent = [intentOpt, ...items.filter((i) => /\s/.test(i))]
        .filter(Boolean)
        .join("; ");
      if (!label || paths.length === 0) {
        console.error(
          'Usage: node scripts/agents/claim.mjs add "<session label>" <path or dir/>... [--intent "<why>"] [--hours 12]',
        );
        return 1;
      }
      const who = holderFor(cwd, { label });
      const result = take(
        db,
        { ...who, label, intent, leaseMs: hours * 3_600_000 },
        paths,
      );
      if (!result.ok) {
        console.error(`Refused: ${denialText(result.conflicts)}`);
        feed(
          dir,
          `refused  ${label}: ${result.conflicts.map((c) => c.path).join(", ")} (held by ${result.conflicts[0]?.claim.label})`,
        );
        return 1;
      }
      feed(
        dir,
        `claimed  ${label} (${who.branch}): ${paths.join(", ")}${intent ? ` | ${intent}` : ""}`,
      );
      console.log(`Claimed for ${hours} h: ${paths.join(", ")}`);
      const others = liveClaims(db).filter((c) => c.holder !== who.holder);
      if (others.length) {
        console.log("\nOther claims (don't touch their files):");
        for (const line of describeClaims(others)) console.log(`  ${line}`);
      }
      return 0;
    }
    if (command === "clear") {
      const label = option(rest, "--label");
      const holder =
        option(rest, "--holder") ?? holderFor(cwd, { label }).holder;
      const gone = release(db, (c) => c.holder === holder);
      if (gone.length)
        feed(
          dir,
          `released ${gone[0]?.label}: ${gone.map((c) => c.path).join(", ")}`,
        );
      console.log(
        gone.length
          ? `Released ${gone.length}: ${gone.map((c) => c.path).join(", ")}`
          : "Nothing to release.",
      );
      return 0;
    }
    if (command === "release") {
      const gone =
        rest[0] === "--gone"
          ? prune(db)
          : release(db, (c) => rest.some((p) => normalize(p) === c.path));
      if (gone.length)
        feed(
          dir,
          `released ${gone.map((c) => `${c.path} (${c.label})`).join(", ")} by hand`,
        );
      console.log(
        gone.length
          ? `Released ${gone.length}: ${gone.map((c) => `${c.path} (${c.label})`).join(", ")}`
          : "Nothing to release.",
      );
      return 0;
    }
    console.error(
      `Unknown command "${command}". Use add, list, clear, release or feed.`,
    );
    return 1;
  } finally {
    db.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const code = main(process.argv.slice(2), process.cwd());
  if (code !== null) process.exit(code);
}
