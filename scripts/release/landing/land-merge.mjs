// How `npm run land` merges a branch onto main without touching any checkout (scripts/land.mjs), and the
// automatic resolution of the two files every landing touches: HANDOFF.md and docs/rollback.md. On 20–21
// December 12 landings stopped on a conflict, almost all in those two; each went to the back of the line.
// A conflict only in them is resolved by keeping both sides' lines (rollback rows newest first, the table
// checked); a conflict anywhere else still stops the landing.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { git } from "../../machine/shared-dir.mjs";

/** The files land resolves by itself. */
export const AUTO_FILES = ["HANDOFF.md", "docs/rollback.md"];
const ROLLBACK = "docs/rollback.md";
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** Sort key of a rollback row's "When" cell ("21 Dec 02:30 UTC"), or null. @param {string} row */
export function rowWhen(row) {
  const m = /^\|\s*(\d{1,2}) ([A-Z][a-z]{2}) ~?(\d{2}):(\d{2})/.exec(row);
  const month = m ? MONTHS.indexOf(m[2] ?? "") : -1;
  if (!m || month < 0) return null;
  return {
    month,
    minutes: Number(m[1]) * 1440 + Number(m[3]) * 60 + Number(m[4]),
  };
}

/**
 * One conflict's lines, both sides kept: main's (ours) then the branch's (theirs), a line both have once.
 * In docs/rollback.md, when both sides are only table rows, newest first (equal times keep main's first).
 * @param {string[]} ours @param {string[]} theirs @param {string} file
 */
export function combine(ours, theirs, file) {
  const seen = new Set();
  const lines = [...ours, ...theirs].filter((line) => {
    if (line.trim() === "") return true;
    if (seen.has(line)) return false;
    seen.add(line);
    return true;
  });
  if (file !== ROLLBACK) return lines;
  const rows = lines.map((line) => ({ line, when: rowWhen(line) }));
  if (!rows.every((r) => r.when)) return lines;
  // No year in the cell: across New Year, January rows are the newer ones.
  const wraps =
    rows.some((r) => r.when?.month === 11) &&
    rows.some((r) => r.when?.month === 0);
  const key = (/** @type {{ month: number, minutes: number }} */ w) =>
    (wraps && w.month < 6 ? w.month + 12 : w.month) * 50000 + w.minutes;
  return rows
    .map((r, i) => ({ ...r, i }))
    .sort(
      (a, b) =>
        key(b.when ?? { month: 0, minutes: 0 }) -
          key(a.when ?? { month: 0, minutes: 0 }) || a.i - b.i,
    )
    .map((r) => r.line);
}

/**
 * A file with conflict markers (merge or diff3 style) with every conflict replaced by both sides' lines, or
 * null when the markers don't parse. @param {string} text @param {string} file
 */
export function resolveConflicts(text, file) {
  const lines = text.split("\n");
  /** @type {string[]} */
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!/^<{7}( |$)/.test(line)) {
      out.push(line);
      continue;
    }
    /** @type {string[]} */ const ours = [];
    /** @type {string[]} */ const base = [];
    /** @type {string[]} */ const theirs = [];
    let part = ours;
    let closed = false;
    for (i++; i < lines.length; i++) {
      const l = lines[i] ?? "";
      if (/^<{7}( |$)/.test(l)) return null;
      if (part === ours && /^\|{7}( |$)/.test(l)) part = base;
      else if (part !== theirs && /^={7}$/.test(l)) part = theirs;
      else if (part === theirs && /^>{7}( |$)/.test(l)) {
        closed = true;
        break;
      } else part.push(l);
    }
    if (!closed) return null;
    out.push(...combine(ours, theirs, file));
  }
  return out.join("\n");
}

/** Cells in a table row, escaped pipes ignored. @param {string} line */
const cells = (line) =>
  line.replace(/\\\\/g, "").replace(/\\\|/g, "").split("|").length;

