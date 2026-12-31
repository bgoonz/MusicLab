// Lists every live task file under docs/resume in this checkout and every linked
// worktree, including files that have not been committed. A session that stopped
// mid-task is visible here. docs/resume/README.md is the procedure.
//
//   node scripts/agents/resume-status.mjs            print the ledger
//   node scripts/agents/resume-status.mjs --check    exit 1 when a file is incomplete
//   node scripts/agents/resume-status.mjs --self-test
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const STALE_MS = 36 * 60 * 60 * 1000;
export const SOFT_CHAR_CAP = 3500;
export const DONE_CAP = 5;
export const TRIED_CAP = 3;

const STATUSES = new Set(["active", "paused", "blocked", "done"]);
const REQUIRED = ["status", "updated", "session", "branch", "worktree"];
const SECTIONS = [
  "Goal",
  "Next",
  "Done",
  "Tried",
  "Files",
  "Leave alone",
  "Needs a person",
  "Verify",
];
const PLACEHOLDERS = {
  session: "Your session label",
  branch: "your-branch",
  worktree: "your-worktree",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** True for a task file. The template, the folder README and done/ are not listed. */
export function isResumeName(name) {
  return name.endsWith(".md") && name !== "README.md" && !name.startsWith("_");
}

/** `git worktree list --porcelain` into `{ path, branch }`. */
export function parseWorktrees(porcelain) {
  const trees = [];
  let current = null;
  for (const line of String(porcelain).split("\n")) {
    if (line.startsWith("worktree ")) {
      if (current) trees.push(current);
      current = { path: line.slice("worktree ".length), branch: "" };
    } else if (current && line.startsWith("branch ")) {
      current.branch = line
        .slice("branch ".length)
        .replace(/^refs\/heads\//, "");
    } else if (line === "" && current) {
      trees.push(current);
      current = null;
    }
  }
  if (current) trees.push(current);
  return trees;
}

/** The first non-empty line of a section, without a list marker. */
export function firstLine(section) {
  for (const line of String(section ?? "").split("\n")) {
    const text = line.replace(/^\s*[-*]\s+/, "").trim();
    if (text) return text;
  }
  return "";
}

function bulletCount(section) {
  return String(section ?? "")
    .split("\n")
    .filter(
      (line) => /^\s*[-*] /.test(line) && !/^\s*[-*] none\s*$/i.test(line),
    ).length;
}

/**
 * Frontmatter plus `##` sections. `issues` is what `--check` fails on.
 * The template's placeholder sentences count as issues so a raw copy is obvious.
 */
export function parseResume(raw) {
  const text = String(raw ?? "").replace(/\r\n/g, "\n");
  const issues = [];
  const meta = {};
  const headings = {};
  if (!text.startsWith("---\n")) {
    issues.push("start the file with --- frontmatter");
    return { issues, meta, title: "", headings, chars: text.length };
  }
  const end = text.indexOf("\n---\n", 4);
  if (end === -1) {
    issues.push("close the frontmatter with ---");
    return { issues, meta, title: "", headings, chars: text.length };
  }
  for (const line of text.slice(4, end).split("\n")) {
    if (!line.trim()) continue;
    const match = /^([a-z]+): (.+)$/.exec(line);
    if (!match) {
      issues.push(`frontmatter line is not 'key: value': ${line}`);
      continue;
    }
    meta[match[1]] = match[2].trim();
  }
  for (const key of REQUIRED) {
    if (!meta[key]) issues.push(`missing ${key}`);
  }
  if (meta.status && !STATUSES.has(meta.status)) {
    issues.push("status must be active, paused, blocked or done");
  }
  for (const [key, placeholder] of Object.entries(PLACEHOLDERS)) {
    if (meta[key] === placeholder)
      issues.push(`${key} is still the template value`);
  }
  if (meta.updated && Number.isNaN(Date.parse(meta.updated))) {
    issues.push("updated is not a date");
  } else if (meta.updated && !/(Z|[+-]\d\d:\d\d)$/.test(meta.updated)) {
    issues.push("updated needs a timezone, like 2026-12-16T15:35:00Z");
  }

  const body = text.slice(end + 5);
  const preamble = body.split(/^## /m)[0];
  const title = /^# (.+)$/m.exec(preamble)?.[1]?.trim() ?? "";
  if (!title) issues.push("missing a # title");
  for (const chunk of body.split(/^## /m).slice(1)) {
    const breakAt = chunk.indexOf("\n");
    const name = (breakAt === -1 ? chunk : chunk.slice(0, breakAt)).trim();
    headings[name] = (breakAt === -1 ? "" : chunk.slice(breakAt + 1)).trim();
  }
  for (const name of SECTIONS) {
    if (!(name in headings)) issues.push(`missing ## ${name}`);
    else if (!headings[name]) issues.push(`empty ## ${name}`);
  }
  for (const name of ["Goal", "Next"]) {
    if (/^replace this sentence\.?$/i.test(firstLine(headings[name]))) {
      issues.push(`${name} is still the template sentence`);
    }
  }
  if (
    (meta.status === "active" || meta.status === "paused") &&
    (!headings.Next || /^none$/i.test(firstLine(headings.Next)))
  ) {
    issues.push("Next must be a real step while the task is active or paused");
  }
  return { issues, meta, title, headings, chars: text.length };
}

function warningsFor(parsed, now) {
  const warnings = [];
  const done = bulletCount(parsed.headings.Done);
  const tried = bulletCount(parsed.headings.Tried);
  if (done > DONE_CAP)
    warnings.push(`Done has ${done} bullets; keep ${DONE_CAP}`);
  if (tried > TRIED_CAP)
    warnings.push(`Tried has ${tried} bullets; keep ${TRIED_CAP}`);
  if (parsed.chars > SOFT_CHAR_CAP) {
    warnings.push(
      `file is ${parsed.chars} characters; keep it under ${SOFT_CHAR_CAP}`,
    );
  }
  const updatedMs = Date.parse(parsed.meta.updated ?? "");
  if (Number.isFinite(updatedMs) && updatedMs - now > 60 * 60 * 1000) {
    warnings.push("updated is in the future");
  }
  if (parsed.meta.status === "done")
    warnings.push("move a finished file to docs/resume/done/");
  return warnings;
}

function rowFrom(text, absPath, tree, now) {
  const parsed = parseResume(text);
  const updatedMs = Date.parse(parsed.meta.updated ?? "");
  const stale =
    parsed.meta.status === "active" &&
    Number.isFinite(updatedMs) &&
    now - updatedMs > STALE_MS;
  return {
    digest: createHash("sha256").update(text).digest("hex"),
    slug: basename(absPath, ".md"),
    absPath,
    foundBranch: tree.branch,
    status: parsed.meta.status ?? "",
    updated: parsed.meta.updated ?? "",
    updatedMs: Number.isFinite(updatedMs) ? updatedMs : 0,
    session: parsed.meta.session ?? "",
    metaBranch: parsed.meta.branch ?? "",
    next: firstLine(parsed.headings.Next),
    issues: parsed.issues,
    warnings: warningsFor(parsed, now),
    stale,
    duplicateNote: "",
  };
}

/** One row per task file. `done/` is not walked. A missing folder is an empty checkout. */
export function loadResumeRows(worktrees, now = Date.now()) {
  const rows = [];
  for (const tree of worktrees) {
    let entries;
    try {
      entries = readdirSync(join(tree.path, "docs", "resume"), {
        withFileTypes: true,
      });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isFile() || !isResumeName(entry.name)) continue;
      const absPath = join(tree.path, "docs", "resume", entry.name);
      let text = "";
      try {
        text = readFileSync(absPath, "utf8");
      } catch (error) {
        rows.push({
          slug: basename(entry.name, ".md"),
          absPath,
          foundBranch: tree.branch,
          status: "",
          updated: "",
          updatedMs: 0,
          session: "",
          metaBranch: "",
          next: "",
          issues: [`could not read the file (${error.code ?? "error"})`],
          warnings: [],
          stale: false,
          duplicateNote: "",
        });
        continue;
      }
      rows.push(rowFrom(text, absPath, tree, now));
    }
  }
  const bySlug = new Map();
  for (const row of rows) {
    const list = bySlug.get(row.slug) ?? [];
    list.push(row);
    bySlug.set(row.slug, list);
  }
  const kept = [];
  for (const list of bySlug.values()) {
    if (list.length < 2) {
      kept.push(list[0]);
      continue;
    }
    // The same commit checked out twice (main and a merged worktree) is one task.
    // A file that was edited again in one checkout is the one to open.
    const newestMs = Math.max(...list.map((row) => row.updatedMs));
    const leaders = list.filter((row) => row.updatedMs === newestMs);
    const leader =
      leaders.find(
        (row) => row.foundBranch && row.foundBranch === row.metaBranch,
      ) ?? leaders[0];
    const rest = list.filter((row) => row !== leader);
    const sameTime = rest.filter((row) => row.updatedMs === leader.updatedMs);
    const twins = sameTime.filter(
      (row) => row.digest && row.digest === leader.digest,
    );
    const conflicts = sameTime.filter((row) => !twins.includes(row));
    if (conflicts.length) {
      const warning =
        "Different contents at the same timestamp. Compare all copies before resuming.";
      leader.issues.push(warning);
      for (const row of conflicts) {
        row.issues.push(warning);
        kept.push(row);
      }
    }
    const older = rest.filter((row) => row.updatedMs !== leader.updatedMs);
    const notes = [];
    if (twins.length) {
      notes.push(
        `Same version also at ${twins.map((row) => row.absPath).join("; ")}`,
      );
    }
    if (older.length) {
      notes.push(
        `Newer than ${older.length} other ${older.length === 1 ? "copy" : "copies"}.`,
      );
      for (const row of older) {
        row.duplicateNote = `Older copy. Prefer ${leader.absPath}`;
        kept.push(row);
      }
    }
    leader.duplicateNote = notes.join(" ");
    kept.push(leader);
  }
  return kept;
}

export function reportHasProblems(rows) {
  return rows.some((row) => row.issues.length > 0);
}

export function formatWhen(ms) {
  const date = new Date(ms);
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${hours}:${minutes} UTC`;
}

function clip(text, max) {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length <= max ? oneLine : `${oneLine.slice(0, max - 1)}…`;
}

const STATUS_ORDER = { blocked: 0, active: 1, paused: 2, done: 3 };

/** The text the command prints. Paths are absolute so the next session can open them. */
export function formatReport(rows) {
  if (rows.length === 0) {
    return [
      "No resume files.",
      "Claims (who is changing what): node scripts/agents/claim.mjs",
    ].join("\n");
  }
  const sorted = [...rows].sort((a, b) => {
    const byStatus =
      (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
    if (byStatus) return byStatus;
    return b.updatedMs - a.updatedMs;
  });
  const lines = [
    `Resume ledger — ${rows.length} ${rows.length === 1 ? "file" : "files"}`,
    "",
  ];
  for (const row of sorted) {
    const when = row.updatedMs ? formatWhen(row.updatedMs) : "no date";
    lines.push(
      `[${row.status || "unreadable"}] ${row.slug} — ${when}${row.stale ? "  STALE" : ""}`,
    );
    const who = [row.session, row.metaBranch && `branch ${row.metaBranch}`]
      .filter(Boolean)
      .join(" — ");
    if (who) lines.push(`  ${who}`);
    if (row.next) lines.push(`  Next: ${clip(row.next, 160)}`);
    lines.push(`  ${row.absPath}`);
    if (
      row.foundBranch &&
      row.metaBranch &&
      row.foundBranch !== row.metaBranch
    ) {
      lines.push(
        `  Checkout is on ${row.foundBranch}; the file says ${row.metaBranch}.`,
      );
    }
    if (row.duplicateNote) lines.push(`  ${row.duplicateNote}`);
    for (const issue of row.issues) lines.push(`  Problem: ${issue}`);
    for (const warning of row.warnings) lines.push(`  Warning: ${warning}`);
    lines.push("");
  }
  lines.push("Claims (who is changing what): node scripts/agents/claim.mjs");
  return lines.join("\n");
}

export function selfTest() {
  const ok = parseResume(`---
status: paused
updated: 2026-12-16T15:35:00Z
session: Codex
branch: main
worktree: .
---

# Example

## Goal

Ship it.

## Next

Run the checks.

## Done

- Merged.

## Tried

- none

## Files

- docs/plans/example.md

## Leave alone

- none

## Needs a person

- none

## Verify

- npm test
`);
  if (ok.issues.length) throw new Error(ok.issues.join("\n"));
  const broken = parseResume("# no frontmatter\n");
  if (!broken.issues.length)
    throw new Error("expected a file with no frontmatter to fail");
  const rawCopy = parseResume(`---
status: active
updated: 2026-12-16T15:35:00Z
session: Your session label
branch: your-branch
worktree: your-worktree
---

# Task title

## Goal

Replace this sentence.

## Next

Replace this sentence.

## Done

- none

## Tried

- none

## Files

- none

## Leave alone

- none

## Needs a person

- none

## Verify

- none
`);
  if (!rawCopy.issues.some((issue) => issue.includes("template"))) {
    throw new Error("expected a raw template copy to fail");
  }
}

function runCli() {
  if (process.argv.includes("--self-test")) {
    selfTest();
    process.stdout.write("resume-status self-test ok\n");
    return;
  }
  const root = fileURLToPath(new URL("../..", import.meta.url));
  let porcelain = "";
  try {
    porcelain = execFileSync("git", ["worktree", "list", "--porcelain"], {
      cwd: root,
      encoding: "utf8",
    });
  } catch {
    porcelain = `worktree ${root}\n\n`;
  }
  const rows = loadResumeRows(parseWorktrees(porcelain));
  process.stdout.write(`${formatReport(rows)}\n`);
  if (process.argv.includes("--check") && reportHasProblems(rows))
    process.exitCode = 1;
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) runCli();
