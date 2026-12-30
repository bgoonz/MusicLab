import { TEMPLATE_DETAILS } from "./template-details";
import { ENABLE_TAB_RIFF_TRAINER } from "../../../../../templates/feature-flags";
import { practiceFile, practiceSlug } from "../practice-pages/practice-routes";
import { pageBySlug } from "../practice-pages/seo";
import { describe, expect, it } from "vitest";
import {
  TEMPLATE_IDS,
  TEMPLATES,
  loadTemplate,
  loadTemplateSources,
  loadedTemplate,
  templateSource,
  RETIRED_TEMPLATES,
  currentTemplate,
  retiredInto,
} from "./templates";

describe("templates: manifests up front, HTML on demand", () => {
  it("lists every template from its manifest alone: the full file's, without its instructions and settings", async () => {
    expect(TEMPLATES.length).toBeGreaterThan(20);
    for (const template of TEMPLATES) {
      expect(template.tool, template.file).not.toBeNull();
      expect(template.tool).not.toHaveProperty("html");
      const tool = await loadTemplate(template.file);
      const { instructions, settings, ...card } = tool!.manifest;
      expect(template.tool!.manifest, template.file).toEqual(card);
      expect(TEMPLATE_DETAILS.get(template.file), template.file).toEqual({
        ...card,
        ...(instructions === undefined ? {} : { instructions }),
        ...(settings === undefined ? {} : { settings }),
      });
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

  it("knows a template's own file only while the tool is that template, unchanged", async () => {
    const tool = (await loadTemplate("standard-metronome"))!;
    expect(templateSource(tool)).toContain("application/lab-manifest");
    // A copy, a remix or an edit: the whole SDK (sandboxAddress).
    expect(templateSource({ ...tool })).toBeUndefined();
    expect(
      templateSource({ ...tool, html: `${tool.html}<!-- mine -->` }),
    ).toBeUndefined();
  });

  it.skipIf(ENABLE_TAB_RIFF_TRAINER)(
    "keeps the unfinished tab riff trainer out of practice pages, direct loads and builder examples",
    async () => {
      expect(TEMPLATES.some(({ file }) => file === "tab-riff-trainer")).toBe(
        false,
      );
      expect(practiceFile("guitar-tab-riff-trainer")).toBeUndefined();
      expect(practiceSlug("tab-riff-trainer")).toBeUndefined();
      expect(pageBySlug("guitar-tab-riff-trainer")).toBeUndefined();
      expect(await loadTemplate("tab-riff-trainer")).toBeNull();
      expect(
        (await loadTemplateSources()).some(
          ({ file }) => file === "tab-riff-trainer",
        ),
      ).toBe(false);
    },
  );

  it("gives every template's file to the in-browser builder", async () => {
    const sources = await loadTemplateSources();
    expect(sources.map((s) => s.file)).toEqual(TEMPLATES.map((t) => t.file));
    for (const { source } of sources)
      expect(source).toContain('type="application/lab-manifest"');
  });
});

describe("templates removed on 10 December 2026", () => {
  const removed = [
    "metric-modulation-metronome",
    "echo-phrase",
    "functional-ear",
    "note-ear",
    "practice-timer",
    "vibrato-range-coach",
    "sight-reading-placement",
    "accidental-helper",
    "keyboard-note-finder",
    "roman-numeral-decoder",
  ];

  it("are out of the catalog but still known ids, so saved copies keep their card", () => {
    const files = TEMPLATES.map((template) => template.file);
    for (const file of removed) {
      expect(TEMPLATE_IDS.has(file), file).toBe(true);
      expect(files, file).not.toContain(file);
    }
  });
});

describe("saved progress of retired templates (lab.carried)", () => {
  it("a merged template reads what the templates retired into it saved", () => {
    expect(retiredInto("note-reader")).toEqual(
      expect.arrayContaining(["interval-reader", "chord-reader"]),
    );
    // The quiz's routines open Key Signatures (12 December 2026); its saved cards aren't Key Signatures'.
    expect(retiredInto("key-signature-reader")).toEqual([
      "key-signature-writer",
      "spaced-repetition-quiz",
    ]);
  });

  it("a template nothing was retired into reads nothing else", () => {
    expect(retiredInto("standard-metronome")).toEqual([]);
    expect(retiredInto("not-a-template")).toEqual([]);
  });

  it("every retired template leads to one that is still in the catalog", () => {
    const files = new Set(TEMPLATES.map((template) => template.file));
    for (const from of Object.keys(RETIRED_TEMPLATES)) {
      expect(files.has(currentTemplate(from)), from).toBe(true);
      expect(retiredInto(currentTemplate(from)), from).toContain(from);
    }
  });
});