/** Whether docs/rollback.md's Deploys table is still one table, every row as wide as its header. @param {string} markdown */
export function tableValid(markdown) {
  const lines = markdown.split("\n");
  const heading = lines.findIndex((l) => /^## Deploys\b/.test(l));
  const header = lines.findIndex((l, i) => i > heading && l.startsWith("|"));
  if (heading < 0 || header < 0) return false;
  const width = cells(lines[header] ?? "");
  if (!/^\|(\s*:?-+:?\s*\|)+\s*$/.test(lines[header + 1] ?? "")) return false;
  for (let i = header + 2; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (!line.startsWith("|")) {
      // The table ends at its first non-row; a row after a gap would be a second, broken table.
      return !lines.slice(i).some((l) => /^\|/.test(l) && rowWhen(l));
    }
    if (cells(line) !== width) return false;
  }
  return true;
}

/**
 * Merges `tip` onto `base` as one commit, "<message>", base its first parent, without touching a checkout.
 * A conflict only in AUTO_FILES is resolved (see resolveConflicts). When `tip` is already a merge whose first
 * parent is `base` (an earlier landing of the branch, main unmoved), it is the merge, so checks recorded on it
 * still count.
 * @param {string} root @param {string} base @param {string} tip @param {string} message
 * @returns {{ commit: string, resolved: string[] } | { conflict: string[] } | { nothing: true }}
 */
export function mergeOnto(root, base, tip, message) {
  const parents = git(root, ["rev-list", "--parents", "-n", "1", tip])
    .split(" ")
    .slice(1);
  if (parents.length === 2 && parents[0] === base)
    return { commit: git(root, ["rev-parse", tip]), resolved: [] };
  if (git(root, ["merge-base", base, tip]) === git(root, ["rev-parse", tip]))
    return { nothing: true };
  const r = spawnSync("git", ["merge-tree", "--write-tree", base, tip], {
    cwd: root,
    encoding: "utf8",
  });
  if (r.status !== 0 && r.status !== 1)
    throw new Error(
      `git merge-tree --write-tree failed (it needs Git 2.38 or newer; this is ${git(root, ["--version"])}): ${r.stderr}`,
    );
  const [first, ...rest] = r.stdout.split("\n");
  let tree = first ?? "";
  /** @type {string[]} */
  let resolved = [];
  if (r.status === 1) {
    /** @type {Map<string, { stages: Set<string>, mode: string }>} */
    const paths = new Map();
    for (const line of rest) {
      if (line === "") break;
      const m = /^(\d+) [0-9a-f]+ (\d)\t(.*)$/.exec(line);
      if (!m) continue;
      const entry = paths.get(m[3] ?? "") ?? {
        stages: new Set(),
        mode: m[1] ?? "100644",
      };
      entry.stages.add(m[2] ?? "");
      if (m[2] === "2") entry.mode = m[1] ?? entry.mode;
      paths.set(m[3] ?? "", entry);
    }
    const names = [...paths.keys()];
    const hard = names.filter((p) => {
      const e = paths.get(p);
      return (
        !AUTO_FILES.includes(p) || !e?.stages.has("2") || !e.stages.has("3")
      );
    });
    if (hard.length || names.length === 0)
      return { conflict: names.length ? names : ["(git gave no file list)"] };
    const dir = mkdtempSync(join(tmpdir(), "pl-land-index-"));
    try {
      const env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") };
      const g = (/** @type {string[]} */ args, input = "") =>
        execFileSync("git", args, {
          cwd: root,
          env,
          encoding: "utf8",
          input,
        }).trim();
      g(["read-tree", tree]);
      for (const p of names) {
        const text = execFileSync("git", ["cat-file", "blob", `${tree}:${p}`], {
          cwd: root,
          encoding: "utf8",
        });
        const fixed = resolveConflicts(text, p);
        if (
          fixed === null ||
          /^(<{7}|>{7})( |$)/m.test(fixed) ||
          (p === ROLLBACK && !tableValid(fixed))
        )
          return { conflict: [p] };
        const blob = g(["hash-object", "-w", "--stdin"], fixed);
        g([
          "update-index",
          "--cacheinfo",
          `${paths.get(p)?.mode},${blob},${p}`,
        ]);
      }
      tree = g(["write-tree"]);
      resolved = names;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  if (git(root, ["diff", "--name-only", base, tree]) === "")
    return { nothing: true };
  const commit = git(root, [
    "commit-tree",
    tree,
    "-p",
    base,
    "-p",
    tip,
    "-m",
    message,
  ]);
  return { commit, resolved };
}
