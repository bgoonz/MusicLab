import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Notes, parseNotes } from "./Notes";
import { fileText, tidyTranscript } from "./transcript";

it("reads a UTF-16 file, and says a PDF or a Word document isn't text", () => {
  const bytes = (...codes: number[]) => new Uint8Array(codes);
  const plain = (text: string) => new TextEncoder().encode(text);
  expect(fileText(bytes(0xff, 0xfe, 0x48, 0, 0xe9, 0))).toBe("Hé");
  expect(fileText(bytes(0xfe, 0xff, 0, 0x48, 0, 0xe9))).toBe("Hé");
  expect(fileText(plain("Hé"))).toBe("Hé");
  expect(fileText(plain("%PDF-1.7 and more"))).toBeNull();
  expect(fileText(bytes(0x50, 0x4b, 3, 4, 0x14, 0, 8, 0))).toBeNull();
});

describe("tidyTranscript", () => {
  it("leaves plain text alone", () => {
    expect(tidyTranscript("  so we did scales  ")).toBe("so we did scales");
  });

  it("strips WebVTT timing and joins a speaker's lines", () => {
    const vtt =
      "WEBVTT\n\nNOTE made by Zoom\nignored\n\n1\n00:00:01.000 --> 00:00:03.000\n<v Teacher>Okay let's do</v>\n\n2\n00:00:03.000 --> 00:00:05.000\n<v Teacher>the B flat scale.</v>\n\n3\n00:00:05.500 --> 00:00:06.000\n<v Student>Sure.</v>\n";
    expect(tidyTranscript(vtt)).toBe(
      "Teacher: Okay let's do the B flat scale.\nStudent: Sure.",
    );
  });

  it("leaves out the names Teams gives its cues", () => {
    const cue = (id: string, text: string) =>
      `2b5fc5f2-7a3e/${id}\n00:00:01.000 --> 00:00:02.000\n<v Ana>${text}</v>`;
    expect(
      tidyTranscript(
        `WEBVTT\n\n${cue("10-0", "Slower")}\n\n${cue("11-0", "again")}\n`,
      ),
    ).toBe("Ana: Slower again");
  });

  it("strips SRT numbering and timestamps", () => {
    expect(
      tidyTranscript(
        "1\n00:00:01,000 --> 00:00:02,000\nKeep the wrist\n\n2\n00:00:02,000 --> 00:00:03,000\nloose.\n",
      ),
    ).toBe("Keep the wrist loose.");
  });

  it("keeps a number someone said", () => {
    expect(
      tidyTranscript(
        "1\n00:00:01,000 --> 00:00:02,000\nSet the click to\n120\n\n2\n00:00:02,000 --> 00:00:03,000\n90\n",
      ),
    ).toBe("Set the click to 120 90");
  });
});

describe("parseNotes", () => {
  it("reads headings, lists and paragraphs", () => {
    expect(
      parseNotes(
        "## Scales\n- C major\n- G major\n\n1. Slow\n2. Fast\nKeep it even.\nAlways.",
      ),
    ).toEqual([
      { kind: "heading", level: 3, text: "Scales" },
      { kind: "list", ordered: false, items: ["C major", "G major"] },
      { kind: "list", ordered: true, start: 1, items: ["Slow", "Fast"] },
      { kind: "paragraph", text: "Keep it even. Always." },
    ]);
  });

  it("keeps the lines of notes no AI wrote", () => {
    const source = "Anna: hi\nBen: hello\n\nAnna: so, the scale";
    expect(parseNotes(source, true)).toEqual([
      { kind: "paragraph", text: "Anna: hi\nBen: hello" },
      { kind: "paragraph", text: "Anna: so, the scale" },
    ]);
  });

  it("a numbered list goes on after a line of text, and doesn't start at 1 again", () => {
    const source = "1. Slow\nKeep it even.\n2. Fast\n3) Faster";
    expect(parseNotes(source).at(-1)).toEqual({
      kind: "list",
      ordered: true,
      start: 2,
      items: ["Fast", "Faster"],
    });
    expect(renderToStaticMarkup(createElement(Notes, { source }))).toContain(
      '<ol start="2"',
    );
  });
});
