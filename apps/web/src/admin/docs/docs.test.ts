import { describe, expect, it } from "vitest";
import {
  asOfLabel,
  contentsTree,
  filterDocs,
  findMentions,
  folderName,
  foldersAbove,
  githubUrl,
  mentionResolver,
  knownPaths,
  linkTargets,
  outline,
  readingMinutes,
  readingOrder,
  relatedDocs,
  renderMarkdown,
  repoPaths,
  resolveLink,
  safeHref,
  sanitizeHtml,
  slug,
  type DocEntry,
} from "./docs";

describe("how old the docs are", () => {
  it("says the date they come from, and nothing without one", () => {
    expect(asOfLabel("2026-12-21T12:00:00+00:00")).toMatch(
      /^Docs as of .*2026/,
    );
    expect(asOfLabel("")).toBeNull();
    expect(asOfLabel("not a date")).toBeNull();
  });
});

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
  it("draws Markdown with tables and heading ids, and the safe part of any HTML", () => {
    const html = renderMarkdown(
      "# Session handoff\n\n## Open tasks (7 Dec)\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n<script>alert(1)</script>\n\n" +
        "Inline <b>bold</b>, <kbd>Cmd</kbd>, x<sup>2</sup><br>next.\n\n<!-- editors only -->\n\n" +
        '<a id="a1"></a>\n\n<details open>\n<summary>More</summary>\n\nHidden **text**.\n\n</details>\n\nFill in <lesson title>.',
    );
    expect(html).toContain('<h1 id="session-handoff">Session handoff</h1>');
    expect(html).toContain('<h2 id="open-tasks-7-dec">');
    expect(html).toContain("<table>");
    expect(html).not.toMatch(/script|alert|editors only|&lt;!--/);
    expect(html).toContain("<b>bold</b>");
    expect(html).toContain("<kbd>Cmd</kbd>");
    expect(html).toContain("x<sup>2</sup><br>next");
    expect(html).toContain('<a id="a1"></a>');
    expect(html).toContain("<details open>\n<summary>More</summary>");
    expect(html).toContain("<strong>text</strong>");
    // Not HTML at all: prose, shown as a placeholder.
    expect(html).toContain(
      '<code class="placeholder">&lt;lesson title&gt;</code>',
    );
  });

  it("strips anything that could run: scripts, frames, styles, handlers and javascript: links", () => {
    const evil = [
      '<script>alert(1)</script><SCRIPT src="//x.js"></SCRIPT>',
      '<img src="x.png" onerror="alert(1)"><img src="https://tracker.example/p.gif">',
      '<iframe src="https://evil.example"></iframe><object data="x"></object><embed src="x">',
      '<style>body{display:none}</style><span style="position:fixed" onclick="alert(1)">hi</span>',
      '<a href="javascript:alert(1)">a</a><a href="JaVaScRiPt:alert(1)">b</a>',
      '<a href="jav&#x61;script:alert(1)">c</a><a href=" &#106;avascript:alert(1)">d</a>',
      '<a href="java\tscript:alert(1)">e</a><a href="data:text/html,x">f</a><a href="vbscript:x">g</a>',
      '<svg onload="alert(1)"><circle/></svg><math><mi>x</mi></math><form action="x"><input name="a"></form>',
      '<details ontoggle="alert(1)" open><summary onmouseover="alert(1)">s</summary></details>',
      '<a href="https://ok.example" onfocus="alert(1)" target="_top">ok</a><base href="https://evil.example"><meta http-equiv="refresh">',
    ].join("\n");
    const clean = sanitizeHtml(evil);
    expect(clean).not.toMatch(
      /<(script|iframe|object|embed|style|svg|math|form|input|base|meta)\b/i,
    );
    expect(clean).not.toMatch(/\son\w+=/i);
    expect(clean).not.toMatch(
      /javascript|vbscript|data:|style=|target=|alert/i,
    );
    expect(clean).not.toMatch(/\ssrc=/);
    expect(clean).toContain('<img data-doc-src="x.png">');
    expect(clean).toContain('<a href="https://ok.example">ok</a>');
    expect(clean).toContain("<details open><summary>s</summary></details>");
    // Markdown links and pictures get the same check.
    const md = renderMarkdown(
      "[x](javascript:alert(1)) [y](JAVASCRIPT&#58;alert(1)) ![p](https://tracker.example/p.gif) [ok](rules.md)",
    );
    expect(md).not.toMatch(/javascript|<img/i);
    expect(md).toContain('<a href="rules.md">ok</a>');
    expect(safeHref("mailto:a@example.com")).toBe(true);
    expect(safeHref("../rules.md#x")).toBe(true);
    expect(safeHref("\u0000javascript:x")).toBe(false);
  });

  it("lists a doc's sections with ids that match its headings, and a reading time", () => {
    const text =
      "# Title\n\n## Current state\n\nText.\n\n### Detail\n\n## `lab.memory` and [links](x.md)\n";
    const sections = outline(text);
    expect(sections.map((s) => s.text)).toEqual([
      "Current state",
      "lab.memory and links",
    ]);
    const html = renderMarkdown(text);
    for (const section of sections)
      expect(html).toContain(`id="${section.id}"`);
    expect(readingMinutes("word ".repeat(460))).toBe(2);
    expect(readingMinutes("")).toBe(1);
  });

  it("tells repeated headings apart, in the page and in its list", () => {
    const text = "## Fix\n\n### Fix\n\n## Fix 1\n\n## Fix\n\n> ## Fix\n";
    expect(outline(text).map((s) => s.id)).toEqual(["fix", "fix-1-1", "fix-2"]);
    const ids = [...renderMarkdown(text).matchAll(/id="([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(ids).toEqual(["fix", "fix-1", "fix-1-1", "fix-2", "fix-3"]);
  });

  it("makes GitHub-style heading ids", () => {
    expect(
      slug(
        "Free AI cost and the two OpenRouter keys (decided 2 December 2026)",
      ),
    ).toBe("free-ai-cost-and-the-two-openrouter-keys-decided-2-december-2026");
    expect(slug("What's live · now")).toBe("whats-live--now");
  });

  it("resolves links between docs, to sections, outside docs, to the web, and broken ones", () => {
    expect(resolveLink("docs/README.md", "rules.md", has)).toEqual({
      kind: "doc",
      path: "docs/rules.md",
      hash: "",
    });
    expect(
      resolveLink("docs/features/credits.md", "../rules.md#in-flight", has),
    ).toEqual({
      kind: "doc",
      path: "docs/rules.md",
      hash: "in-flight",
    });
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
    ).toEqual({
      kind: "outside",
      path: "apps/worker/src/app.ts",
    });
    expect(
      resolveLink("docs/README.md", "https://example.com/x.md", has),
    ).toEqual({
      kind: "external",
      href: "https://example.com/x.md",
    });
    expect(
      resolveLink("docs/README.md", "mailto:a@example.com", has).kind,
    ).toBe("external");
    expect(resolveLink("docs/README.md", "gone.md#x", has)).toEqual({
      kind: "broken",
      path: "docs/gone.md",
      hash: "x",
    });
    expect(resolveLink("docs/README.md", "100%.md", has).kind).toBe("broken");
    // A folder without a README opens in the contents.
    const withFolders = knownPaths([
      doc("docs/README.md"),
      doc("docs/plans/a.md"),
      doc("docs/plans/old/b.md"),
    ]);
    expect(resolveLink("docs/README.md", "plans/", withFolders)).toEqual({
      kind: "folder",
      path: "docs/plans",
    });
    expect(resolveLink("docs/README.md", "plans/old", withFolders)).toEqual({
      kind: "folder",
      path: "docs/plans/old",
    });
    expect(resolveLink("docs/README.md", "nothing/", withFolders).kind).toBe(
      "broken",
    );
  });

  it("builds the contents: nested folders with readable names, README and numbers first, old folders last", () => {
    const list = [
      doc("docs/history/ideation/reports/r.md", "Report"),
      doc("docs/code-architecture/10-tests.md", "Tests"),
      doc("docs/features/credits.md", "Credits"),
      doc("docs/rules.md", "Working rules"),
      doc("docs/README.md", "Docs index"),
      doc("docs/code-architecture/02-map.md", "Map"),
      doc("docs/features/README.md", "Features"),
      doc("docs/proposals/ui-polish/a.md", "Polish"),
    ];
    const tree = contentsTree(list);
    expect(tree.docs.map((d) => d.title)).toEqual([
      "Docs index",
      "Working rules",
    ]);
    expect(tree.folders.map((f) => f.name)).toEqual([
      "Features",
      "Code architecture",
      "Proposals",
      "History",
    ]);
    expect(tree.folders[1]!.docs.map((d) => d.title)).toEqual(["Map", "Tests"]);
    expect(tree.folders[2]!.folders[0]!.name).toBe("UI polish");
    expect(tree.folders[3]!.count).toBe(1);
    expect(tree.count).toBe(8);
    expect(readingOrder(tree).map((d) => d.title)).toEqual([
      "Docs index",
      "Working rules",
      "Features",
      "Credits",
      "Map",
      "Tests",
      "Polish",
      "Report",
    ]);
    expect(folderName("docs/history/ideation/research_notes")).toBe(
      "Research notes",
    );
    expect(filterDocs(list, "features cred").map((d) => d.title)).toEqual([
      "Credits",
    ]);
    expect(filterDocs(list, "code architecture").map((d) => d.title)).toEqual([
      "Tests",
      "Map",
    ]);
    expect(filterDocs(list, "  ")).toHaveLength(8);
  });

  it("relates docs: links both ways, the same folder, and broken links", () => {
    const list: DocEntry[] = [
      {
        ...doc("docs/README.md", "Docs index"),
        links: ["rules.md", "features/"],
      },
      { ...doc("docs/rules.md", "Working rules"), links: ["README.md"] },
      { ...doc("docs/setup.md", "Setup"), links: ["./rules.md#deploying"] },
      doc("docs/features/README.md", "Features"),
    ];
    expect(
      linkTargets(
        "[a](rules.md) `[b](x.md)` [c](https://x.y) [d](#top)\n\n```\n[e](y.md)\n```\n[r]: gone.md",
      ),
    ).toEqual(["rules.md", "gone.md"]);
    const related = relatedDocs(
      list[1]!,
      "See [index](README.md) and [old](old.md).",
      list,
    );
    expect(related.linksHere.map((d) => d.title)).toEqual([
      "Docs index",
      "Setup",
    ]);
    expect(related.linkedFromHere.map((d) => d.title)).toEqual(["Docs index"]);
    expect(related.sameFolder.map((d) => d.title)).toEqual([
      "Docs index",
      "Setup",
    ]);
    expect(related.broken).toEqual(["docs/old.md"]);
  });
});

