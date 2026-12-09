import { describe, expect, it } from "vitest";
import { trackedFiles } from "../repo-files-plugin";
import { createDocsLibrary, trackedOnly } from "./docs-library";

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
          "../../../README.md": "# Practice Lab",
          "../../../NOTES.md": "# Untracked notes",
        },
        ["README.md", "docs/rules.md"],
      ),
    ).toEqual({ "../../../README.md": "# Practice Lab" });
  });

  it("scrubs secrets from what it serves", () => {
    const library = createDocsLibrary(
      { "../../../docs/a.md": "# A\n\nGITHUB_TOKEN=ghp_abcdefghijklmnopqrstuvwxyz0123456789\n" },
      {},
      ["docs/a.md"],
    );
    expect(library.text("docs/a.md")).not.toContain("ghp_abcdef");
    expect(library.repoFiles()).toEqual(["docs/a.md"]);
  });
});
