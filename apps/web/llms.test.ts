import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COMMON_QUESTIONS,
  appStoreUrl,
  keyFacts,
  llmsFullTxt,
} from "./llms.ts";
import { homeJsonLd, llmsTxt, practiceJsonLd } from "./prerender.ts";
import { PRACTICE_PAGES } from "./src/library/practice-pages/seo.ts";
import { practiceDetail } from "./src/library/practice-pages/search-details.ts";

const SITE = "https://practicelabmusic.com";
type Node = Record<string, unknown>;
const graph = (data: object) => (data as { "@graph": Node[] })["@graph"];

describe("appStoreUrl", () => {
  const withFile = (json: unknown) => {
    const dir = mkdtempSync(join(tmpdir(), "llms-"));
    const file = join(dir, "app-versions.json");
    writeFileSync(file, JSON.stringify(json));
    try {
      return appStoreUrl(file);
    } finally {
      rmSync(dir, { recursive: true });
    }
  };

  it("reads the App Store listing from app-versions.json", () => {
    expect(withFile({ ios: { url: "https://apps.apple.com/app/id1" } })).toBe(
      "https://apps.apple.com/app/id1",
    );
  });

  it("ignores a missing, unreadable or non-App Store address", () => {
    expect(withFile({ ios: { minimum: "1.0" } })).toBeUndefined();
    expect(withFile({ ios: { url: "https://evil.example/" } })).toBeUndefined();
    expect(appStoreUrl("/no/such/file.json")).toBeUndefined();
  });
});

describe("keyFacts", () => {
  it("names the iPhone app only when its listing is known", () => {
    expect(keyFacts(25, null).join(" ")).not.toContain("App Store");
    expect(keyFacts(25, "https://apps.apple.com/app/id1").join(" ")).toContain(
      "on the App Store: https://apps.apple.com/app/id1",
    );
  });

  it("says the tools are free with no sign-up and gives the tool count", () => {
    const text = keyFacts(25, null).join(" ");
    expect(text).toContain("25 built-in practice tools");
    expect(text).toContain("no account and no sign-up");
  });
});

describe("llms.txt question map", () => {
  it("points every question at a real practice page", () => {
    const slugs = PRACTICE_PAGES.map((page) => page.slug);
    for (const { slug } of COMMON_QUESTIONS) expect(slugs).toContain(slug);
  });

  it("adds key facts, the question map and llms-full.txt to llms.txt", () => {
    const text = llmsTxt(SITE, {
      practice: PRACTICE_PAGES,
      guides: [],
      community: [],
    });
    expect(text).toMatch(/^# Practice Lab Music\n\n> /);
    expect(text).toContain(
      "Key facts:\n\n- Practice Lab Music (practicelabmusic.com) is a free",
    );
    expect(text.indexOf("Key facts:")).toBeLessThan(text.indexOf("\n## "));
    expect(text).toContain(
      `- [A free online metronome (any time signature, tap tempo, no sign-up)](${SITE}/practice/online-metronome): `,
    );
    expect(text).toContain(`(${SITE}/llms-full.txt)`);
  });

  it("drops a question whose page is hidden", () => {
    const text = llmsTxt(SITE, {
      practice: PRACTICE_PAGES.filter((p) => p.slug !== "online-metronome"),
      guides: [],
      community: [],
    });
    expect(text).not.toContain("A free online metronome");
  });
});

describe("llmsFullTxt", () => {
  const text = llmsFullTxt(SITE, {
    practice: PRACTICE_PAGES,
    guides: [{ path: "/guides/build-a-tool", title: "Build a tool" }],
  });

  it("gives every practice page its address and full description", () => {
    for (const page of PRACTICE_PAGES) {
      expect(text).toContain(
        `### ${page.title}\n\n${SITE}/practice/${page.slug}`,
      );
      expect(text).toContain(practiceDetail(page.file).replace(/\s+/g, " ").trim());
    }
  });

  it("includes the public FAQ and the guides", () => {
    expect(text).toContain("### Is Practice Lab Music free?");
    expect(text).toContain(`- [Build a tool](${SITE}/guides/build-a-tool)`);
  });
});

describe("structured data ties pages to the site", () => {
  it("says which site publishes each practice page's tool", () => {
    const [page, app] = graph(practiceJsonLd(PRACTICE_PAGES[0]!, SITE)) as [
      Node,
      Node,
    ];
    expect(page.isPartOf).toEqual({ "@id": `${SITE}/#website` });
    expect(app.publisher).toMatchObject({
      "@type": "Organization",
      "@id": `${SITE}/#organization`,
      name: "Practice Lab Music",
    });
  });

  it("links the organization to the App Store only once the listing is set", () => {
    const org = graph(homeJsonLd(SITE)).find(
      (node) => node["@type"] === "Organization",
    )!;
    if (appStoreUrl()) expect(org.sameAs).toEqual([appStoreUrl()]);
    else expect(org).not.toHaveProperty("sameAs");
  });
});
