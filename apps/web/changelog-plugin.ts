import { execFileSync } from "node:child_process";
import type { Plugin } from "vite";
import {
  GIT_LOG_FORMAT,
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
  return {
    name: "practice-lab:changelog",
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      return `export default ${JSON.stringify(readChanges(options.count ?? 150))};`;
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
