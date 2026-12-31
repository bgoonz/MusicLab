// Edits instead of whole files (edits.ts): applied strictly, with the whole file as the fallback.
import { describe, expect, it, vi } from "vitest";

// These tests script each model call in order, so they run without the brief (brief.test.ts covers it;
// it is on by default since 11 December).
vi.mock("./brief", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./brief")>()),
  BRIEF_ENABLED: false,
}));
import { parseToolFile, serializeToolFile } from "@practice-lab/protocol";
import { applyEdits, changedLines, EDITS_ENABLED, parseEdits } from "./edits";
import { generateTool, type AttemptRecord } from "./generate";
import type { ChatModel, CompletionRequest } from "./models/openrouter";

const S = "<<<<<<< SEARCH";
const D = "=======";
const R = ">>>>>>> REPLACE";
const block = (search: string, replace: string) =>
  `${S}\n${search}\n${D}\n${replace}\n${R}`;

const base = parseToolFile(
  `<script type="application/lab-manifest">{"id":"pulse-trainer","version":1,"sdkVersion":"0","title":"Pulse","category":"Metronome","description":"d","instructions":"i"}</script>
<button id="go">Start</button>
<p id="bpm">80 BPM</p>
<script>
lab.clock.bpm = 80;
document.querySelector("#go").onclick = () => lab.clock.start();
</script>`,
);
const file = serializeToolFile(base);

describe("edit blocks", () => {
  it("reads blocks and the sentences before them", () => {
    const parsed = parseEdits(
      `Made it faster.\n\n${block("lab.clock.bpm = 80;", "lab.clock.bpm = 120;")}\n\n${block('<p id="bpm">80 BPM</p>', '<p id="bpm">120 BPM</p>')}`,
    );
    expect(parsed).toEqual({
      summary: "Made it faster.",
      complete: true,
      blocks: [
        { search: "lab.clock.bpm = 80;", replace: "lab.clock.bpm = 120;" },
        {
          search: '<p id="bpm">80 BPM</p>',
          replace: '<p id="bpm">120 BPM</p>',
        },
      ],
    });
    expect(
      parseEdits("Just a sentence and ```html\n<p>a file</p>\n```"),
    ).toBeNull();
    expect(
      parseEdits(`${S}\nlab.clock.bpm = 80;\n${D}\nlab.clock`),
    ).toMatchObject({
      complete: false,
    });
    // A second block whose marker is written wrongly isn't left out without a word.
    expect(
      parseEdits(
        `${block("lab.clock.bpm = 80;", "lab.clock.bpm = 120;")}\n<<<<<< SEARCH\nold\n${D}\nnew\n>>>>>> REPLACE`,
      ),
    ).toMatchObject({ complete: false });
    // A deletion has an empty replacement.
    expect(parseEdits(block('<p id="bpm">80 BPM</p>', ""))!.blocks[0]).toEqual({
      search: '<p id="bpm">80 BPM</p>',
      replace: "",
    });
  });

  it("applies each block exactly once, in order, or not at all", () => {
    const done = applyEdits(file, [
      { search: "lab.clock.bpm = 80;", replace: "lab.clock.bpm = 120;" },
      { search: "lab.clock.bpm = 120;", replace: "lab.clock.bpm = 100;" },
    ]);
    expect(done).toEqual({ ok: true, text: file.replace("= 80;", "= 100;") });
    expect(
      applyEdits(file, [{ search: "lab.clock.bpm = 90;", replace: "x" }]),
    ).toEqual({
      ok: false,
      problem: "The edit's SEARCH text isn't in the tool exactly as written.",
    });
    expect(
      applyEdits(file, [{ search: "lab.clock", replace: "x" }]),
    ).toMatchObject({
      ok: false,
      problem: expect.stringContaining("2 times; it must match exactly once"),
    });
    expect(applyEdits(file, [{ search: "  ", replace: "x" }])).toMatchObject({
      ok: false,
    });
  });

  it("refuses a block repeated word for word instead of applying it twice", () => {
    // An addition repeats its SEARCH in the replacement, so a repeated block would match again.
    const add = {
      search: "lab.clock.bpm = 80;",
      replace: "lab.clock.bpm = 80;\nlab.clock.beats = 4;",
    };
    expect(applyEdits(file, [add, { ...add }])).toEqual({
      ok: false,
      problem: "Edit 2 repeats Edit 1 word for word.",
    });
  });

  it("counts the lines a change moved", () => {
    expect(changedLines("a\nb\nc", "a\nB\nc")).toBe(2);
    expect(changedLines("a\nb", "a\nb")).toBe(0);
  });
});

