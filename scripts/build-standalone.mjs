// Builds the player that an exported tool inlines, into apps/web/public/lab-standalone.js.
// Skips the build when that file is already newer than the SDK and the tool-file format.
import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const out = join(root, "apps/web/public/lab-standalone.js");

function newest(dir) {
  let latest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.endsWith(".test.ts"))
      continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) latest = Math.max(latest, newest(path));
    else latest = Math.max(latest, statSync(path).mtimeMs);
  }
  return latest;
}

let fresh = false;
try {
  const built = statSync(out).mtimeMs;
  const sources = Math.max(
    newest(join(root, "packages/sdk/src")),
    newest(join(root, "packages/protocol/src")),
    statSync(join(root, "apps/web/standalone.config.ts")).mtimeMs,
  );
  fresh = built >= sources;
} catch {
  fresh = false;
}

if (fresh) {
  console.log("lab-standalone.js is up to date");
} else {
  const result = spawnSync(
    "pnpm",
    ["exec", "vite", "build", "--config", "apps/web/standalone.config.ts"],
    {
      cwd: root,
      stdio: "inherit",
      // pnpm is a .cmd file on Windows, which only a shell runs. The arguments are fixed.
      shell: process.platform === "win32",
    },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
