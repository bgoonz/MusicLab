import { describe, expect, it } from "vitest";
import {
  byFolder,
  filterDocs,
  outline,
  readingMinutes,
  renderMarkdown,
  resolveLink,
  slug,
  type DocEntry,
} from "./docs";

const doc = (path: string, title = path): DocEntry => ({
  path,
  title,
  kind: "markdown",
  bytes: 1,
});
const known = new Set([
  "docs/README.md",
  "docs/rules.md",
  "docs/features/credits.md",
  "docs/features/README.md",
  "docs/a b/c.md",
]);
const has = (p: string) => known.has(p);

describe("admin docs", () => {
  it("draws Markdown with tables and heading ids, and shows raw HTML as text", () => {
    const html = renderMarkdown(
      "# Session handoff\n\n## Open tasks (7 Dec)\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n<script>alert(1)</script>\n\nInline <b>bold</b> stays text.",
    );
    expect(html).toContain('<h1 id="session-handoff">Session handoff</h1>');
    expect(html).toContain('<h2 id="open-tasks-7-dec">');
    expect(html).toContain("<table>");
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<b>");
  });

  it("lists a doc's sections with ids that match its headings, and a reading time", () => {
    const text = "# Title\n\n## Current state\n\nText.\n\n### Detail\n\n## `lab.memory` and [links](x.md)\n";
    const sections = outline(text);
    expect(sections.map((s) => s.text)).toEqual(["Current state", "lab.memory and links"]);
    const html = renderMarkdown(text);
    for (const section of sections) expect(html).toContain(`id="${section.id}"`);
    expect(readingMinutes("word ".repeat(460))).toBe(2);
    expect(readingMinutes("")).toBe(1);
  });

  it("makes GitHub-style heading ids", () => {
    expect(
      slug(
        "Free AI cost and the two OpenRouter keys (decided 2 December 2026)",
      ),
    ).toBe("free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026");
    expect(slug("What's live · now")).toBe("whats-live--now");
  });

  it("resolves links between docs, to sections, outside docs, and to the web", () => {
    expect(resolveLink("docs/README.md", "rules.md", has)).toEqual({
      kind: "doc",
      path: "docs/rules.md",
      hash: "",
    });
    expect(
      resolveLink("docs/features/credits.md", "../rules.md#in-flight", has),
    ).toEqual({ kind: "doc", path: "docs/rules.md", hash: "in-flight" });
    expect(resolveLink("docs/README.md", "features/", has)).toEqual({
      kind: "doc",
      path: "docs/features/README.md",
      hash: "",
    });
    expect(resolveLink("docs/README.md", "a%20b/c.md", has)).toEqual({
      kind: "doc",
      path: "docs/a b/c.md",
      hash: "",
    });
    expect(resolveLink("docs/README.md", "/docs/rules.md", has)).toEqual({
      kind: "doc",
      path: "docs/rules.md",
      hash: "",
    });
    expect(resolveLink("docs/README.md", "#open-tasks", has)).toEqual({
      kind: "anchor",
      hash: "open-tasks",
    });
    expect(
      resolveLink("docs/README.md", "../apps/worker/src/app.ts", has),
    ).toEqual({ kind: "outside", path: "apps/worker/src/app.ts" });
    expect(
      resolveLink("docs/README.md", "https://example.com/x.md", has),
    ).toEqual({ kind: "external", href: "https://example.com/x.md" });
    expect(
      resolveLink("docs/README.md", "mailto:a@example.com", has).kind,
    ).toBe("external");
  });

  it("groups by folder (docs first, README first) and filters on every word", () => {
    const list = [
      doc("docs/features/credits.md", "Credits"),
      doc("docs/rules.md", "Working rules"),
      doc("docs/README.md", "Docs index"),
      doc("docs/features/README.md", "Features"),
    ];
    expect(
      byFolder(list).map((f) => [f.folder, f.docs.map((d) => d.title)]),
    ).toEqual([
      ["docs", ["Docs index", "Working rules"]],
      ["docs/features", ["Features", "Credits"]],
    ]);
    expect(filterDocs(list, "features cred").map((d) => d.title)).toEqual([
      "Credits",
    ]);
    expect(filterDocs(list, "  ")).toHaveLength(4);
  });
});
