// Enforces path claims (scripts/agents/claim.mjs) at edit time.
//   Claude Code hook (stdin is the hook's JSON):
//     PreToolUse on Edit, Write, MultiEdit, NotebookEdit: takes or refreshes a 2-hour claim on the file, or denies
//       the edit when another holder has it, naming who and why.
//     PreToolUse on Bash: the same for files the command visibly writes (redirections, tee, sed -i, rm, mv, cp,
//       touch, git rm/mv/restore/checkout --). A command that names no file can't be checked: see docs/rules.md.
//     SessionEnd: releases the session's claims in the main checkout (worktree claims stay until `claim.mjs clear`,
//       expiry, or the worktree going away).
//   node scripts/agents/claim-hook.mjs --pre-commit   (from .githooks/pre-commit, so Codex, Cursor and people are covered at
//       commit time): refuses staged files another worktree holds.
// It fails open: if the store can't be read or anything throws, the edit goes ahead and the feed says so. A
// slow store (over 1.5 s locked) counts as a failure. Nothing here ever blocks without a reason the agent can read.
import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  HOOK_LEASE_MS,
  denialText,
  feed,
  holderFor,
  liveClaims,
  openStore,
  overlaps,
  prune,
  release,
  take,
} from "./claim.mjs";
import { commonDir, sharedDir } from "../machine/shared-dir.mjs";

const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

/** Splits a shell command into words, honouring quotes; stops at nothing clever. @param {string} command */
export function shellWords(command) {
  const words = [];
  let word = "";
  let quote = "";
  let has = false;
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === quote) quote = "";
      else if (ch === "\\" && quote === '"' && i + 1 < command.length)
        word += command[++i];
      else word += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      has = true;
    } else if (ch === "\\" && i + 1 < command.length) {
      word += command[++i];
      has = true;
    } else if (/\s/.test(ch)) {
      if (has || word) words.push(word);
      word = "";
      has = false;
    } else if (";|&<>()".includes(ch)) {
      if (has || word) words.push(word);
      word = "";
      has = false;
      // keep operators as their own words (>> and 2> stay together enough for our purpose)
      let op = ch;
      while (i + 1 < command.length && ";|&<>".includes(command[i + 1]))
        op += command[++i];
      words.push(op);
    } else {
      word += ch;
      has = true;
    }
  }
  if (has || word) words.push(word);
  return words;
}

