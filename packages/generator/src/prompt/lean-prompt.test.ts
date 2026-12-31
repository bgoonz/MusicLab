// The smaller prompt, lean-v1 (lean-prompt.ts), against the real reference and templates: every part of
// the reference can reach a request, every capability a template uses has a home, and the result is
// about a third of today's prompt.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import {
  LEAN_DEFAULT_EXAMPLES,
  leanExamples,
  leanSelection,
  requestCapabilities,
  sectionsFor,
  splitReference,
} from "./lean-prompt";
import { buildMessages, buildSystemPrompt } from "./prompt";
import {
  DEFAULT_PROMPT_VARIANT,
  templateCapabilities,
} from "./prompt-variants";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const reference = readFileSync(`${root}packages/sdk/REFERENCE.md`, "utf8");
const conventions = readFileSync(`${root}templates/README.md`, "utf8");
const templates = readdirSync(`${root}templates`)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({
    file,
    source: readFileSync(`${root}templates/${file}`, "utf8"),
  }));
const sources = { reference, conventions, templates };

/** The whole request as the model gets it: system blocks and the user turn. */
function size(messages: ReturnType<typeof buildMessages>) {
  return messages.reduce(
    (n, m) =>
      n +
      (typeof m.content === "string"
        ? m.content.length
        : m.content.reduce(
            (k, part) => k + (part.type === "text" ? part.text.length : 0),
            0,
          )),
    0,
  );
}
const create = (prompt: string) => ({ mode: "create" as const, prompt });
const headings = (prompt: string) =>
  leanSelection(sources, create(prompt)).sections.map((s) => s.heading);

describe("lean-v1: the reference split", () => {
  const sections = splitReference(reference);

  it("loses nothing: core and chosen sections together are the whole reference", () => {
    const joined = sections.map((s) => s.text).join("");
    expect(joined.replace(/\s/g, "")).toBe(reference.replace(/\s/g, ""));
  });

  it("can choose every section outside the core", () => {
    const orphans = sections
      .filter((s) => !s.core && !s.capabilities.length)
      .map((s) => s.heading);
    expect(orphans).toEqual([]);
  });

  it("has a home for every capability any template uses", () => {
    const core = new Set(
      [
        "clock",
        "sound",
        "random",
        "score",
        "save",
        "load",
        "settings",
        "result",
        "announce",
        "view",
        "tool",
      ].map((n) => `lab.${n}`),
    );
    const homeless: string[] = [];
    for (const { file, source } of templates)
      for (const cap of templateCapabilities(source)) {
        if (cap.startsWith("perm:") || cap.startsWith("lab-")) continue;
        // Host calls only built-in templates can use (false for a tool built with AI), left out of
        // the reference on purpose (as prompt-variants.test.ts's LEFT_TO_THE_REFERENCE).
        if (
          cap === "lab.openTool" ||
          cap === "lab.canOpenTool" ||
          cap === "lab.carried"
        )
          continue;
        const space = cap.split(".").slice(0, 2).join(".");
        if (core.has(space)) continue;
        if (!sectionsFor(reference, [cap]).length)
          homeless.push(`${file}: ${cap}`);
      }
    expect([...new Set(homeless)]).toEqual([]);
  });

  it("keeps a core of about 50k characters, shared byte for byte by every request", () => {
    const core = sections.filter((s) => s.core);
    const chars = core.reduce((n, s) => n + s.text.length, 0);
    expect(chars).toBeGreaterThan(35_000);
    expect(chars).toBeLessThan(60_000);
    for (const heading of [
      "What the SDK gives you",
      "Combining capabilities",
      "`lab.clock`",
      "`lab.score`",
      "UI components",
    ])
      expect(core.some((s) => s.heading.startsWith(heading))).toBe(true);
    const a = buildMessages(sources, create("a metronome"), "lean-v1");
    const b = buildMessages(
      sources,
      {
        mode: "refine",
        prompt: "slower",
        base: parseToolFile(templates[0]!.source),
      },
      "lean-v1",
    );
    const text = (m: ReturnType<typeof buildMessages>) =>
      (m[0]!.content as { text: string }[])[0]!.text;
    expect(text(a)).toBe(text(b));
    expect(text(a)).toBe(buildSystemPrompt(sources, "lean-v1"));
    expect(text(a)).not.toContain("<template file=");
  });
});

