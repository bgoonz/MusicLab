import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MANIFEST,
  builtAssets,
  carrySandboxAssets,
  olderToKeep,
  parseManifest,
} from "./carry-sandbox-assets.mjs";
import { sandboxFiles } from "./warm-sandbox.mjs";

/** A built sandbox: dist-prod with run.html and the new build's assets. */
function built(files: Record<string, string>) {
  const dist = mkdtempSync(join(tmpdir(), "carry-sandbox-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "run.html"), "new run page");
  for (const [name, body] of Object.entries(files))
    writeFileSync(join(dist, "assets", name), body);
  return dist;
}

/** The live sandbox: paths to bodies; anything else is a 404. Records what was asked. */
function liveSandbox(files: Record<string, string>) {
  const asked: string[] = [];
  const fetchImpl = (async (url: string) => {
    const path = new URL(url).pathname;
    asked.push(path);
    const body = files[path];
    return body === undefined
      ? new Response("", { status: 404 })
      : new Response(body);
  }) as typeof fetch;
  return { asked, fetchImpl };
}

const readManifest = (dist: string) =>
  JSON.parse(readFileSync(join(dist, MANIFEST), "utf8")) as {
    deploys: { commit: string; files: string[] }[];
  };

describe("builtAssets", () => {
  it("lists the build's files without source maps", () => {
    const dist = built({ "run-A.js": "", "run-A.js.map": "", "run-A.css": "" });
    expect(builtAssets(join(dist, "assets"))).toEqual([
      "run-A.css",
      "run-A.js",
    ]);
  });
});

describe("parseManifest", () => {
  it("reads the list and drops names that could leave the assets folder", () => {
    expect(
      parseManifest({
        deploys: [
          {
            commit: "b",
            files: ["run-B.js", "../secret", "a/b.js", ".hidden", 3],
          },
        ],
      }),
    ).toEqual([{ commit: "b", files: ["run-B.js"] }]);
  });

  it("refuses anything else", () => {
    expect(parseManifest(null)).toBeNull();
    expect(parseManifest({})).toBeNull();
    expect(parseManifest({ deploys: [{ commit: 1, files: [] }] })).toBeNull();
    expect(parseManifest({ deploys: [{ commit: "a" }] })).toBeNull();
  });
});

describe("olderToKeep", () => {
  const list = [
    { commit: "c", files: [] },
    { commit: "b", files: [] },
    { commit: "a", files: [] },
  ];
  it("keeps the two newest, so three deployments are served in all", () => {
    expect(olderToKeep(list, "d").map((e) => e.commit)).toEqual(["c", "b"]);
  });
  it("leaves out a redeploy of the same commit", () => {
    expect(olderToKeep(list, "c").map((e) => e.commit)).toEqual(["b", "a"]);
  });
});

describe("carrySandboxAssets", () => {
  it("downloads the last two deployments' files the new build lacks and publishes the list with itself on top", async () => {
    const dist = built({ "run-D.js": "new", "shared-S.js": "built here" });
    const { asked, fetchImpl } = liveSandbox({
      [`/${MANIFEST}`]: JSON.stringify({
        deploys: [
          { commit: "c", files: ["run-C.js", "shared-S.js"] },
          { commit: "b", files: ["run-B.js", "gone-B.js"] },
          { commit: "a", files: ["run-A.js"] },
        ],
      }),
      "/assets/run-C.js": "c",
      "/assets/shared-S.js": "live copy",
      "/assets/run-B.js": "b",
      "/assets/run-A.js": "a",
    });
    const report = await carrySandboxAssets({
      origin: "https://sandbox.test/",
      dist,
      commit: "d",
      deployedAt: "2026-12-16T00:00:00.000Z",
      fetchImpl,
    });
    expect(readdirSync(join(dist, "assets")).sort()).toEqual([
      "run-B.js",
      "run-C.js",
      "run-D.js",
      "shared-S.js",
    ]);
    // The new build's own file is never replaced, and the third-oldest deployment drops out.
    expect(readFileSync(join(dist, "assets/shared-S.js"), "utf8")).toBe(
      "built here",
    );
    expect(asked).not.toContain("/assets/run-A.js");
    expect(asked).not.toContain("/assets/shared-S.js");
    expect(readManifest(dist).deploys).toEqual([
      {
        commit: "d",
        deployedAt: "2026-12-16T00:00:00.000Z",
        files: ["run-D.js", "shared-S.js"],
      },
      { commit: "c", files: ["run-C.js", "shared-S.js"] },
      // A file the live sandbox no longer had isn't listed as served.
      { commit: "b", files: ["run-B.js"] },
    ]);
    expect(report).toContain("Kept 2 files");
    expect(report).toContain("1 not found");
  });

  it("follows the live pages when there's no list yet (the first deploy with it)", async () => {
    const dist = built({ "run-NEW.js": "new" });
    const { fetchImpl } = liveSandbox({
      "/run": `<script type="module" crossorigin src="/assets/run-OLD.js"></script>`,
      "/assets/run-OLD.js": `import"./src-OLD.js"`,
      "/assets/src-OLD.js": "export {}",
      "/deploy-meta.json": JSON.stringify({ commit: "old" }),
    });
    const report = await carrySandboxAssets({
      origin: "https://sandbox.test",
      dist,
      commit: "new",
      fetchImpl,
    });
    expect(readdirSync(join(dist, "assets")).sort()).toEqual([
      "run-NEW.js",
      "run-OLD.js",
      "src-OLD.js",
    ]);
    expect(
      readManifest(dist).deploys.map(({ commit, files }) => ({
        commit,
        files,
      })),
    ).toEqual([
      { commit: "new", files: ["run-NEW.js"] },
      { commit: "old", files: ["run-OLD.js", "src-OLD.js"] },
    ]);
    expect(report).toContain("Kept 2 files");
  });

  it("still writes its own list, and doesn't throw, when the live sandbox can't be reached", async () => {
    const dist = built({ "run-NEW.js": "new" });
    const fetchImpl = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    const report = await carrySandboxAssets({
      origin: "https://sandbox.test",
      dist,
      commit: "new",
      fetchImpl,
    });
    expect(report).toMatch(/not kept.*offline/);
    expect(readManifest(dist).deploys).toEqual([
      expect.objectContaining({ commit: "new", files: ["run-NEW.js"] }),
    ]);
  });

  it("lets the warm-up wait only for the new build's own files", async () => {
    const dist = built({ "run-NEW.js": "new" });
    const { fetchImpl } = liveSandbox({
      [`/${MANIFEST}`]: JSON.stringify({
        deploys: [{ commit: "old", files: ["run-OLD.js"] }],
      }),
      "/assets/run-OLD.js": "old",
    });
    await carrySandboxAssets({
      origin: "https://sandbox.test",
      dist,
      commit: "new",
      fetchImpl,
    });
    expect(sandboxFiles(dist).map((f) => f.path)).toEqual([
      "/run",
      "/assets/run-NEW.js",
    ]);
  });
});
