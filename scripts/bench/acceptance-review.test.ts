import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  answersByLabel,
  buildPacket,
  reviewerPrompt,
  scoreReviews,
  type ReviewCase,
} from "./acceptance-review";
import { chordPitches } from "../../tests/acceptance/music";

const corpus = JSON.parse(
  readFileSync(
    join(import.meta.dirname, "../..", "tests", "acceptance", "corpus.json"),
    "utf8",
  ),
) as { cases: ReviewCase[] };
const fixtureAnswers = JSON.parse(
  readFileSync(
    join(
      import.meta.dirname,
      "../..",
      "tests",
      "acceptance",
      "fixtures",
      "reviews.json",
    ),
    "utf8",
  ),
) as {
  answers: Record<string, { reviewer: string; items: (boolean | null)[] }[]>;
  expected: Record<string, boolean | null>;
};

const tools = [
  { tool: "run--numerals-memory--opus-medium", case: "numerals-memory" },
  { tool: "run--numerals-memory--sonnet-medium", case: "numerals-memory" },
  { tool: "run--count-in-loop--opus-medium", case: "count-in-loop" },
  // The same tool graded in a second browser is reviewed once.
  { tool: "run--count-in-loop--opus-medium", case: "count-in-loop" },
];

describe("blind review packet", () => {
  it("hides what built each tool, and keeps one entry per tool", () => {
    const { packet, key } = buildPacket(tools, corpus.cases, "round-1");
    expect(packet.items).toHaveLength(3);
    const text = JSON.stringify(packet);
    for (const arm of ["opus", "sonnet", "medium", "run--"])
      expect(text).not.toContain(arm);
    expect(Object.values(key).sort()).toEqual([
      "run--count-in-loop--opus-medium",
      "run--numerals-memory--opus-medium",
      "run--numerals-memory--sonnet-medium",
    ]);
    // Each item carries its case's checklist (the answer key) verbatim.
    const numerals = packet.items.find((i) => i.case === "numerals-memory")!;
    expect(numerals.checklist.join(" ")).toContain("D F A = ii");
  });

  it("rotates order and codes with the seed", () => {
    const a = buildPacket(tools, corpus.cases, "round-1").packet.items;
    const b = buildPacket(tools, corpus.cases, "round-2").packet.items;
    expect(a.map((i) => i.code)).not.toEqual(b.map((i) => i.code));
    expect(buildPacket(tools, corpus.cases, "round-1").packet.items).toEqual(a);
  });
});

describe("scoring reviews", () => {
  const { packet, key } = buildPacket(tools, corpus.cases, "s");
  const code = (tool: string) =>
    Object.entries(key).find(([, t]) => t === tool)![0];

  it("passes a tool only when every checklist line is right", () => {
    const opus = "run--numerals-memory--opus-medium";
    const scored = scoreReviews(packet, key, [
      { code: code(opus), reviewer: "a", items: [true, true, true] },
      {
        code: code("run--count-in-loop--opus-medium"),
        reviewer: "a",
        items: [true, false, true],
      },
      {
        code: code("run--numerals-memory--sonnet-medium"),
        reviewer: "a",
        items: [true, null, true],
      },
    ]);
    const by = Object.fromEntries(scored.map((s) => [s.tool, s.musical]));
    expect(by).toEqual({
      [opus]: true,
      "run--count-in-loop--opus-medium": false,
      "run--numerals-memory--sonnet-medium": null,
    });
  });

  it("leaves a disputed tool unjudged until adjudicated", () => {
    const tool = "run--numerals-memory--opus-medium";
    const [scored] = scoreReviews(
      { ...packet, items: packet.items.filter((i) => key[i.code] === tool) },
      key,
      [
        { code: code(tool), reviewer: "a", items: [true, true, true] },
        { code: code(tool), reviewer: "b", items: [false, true, true] },
      ],
    );
    expect(scored).toMatchObject({
      musical: null,
      disputed: true,
      reviewers: 2,
    });
  });

  it("an answer with the wrong number of lines counts as unsure", () => {
    const tool = "run--count-in-loop--opus-medium";
    const scored = scoreReviews(packet, key, [
      { code: code(tool), reviewer: "a", items: [true] },
    ]).find((s) => s.tool === tool)!;
    expect(scored.musical).toBeNull();
  });
});

describe("the fixture review (dry reviewer path)", () => {
  it("scores the hand-written answers for the corpus fixtures as expected", () => {
    const labels = Object.keys(fixtureAnswers.expected).map((tool) => ({
      tool,
      case: tool.split(":")[0]!,
    }));
    const { packet, key } = buildPacket(labels, corpus.cases, "fixtures");
    const scored = scoreReviews(
      packet,
      key,
      answersByLabel(key, fixtureAnswers.answers),
    );
    expect(Object.fromEntries(scored.map((s) => [s.tool, s.musical]))).toEqual(
      fixtureAnswers.expected,
    );
  });

  it("builds a model reviewer's prompt with the answer key, without sending it", () => {
    const { packet } = buildPacket(
      [{ tool: "x", case: "numerals-memory" }],
      corpus.cases,
      "p",
    );
    const prompt = reviewerPrompt(packet.items[0]!, "<p>tool</p>");
    expect(prompt).toContain("F# A C = vii°");
    expect(prompt).toContain("<p>tool</p>");
  });
});

describe("chord symbols in the key check", () => {
  it("reads the qualities tools use", () => {
    const pcs = (s: string) => chordPitches(s)!.map((m) => m % 12);
    expect(pcs("Bb")).toEqual([10, 2, 5]);
    expect(pcs("C#m")).toEqual([1, 4, 8]);
    expect(pcs("F#m7b5")).toEqual([6, 9, 0, 4]);
    expect(pcs("G7/B")).toEqual([11, 7, 11, 2, 5]);
    expect(pcs("Bdim")).toEqual([11, 2, 5]);
    expect(chordPitches("Hello")).toBeNull();
    expect(chordPitches("Cxyz")).toBeNull();
  });
});
