import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every request the app, the Worker, the tools and the AI code send goes through the one shared retry
 * (packages/protocol/src/retry.ts), which names how often it may be asked again. docs/retries.md has the table.
 */
const ROOT = join(__dirname, "..");
const PLACES = [
  "apps/web/src",
  "apps/worker/src",
  "packages/generator/src",
  "packages/protocol/src",
  "packages/sdk/src",
  "templates",
];
/** Files that may call fetch themselves, and why. */
const ALLOWED: Record<string, string> = {
  "packages/protocol/src/retry.ts": "the shared retry itself",
  "templates/catalog-status.ts":
    "2 seconds in all, and the last copy stands in for a failed read",
  "apps/web/src/files/storage/native-store.ts": "a file on the phone, not a request",
  "apps/web/src/admin/models/bench-store.ts": "only on a developer's own computer",
  "apps/web/src/admin/docs/dev-docs.ts": "only on a developer's own computer",
  "apps/web/src/sandbox/transcription/local-parts.ts": "only on a developer's own computer",
  "apps/web/src/sandbox/media/stems/local-stems.ts": "only on a developer's own computer",
};

const sources = PLACES.flatMap((place) =>
  readdirSync(join(ROOT, place), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => relative(ROOT, join(ROOT, place, file))),
);

/** The code without its comments (a line that starts as one, or what follows " // "). */
const code = (file: string) =>
  readFileSync(join(ROOT, file), "utf8")
    .split("\n")
    .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line))
    .map((line) => line.replace(/\s\/\/ .*$/, ""))
    .join("\n");

/** `fetch(…)`, or fetch taken to be called later (`= fetch`, `?? fetch`, `fetch.bind`). */
const BARE =
  /(?<![\w.$"'`]|async )(?:globalThis\.)?fetch(?:\(|\.bind)|(?:=|\?\?)\s*(?:globalThis\.)?fetch\b(?!["'])/;

describe("one shared retry", () => {
  it("sends every request: no bare fetch outside it", () => {
    const bare = sources.filter(
      (file) => !(file in ALLOWED) && BARE.test(code(file)),
    );
    expect(bare).toEqual([]);
  });

  it("keeps the list of exceptions true", () => {
    for (const file of Object.keys(ALLOWED))
      expect(BARE.test(code(file)), file).toBe(true);
  });

  it("notices a bare fetch", () => {
    for (const line of [
      'const r = await fetch("/x");',
      "const send = options.fetch ?? fetch;",
      "send: typeof fetch = fetch,",
      "globalThis.fetch.bind(globalThis)",
    ])
      expect(BARE.test(line), line).toBe(true);
    for (const line of [
      'await apiFetch("read", url);',
      "fetch?: typeof fetch;",
      "{ fetch: options.fetch }",
      "async fetch(request) {",
    ])
      expect(BARE.test(line), line).toBe(false);
  });
});
