import { describe, expect, it } from "vitest";
import { namesOf, nameWordsOf, specsFor } from "./e2e-changed.mjs";

const specs = new Map([
  [
    "tests/e2e/my-files.spec.ts",
    'import { open } from "./helpers";\ntest("saves", () => {});',
  ],
  ["tests/e2e/settings.spec.ts", 'test("x", () => page.goto("/settings"));'],
  [
    "tests/e2e/merge-chromatic-tuner.spec.ts",
    'await open(page, "chromatic-tuner");',
  ],
  [
    "tests/e2e/looper.spec.ts",
    'import { CHROMIUM_MUTE } from "../mute";\nconst KeepScore = 1;',
  ],
]);

describe("e2e:changed maps a change to the specs it can reach", () => {
  it("names a file as written, in kebab-case and by its feature prefix", () => {
    expect(namesOf("apps/web/src/files/MyFilesPage.tsx")).toEqual(
      expect.arrayContaining(["MyFilesPage", "my-files-page", "my-files"]),
    );
    expect(namesOf("templates/chromatic-tuner.html")).toContain(
      "chromatic-tuner",
    );
    expect(namesOf("apps/web/src/ui/index.ts")).toEqual([]);
    expect(nameWordsOf("apps/web/src/app/SettingsPage.tsx")).toContain(
      "settings",
    );
  });

  it("runs a changed spec, a helper's importers and the specs that name a file", () => {
    const r = specsFor(
      [
        "tests/e2e/looper.spec.ts",
        "templates/chromatic-tuner.html",
        "apps/web/src/files/MyFilesPage.tsx",
        "apps/web/src/app/SettingsPage.tsx",
      ],
      specs,
    );
    expect(r.specs).toEqual([
      "tests/e2e/looper.spec.ts",
      "tests/e2e/merge-chromatic-tuner.spec.ts",
      "tests/e2e/my-files.spec.ts",
      "tests/e2e/settings.spec.ts",
    ]);
    expect(r.broad).toEqual([]);
    expect(r.unmatched).toEqual([]);
  });

  it("flags broad changes and skips what no browser spec reaches", () => {
    const r = specsFor(
      [
        "packages/sdk/src/index.ts",
        "tests/e2e/helpers.ts",
        "docs/status.md",
        "apps/worker/src/app.ts",
        "apps/web/src/ui/Nothing.tsx",
      ],
      specs,
    );
    expect(r.broad).toEqual([
      "packages/sdk/src/index.ts",
      "tests/e2e/helpers.ts",
    ]);
    expect(r.specs).toEqual([]);
    expect(r.unmatched).toEqual(["apps/web/src/ui/Nothing.tsx"]);
  });

  it("finds the specs that import a changed test helper", () => {
    expect(specsFor(["tests/mute.ts"], specs).broad).toEqual(["tests/mute.ts"]);
    const r = specsFor(
      ["tests/e2e/friction-media.ts"],
      new Map([["tests/e2e/a.spec.ts", 'from "./friction-media"']]),
    );
    expect(r.specs).toEqual(["tests/e2e/a.spec.ts"]);
  });
});
