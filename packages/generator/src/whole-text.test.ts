import { expect, it } from "vitest";
import { buildBriefMessages } from "./brief";
import { buildPickerMessages } from "./models/pick-model";
import { wholeText } from "./whole-text";

it("never leaves half an emoji, and keeps whole ones", () => {
  expect(wholeText("ab🎸", 3)).toBe("ab");
  expect(wholeText("ab🎸", 4)).toBe("ab🎸");
  // Split by an earlier cut, with more after it.
  expect(wholeText("cut \ud83d\nhttps://a.example", 99)).toBe(
    "cut \nhttps://a.example",
  );
});

it("sends no half emoji in a brief or in choosing a model", () => {
  const half = /[\uD800-\uDFFF]/u;
  // Pairs from an odd place on, so every even limit cuts one in two.
  const long = `x${"🎸".repeat(3_000)}`;
  const brief = buildBriefMessages(
    { mode: "create", prompt: long, lesson: long },
    { reference: "", templates: [] },
  );
  const picker = buildPickerMessages(
    { kind: "build", text: long, facts: [] },
    [],
  );
  expect(JSON.stringify([brief, picker]).includes("\\ud83d")).toBe(false);
  for (const { content } of [...brief, ...picker])
    expect(half.test(content)).toBe(false);
});
