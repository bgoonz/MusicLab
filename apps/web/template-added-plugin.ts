import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { parseTemplateAdded } from "./src/library/templates/template-added.ts";

const ID = "virtual:practice-lab-template-added";
const RESOLVED = `\0${ID}`;
const REPO = join(import.meta.dirname, "../..");
const TEMPLATES = join(REPO, "templates");

/**
 * `import addedAt from "virtual:practice-lab-template-added"` maps each template file to when it was
 * added, in milliseconds. Read once per build or dev-server start. Empty when git isn't there.
 * A template that isn't committed yet uses the file's modified time, so it shows up as the newest.
 */
export function readTemplateAdded(repo = REPO): Record<string, number> {
  let log = "";
  try {
    log = execFileSync(
      "git",
      [
        "log",
        "--diff-filter=A",
        "--pretty=format:%ct",
        "--name-status",
        "--",
        "templates",
      ],
      {
        cwd: repo,
        encoding: "utf8",
        maxBuffer: 4 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
  } catch {
    return {};
  }
  const added = parseTemplateAdded(log);
  let untracked = "";
  try {
    untracked = execFileSync(
      "git",
      ["ls-files", "--others", "--exclude-standard", "--", "templates"],
      {
        cwd: repo,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
  } catch {
    return added;
  }
  for (const path of untracked.split("\n")) {
    if (!path.endsWith(".html")) continue;
    const file = path.replace(/^.*\/|\.html$/g, "");
    if (added[file] != null) continue;
    try {
      added[file] = statSync(join(repo, path)).mtimeMs;
    } catch {
      // Removed between the two git calls.
    }
  }
  return added;
}

export function templateAdded(): Plugin {
  return {
    name: "practice-lab:template-added",
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      return `export default ${JSON.stringify(readTemplateAdded())};`;
    },
    configureServer(server) {
      const bump = (file: string) => {
        if (!file.startsWith(`${TEMPLATES}/`) || !file.endsWith(".html"))
          return;
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (!mod) return;
        server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", bump);
      server.watcher.on("unlink", bump);
    },
  };
}
