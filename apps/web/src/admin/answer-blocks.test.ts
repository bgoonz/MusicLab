import { describe, expect, it } from "vitest";
import { answerBlocks } from "./answer-blocks";

describe("answerBlocks", () => {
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
    expect(answerBlocks(answer)).toEqual([
      { kind: "h", text: "Where it lives" },
      { kind: "p", text: "The Worker is in `apps/worker`. It uses D1." },
      { kind: "ul", items: ["`src/app.ts`: routes", "`src/store.ts`: the free budget"] },
      { kind: "ol", items: ["Build", "Deploy"] },
      { kind: "code", text: "node scripts/deploy.mjs worker", lang: "bash" },
    ]);
  });

  it("keeps an unfinished code block", () => {
    expect(answerBlocks("```\nconst a = 1;")).toEqual([{ kind: "code", text: "const a = 1;", lang: "" }]);
  });
});
