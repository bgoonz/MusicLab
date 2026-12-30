import { describe, expect, it } from "vitest";
import { trackedFiles } from "../../repo-files-plugin";
import {
  createDocsLibrary,
  docsLibrary,
  trackedOnly,
} from "./docs-library";

describe("the docs library's repository files", () => {
  it("lists tracked files by name, never env, Wrangler vars or key files", () => {
    expect(
      trackedFiles(
        "apps/worker/src/app.ts\n.env\n.env.example\napps/web/.env.local\napps/worker/.dev.vars\ncert.pem\nfirestore.rules\n",
      ),
    ).toEqual(["apps/worker/src/app.ts", "firestore.rules"]);
  });

  it("keeps repository Markdown only when git tracks it", () => {
    expect(
      trackedOnly(
        {
          "../../../../README.md": "# Practice Lab",
          "../../../../NOTES.md": "# Untracked notes",
        },
        ["README.md", "docs/rules.md"],
      ),
    ).toEqual({ "../../../../README.md": "# Practice Lab" });
  });

  // Vite names these from the Worker's folder ("../../../mobile/README.md"), without the "apps/".
  it("lists the Markdown in each app's folder", () => {
    const paths = docsLibrary.list().map((doc) => doc.path);
    const apps = docsLibrary
      .repoFiles()
      .filter((path) => /^apps\/[^/]+\/[^/]+\.md$/.test(path));
    expect(apps).toContain("apps/mobile/README.md");
    expect(paths).toEqual(expect.arrayContaining(apps));
    expect(docsLibrary.text("apps/mobile/README.md")).toMatch(/^# /m);
  });

  it("scrubs secrets from what it serves", () => {
    const library = createDocsLibrary(
      { "../../../../docs/a.md": "# A\n\nGITHUB_TOKEN=ghp_abcdefghijklmnopqrstuvwxyz0123456789\n" },
      {},
      ["docs/a.md"],
    );
    expect(library.text("docs/a.md")).not.toContain("ghp_abcdef");
    expect(library.repoFiles()).toEqual(["docs/a.md"]);
  });
});

it("knows the date of the commit the docs were bundled from", () => {
  expect(docsLibrary.asOf).toMatch(/^\d{4}-\d\d-\d\dT/);
});

describe("the pictures and PDFs bundled into the Worker", () => {
  const pictures = () =>
    docsLibrary.list().filter((doc) => doc.kind !== "markdown");

  // Every byte here ships in the Worker script. If this fails, leave the new folder out of the glob in
  // docs-library.ts (or shrink the pictures) rather than raising the limit.
  it("stay under 2 MB in all", () => {
    const total = pictures().reduce((sum, doc) => sum + doc.bytes, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(2 * 1024 * 1024);
  });

  it("name the App Store screenshots without holding them", () => {
    const shots = pictures().filter((doc) =>
      doc.path.startsWith("docs/app-store/screenshots/"),
    );
    expect(shots.length).toBeGreaterThan(0);
    for (const shot of shots) {
      expect(shot.bundled).toBe(false);
      expect(docsLibrary.file(shot.path)).toBeNull();
    }
  });
});
