// The sound library's versions (S-5 of professionalization pass 3): a short hash of each folder of
// public/sounds/ms-basic, and "" for the files at its top (manifest.json among them). The sandbox build
// writes them into the SDK (vite.config.ts, __SOUND_VERSIONS__), which puts them on every sample's
// address (`piano/60.mp3?v=…`), so the host can let browsers keep sounds for a year: a changed folder
// has new addresses. The files themselves keep their names, so every address served before still works.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export const SOUND_LIBRARY = join(
  import.meta.dirname,
  "public/sounds/ms-basic",
);

/** Every file under `dir`, sorted, with "/" separators relative to `root`. */
function files(dir, root) {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory()
        ? files(path, root)
        : [relative(root, path).split(sep).join("/")];
    });
}

/**
 * Folder name ("" for the top) → the first 10 hex digits of a SHA-256 of its files' paths and bytes.
 * @param {string} [root]
 * @returns {Record<string, string>}
 */
export function soundVersions(root = SOUND_LIBRARY) {
  /** @type {Map<string, import("node:crypto").Hash>} */
  const hashes = new Map();
  for (const path of files(root, root)) {
    const slash = path.indexOf("/");
    const folder = slash < 0 ? "" : path.slice(0, slash);
    let hash = hashes.get(folder);
    if (!hash) hashes.set(folder, (hash = createHash("sha256")));
    hash
      .update(path)
      .update("\0")
      .update(readFileSync(join(root, path)));
  }
  return Object.fromEntries(
    [...hashes].map(([folder, hash]) => [
      folder,
      hash.digest("hex").slice(0, 10),
    ]),
  );
}
