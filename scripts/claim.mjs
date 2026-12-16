// Who is changing what right now, on this computer. Replaces the In flight lines that used to live in
// docs/session-handoff.md: a claim is a small file in the shared git folder (scripts/shared-dir.mjs), so
// every worktree sees it at once and it never needs a commit.
//   node scripts/claim.mjs add "<session label>" "<files or area>"   before your first edit
//   node scripts/claim.mjs                                           list every claim (same as `list`)
//   node scripts/claim.mjs clear                                     remove this worktree's claims, when you stop
//   node scripts/claim.mjs clear <id> [...]                          remove named claims
//   node scripts/claim.mjs clear --gone                              remove claims whose worktree no longer exists
// A claim records the branch and worktree it was made in. Claims are per computer: another Mac sees only
// what is committed.
import {
  existsSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { git, sharedDir, topLevel } from "./shared-dir.mjs";

/**
 * @typedef {{ id: string, who: string, what: string, branch: string, worktree: string, at: string }} Claim
 */

/** @param {string} text */
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 30)
    .replace(/^-+|-+$/g, "") || "claim";

/** Every claim in `dir`, oldest first. @param {string} dir @returns {Claim[]} */
export function readClaims(dir) {
  /** @type {Claim[]} */
  const claims = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    try {
      claims.push(JSON.parse(readFileSync(join(dir, name), "utf8")));
    } catch {
      // a half-written file: skip it
    }
  }
  return claims.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * @param {string} dir
 * @param {Omit<Claim, "id" | "at">} claim
 * @param {Date} [now]
 */
export function addClaim(dir, claim, now = new Date()) {
  const id = `${now.toISOString().slice(0, 10)}-${slug(claim.who)}-${Math.random().toString(36).slice(2, 6)}`;
  /** @type {Claim} */
  const full = { id, ...claim, at: now.toISOString() };
  writeFileSync(join(dir, `${id}.json`), `${JSON.stringify(full, null, 2)}\n`);
  return full;
}

/**
 * Removes claims for which `pick` is true; returns them.
 * @param {string} dir
 * @param {(claim: Claim) => boolean} pick
 */
export function clearClaims(dir, pick) {
  const removed = readClaims(dir).filter(pick);
  for (const claim of removed) unlinkSync(join(dir, `${claim.id}.json`));
  return removed;
}

/** One line per claim, for `list` and `npm run status`. @param {Claim[]} claims */
export function describeClaims(claims) {
  if (claims.length === 0) return ["(no claims)"];
  return claims.map(
    (c) =>
      `${c.id}: ${c.who} | ${c.what} | ${c.branch} in ${c.worktree}${existsSync(c.worktree) ? "" : " (worktree gone)"} | since ${c.at.slice(0, 16).replace("T", " ")} UTC`,
  );
}

/** @param {string[]} argv @param {string} cwd */
function main(argv, cwd) {
  const dir = sharedDir(cwd, "claims");
  const [command = "list", ...rest] = argv;
  const here = topLevel(cwd);
  if (command === "list") {
    for (const line of describeClaims(readClaims(dir))) console.log(line);
    return 0;
  }
  if (command === "add") {
    const [who, what] = rest;
    if (!who || !what) {
      console.error(
        'Usage: node scripts/claim.mjs add "<session label>" "<files or area>"',
      );
      return 1;
    }
    let branch = "(detached)";
    try {
      branch = git(cwd, ["symbolic-ref", "--short", "HEAD"]);
    } catch {
      // detached HEAD
    }
    const claim = addClaim(dir, { who, what, branch, worktree: here });
    console.log(`Claimed: ${describeClaims([claim])[0]}`);
    const others = readClaims(dir).filter((c) => c.id !== claim.id);
    if (others.length) {
      console.log("\nOther claims (don't touch their files):");
      for (const line of describeClaims(others)) console.log(`  ${line}`);
    }
    return 0;
  }
  if (command === "clear") {
    const removed =
      rest[0] === "--gone"
        ? clearClaims(dir, (c) => !existsSync(c.worktree))
        : rest.length
          ? clearClaims(dir, (c) => rest.includes(c.id))
          : clearClaims(dir, (c) => c.worktree === here);
    console.log(
      removed.length
        ? `Cleared ${removed.length}: ${removed.map((c) => c.id).join(", ")}`
        : "Nothing to clear.",
    );
    return 0;
  }
  console.error(`Unknown command "${command}". Use add, list or clear.`);
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(main(process.argv.slice(2), process.cwd()));
