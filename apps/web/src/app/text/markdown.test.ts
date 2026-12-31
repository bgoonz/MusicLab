import { describe, expect, it } from "vitest";
import { markdownBlocks } from "./markdown";

describe("markdownBlocks", () => {
  it("splits an answer into headings, paragraphs, lists and code", () => {
    const answer = [
      "## Where it lives",
      "The Worker is in `apps/worker`.",
      "It uses D1.",
      "",
      "- `src/app.ts`: routes",
      "- `src/store.ts`: the",
      "  free budget",
      "1. Build",
      "2. Deploy",
      "```bash",
      "node scripts/deploy.mjs worker",
      "```",
    ].join("\n");
    expect(markdownBlocks(answer)).toEqual([
      { kind: "h", text: "Where it lives" },
      { kind: "p", text: "The Worker is in `apps/worker`. It uses D1." },
      {
        kind: "ul",
        items: ["`src/app.ts`: routes", "`src/store.ts`: the free budget"],
      },
      { kind: "ol", items: ["Build", "Deploy"] },
      { kind: "code", text: "node scripts/deploy.mjs worker", lang: "bash" },
    ]);
  });

  it("keeps an unfinished code block", () => {
    expect(markdownBlocks("```\nconst a = 1;")).toEqual([
      { kind: "code", text: "const a = 1;", lang: "" },
    ]);
  });

  it("can keep every line its own paragraph (page help), with • bullets", () => {
    expect(
      markdownBlocks(
        "To loop:\nPress play.\n• One\n- Two\n  indented\n## Title",
        { lines: "paragraphs" },
      ),
    ).toEqual([
      { kind: "p", text: "To loop:" },
      { kind: "p", text: "Press play." },
      { kind: "ul", items: ["One", "Two"] },
      { kind: "p", text: "indented" },
      { kind: "h", text: "Title" },
    ]);
  });
});
