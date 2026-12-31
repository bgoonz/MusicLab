import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { specsFor } from "./browser/e2e-changed.mjs";
import { filePattern, webkitSpecFiles } from "./browser/e2e-workers.mjs";
import { specGroups, split } from "./github/github-browser.mjs";
import { planBrowser } from "./release-select.mjs";
import { readSpecs, SPEC_DIR, specFiles } from "./spec-files.mjs";

/** The repository, however deep this file is. */
const topOf = (dir: string): string =>
  existsSync(join(dir, "pnpm-lock.yaml")) ? dir : topOf(dirname(dir));
const ROOT = topOf(import.meta.dirname);
const SPECS = join(ROOT, SPEC_DIR);

/** Every file Playwright could take for a test, found here without the code being tested. */
function onDisk(dir = SPECS, below = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? onDisk(join(dir, entry.name), `${below}${entry.name}/`)
      : /\.(spec|test)\.[cm]?[jt]sx?$/.test(entry.name)
        ? [below + entry.name]
        : [],
  );
}
const all = onDisk().sort();

// A spec nobody picks stops running without a word. If one of these fails, the spec it names would.
describe("every browser spec in tests/e2e is picked up, at any depth", () => {
  it("by the list the scripts share", () => {
    expect(all.length).toBeGreaterThan(100);
    expect(specFiles(SPECS)).toEqual(all);
  });

  it("by a full run: Playwright's own list has each of them once, in one project", () => {
    const { stdout } = spawnSync(
      "pnpm",
      ["exec", "playwright", "test", "--list", "--reporter=json"],
      { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, shell: process.platform === "win32" },
    );
    type Suite = { file: string; specs?: { tests: { projectName: string }[] }[]; suites?: Suite[] };
    const projects = new Map<string, Set<string>>();
    const walk = (suite: Suite) => {
      for (const test of (suite.specs ?? []).flatMap((spec) => spec.tests))
        projects.set(suite.file, (projects.get(suite.file) ?? new Set()).add(test.projectName));
      suite.suites?.forEach(walk);
    };
    (JSON.parse(stdout.slice(stdout.indexOf("{"))) as { suites: Suite[] }).suites.forEach(walk);
    expect([...projects.keys()].sort()).toEqual(all);
    for (const [file, names] of projects) expect([...names], file).toHaveLength(1);
  }, 60_000);

  it("by a change to it: the quick check, the release and GitHub each choose it", () => {
    const specs = readSpecs(ROOT);
    const paths = all.map((file) => `${SPEC_DIR}/${file}`);
    expect([...specs.keys()]).toEqual(paths);
    expect(specsFor(paths, specs).specs).toEqual(paths);
    const plan = planBrowser({
      changed: paths,
      specs,
      sources: new Map(),
      baseline: { commit: "0".repeat(40), at: new Date().toISOString(), key: "k", commits: 0, affected: 0 },
      key: "k",
      now: new Date(),
    });
    expect(plan.specs).toEqual(paths);
    const github = split({ changed: paths, specs });
    expect([...github.specs, ...github.webkit].sort()).toEqual(paths);
    expect(specGroups().map((spec) => spec.name)).toEqual(all);
  });

  it("by WebKit's project or the main one, whichever its text says", () => {
    const webkit = filePattern(webkitSpecFiles(SPECS));
    expect(all.filter((file) => webkit.test(join(SPECS, file)))).toEqual(
      specGroups()
        .filter((spec) => spec.group === "webkit")
        .map((spec) => spec.name),
    );
  });
});

describe("specFiles", () => {
  const dir = mkdtempSync(join(tmpdir(), "practice-lab-specs-"));
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const write = (file: string) => {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), "");
  };

  it("finds specs two folders down, and nothing else", () => {
    ["about.spec.ts", "helpers.ts", "tools/looper/looper.spec.ts", "ai/models.spec.ts"].forEach(write);
    expect(specFiles(dir)).toEqual(["about.spec.ts", "ai/models.spec.ts", "tools/looper/looper.spec.ts"]);
  });

  it("refuses two specs of one name, which the WebKit split and GitHub's lists couldn't tell apart", () => {
    ["ai/help.spec.ts", "library/help.spec.ts"].forEach(write);
    expect(() => specFiles(dir)).toThrow("Two specs share a name: ai/help.spec.ts and library/help.spec.ts");
  });
});
