// The browser specs in tests/e2e, at any depth. Everything that picks, sorts or counts specs reads this one list,
// so a spec in a new subfolder can't be left out by one of them (spec-files.test.ts).
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

export const SPEC_DIR = "tests/e2e";

/**
 * Every spec below `dir`, as a path from it ("tools/looper/looper.spec.ts"), sorted. The WebKit split and
 * GitHub's lists of times and limits know a spec by its file name, so two of one name are refused.
 * @param {string} dir
 */
export function specFiles(dir) {
  const files = readdirSync(dir, { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith(".spec.ts"))
    .sort();
  const seen = new Map();
  for (const file of files) {
    const other = seen.get(basename(file));
    if (other)
      throw Error(`Two specs share a name: ${other} and ${file}. Rename one.`);
    seen.set(basename(file), file);
  }
  return files;
}

/** Every spec's path from the repository's root, and its text. @param {string} root @returns {Map<string, string>} */
export function readSpecs(root) {
  const dir = join(root, SPEC_DIR);
  return new Map(
    specFiles(dir).map((file) => [
      `${SPEC_DIR}/${file}`,
      readFileSync(join(dir, file), "utf8"),
    ]),
  );
}
