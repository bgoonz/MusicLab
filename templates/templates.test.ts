import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES, lintToolHtml, parseToolFile } from "../packages/protocol/src/index";

const files = readdirSync(import.meta.dirname).filter((file) => file.endsWith(".html"));
const templates = files.map((file) => ({ file, source: readFileSync(join(import.meta.dirname, file), "utf8") }));

describe("templates", () => {
  it("exist", () => {
    expect(files.length).toBeGreaterThanOrEqual(11);
  });

  it("have unique ids that match their file names", () => {
    const ids = templates.map(({ file, source }) => {
      const id = parseToolFile(source).manifest.id;
      expect(`${id}.html`).toBe(file);
      return id;
    });
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cover every category", () => {
    const used = new Set(templates.map(({ source }) => parseToolFile(source).manifest.category));
    expect([...CATEGORIES].filter((category) => !used.has(category))).toEqual([]);
  });

  for (const { file, source } of templates) {
    it(`${file} is a valid tool that follows the sandbox rules`, () => {
      const tool = parseToolFile(source);
      expect(tool.manifest.description.length).toBeGreaterThan(20);
      expect(tool.manifest.instructions?.length ?? 0).toBeGreaterThan(20);
      // Templates are what the AI learns from, so they must pass the same checks as its output.
      expect(lintToolHtml(tool.html), file).toEqual([]);
    });

    it(`${file} works in routines: presettable settings, results, and review when it reports misses`, () => {
      const tool = parseToolFile(source);
      expect(tool.manifest.settings?.length ?? 0, file).toBeGreaterThan(0);
      expect(tool.html, file).toContain("lab.settings.preset");
      expect(tool.html, file).toContain("lab.result(");
      // Reports the items it missed (missed: [...]) in lab.result, so it should be able to bring them back.
      if (/lab\.result\(\{[\s\S]{0,800}?missed: \[/.test(tool.html)) expect(tool.manifest.review, `${file} reports missed items, so it should bring them back`).toBe(true);
      if (tool.manifest.review) expect(tool.html, file).toContain("lab.review");
    });
  }
});
