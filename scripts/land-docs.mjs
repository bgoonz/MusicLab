// The fast route of `npm run land` (29 Dec 2026): a branch that changes only docs goes onto main beside a
// running release instead of waiting for it or riding in its train. scripts/land.mjs tries this route first;
// `null` from landDocs means "stand in line as usual".
// Docs only is read from the changed files, never from the `none` part: HANDOFF.md and Markdown under docs/,
// except the docs the admin chat is built from (apps/worker/src/admin-docs.ts), which need a Worker deploy to
// show. HANDOFF.md always counts: every landing touches it.
// 1. One docs landing at a time (land-docs.lock). It merges the branch onto main and runs the quick checks
//    (typecheck, lint, unit, Worker) on that commit, in the branch's worktree. Main is untouched until they pass.
// 2. Under land-main.lock, the lock every move of main takes, it moves main, if main is still where it was
//    (else it merges and checks again) and the running release can take the docs in:
//    - its land.mjs knows this route (`beside` in land-holder.json; an older one would test everything again);
//    - the commit it is testing (`tip` there) merges with these docs without a conflict and without a change
//      to anything but docs. Then the release needs only the quick checks again (land.mjs, step 4).
//    Otherwise the branch stands in line.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { mergeOnto } from "./land-merge.mjs";
import { readPending } from "./land-pending.mjs";
import { isAncestor, mover, run, say } from "./land-tools.mjs";
import { holdLock, lockHeld } from "./lockf.mjs";
import { git } from "./shared-dir.mjs";

/** The docs the admin chat holds are named here. */
export const CHAT_DOCS = "apps/worker/src/admin-docs.ts";
/** Tries when a release moves main during the docs' checks. */
const TRIES = 3;

/** Every move of main takes this lock, for seconds at a time. @param {string} shared */
export const mainLock = (shared) => join(shared, "land-main.lock");