const OPERATOR = /^[;|&<>()]+$/;
const looksLikePath = (w) =>
  w &&
  !w.startsWith("-") &&
  !OPERATOR.test(w) &&
  !/[$`*?{}]/.test(w) &&
  w !== "/dev/null";

/**
 * The files a shell command visibly writes, as written in the command (relative to its cwd or absolute).
 * @param {string} command
 */
export function writtenFiles(command) {
  const words = shellWords(command);
  /** @type {string[]} */
  const out = [];
  const segments = [];
  let current = [];
  for (const w of words) {
    if (/^(;|&&|\|\||\||&)$/.test(w)) {
      segments.push(current);
      current = [];
    } else current.push(w);
  }
  segments.push(current);
  for (const seg of segments) {
    // Redirections anywhere in the segment: > file, >> file (not 2>&1).
    for (let i = 0; i < seg.length; i++)
      if (
        /^\d*>>?$/.test(seg[i]) &&
        looksLikePath(seg[i + 1]) &&
        !/^&/.test(seg[i + 1])
      )
        out.push(seg[i + 1]);
    const plain = seg.filter(
      (w, i) => !/^\d*>>?$/.test(w) && !/^\d*>>?$/.test(seg[i - 1] ?? ""),
    );
    let [cmd, ...args] = plain;
    if (cmd === "sudo" || cmd === "command") [cmd, ...args] = args;
    if (
      cmd === "git" &&
      ["rm", "mv", "restore", "checkout"].includes(args[0] ?? "")
    ) {
      const sub = args.shift();
      const dash = args.indexOf("--");
      if (sub === "checkout" && dash < 0) continue; // a branch switch, not a file write
      out.push(
        ...(dash >= 0 ? args.slice(dash + 1) : args).filter(looksLikePath),
      );
      continue;
    }
    const files = args.filter(looksLikePath);
    if (
      cmd === "tee" ||
      cmd === "rm" ||
      cmd === "touch" ||
      cmd === "truncate" ||
      cmd === "mv" ||
      cmd === "unlink"
    )
      out.push(...files);
    else if (cmd === "cp" || cmd === "install" || cmd === "ditto") {
      if (files.length >= 2) out.push(files[files.length - 1]);
    } else if (
      cmd === "sed" &&
      args.some((a) => /^-i/.test(a) || a === "--in-place")
    ) {
      // sed -i [''] 'script' file...: the script is the first word that isn't an option or the -i suffix.
      const rest = args.filter((a) => !/^-/.test(a));
      const withSuffix =
        args.includes("-i") && args[args.indexOf("-i") + 1] === ""
          ? rest.slice(1)
          : rest;
      out.push(...withSuffix.slice(1).filter(looksLikePath));
    } else if (cmd === "perl" && args.some((a) => /^-p?i/.test(a))) {
      out.push(...files.slice(1));
    }
  }
  return [...new Set(out)];
}

/** The real path of `p`, or of its nearest existing folder plus the rest. @param {string} p */
function realish(p) {
  let dir = p;
  const rest = [];
  while (!existsSync(dir) && dirname(dir) !== dir) {
    rest.unshift(dir.slice(dirname(dir).length + 1));
    dir = dirname(dir);
  }
  return join(realpathSync(dir), ...rest);
}

/**
 * Maps an absolute file path to its repository-relative path, if it is inside a worktree of this repository.
 * @param {string} file absolute
 * @param {string} repoCommon real path of this repository's git common dir
 */
export function repoPath(file, repoCommon) {
  const real = realish(file);
  let dir = dirname(real);
  while (!existsSync(dir)) dir = dirname(dir);
  let top;
  let common;
  try {
    top = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    common = commonDir(dir);
  } catch {
    return null; // not in a git repository
  }
  if (realpathSync(common) !== repoCommon) return null;
  const rel = relative(realpathSync(top), real);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return null;
  if (rel === ".git" || rel.startsWith(".git/")) return null;
  return rel;
}

/** @returns {Promise<string>} */
async function readStdin() {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return text;
}

const deny = (reason) =>
  process.stdout.write(
    `${JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } })}\n`,
  );

/**
 * Handles one Claude hook call. Returns the denial reason, or null to allow.
 * @param {any} input
 * @param {string} repoRoot this script's repository
 */
export function handleHook(input, repoRoot) {
  const cwd = input.cwd && existsSync(input.cwd) ? input.cwd : repoRoot;
  const repoCommon = realpathSync(commonDir(repoRoot));
  const dir = sharedDir(repoRoot);
  const sessionId = String(input.session_id ?? "");
  if (input.hook_event_name === "SessionEnd") {
    if (!sessionId) return null;
    const db = openStore(dir);
    try {
      const gone = release(db, (c) => c.holder === `session:${sessionId}`);
      if (gone.length)
        feed(
          dir,
          `released ${gone[0]?.label} (session ended): ${gone.map((c) => c.path).join(", ")}`,
        );
    } finally {
      db.close();
    }
    return null;
  }
  const tool = String(input.tool_name ?? "");
  const ti = input.tool_input ?? {};
  /** @type {string[]} */
  let files = [];
  if (EDIT_TOOLS.has(tool))
    files = [ti.file_path ?? ti.notebook_path].filter(Boolean);
  else if (tool === "Bash" && typeof ti.command === "string")
    files = writtenFiles(ti.command);
  else return null;
  const absolute = files.map((f) => (isAbsolute(f) ? f : resolve(cwd, f)));
  const paths = absolute
    .map((f) => repoPath(f, repoCommon))
    .filter((p) => p !== null);
  if (paths.length === 0) return null;
  // Is the session's own folder in this repository? Then it holds as that worktree (or session, in main).
  let who;
  try {
    who = holderFor(cwd, { sessionId });
    if (realpathSync(commonDir(cwd)) !== repoCommon) throw new Error("outside");
  } catch {
    who = {
      holder: `session:${sessionId || "unknown"}`,
      worktree: cwd,
      branch: "(outside the repository)",
    };
  }
  const db = openStore(dir);
  try {
    prune(db);
    const mine = liveClaims(db).find((c) => c.holder === who.holder);
    const label = mine?.label ?? `Claude ${sessionId.slice(0, 8) || "session"}`;
    const result = take(
      db,
      { ...who, label, intent: mine?.intent ?? "", leaseMs: HOOK_LEASE_MS },
      paths,
    );
    if (!result.ok) {
      feed(
        dir,
        `refused  ${label}: ${result.conflicts.map((c) => c.path).join(", ")} (held by ${result.conflicts[0]?.claim.label})`,
      );
      return denialText(result.conflicts);
    }
    if (result.taken.length)
      feed(dir, `claimed  ${label}: ${result.taken.join(", ")} (by ${tool})`);
    return null;
  } finally {
    db.close();
  }
}

/** Pre-commit: refuse staged files another worktree holds. Returns the message, or null. @param {string} root */
export function checkStaged(root) {
  const staged = execFileSync("git", ["diff", "--cached", "--name-only"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  if (staged.length === 0) return null;
  const dir = sharedDir(root);
  if (!existsSync(join(dir, "claims.db"))) return null;
  const who = holderFor(root);
  const db = openStore(dir);
  try {
    prune(db);
    // Only another worktree's claims: in the shared main checkout a commit can't be tied to one session.
    const others = liveClaims(db).filter((c) => c.worktree !== who.worktree);
    const conflicts = [];
    for (const path of staged)
      for (const claim of others)
        if (overlaps(path, claim.path)) conflicts.push({ path, claim });
    return conflicts.length ? denialText(conflicts) : null;
  } finally {
    db.close();
  }
}

async function main() {
  const repoRoot = join(import.meta.dirname, "../..");
  if (process.argv.includes("--pre-commit")) {
    try {
      const message = checkStaged(process.cwd());
      if (message) {
        process.stderr.write(`pre-commit: refusing: ${message}\n`);
        feed(
          sharedDir(process.cwd()),
          `refused  commit in ${process.cwd()}: ${message.slice(0, 160)}`,
        );
        process.exit(1);
      }
    } catch (error) {
      // fail open
      try {
        feed(
          sharedDir(process.cwd()),
          `error    pre-commit claim check skipped: ${error instanceof Error ? error.message : error}`,
        );
      } catch {
        // nothing to log to
      }
    }
    process.exit(0);
  }
  let input = {};
  try {
    input = JSON.parse((await readStdin()) || "{}");
    const reason = handleHook(input, repoRoot);
    if (reason) deny(reason);
  } catch (error) {
    // Fail open, and say so where Bryan can see it.
    try {
      feed(
        sharedDir(repoRoot),
        `error    claim check skipped (edit allowed) for ${input?.tool_name ?? "?"}: ${error instanceof Error ? error.message : error}`,
      );
    } catch {
      // nothing to log to
    }
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
