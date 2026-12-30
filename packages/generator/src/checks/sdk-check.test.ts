// The SDK-name check (sdk-check.ts): made-up lab.* names and <lab-*> elements go back to the model, and
// nothing a working template does is ever flagged.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

// These tests script each model call in order, so they run without the brief (brief.test.ts covers it).
vi.mock("../brief", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../brief")>()),
  BRIEF_ENABLED: false,
}));
import { parseToolFile, type Tool } from "@practice-lab/protocol";
import { runtimeErrorKind, runtimeErrorKinds } from "../error-kinds";
import { generateTool } from "../generate";
import type { AttemptRecord, ChatModel, CompletionRequest } from "../index";
import {
  codeOnly,
  describeUnknown,
  referenceFor,
  unknownSdkNames,
} from "./sdk-check";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const reference = readFileSync(`${root}packages/sdk/REFERENCE.md`, "utf8");
const templates = readdirSync(`${root}templates`)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({
    file,
    source: readFileSync(`${root}templates/${file}`, "utf8"),
  }));

const tool = (script: string, markup = "") =>
  `${markup}<script>${script}</script>`;
const names = (html: string) => unknownSdkNames(html).map((u) => u.name);

describe("the SDK-name check", () => {
  it("finds nothing wrong in any template (no false alarms)", () => {
    // 29 after template reduction round 2; a floor, so the glob can't silently find none.
    expect(templates.length).toBeGreaterThanOrEqual(25);
    const flagged = templates.flatMap(({ file, source }) =>
      unknownSdkNames(parseToolFile(source).html).map(
        (u) => `${file}: ${u.name}`,
      ),
    );
    expect(flagged).toEqual([]);
  });

  it("flags a made-up member, namespace or element, with the name it probably meant", () => {
    const found = unknownSdkNames(
      tool(
        "lab.mic.onNote((n) => show(n)); lab.soundz.note(60); lab.clock.strat();",
        "<lab-metronome></lab-metronome><lab-tunr></lab-tunr>",
      ),
    );
    expect(found).toEqual([
      {
        name: "lab.mic.onNote",
        kind: "api",
        namespace: "mic",
        suggestion: "lab.midi.onNote",
      },
      {
        name: "lab.soundz",
        kind: "api",
        namespace: "soundz",
        suggestion: "lab.sound",
      },
      {
        name: "lab.clock.strat",
        kind: "api",
        namespace: "clock",
        suggestion: "lab.clock.start",
      },
      { name: "<lab-metronome>", kind: "element" },
      { name: "<lab-tunr>", kind: "element", suggestion: "<lab-tuner>" },
    ]);
    expect(describeUnknown(found[0]!)).toContain(
      "Did you mean `lab.midi.onNote`?",
    );
    expect(describeUnknown(found[3]!)).toContain("would show nothing");
  });

  it("reads only code: not strings, comments, regular expressions or the manifest", () => {
    expect(
      names(
        tool(
          `const tip = "try lab.fake.thing"; // lab.fake.other
           /* lab.nope */ const re = /lab\\.x\\.y/; const t = \`lab.text.only\`;`,
        ),
      ),
    ).toEqual([]);
    expect(
      names(
        `<script type="application/lab-manifest">{"instructions":"lab.fake.thing <lab-fake>"}</script><!-- <lab-old> -->`,
      ),
    ).toEqual([]);
    // Code inside a template literal's ${…} is code.
    expect(names(tool("const t = `bpm ${lab.clock.bpmm} now`;"))).toEqual([
      "lab.clock.bpmm",
    ]);
    expect(codeOnly("const s = `a ${lab.x.y + `b ${c}`} d`; // lab.z")).toMatch(
      /lab\.x\.y/,
    );
    expect(codeOnly("const s = `a ${lab.x.y} d`; // lab.z")).not.toMatch(
      /lab\.z/,
    );
  });

  it("leaves other objects' lab, a tool's own lab and its own elements alone", () => {
    expect(
      names(
        tool(
          "state.lab.fake(); mylab.fake(); lab.save.call(null, {}); lab.clock.hasOwnProperty('bpm');",
        ),
      ),
    ).toEqual([]);
    expect(names(tool("function draw(lab) { lab.fake(); }"))).toEqual([]);
    expect(
      names(
        tool(
          "customElements.define('lab-ring', class extends HTMLElement {}); document.createElement('lab-ring');",
          "<lab-ring></lab-ring>",
        ),
      ),
    ).toEqual([]);
    // Elements a script writes count too.
    expect(
      names(tool("el.innerHTML = '<lab-dial value=\"3\"></lab-dial>';")),
    ).toEqual(["<lab-dial>"]);
  });

  it("attaches the reference sections for the names involved, within a size limit", () => {
    const [mic] = unknownSdkNames(tool("lab.mic.onNote(() => {});"));
    const text = referenceFor(reference, [mic!]);
    expect(text).toMatch(/^## `lab\.mic`/m);
    expect(text).toMatch(/^## `lab\.midi`/m);
    expect(text.length).toBeLessThanOrEqual(14_000);
    const [element] = unknownSdkNames(
      tool("", "<lab-metronome></lab-metronome>"),
    );
    expect(referenceFor(reference, [element!])).toMatch(/^## UI components/m);
    const [space] = unknownSdkNames(tool("lab.qqqqqq.go();"));
    expect(referenceFor(reference, [space!])).toMatch(
      /^## What the SDK gives you/m,
    );
  });
});

describe("runtime error kinds (for counting automatic fixes)", () => {
  it("labels what a running tool reported, never keeping the text", () => {
    expect(
      runtimeErrorKind("TypeError: lab.mic.onNote is not a function"),
    ).toBe("sdk-not-a-function");
    expect(runtimeErrorKind("TypeError: draw is not a function")).toBe(
      "not-a-function",
    );
    expect(
      runtimeErrorKind(
        "TypeError: Cannot read properties of undefined (reading 'x')",
      ),
    ).toBe("undefined-value");
    expect(runtimeErrorKind("ReferenceError: score is not defined")).toBe(
      "not-defined",
    );
    expect(
      runtimeErrorKind(
        "Blocked by the sandbox (connect-src): https://x. Tools can't fetch.",
      ),
    ).toBe("sandbox-blocked");
    expect(
      runtimeErrorKind("Unhandled promise rejection: draw is not a function"),
    ).toBe("unhandled-rejection");
    expect(runtimeErrorKind("SyntaxError: Unexpected token '}'")).toBe(
      "syntax",
    );
    expect(runtimeErrorKind("Something odd")).toBe("other");
    expect(
      runtimeErrorKinds(["a is not defined", "b is not defined", "x"]),
    ).toEqual(["not-defined", "other"]);
  });
});

// ------------------------------------------------------------- in the build loop

const manifest = JSON.stringify({
  id: "x",
  version: 1,
  sdkVersion: "0",
  title: "Pulse",
  description: "d",
  category: "Metronome",
  instructions: "i",
});
const reply = (script: string, extra = "") =>
  `A tool.\n\n\`\`\`html\n<script type="application/lab-manifest">${manifest}</script>\n<button>Go</button>${extra}\n<script>${script}</script>\n\`\`\``;
const MADE_UP = reply("lab.clock.bpm = 90; lab.mic.onNote(() => {});");
const FIXED = reply("lab.clock.bpm = 90; lab.midi.onNote(() => {});");
const sources = { reference, conventions: "", templates: [] };

function scripted(...answers: (string | Error | { truncated: string })[]) {
  const requests: CompletionRequest[] = [];
  const chat: ChatModel = {
    async complete(request) {
      requests.push(request);
      const next = answers.shift() ?? "";
      if (next instanceof Error) throw next;
      const text = typeof next === "string" ? next : next.truncated;
      return {
        text,
        finishReason: typeof next === "string" ? "stop" : "length",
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
  return { chat, requests };
}

const build = (chat: ChatModel, extra: Record<string, unknown> = {}) => {
  const attempts: AttemptRecord[] = [];
  return generateTool(
    { mode: "create", prompt: "a pulse" },
    {
      chat,
      sources,
      sleep: async () => {},
      onAttempt: (a) => attempts.push(a),
      ...extra,
    },
  ).then((result) => ({ result, attempts }));
};

const script = (tool: Tool) => tool.html;

describe("the SDK-name check in a build", () => {
  it("sends made-up names back once, with the reference for them, and takes the fixed tool", async () => {
    const { chat, requests } = scripted(MADE_UP, FIXED);
    const { result, attempts } = await build(chat);
    expect(script(result.tool)).toContain("lab.midi.onNote");
    expect(requests).toHaveLength(2);
    const correction = JSON.stringify(requests[1]!.messages.at(-1));
    expect(correction).toContain("lab.mic.onNote");
    expect(correction).toContain("Did you mean `lab.midi.onNote`?");
    expect(correction).toContain("<sdk_reference_excerpt>");
    expect(attempts.map((a) => [a.role, a.outcome, a.problems])).toEqual([
      ["first", "invalid", ["unknown-sdk-name"]],
      ["correction", "valid", undefined],
    ]);
  });

  it("never fails a build it would have finished: the last attempt, or a failed correction, keeps the tool", async () => {
    // Only one attempt: accepted with the name, and the kept name is counted.
    const single = await build(scripted(MADE_UP).chat, { maxAttempts: 1 });
    expect(script(single.result.tool)).toContain("lab.mic.onNote");
    expect(single.attempts[0]!.problems).toEqual(["unknown-sdk-name"]);
    // The correction comes back cut off, unusable, or not at all: the first tool stands.
    for (const second of [
      { truncated: "```html\n<script>" },
      "no file here",
      new Error("service down"),
    ]) {
      const { result } = await build(scripted(MADE_UP, second).chat, {
        transientRetries: 0,
      });
      expect(script(result.tool)).toContain("lab.mic.onNote");
    }
  });

  it("fixes a lint problem and a made-up name in the same correction, and can be turned off", async () => {
    const both = reply("lab.mic.onNote(() => {}); eval('1');");
    const twice = scripted(both, FIXED);
    const { attempts } = await build(twice.chat);
    const correction = JSON.stringify(twice.requests[1]!.messages.at(-1));
    expect(correction).toContain("lab.mic.onNote");
    expect(correction).toContain("eval and new Function are blocked.");
    expect(attempts[0]!.problems).toEqual(["lint", "unknown-sdk-name"]);

    const off = scripted(MADE_UP);
    const { result } = await build(off.chat, { nameCheck: false });
    expect(off.requests).toHaveLength(1);
    expect(script(result.tool)).toContain("lab.mic.onNote");
  });

  it("labels a repair's first call with the kinds of error the tool reported", async () => {
    const attempts: AttemptRecord[] = [];
    await generateTool(
      {
        mode: "repair",
        base: parseToolFile(
          `<script type="application/lab-manifest">{"id":"mine","version":1,"sdkVersion":"0","title":"Mine","category":"Rhythm"}</script><script>lab.clock.bpm = 80;</script>`,
        ),
        errors: [
          "TypeError: lab.mic.onNote is not a function",
          "ReferenceError: score is not defined",
        ],
      },
      {
        chat: scripted(FIXED).chat,
        sources,
        onAttempt: (a) => attempts.push(a),
      },
    );
    expect(attempts[0]).toMatchObject({
      role: "repair",
      errorKinds: ["sdk-not-a-function", "not-defined"],
    });
  });
});
