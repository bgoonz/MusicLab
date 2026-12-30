import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { appOnlyCodeIn } from "./website-bundle.mjs";

describe("the website's build carries no app-only code", () => {
  const build = (files: Record<string, string>) => {
    const dir = mkdtempSync(join(tmpdir(), "website-bundle-"));
    mkdirSync(join(dir, "assets"));
    for (const [name, text] of Object.entries(files))
      writeFileSync(join(dir, name), text);
    return dir;
  };

  it("finds the haptics plugin wherever a chunk registers it", () => {
    const dir = build({
      "assets/index-AAA.js": `const a=1;`,
      "assets/shell-BBB.js": `const H=r("Haptics",{web:()=>import("./web-CCC.js")});`,
    });
    expect(appOnlyCodeIn(dir)).toEqual([
      { file: join(dir, "assets/shell-BBB.js"), plugin: "Haptics" },
    ]);
  });

  it("finds the home-screen shortcuts plugin too", () => {
    const dir = build({
      "assets/shell-BBB.js": `const S=r('HomeShortcuts');`,
    });
    expect(appOnlyCodeIn(dir)).toEqual([
      { file: join(dir, "assets/shell-BBB.js"), plugin: "HomeShortcuts" },
    ]);
  });

  it("passes a build without it, words in text included", () => {
    const dir = build({
      "assets/index-AAA.js": `const note="Taps you can feel: haptics in the app";`,
      "index.html": `<script src="/assets/index-AAA.js"></script>`,
    });
    expect(appOnlyCodeIn(dir)).toEqual([]);
  });
});
