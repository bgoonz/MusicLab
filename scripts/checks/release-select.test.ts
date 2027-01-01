import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { recordResult } from "../checks.mjs";
import {
  findBaseline,
  frameOf,
  importGraph,
  LIMITS,
  planBrowser,
  routePages,
  specsVisiting,
} from "./release-select.mjs";

// A small app: main → App (router) → Sidebar (frame) → icons; LibraryPage at "/" (static), FilesPage at
// "/files" and "/templates" (lazy); both pages use ToolCard.
const sources = new Map([
  ["apps/web/src/main.tsx", 'import { App } from "./app/App";'],
  [
    "apps/web/src/app/App.tsx",
    [
      'import { Sidebar } from "./Sidebar";',
      'import { LibraryPage } from "../library/LibraryPage";',
      'const FilesPage = lazyRoute(() => import("../files/FilesPage"), (m) => m.FilesPage);',
      "export const App = () => <><Sidebar /><Routes>",
      '<Route path="/" element={<LibraryPage />} />',
      '<Route\n  path="/files"\n  element={<FilesPage />}\n/>',
      '<Route path="/templates" element={<FilesPage />} />',
      "</Routes></>;",
    ].join("\n"),
  ],
  ["apps/web/src/app/Sidebar.tsx", 'import { icon } from "./icons";'],
  ["apps/web/src/app/icons.tsx", "export const icon = 1;"],
  ["apps/web/src/app/types.ts", "export type X = 1;"],
  [
    "apps/web/src/library/LibraryPage.tsx",
    'import { Card } from "./ToolCard";',
  ],
  [
    "apps/web/src/library/ToolCard.tsx",
    'import styles from "./ToolCard.module.css";\nexport const Card = 1;',
  ],
  ["apps/web/src/library/ToolCard.module.css", ".card {}"],
  [
    "apps/web/src/files/FilesPage.tsx",
    'import { Card } from "../library/ToolCard";\nimport type { X } from "../app/types";',
  ],
  ["apps/web/src/files/Orphan.tsx", "export const orphan = 1;"],
]);

const specs = new Map([
  ["tests/e2e/home.spec.ts", 'await page.goto("/");'],
  ["tests/e2e/my-stuff.spec.ts", 'await page.goto("/files?view=grid");'],
  [
    "tests/e2e/every-template.spec.ts",
    'const ids = readdirSync(join(root, "templates"));\nawait page.goto(`/templates/${id}`);',
  ],
  ["tests/e2e/metronome.spec.ts", 'await open(page, "standard-metronome");'],
  ["tests/e2e/languages.spec.ts", 'test.use({ locale: "es-ES" });'],
  ["tests/e2e/about.spec.ts", 'await page.goto("/about");'],
]);

const NOW = new Date("2026-12-20T12:00:00Z");
const baseline = {
  commit: "a".repeat(40),
  at: "2026-12-20T10:00:00Z",
  key: "tools",
  commits: 5,
  affected: 0,
};
const plan = (
  changed: string[],
  over: Partial<Parameters<typeof planBrowser>[0]> = {},
) =>
  planBrowser({
    changed,
    specs,
    sources,
    baseline,
    key: "tools",
    now: NOW,
    ...over,
  });

describe("the router, the frame and addresses", () => {
  it("finds each route's page file and leaves out what the router uses elsewhere", () => {
    const pages = routePages(sources);
    expect(Object.fromEntries(pages)).toEqual({
      "apps/web/src/library/LibraryPage.tsx": ["/"],
      "apps/web/src/files/FilesPage.tsx": ["/files", "/templates"],
    });
    const frame = frameOf(importGraph(sources), pages);
    expect([...frame].sort()).toEqual([
      "apps/web/src/app/App.tsx",
      "apps/web/src/app/Sidebar.tsx",
      "apps/web/src/app/icons.tsx",
      "apps/web/src/main.tsx",
    ]);
  });

  it("matches an address exactly, with parameters, a query or a hash", () => {
    const s = new Map([
      ["a", 'goto("/templates/abc")'],
      ["b", "goto(`/t/${id}`)"],
      ["c", "goto('/templates#top')"],
    ]);
    expect(specsVisiting(["/templates"], s)).toEqual(["c"]);
    expect(specsVisiting(["/t/:id"], s)).toEqual(["b"]);
    expect(specsVisiting(["/templates/:file"], s)).toEqual(["a"]);
  });
});