describe("lean-v1: what a request gets", () => {
  it("reads what a request asks for, forms of words included", () => {
    const caps = requestCapabilities(
      "Strumming patterns over a backing band, tuning my ukulele, recording takes and singing",
    );
    for (const cap of [
      "lab.patterns",
      "lab.band",
      "lab.tuning",
      "lab.takes",
      "lab.mic",
    ])
      expect(caps.has(cap)).toBe(true);
    // Phrases that don't mean what their words do.
    const typed = requestCapabilities(
      "I play them with F and J on my computer keyboard, within a target band",
    );
    expect(typed.has("lab.midi")).toBe(false);
    expect(typed.has("lab.band")).toBe(false);
  });

  it("reads a request with a word that every JavaScript object has: Spanish for builder", () => {
    expect([
      ...requestCapabilities("Constructor de acordes para guitarra"),
    ]).toEqual([...requestCapabilities("de acordes para guitarra")]);
  });

  it("lean-v2 drops the contributor catalogue and caches only the shared core; lean-v1 is as it was", () => {
    const system = buildSystemPrompt(sources, "lean-v2");
    expect(system).toContain("## Conventions");
    expect(system).not.toContain("## Adding a template");
    expect(system.length).toBeLessThan(90_000);
    expect(buildSystemPrompt(sources, "lean-v1")).toContain(conventions.trim());
    const parts = (variant: "lean-v1" | "lean-v2") =>
      buildMessages(sources, create("a drone"), variant)[0]!.content as {
        text: string;
        cache_control?: unknown;
      }[];
    const [old, short] = [parts("lean-v1"), parts("lean-v2")];
    expect(old.map((p) => !!p.cache_control)).toEqual([true, true]);
    expect(short.map((p) => !!p.cache_control)).toEqual([true, false]);
    expect(short[1]!.text).toBe(old[1]!.text);
  });

  it("gives a new tool the sections its words call for and two or three examples", () => {
    expect(
      headings("A MIDI keyboard sight-reading drill on the grand staff"),
    ).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^`lab\.midi`/),
        expect.stringMatching(/^`lab\.notation`/),
        expect.stringMatching(/^`lab\.reading`/),
        expect.stringMatching(/^`<lab-score>`/),
      ]),
    );
    expect(headings("a looper with overdubs")).toEqual(
      expect.arrayContaining([expect.stringMatching(/^`lab\.looper`/)]),
    );
    const { examples } = leanSelection(
      sources,
      create("a tuner for my violin"),
    );
    expect(examples.length).toBeGreaterThanOrEqual(1);
    expect(examples.length).toBeLessThanOrEqual(3);
    expect(examples.map((t) => t.file)).toContain("chromatic-tuner.html");
  });

  it("says how to make the file a request wants to download", () => {
    for (const prompt of [
      "A drum groove maker with a button to download the groove as a MIDI file",
      "A backing track maker I can export as a WAV",
      "A printable worksheet of scales",
    ]) {
      const text = leanSelection(sources, create(prompt))
        .sections.map((s) => s.text)
        .join("");
      for (const call of ["lab.notation.toMidi", "lab.render.wav", "lab.pdf"])
        expect(text, `${prompt}: ${call}`).toContain(`### \`${call}(`);
    }
    // Opening a file is another matter, and most notation tools save nothing.
    expect(
      headings("A backing track maker I can export as a WAV"),
    ).not.toContain("`lab.files`: opening the musician's files");
    expect(headings("Write chords on a staff")).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/^`lab\.export`/)]),
    );
  });

  it("never leaves a new tool without examples, and follows a brief's choice first", () => {
    const vague = leanSelection(sources, create("help me get better"));
    expect(vague.examples.length).toBeGreaterThan(0);
    // The usual defaults exist (a template merge that removes one should rename it here)…
    for (const file of LEAN_DEFAULT_EXAMPLES)
      expect(
        templates.some((t) => t.file === file),
        file,
      ).toBe(true);
    // …and without them a vague request still gets a timed, scored example.
    const without = templates.filter(
      (t) => !LEAN_DEFAULT_EXAMPLES.includes(t.file),
    );
    expect(leanExamples("help me", new Set(), without).length).toBeGreaterThan(
      0,
    );
    expect(leanExamples("help me", new Set(), [])).toEqual([]);
    const briefed = leanExamples("anything", new Set(), templates, [
      "groove-pads.html",
    ]);
    expect(briefed[0]!.file).toBe("groove-pads.html");
  });

  it("gives a change or fix the sections its tool uses and no examples", () => {
    const looper = templates.find((t) => t.file === "looper.html")!;
    const selection = leanSelection(sources, {
      mode: "refine",
      prompt: "make the pedal bigger",
      base: parseToolFile(looper.source),
    });
    expect(selection.examples).toEqual([]);
    expect(selection.sections.map((s) => s.heading)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^`lab\.looper`/)]),
    );
  });

  it("comes to about a third of today's prompt or less, for typical requests", () => {
    const today = size(
      buildMessages(sources, create("a metronome"), "curated-v1-picked"),
    );
    for (const prompt of [
      "A metronome that drops out for two bars so I can check my time",
      "Ear training for intervals that remembers which ones I miss",
      "Play along with a ii-V-I backing in all keys and record myself",
      "A MIDI keyboard sight-reading drill",
    ]) {
      const lean = size(buildMessages(sources, create(prompt), "lean-v1"));
      expect(lean, prompt).toBeLessThan(today * 0.4);
    }
  });

  it("is the default (switched on after run 1, 11 December)", () => {
    expect(DEFAULT_PROMPT_VARIANT).toBe("lean-v1");
  });
});
