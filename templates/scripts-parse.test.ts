import { readFileSync, readdirSync } from "node:fs";
import { Script } from "node:vm";
import { describe, expect, it } from "vitest";

/**
 * Every template's scripts parse as a whole. The other tests here run pieces cut out of a file, so a name declared twice
 * passed them all and left Tab Riff Trainer blank in the browser (31 December 2026).
 */
const dir = new URL("./", import.meta.url);

describe("each template's scripts", () => {
  it.each(readdirSync(dir).filter((file) => file.endsWith(".html")))(
    "%s parses",
    (file) => {
      const html = readFileSync(new URL(file, dir), "utf8");
      const scripts = [
        ...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g),
      ].filter(
        ([, attributes = ""]) => !/\btype="application/.test(attributes),
      );
      expect(scripts.length).toBeGreaterThan(0);
      for (const [, , code] of scripts)
        expect(() => new Script(`(async () => {${code}\n})`)).not.toThrow();
    },
  );
});
