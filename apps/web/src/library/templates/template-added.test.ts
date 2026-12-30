import { describe, expect, it } from "vitest";
import { readTemplateAdded } from "../../../template-added-plugin.ts";
import { newestTemplate, parseTemplateAdded } from "./template-added.ts";

const LOG = [
  "200",
  "A\ttemplates/again.html",
  "",
  "100",
  "A\ttemplates/again.html",
  "A\ttemplates/old.html",
  "A\ttemplates/README.md",
  "A\tnotes/not-a-template.html",
].join("\n");

describe("template added dates", () => {
  it("keeps the newest add of each template html file", () => {
    expect(parseTemplateAdded(LOG)).toEqual({
      again: 200_000,
      old: 100_000,
      "not-a-template": 100_000,
    });
  });

  it("picks the latest valid template, and a later name when the dates match", () => {
    const templates = [
      { file: "old", tool: {} },
      { file: "again", tool: {} },
      { file: "broken", tool: null },
      { file: "undated", tool: {} },
    ];
    expect(
      newestTemplate(templates, {
        again: 200_000,
        old: 100_000,
        broken: 900_000,
      })?.file,
    ).toBe("again");
    expect(
      newestTemplate(templates, { again: 100_000, old: 100_000 })?.file,
    ).toBe("old");
    expect(newestTemplate(templates, {})).toBeNull();
  });

  it("reads add times from this checkout", () => {
    const added = readTemplateAdded();
    const pick = newestTemplate(
      [
        { file: "gap-click-ramp", tool: {} },
        { file: "practice-randomizer", tool: {} },
        { file: "missing", tool: {} },
      ],
      added,
    );
    expect(pick?.file).toBe("practice-randomizer");
    expect(added["practice-randomizer"]).toBeGreaterThan(
      added["chromatic-tuner"] ?? 0,
    );
  });
});