describe("files a doc names", () => {
  const docs = [
    doc("docs/README.md"),
    doc("docs/rules.md"),
    doc("docs/features/credits.md"),
    doc("docs/code-architecture/07-data-model.md"),
    doc("docs/plans/a.md"),
    doc("packages/sdk/REFERENCE.md"),
  ];
  const files = [
    ...docs.map((d) => d.path),
    "apps/worker/src/app.ts",
    "apps/web/src/admin/AdminHome.tsx",
    "apps/web/README.md",
    "README.md",
    "firestore.rules",
    "apps/worker/src/index.ts",
    "packages/sdk/src/index.ts",
  ];
  const mention = mentionResolver(docs, files);
  const blob = "https://github.com/bgoonz/MusicLab/blob/main/";

  it("opens docs here: relative to the doc, from the root, ../, with a section", () => {
    expect(mention("docs/features/credits.md", "../rules.md#deploying")).toEqual({
      kind: "doc",
      path: "docs/rules.md",
      hash: "deploying",
    });
    expect(mention("docs/README.md", "features/credits.md")).toEqual({
      kind: "doc",
      path: "docs/features/credits.md",
      hash: "",
    });
    expect(mention("docs/plans/a.md", "docs/features/credits.md#refunds")).toEqual({
      kind: "doc",
      path: "docs/features/credits.md",
      hash: "refunds",
    });
    expect(mention("docs/README.md", "packages/sdk/REFERENCE.md")?.kind).toBe("doc");
    // A file name only one file has.
    expect(mention("docs/README.md", "07-data-model.md")).toEqual({
      kind: "doc",
      path: "docs/code-architecture/07-data-model.md",
      hash: "",
    });
    // A folder with a README opens it.
    expect(mention("docs/README.md", "docs/features/")).toEqual({
      kind: "folder",
      path: "docs/features",
    });
  });

  it("opens code on GitHub, with a line when given", () => {
    expect(mention("docs/rules.md", "apps/worker/src/app.ts")).toEqual({
      kind: "repo",
      path: "apps/worker/src/app.ts",
      url: `${blob}apps/worker/src/app.ts`,
    });
    expect(mention("docs/rules.md", "apps/worker/src/app.ts:120")).toMatchObject({
      url: `${blob}apps/worker/src/app.ts#L120`,
    });
    expect(mention("docs/rules.md", "firestore.rules")).toMatchObject({
      kind: "repo",
      path: "firestore.rules",
    });
    expect(mention("docs/rules.md", "AdminHome.tsx")).toMatchObject({
      path: "apps/web/src/admin/AdminHome.tsx",
    });
    expect(mention("docs/rules.md", "apps/worker/src/")).toEqual({
      kind: "repo",
      path: "apps/worker/src",
      url: "https://github.com/bgoonz/MusicLab/tree/main/apps/worker/src",
    });
  });

  it("leaves missing files, shared names, commands and routes as text", () => {
    for (const text of [
      "apps/old/gone.ts",
      "../gone.md",
      "README.md#x/y",
      "npm run build",
      "/settings",
      "practicelabmusic.com",
      "1.2.3",
      "*.md",
    ])
      expect(mention("docs/rules.md", text), text).toBeNull();
    // A name several files share: only relative to the doc, or at the root.
    expect(mention("docs/rules.md", "README.md")?.kind).toBe("doc");
    expect(mention("docs/plans/a.md", "README.md")).toMatchObject({
      kind: "repo",
      path: "README.md",
    });
    expect(mention("docs/rules.md", "index.ts")).toBeNull();
  });

  it("finds file-like words in plain text, not mid-URL or in an address", () => {
    expect(
      findMentions(
        "See firestore.rules, apps/worker/src/app.ts. Mail a@b.com or https://x.com/a.md e.g. v1.2",
      ).map((m) => m.text),
    ).toEqual(["firestore.rules", "apps/worker/src/app.ts", "e.g"]);
  });

  it("resolves Markdown links outside docs/ to GitHub when the file exists", () => {
    const known = knownPaths(docs);
    const repo = repoPaths(files);
    expect(resolveLink("docs/README.md", "../apps/worker/src/app.ts", known, repo)).toEqual({
      kind: "repo",
      path: "apps/worker/src/app.ts",
      url: `${blob}apps/worker/src/app.ts`,
    });
    expect(resolveLink("docs/README.md", "../apps/gone.ts", known, repo)).toEqual({
      kind: "outside",
      path: "apps/gone.ts",
    });
    // From a top-level file, relative links resolve from the root.
    expect(resolveLink("README.md", "docs/rules.md", known, repo).kind).toBe("doc");
    expect(githubUrl("a b/c.ts", false, "3-5")).toBe(`${blob}a%20b/c.ts#L3-L5`);
  });

  it("lists repository Markdown in its own folder of the contents", () => {
    const tree = contentsTree(docs);
    expect(tree.folders.map((f) => f.folder)).toContain("repository");
    expect(
      tree.folders.find((f) => f.folder === "repository")!.docs.map((d) => d.path),
    ).toEqual(["packages/sdk/REFERENCE.md"]);
    expect(foldersAbove("packages/sdk/REFERENCE.md")).toEqual(["docs", "repository"]);
  });
});
