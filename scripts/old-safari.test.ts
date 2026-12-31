import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LINT_RULES } from "../packages/protocol/src/lint";

/**
 * The iPhone app runs on iOS 16.0, and Safari reads a lookbehind in a regular expression only from 16.4. Before
 * that, one anywhere in a script stops the whole script, and nothing turns it into something older: so none in code
 * that a browser or a tool's frame gets.
 */
const ROOT = join(__dirname, "..");
const PLACES = [
  "apps/web/src",
  "apps/sandbox/src",
  "packages/generator/examples",
  "packages/generator/src",
  "packages/protocol/src",
  "packages/sdk/src",
  "templates",
];
const LOOKBEHIND = /\(\?<[=!]/;

describe("Safari before 16.4", () => {
  it("gets no lookbehind", () => {
    const found = PLACES.flatMap((place) =>
      readdirSync(join(ROOT, place), { recursive: true, encoding: "utf8" })
        .filter(
          (file) =>
            /\.(?:tsx?|html)$/.test(file) && !/\.test\.tsx?$/.test(file),
        )
        .map((file) => join(place, file))
        .filter((file) =>
          LOOKBEHIND.test(readFileSync(join(ROOT, file), "utf8")),
        ),
    );
    // Use `(^|[^x])name` instead of a lookbehind for x, or matchesAfter (packages/sdk/src/source-scan.ts).
    expect(found).toEqual([]);
  });

  it("still finds what the lint rules' lookbehinds found", () => {
    const rule = (id: string) => LINT_RULES.find((r) => r.id === id)!.pattern;
    for (const [id, text, wanted] of [
      ["dialogs", `alert("x")`, true],
      ["dialogs", `if (!confirm ("x")) return`, true],
      ["dialogs", `lab.prompt("x")`, false],
      ["dialogs", `showAlert(1); my_alert(1)`, false],
      ["eval", `\neval("1")`, true],
      ["eval", `x.eval("1"); medieval(1)`, false],
      ["eval", `new Function("a")`, true],
    ] as const)
      expect(rule(id).test(text), text).toBe(wanted);
  });
});
