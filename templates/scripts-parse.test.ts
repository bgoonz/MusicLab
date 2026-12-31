import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import { describe, expect, it } from "vitest";

/**
 * Every template's scripts parse as a whole. The other tests here run pieces cut out of a file, so a name declared twice
 * passed them all and left Tab Riff Trainer blank in the browser (31 December 2026).
 */
const dir = new URL("./", import.meta.url);
const files = readdirSync(dir).filter((file) => file.endsWith(".html"));

/** A template's scripts, without its manifest. */
function scriptsOf(file: string): string[] {
  const html = readFileSync(new URL(file, dir), "utf8");
  return [...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .filter(([, attributes = ""]) => !/\btype="application/.test(attributes))
    .map(([, , code]) => code!);
}

/** The names a script uses that neither it nor the browser has, as TypeScript finds them: "file: name". */
function unknownNames(scripts: Record<string, string>): string[] {
  const folder = mkdtempSync(join(tmpdir(), "template-scripts-"));
  try {
    for (const [name, code] of Object.entries(scripts))
      writeFileSync(join(folder, name), code);
    const { stdout, status } = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL("../node_modules/typescript/bin/tsc", dir)),
        ...["--allowJs", "--checkJs", "--noEmit", "--pretty", "false"],
        ...["--target", "esnext", "--module", "esnext", "--types", ""],
        ...["--lib", "esnext,dom,dom.iterable", "--moduleDetection", "force"],
        ...Object.keys(scripts),
      ],
      { cwd: folder, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    );
    // Other complaints are about types, which these scripts don't have. None at all would mean it didn't run.
    if (status === null || !stdout.includes("error TS"))
      throw new Error(`tsc didn't run: ${stdout.slice(0, 500)}`);
    return [
      ...stdout.matchAll(
        // "Cannot find name", alone or with a guess at the one meant, and a shorthand property with no value.
        /^([^(\n]+)\(.*error TS(?:2304|2552|2663|18004): [^']*'([^']+)'/gm,
      ),
    ].map(([, file, name]) => `${file}: ${name}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

describe("each template's scripts", () => {
  it.each(files)("%s parses", (file) => {
    const scripts = scriptsOf(file);
    expect(scripts.length).toBeGreaterThan(0);
    for (const code of scripts)
      expect(() => new Script(`(async () => {${code}\n})`)).not.toThrow();
  });

  // Three of Note Reader's modes set `__mode.leave` where the name is `mode`, and stopped as they opened.
  it("use no name that isn't there", () => {
    const examples = "../packages/generator/examples/";
    const all = [
      ...files,
      ...readdirSync(new URL(examples, dir))
        .filter((file) => file.endsWith(".html"))
        .map((file) => examples + file),
    ];
    const scripts = Object.fromEntries(
      all.map((file) => [
        `${file.replaceAll("/", "_")}.js`,
        // Around it, as the sandbox runs it, so each tool's names are its own.
        `(async (/** @type {any} */ lab) => {${scriptsOf(file).join("\n;")}\n})`,
      ]),
    );
    scripts["wrong.js"] = "(async () => { notThere.leave = 1; })";
    expect(unknownNames(scripts)).toEqual(["wrong.js: notThere"]);
  }, 60_000);
});
