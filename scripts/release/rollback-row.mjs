// Writes the docs/rollback.md row for a deploy and commits it on its own, so nobody types the live
// commits by hand. Run through deploy.mjs, in a checkout that has `main` checked out (the main checkout):
//   node scripts/deploy.mjs row <part[,part...]> "<what goes out>" [--notes "<data or coupling notes>"]
// It reads each part's live commit from its deploy marker (the "Roll back to" column), adds the row at the
// top of the Deploys table and commits only docs/rollback.md ("Rollback row: …"). Then deploy that
// commit from a clean worktree of main (docs/rules.md, Deploying). Refuses when the branch isn't main or
// docs/rollback.md has uncommitted changes.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PARTS, fetchLive, git, markerUrl } from "./deploy-guard.mjs";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "16 Dec 17:32 UTC" @param {Date} date */
export const whenCell = (date) =>
  `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")} UTC`;

/** Keeps a table cell on one line and its pipes escaped. @param {string} text */
const cell = (text) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "\\|")
    .trim();

/**
 * The table row.
 * @param {{ when: Date, what: string, parts: string[], head: string, live: Record<string, string | null>, notes?: string }} row
 */
export function buildRow({ when, what, parts, head, live, notes }) {
  const back = parts
    .map((part) =>
      part === "rules"
        ? "rules: the previous release (no marker; Firebase console › Firestore › Rules history)"
        : `${part} ${live[part] ? `\`${live[part].slice(0, 8)}\`` : "unknown (marker unreadable)"}`,
    )
    .join(", ");
  const how =
    notes ??
    `Roll back with \`node scripts/deploy.mjs <part> --rollback "<reason>"\` from a checkout of the old commit${parts.length > 1 ? ", the app first" : ""}.`;
  return `| ${whenCell(when)} | ${cell(what)} | ${parts.join(", ")} | \`${head.slice(0, 8)}\` + this row | ${cell(back)} | ${cell(how)} |`;
}

/** Puts the row at the top of the Deploys table. @param {string} markdown @param {string} row */
export function insertRow(markdown, row) {
  const lines = markdown.split("\n");
  const heading = lines.findIndex((line) => /^## Deploys\b/.test(line));
  const separator = lines.findIndex(
    (line, i) => i > heading && /^\|(\s*-+\s*\|)+\s*$/.test(line),
  );
  if (heading < 0 || separator < 0)
    throw new Error("docs/rollback.md has no Deploys table to add the row to");
  lines.splice(separator + 1, 0, row);
  return lines.join("\n");
}

/**
 * The commit subject's short form of "what": its first clause, cut at a word under 60 characters.
 * @param {string} what
 */
export function subjectPart(what) {
  const first = what.split(/[:;(]/)[0]?.trim() || what.trim();
  if (first.length <= 60) return first;
  const cut = first.slice(0, 60);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 20)).trim()}…`;
}

/**
 * Parses `<parts> "<what>" [--notes "<…>"]`.
 * @param {string[]} argv
 * @returns {{ parts: string[], what: string, notes?: string } | { error: string }}
 */
export function parseRowArgs(argv) {
  const args = [...argv];
  /** @type {string | undefined} */
  let notes;
  const n = args.indexOf("--notes");
  if (n >= 0) {
    notes = args[n + 1];
    if (!notes) return { error: "--notes needs a value" };
    args.splice(n, 2);
  }
  const [partList, what, ...extra] = args;
  if (!partList || !what || extra.length)
    return {
      error:
        'Usage: node scripts/deploy.mjs row <part[,part...]> "<what goes out>" [--notes "<…>"]',
    };
  const parts = partList.split(",").map((p) => p.trim());
  const bad = parts.filter((p) => !PARTS.includes(p));
  if (bad.length) return { error: `Unknown part: ${bad.join(", ")}` };
  return notes ? { parts, what, notes } : { parts, what };
}

/** @param {string[]} argv @param {string} root @param {Record<string, string>} config */
export async function writeRollbackRow(argv, root, config) {
  const parsed = parseRowArgs(argv);
  if ("error" in parsed) {
    console.error(parsed.error);
    return 1;
  }
  let branch = "";
  try {
    branch = git(root, ["symbolic-ref", "--short", "HEAD"]);
  } catch {
    // detached
  }
  if (branch !== "main") {
    console.error(
      `The rollback row is committed on main, and this checkout is on ${branch || "a detached HEAD"}. Run it in the main checkout.`,
    );
    return 1;
  }
  const file = "docs/rollback.md";
  if (git(root, ["status", "--porcelain", "--", file]) !== "") {
    console.error(
      `${file} has uncommitted changes; commit or ask whose they are first.`,
    );
    return 1;
  }
  /** @type {Record<string, string | null>} */
  const live = {};
  for (const part of parsed.parts) {
    const url = part === "rules" ? null : markerUrl(part, config);
    if (!url) {
      live[part] = null;
      continue;
    }
    // The row is for good, so one dropped connection mustn't leave it with nothing to roll back to.
    let marker = await fetchLive(url);
    for (let again = 0; again < 2 && !marker.commit; again++) {
      await new Promise((done) => setTimeout(done, 3000));
      marker = await fetchLive(url);
    }
    if (!marker.commit) {
      console.error(
        `No rollback row written: what is live for ${part} couldn't be read (${marker.error}). Try again in a minute.`,
      );
      return 1;
    }
    live[part] = marker.commit;
  }
  const row = buildRow({
    when: new Date(),
    what: parsed.what,
    parts: parsed.parts,
    head: git(root, ["rev-parse", "HEAD"]),
    live,
    ...(parsed.notes ? { notes: parsed.notes } : {}),
  });
  const path = join(root, file);
  writeFileSync(path, insertRow(readFileSync(path, "utf8"), row));
  execFileSync(
    "git",
    [
      "commit",
      "--only",
      "-m",
      `Rollback row: ${subjectPart(parsed.what)} (${parsed.parts.join(", ")})`,
      "--",
      file,
    ],
    { cwd: root, stdio: "inherit" },
  );
  console.log(
    `\n${row}\n\nCommitted on main as ${git(root, ["rev-parse", "--short", "HEAD"])}. Deploy that commit from a clean worktree of main.`,
  );
  return 0;
}
