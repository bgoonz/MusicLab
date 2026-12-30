import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import {
  GIT_LOG_FORMAT,
  latestSiteChange,
  parseGitLog,
  type ChangeEntry,
} from "./src/admin/system/change-log.ts";

const ID = "virtual:practice-lab-changelog";
const RESOLVED = `\0${ID}`;

/**
 * `import changes from "virtual:practice-lab-changelog"` gives the last commits of the checkout
 * the app is built from (newest first), for the admin page's change log. Read once per build or
 * dev-server start; empty when git isn't there.
 */
export function changelog(options: { count?: number } = {}): Plugin {
  let entries: ChangeEntry[] = [];
  let outDir = "";
  let building = false;
  return {
    name: "practice-lab:changelog",
    configResolved(config) {
      outDir = config.build.outDir;
      building = config.command === "build";
    },
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      entries = readChanges(options.count ?? 150);
      return `export default ${JSON.stringify(entries)};`;
    },
    // The reload banner reads this after the build, the same list the admin page was given.
    closeBundle() {
      if (!building || !outDir || entries.length === 0) return;
      const change = latestSiteChange(entries);
      writeFileSync(
        join(outDir, "latest-change.json"),
        JSON.stringify(
          change ? { hash: change.hash, subject: change.subject } : null,
        ),
      );
    },
  };
}

function readChanges(count: number): ChangeEntry[] {
  try {
    const output = execFileSync(
      "git",
      [
        "log",
        `-n${count}`,
        "--no-merges",
        "--name-only",
        `--format=${GIT_LOG_FORMAT}`,
      ],
      {
        cwd: import.meta.dirname,
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
      },
    );
    return parseGitLog(output);
  } catch {
    return [];
  }
}
