import { describe, expect, it } from "vitest";
import { TEMPLATES, loadTemplate, loadTemplateSources, loadedTemplate } from "./templates";

describe("templates: manifests up front, HTML on demand", () => {
  it("lists every template from its manifest alone, the same manifest the full file gives", async () => {
    expect(TEMPLATES.length).toBeGreaterThan(20);
    for (const template of TEMPLATES) {
      expect(template.tool, template.file).not.toBeNull();
      expect(template.tool).not.toHaveProperty("html");
      const tool = await loadTemplate(template.file);
      expect(tool?.manifest, template.file).toEqual(template.tool!.manifest);
      expect(tool?.html.length, template.file).toBeGreaterThan(0);
    }
  });

  it("keeps a loaded template for pages that draw straight away, and answers null for unknown names", async () => {
    expect(loadedTemplate("no-such-template")).toBeUndefined();
    expect(await loadTemplate("no-such-template")).toBeNull();
    const file = TEMPLATES[0]!.file;
    const tool = await loadTemplate(file);
    expect(loadedTemplate(file)).toBe(tool);
    expect(await loadTemplate(file)).toBe(tool);
  });

  it("gives every template's file to the in-browser builder", async () => {
    const sources = await loadTemplateSources();
    expect(sources.map((s) => s.file)).toEqual(TEMPLATES.map((t) => t.file));
    for (const { source } of sources) expect(source).toContain('type="application/lab-manifest"');
  });
});