describe("planBrowser picks the affected specs", () => {
  it("follows a shared component to the pages that use it and the specs that open them", () => {
    const p = plan(["apps/web/src/library/ToolCard.module.css"]);
    expect(p.mode).toBe("affected");
    expect(p.specs).toEqual([
      "tests/e2e/home.spec.ts",
      "tests/e2e/my-stuff.spec.ts",
    ]);
  });

  it("runs a changed spec, and a template's own spec plus the specs that open every template", () => {
    const p = plan([
      "tests/e2e/about.spec.ts",
      "templates/standard-metronome.html",
    ]);
    expect(p.mode).toBe("affected");
    expect(p.specs).toEqual([
      "tests/e2e/about.spec.ts",
      "tests/e2e/every-template.spec.ts",
      "tests/e2e/metronome.spec.ts",
    ]);
  });

  it("runs only the other-language specs for a translation", () => {
    expect(plan(["apps/web/src/i18n/locales/de.ts"]).specs).toEqual([
      "tests/e2e/languages.spec.ts",
    ]);
    const none = new Map([...specs].filter(([s]) => !s.includes("languages")));
    expect(
      plan(["apps/web/src/i18n/locales/de.ts"], { specs: none }).mode,
    ).toBe("full");
  });

  it("runs nothing for notes, unit tests, scripts and the Worker", () => {
    const p = plan([
      "docs/rules.md",
      "HANDOFF.md",
      "scripts/plans.mjs",
      "apps/web/src/app/TabBar.test.ts",
      "apps/worker/src/app.ts",
      "vitest.config.ts",
    ]);
    expect(p).toMatchObject({ mode: "affected", specs: [], reasons: [] });
  });
});

describe("planBrowser falls back to the full suite", () => {
  const full = (changed: string[], over = {}) => {
    const p = plan(changed, over);
    expect(p.mode).toBe("full");
    return p.reasons.join("\n");
  };

  it("for shared foundations", () => {
    for (const file of [
      "packages/sdk/src/index.ts",
      "packages/protocol/src/guide.ts",
      "apps/sandbox/src/run.ts",
      "apps/web/src/main.tsx",
      "apps/web/src/global.css",
      "apps/web/src/app/App.tsx",
      "apps/web/src/ui/Button.tsx",
      "apps/web/src/i18n/index.ts",
      "apps/web/vite.config.ts",
      "playwright.config.ts",
      "tests/e2e/helpers.ts",
      "tests/mute.ts",
      "package.json",
      "pnpm-lock.yaml",
      "scripts/checks/browser/e2e-run.mjs",
      "scripts/checks/browser/e2e-workers.mjs",
      "scripts/checks/browser/e2e-v8-guard.mjs",
      "scripts/checks/browser/e2e-rerun.mjs",
      "scripts/build-prod.mjs",
      "scripts/checks/release-select.mjs",
    ])
      expect(full([file])).toContain(file);
  });

  it("for code every page loads at startup", () => {
    expect(full(["apps/web/src/app/icons.tsx"])).toContain("every page loads");
  });

  it("for a changed file no spec reaches", () => {
    expect(full(["apps/web/src/files/Orphan.tsx"])).toContain(
      "no spec reaches",
    );
    expect(full(["apps/web/src/app/types.ts"])).toContain("no spec reaches");
  });

  it("without a recent full pass, after a few affected releases, or with other test tools", () => {
    expect(full([], { baseline: null })).toContain("no passing browser-full");
    const code = ["apps/web/src/library/LibraryPage.tsx"];
    const old = { ...baseline, at: "2026-12-19T11:00:00Z" };
    expect(full(code, { baseline: old })).toContain("hours old");
    const far = { ...baseline, commits: LIMITS.commits + 1 };
    expect(full(code, { baseline: far })).toContain("commits back");
    const many = { ...baseline, affected: LIMITS.affected };
    expect(full(code, { baseline: many })).toContain("affected releases");
    expect(full([], { key: "new tools" })).toContain("test tools");
    expect(full([], { full: true })).toContain("--full");
  });

  it("but a stale full pass alone doesn't send notes to the full suite", () => {
    const stale = {
      ...baseline,
      at: "2026-12-18T00:00:00Z",
      commits: LIMITS.commits + 1,
      affected: LIMITS.affected,
    };
    const p = plan(["HANDOFF.md", "docs/rules.md"], { baseline: stale });
    expect(p.mode).toBe("affected");
    expect(p.specs).toEqual([]);
    expect(
      full(["HANDOFF.md"], { baseline: stale, key: "new tools" }),
    ).toContain("test tools");
  });

  it("but not when the last full pass is just inside the limits", () => {
    const edge = {
      ...baseline,
      at: "2026-12-19T12:00:00Z",
      commits: LIMITS.commits,
      affected: LIMITS.affected - 1,
    };
    expect(plan([], { baseline: edge }).mode).toBe("affected");
  });
});

