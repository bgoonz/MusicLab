import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Every page the app routes to must be served by Firebase Hosting as the app, or the page still opens but
// with an HTTP 404 (20 Dec: /files and /tools were missing from firebase.json's rewrites).
const root = new URL("../../../../", import.meta.url);
const app = readFileSync(new URL("apps/web/src/app/App.tsx", root), "utf8");
const firebase = JSON.parse(
  readFileSync(new URL("firebase.json", root), "utf8"),
);
const hosting = Array.isArray(firebase.hosting)
  ? firebase.hosting[0]
  : firebase.hosting;

/** A Firebase source glob as a regular expression: `**` any path, `*` one segment. */
const glob = (source: string) =>
  new RegExp(
    "^" +
      source
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*/g, "\u0000")
        .replace(/\*/g, "[^/]*")
        .replace(/\u0000/g, ".*") +
      "$",
  );

describe("hosted routes", () => {
  it("serves every static top-level route of the app with a 200", () => {
    const paths = [
      ...new Set(
        [...app.matchAll(/path="(\/[a-z-]+)"/g)].map((m) => m[1] ?? ""),
      ),
    ];
    expect(paths.length).toBeGreaterThan(5);
    const served = [...hosting.rewrites, ...hosting.redirects].map(
      (r: { source: string }) => glob(r.source),
    );
    // Built as their own HTML files (prerender.ts), so Hosting serves them without a rewrite.
    const prerendered = new Set([
      "/about",
      "/accuracy",
      "/pricing",
      "/terms",
      "/privacy",
      "/community",
      "/templates",
    ]);
    const missing = paths.filter(
      (p) => !prerendered.has(p) && !served.some((re) => re.test(p)),
    );
    expect(missing).toEqual([]);
  });

  it("gives an unknown guide a real 404, as every guide is built as its own page", () => {
    const served = [...hosting.rewrites, ...hosting.redirects].map(
      (r: { source: string }) => glob(r.source),
    );
    expect(served.some((re) => re.test("/guides/no-such-guide"))).toBe(false);
  });
});
