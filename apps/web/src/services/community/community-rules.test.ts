import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  LIMITS,
  PERMISSIONS,
  SDK_VERSION,
  ToolManifestSchema,
} from "@practice-lab/protocol";
import { INSTRUMENTS, LEVELS } from "./community";

/**
 * firestore.rules can't import the app's lists, so it repeats them (validPublished). The Firestore
 * emulator needs Java and the Firebase CLI, which these tests don't have; this at least keeps the
 * lists and the allowed fields in step with the app.
 */
const rules = readFileSync(
  new URL("../../../../../firestore.rules", import.meta.url),
  "utf8",
);
const body = rules.slice(
  rules.indexOf("function validPublished("),
  rules.indexOf("match /reviews/"),
);
const quoted = (text: string | undefined) =>
  [...(text ?? "").matchAll(/'([^']*)'/g)].map((m) => m[1]);
const list = (field: string) =>
  quoted(body.match(new RegExp(`data\\.${field} in \\[([^\\]]*)\\]`))?.[1]);

describe("community rules (bug hunt AG)", () => {
  it("allow exactly the app's categories, instruments and levels", () => {
    expect(list("category")).toEqual([...CATEGORIES]);
    expect(list("instrument")).toEqual([...INSTRUMENTS]);
    expect(list("level")).toEqual([...LEVELS]);
  });

  it("allow exactly the tool files the app does (validTool)", () => {
    const tool = rules.slice(
      rules.indexOf("function validTool("),
      rules.indexOf("function validPublished("),
    );
    const found = (pattern: RegExp) => quoted(tool.match(pattern)?.[1]);
    expect(found(/m\.category in \[([^\]]*)\]/)).toEqual([...CATEGORIES]);
    expect(
      found(/m\.get\('permissions', \[\]\)\.hasOnly\(\[([^\]]*)\]\)/),
    ).toEqual([...PERMISSIONS]);
    expect(found(/m\.keys\(\)\.hasOnly\(\[([^\]]*)\]\)/).sort()).toEqual(
      Object.keys(ToolManifestSchema.shape).sort(),
    );
    expect(tool).toContain(`m.sdkVersion == '${SDK_VERSION}'`);
    expect(tool).toContain(`tool.html.size() <= ${LIMITS.toolHtmlBytes}`);
  });

  it("allow only the fields the app writes", () => {
    const fields = quoted(
      body.match(/data\.keys\(\)\.hasOnly\(\[([^\]]*)\]\)/)?.[1],
    ).sort();
    expect(fields).toEqual([
      "category",
      "description",
      "drawing",
      "id",
      "image",
      "instrument",
      "level",
      "ownerId",
      "ownerName",
      "publishedAt",
      "title",
      "tool",
      "toolId",
      "updatedAt",
      "version",
    ]);
  });

  it("check the id, the time and the owner", () => {
    expect(body).toMatch(/publishedId == head \+ '-' \+ data\.toolId/);
    expect(body).toMatch(/data\.updatedAt <= now \+ 3600000/);
    expect(body).toMatch(/data\.ownerId == uid/);
  });
});