describe("planBrowser follows package code through the import graph", () => {
  // The sandbox runs every tool; the app's builder page uses the generator, which reads the SDK reference.
  const withPackages = new Map([
    ...sources,
    [
      "packages/sdk/package.json",
      JSON.stringify({
        name: "@practice-lab/sdk",
        exports: { ".": "./src/index.ts", "./sheet": "./src/sheet.ts" },
      }),
    ],
    [
      "packages/sdk/src/index.ts",
      'export * from "./clock";\nexport const later = () => import("./heavy");',
    ],
    ["packages/sdk/src/clock.ts", "export const clock = 1;"],
    ["packages/sdk/src/heavy.ts", "export const heavy = 1;"],
    ["packages/sdk/src/sheet.ts", "export const sheet = 1;"],
    ["packages/sdk/REFERENCE.md", "# lab"],
    [
      "packages/generator/package.json",
      JSON.stringify({
        name: "@practice-lab/generator",
        exports: { ".": "./src/index.ts" },
      }),
    ],
    ["packages/generator/src/index.ts", 'export { prompt } from "./prompt";'],
    ["packages/generator/src/prompt.ts", "export const prompt = 1;"],
    ["packages/generator/examples/quiz.html", "<p>quiz</p>"],
    ["apps/sandbox/src/run.ts", 'import { clock } from "@practice-lab/sdk";'],
    [
      "apps/web/src/files/FilesPage.tsx",
      [
        'import { Card } from "../library/ToolCard";',
        'import { prompt } from "@practice-lab/generator";',
        'import { sheet } from "@practice-lab/sdk/sheet";',
        'import reference from "../../../../packages/sdk/REFERENCE.md?raw";',
        'const examples = import.meta.glob<string>("../../../../packages/generator/examples/*.html", { query: "?raw" });',
      ].join("\n"),
    ],
  ]);
  const pkgPlan = (changed: string[]) =>
    plan(changed, { sources: withPackages });

  it("runs the suite for what the sandbox can load, statically or on demand", () => {
    for (const file of [
      "packages/sdk/src/clock.ts",
      "packages/sdk/src/heavy.ts",
      "packages/sdk/src/index.ts",
    ]) {
      const p = pkgPlan([file]);
      expect(p.mode).toBe("full");
      expect(p.reasons.join()).toContain("sandbox loads for every tool");
    }
  });

  it("runs only the pages' specs for package code and text only the app's pages use", () => {
    for (const file of [
      "packages/generator/src/prompt.ts",
      "packages/sdk/src/sheet.ts",
      "packages/sdk/REFERENCE.md",
      "packages/generator/examples/quiz.html",
    ]) {
      const p = pkgPlan([file]);
      expect(p.mode, file).toBe("affected");
      expect(p.specs, file).toEqual(["tests/e2e/my-stuff.spec.ts"]);
    }
  });

  it("runs the suite for a package module nothing imports, or one deleted, but not for its notes", () => {
    expect(pkgPlan(["packages/generator/src/orphan.ts"]).mode).toBe("full");
    expect(pkgPlan(["packages/generator/README.md"]).mode).toBe("affected");
    expect(pkgPlan(["packages/sdk/package.json"]).mode).toBe("full");
  });

  it("runs nothing for package unit tests and deleted specs", () => {
    const p = pkgPlan([
      "packages/sdk/src/clock.test.ts",
      "tests/e2e/gone.spec.ts",
    ]);
    expect(p).toMatchObject({ mode: "affected", specs: [] });
  });
});

describe("findBaseline", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it("takes the nearest ancestor with a passing full run and counts the affected passes since", () => {
    const root = mkdtempSync(join(tmpdir(), "pl-release-"));
    dirs.push(root);
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
    const commit = (name: string) => {
      writeFileSync(join(root, name), name);
      git("add", name);
      git(
        "-c",
        "user.name=fixture",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgSign=false",
        "commit",
        "-qm",
        name,
      );
      return git("rev-parse", "HEAD");
    };
    git("init", "-q", "-b", "main");
    const a = commit("a");
    const b = commit("b");
    git("checkout", "-q", "-b", "side", a);
    const side = commit("side");
    git("checkout", "-q", "main");
    const c = commit("c");
    const head = commit("d");
    const dir = join(root, ".git", "checks");
    const record = (at: string, name: string, ok: boolean) =>
      recordResult(dir, at, {
        name,
        ok,
        commit: at,
        at: "2026-12-20T10:00:00Z",
        command: "x",
        seconds: 1,
        key: "k",
      });

    expect(findBaseline(root, dir, head)).toBeNull();
    record(a, "browser-full", true);
    record(side, "browser-full", true); // not an ancestor of head
    record(b, "browser-full", false);
    record(b, "browser-affected", true);
    record(c, "browser-affected", false);
    // The changes count from the nearest passing affected release on top of the full pass.
    expect(findBaseline(root, dir, head)).toMatchObject({
      commit: a,
      commits: 3,
      affected: 1,
      key: "k",
      from: b,
    });
    record(c, "browser-full", true);
    expect(findBaseline(root, dir, head)).toMatchObject({
      commit: c,
      commits: 1,
      affected: 0,
    });
    // A pass on HEAD itself is no baseline for HEAD; --base picks one outright.
    record(head, "browser-full", true);
    expect(findBaseline(root, dir, head)?.commit).toBe(c);
    expect(findBaseline(root, dir, head)?.from).toBe(c);
    expect(findBaseline(root, dir, head, a)).toMatchObject({
      commit: a,
      commits: 3,
      affected: 1,
    });
  });
});
