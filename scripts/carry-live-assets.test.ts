import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assetRefs, carryLiveAssets } from "./carry-live-assets.mjs";

describe("assetRefs", () => {
  it("finds hashed files in HTML, Vite's preload lists, chunk imports and CSS", () => {
    const html = `<script type="module" crossorigin src="/assets/index-AAA.js"></script><link rel="stylesheet" href="/assets/index-BBB.css">`;
    const chunk = `const d=["assets/WorkshopPage-CCC.js","assets/WorkshopPage-DDD.css"];import{a}from"./ToolFrame-EEE.js";import("./x-FFF.js")`;
    const css = `@font-face{src:url(/assets/inter-GGG.woff2) format("woff2")}`;
    expect([...assetRefs(html)]).toEqual(["index-AAA.js", "index-BBB.css"]);
    expect([...assetRefs(chunk)].sort()).toEqual([
      "ToolFrame-EEE.js",
      "WorkshopPage-CCC.js",
      "WorkshopPage-DDD.css",
      "x-FFF.js",
    ]);
    expect([...assetRefs(css)]).toEqual(["inter-GGG.woff2"]);
  });

  it("ignores paths that only end in assets/", () => {
    expect([...assetRefs(`"/my-assets/a.js" "/static/assets2/b.js"`)]).toEqual(
      [],
    );
  });
});

describe("carryLiveAssets", () => {
  const live: Record<string, string> = {
    "/": `<script type="module" src="/assets/index-OLD.js"></script>`,
    "/app.html": `<script type="module" src="/assets/index-OLD.js"></script>`,
    "/assets/index-OLD.js": `const d=["assets/Page-OLD.js","assets/Page-OLD.css"];import"./shared-SAME.js"`,
    "/assets/Page-OLD.js": `import"./deep-OLD.js"`,
    "/assets/Page-OLD.css": `.a{}`,
    "/assets/deep-OLD.js": `export {}`,
    "/assets/shared-SAME.js": `export const live = 1`,
  };
  const fakeFetch = (async (url: string) => {
    const path = new URL(url).pathname;
    const body = live[path];
    return body === undefined
      ? new Response("no", { status: 404 })
      : new Response(body);
  }) as typeof fetch;

  it("copies the live deploy's files that the new build lacks, and leaves the new build's own alone", async () => {
    const dir = mkdtempSync(join(tmpdir(), "carry-"));
    writeFileSync(join(dir, "index-NEW.js"), "new");
    writeFileSync(join(dir, "shared-SAME.js"), "export const built = 1");
    const report = await carryLiveAssets({
      site: "https://example.test/",
      assetsDir: dir,
      fetchImpl: fakeFetch,
    });
    expect(readdirSync(dir).sort()).toEqual([
      "Page-OLD.css",
      "Page-OLD.js",
      "deep-OLD.js",
      "index-NEW.js",
      "index-OLD.js",
      "shared-SAME.js",
    ]);
    expect(readFileSync(join(dir, "shared-SAME.js"), "utf8")).toBe(
      "export const built = 1",
    );
    expect(report).toContain("Kept 4 files");
  });

  it("fails when the live site can't be read, so deploy.mjs can report it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "carry-"));
    const down = (async () =>
      new Response("down", { status: 503 })) as unknown as typeof fetch;
    await expect(
      carryLiveAssets({
        site: "https://example.test",
        assetsDir: dir,
        fetchImpl: down,
      }),
    ).rejects.toThrow(/couldn't read any page/);
  });
});