function scripted(...answers: string[]) {
  const calls: CompletionRequest[] = [];
  const chat: ChatModel = {
    async complete(request) {
      calls.push(request);
      return {
        text: answers.shift() ?? "",
        finishReason: "stop",
        usage: {
          model: request.model,
          promptTokens: 10,
          completionTokens: 10,
          cachedTokens: 0,
          cost: 0.01,
        },
      };
    },
  };
  return { chat, calls };
}

const sources = { reference: "", conventions: "", templates: [] };
const refine = (chat: ChatModel, edits = true) => {
  const attempts: AttemptRecord[] = [];
  return generateTool(
    {
      mode: "refine",
      prompt: "faster",
      base,
      model: "anthropic/claude-sonnet-5.5",
    },
    { chat, sources, edits, onAttempt: (a) => attempts.push(a) },
  ).then((result) => ({ result, attempts }));
};

describe("edits in a build", () => {
  it("are on (switched on after run 3, 11 December)", () => {
    expect(EDITS_ENABLED).toBe(true);
  });

  it("asks a change for edits, applies them and changes nothing else", async () => {
    const { chat, calls } = scripted(
      `Faster now.\n${block("lab.clock.bpm = 80;", "lab.clock.bpm = 120;")}`,
    );
    const { result, attempts } = await refine(chat);
    expect(JSON.stringify(calls[0]!.messages.at(-1))).toContain(
      "answer with edits",
    );
    expect(result.summary).toBe("Faster now.");
    expect(result.tool.html).toContain("lab.clock.bpm = 120;");
    expect(result.tool.manifest.id).toBe("pulse-trainer");
    expect(result.tool.manifest.version).toBe(2);
    expect(changedLines(base.html, result.tool.html)).toBe(2);
    expect(attempts.map((a) => [a.outcome, a.format])).toEqual([
      ["valid", "edits"],
    ]);
  });

  it("asks once for the whole file when an edit doesn't apply", async () => {
    const whole = `Faster.\n\`\`\`html\n${file.replace("= 80;", "= 120;")}\n\`\`\``;
    const { chat, calls } = scripted(
      `Faster.\n${block("lab.clock.bpm = 90;", "lab.clock.bpm = 120;")}`,
      whole,
    );
    const { result, attempts } = await refine(chat);
    expect(result.tool.html).toContain("lab.clock.bpm = 120;");
    const correction = JSON.stringify(calls[1]!.messages.at(-1));
    expect(correction).toContain("isn't in the tool exactly as written");
    expect(correction).toContain("Return the complete corrected file");
    expect(correction).not.toContain(S);
    expect(attempts.map((a) => [a.outcome, a.format, a.problems])).toEqual([
      ["invalid", "edits", ["edit-failed"]],
      ["valid", "file", undefined],
    ]);
  });

  it("takes a whole file when the model answers with one", async () => {
    const { chat } = scripted(
      `Rewrote it.\n\`\`\`html\n${file.replace("= 80;", "= 96;")}\n\`\`\``,
    );
    const { result, attempts } = await refine(chat);
    expect(result.tool.html).toContain("lab.clock.bpm = 96;");
    expect(attempts[0]!.format).toBe("file");
  });

  it("lets a new tool's correction come as edits to the file it returned", async () => {
    const broken = `A tool.\n\`\`\`html\n${file.replace("lab.clock.start();", "lab.clock.start(); eval('1');")}\n\`\`\``;
    const { chat, calls } = scripted(
      broken,
      `Removed eval.\n${block(" eval('1');", "")}`,
    );
    const result = await generateTool(
      { mode: "create", prompt: "a pulse" },
      { chat, sources, edits: true },
    );
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toContain(S);
    expect(result.tool.html).not.toContain("eval");
  });

  it("leaves today's requests alone when off", async () => {
    const { chat, calls } = scripted(
      `Rewrote it.\n\`\`\`html\n${file}\n\`\`\``,
    );
    await refine(chat, false);
    expect(JSON.stringify(calls[0]!.messages)).not.toContain(
      "answer with edits",
    );
  });
});

it("applies a multi-line edit to a file with Windows line ends (10-21)", () => {
  const windows = "<p>\r\n  one\r\n  two\r\n</p>\r\n";
  const { blocks } = parseEdits(block("  one\n  two", "  three"))!;
  expect(applyEdits(windows, blocks)).toEqual({
    ok: true,
    text: "<p>\n  three\n</p>\n",
  });
});