/** Which paths admin-docs.ts imports, `*` within a folder. @param {string} source its text */
export function chatDocs(source) {
  const patterns = [...source.matchAll(/["'](?:\.\.\/)+([^"'?]+\.md)/g)].map(
    (m) =>
      new RegExp(
        "^" +
          (m[1] ?? "")
            .split(/(\*\*\/|\*)/)
            .map((part) =>
              part === "**/"
                ? "(?:.*/)?"
                : part === "*"
                  ? "[^/]*"
                  : part.replace(/[.+^${}()|[\]\\?]/g, "\\$&"),
            )
            .join("") +
          "$",
      ),
  );
  return (/** @type {string} */ path) => patterns.some((re) => re.test(path));
}

/**
 * The changed files between two commits that aren't plain docs, with why; empty means docs only.
 * @param {string} root @param {string} from @param {string} to
 * @returns {string[]}
 */
export function notDocs(root, from, to) {
  // "-z": `:<old mode> <new mode> <old> <new> <status>`, then the path, each ended by a NUL.
  const raw = git(root, ["diff", "--raw", "--no-renames", "-z", from, to])
    .split("\0")
    .filter(Boolean);
  if (raw.length === 0) return [];
  /** @type {ReturnType<typeof chatDocs> | null} */
  let inChat = null;
  try {
    inChat = chatDocs(git(root, ["show", `${to}:${CHAT_DOCS}`]));
  } catch {
    /* moved or gone: no telling which docs the Worker holds */
  }
  /** @type {string[]} */
  const other = [];
  for (let i = 0; i < raw.length; i += 2) {
    const [before = "", after = ""] = (raw[i] ?? "").slice(1).split(" ");
    const path = raw[i + 1] ?? "";
    const plain = [before, after].every(
      (m) => m === "100644" || m === "000000",
    );
    if (!plain) other.push(`${path} (not a plain file)`);
    else if (path === "HANDOFF.md") continue;
    else if (!/^docs\/.+\.md$/.test(path)) other.push(path);
    else if (!inChat) other.push(`${path} (${CHAT_DOCS} not found)`);
    else if (inChat(path)) other.push(`${path} (built into the admin chat)`);
  }
  return other;
}

/** @param {string} file @returns {{ branch?: string, beside?: boolean, tip?: string }} */
export function readHolder(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

/**
 * Why these docs can't go onto main beside the landing in progress, or null when they can.
 * @param {{ root: string, lock: string, holderFile: string, shared: string }} ctx
 * @param {string} commit what main would be
 */
function mustWait({ root, lock, holderFile, shared }, commit) {
  if (!lockHeld(lock))
    return readPending(shared, (c) => isAncestor(root, c, "main"))
      ? "main holds work that isn't live yet, and the line finishes that"
      : null;
  const release = readHolder(holderFile);
  if (!release.beside)
    return "the landing in progress started from an older land.mjs, which would test everything again";
  // No tip yet: it hasn't read main, and will find these docs there.
  if (!release.tip) return null;
  const merged = mergeOnto(root, commit, release.tip, "trial");
  if ("conflict" in merged)
    return `it conflicts with ${release.branch}, being released now, in ${merged.conflict.join(", ")}`;
  return "commit" in merged && notDocs(root, release.tip, merged.commit).length
    ? `it touches docs that ${release.branch}, being released now, builds in`
    : null;
}

/**
 * Lands a docs-only branch beside a running release. Its exit code, or null to stand in line instead.
 * @param {{ root: string, shared: string, mainRoot: string, lock: string, holderFile: string, wait: number }} ctx
 * @param {{ branch: string, parts: string, what: string }} args
 * @returns {number | null}
 */
export function landDocs(ctx, { branch, parts, what }) {
  const { root, shared, mainRoot, wait } = ctx;
  if (parts !== "none") return null;
  const base = git(root, ["merge-base", "main", "HEAD"]);
  const other = notDocs(root, base, "HEAD");
  if (other.length) {
    say(
      `more than plain docs, so this stands in line: ${other.slice(0, 4).join(", ")}${other.length > 4 ? ` and ${other.length - 4} more` : ""}.`,
    );
    return null;
  }
  const started = Date.now();
  let checks = 0;
  /** @param {string} result @param {string} commit @param {string} message */
  const end = (result, commit, message) => {
    appendFileSync(
      join(shared, "land.jsonl"),
      JSON.stringify({
        at: new Date().toISOString(),
        branch,
        parts,
        result,
        seconds: { checks, total: Math.round((Date.now() - started) / 1000) },
        commit,
        route: "docs",
      }) + "\n",
    );
    if (result === "landed") say(message);
    else console.error(`land: ${message}`);
    return result === "landed" ? 0 : 1;
  };
  const inLine = (/** @type {string} */ why) => {
    say(`docs only, but ${why}: standing in line.`);
    return null;
  };

  const turn = holdLock(join(shared, "land-docs.lock"), wait);
  if (!turn) return inLine("other docs landings took too long");
  try {
    const worktree = mover(root);
    let commit = "";
    for (let attempt = 1; attempt <= TRIES; attempt++) {
      const mainAt = git(root, ["rev-parse", "main"]);
      const merged = mergeOnto(
        root,
        mainAt,
        git(root, ["rev-parse", "HEAD"]),
        `Merge branch '${branch}': ${what}`,
      );
      if ("conflict" in merged)
        return end(
          "conflict",
          git(root, ["rev-parse", "HEAD"]),
          `${branch} and main conflict in ${merged.conflict.join(", ")}. Merge main into your branch, resolve, commit, and land again.`,
        );
      if ("nothing" in merged) {
        // With nobody in line, the usual route finishes what an interrupted landing left.
        if (!lockHeld(ctx.lock)) return null;
        say("main already has everything on this branch: nothing to land.");
        return 0;
      }
      commit = merged.commit;
      const gained = notDocs(root, mainAt, commit);
      if (gained.length) return inLine(`main would gain ${gained[0]}`);
      const why = mustWait(ctx, commit);
      if (why) return inLine(why);
      if (merged.resolved.length)
        say(
          `${merged.resolved.join(" and ")} conflicted; kept both sides' lines.`,
        );
      if (
        worktree.at() !== commit &&
        !worktree.moveTo(
          ["git", "merge", "--ff-only", "--quiet", commit],
          commit,
        )
      )
        return end(
          "merge",
          commit,
          "couldn't move the branch to the landing commit; main is untouched.",
        );
      say(
        `docs only: quick checks on ${commit.slice(0, 8)}, beside any release.`,
      );
      const t = Date.now();
      const code = run(root, [
        process.execPath,
        join(root, "scripts/checks.mjs"),
        "standard",
      ]);
      checks += Math.round((Date.now() - t) / 1000);
      if (code !== 0)
        return end(
          "checks-failed",
          commit,
          "the quick checks failed; main is untouched. Fix it on your branch and land again.",
        );

      const moving = holdLock(mainLock(shared), wait);
      if (!moving) return inLine("a release kept main locked");
      try {
        // Main moved during the checks (a release landed): merge and check what main will really be.
        if (git(root, ["rev-parse", "main"]) !== mainAt) continue;
        const late = mustWait(ctx, commit);
        if (late) return inLine(late);
        if (git(mainRoot, ["symbolic-ref", "--short", "HEAD"]) !== "main")
          return end(
            "main-checkout",
            commit,
            `the main checkout (${mainRoot}) isn't on main; nothing landed.`,
          );
        if (
          run(mainRoot, ["git", "merge", "--ff-only", "--quiet", commit]) !== 0
        )
          return end(
            "main-checkout",
            commit,
            `the checks passed, but the main checkout (${mainRoot}) wouldn't fast-forward (uncommitted files there?). ` +
              "Nothing landed; once it's clear, land again.",
          );
      } finally {
        moving.letGo();
      }
      return end(
        "landed",
        commit,
        `docs landed: main is now ${commit.slice(0, 8)}; nothing to deploy.`,
      );
    }
    return inLine("releases kept moving main");
  } finally {
    turn.letGo();
  }
}
