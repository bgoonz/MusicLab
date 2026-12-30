// The per-request picker against the real templates: what a few typical requests add.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MAX_PICKED, pickExamples, words } from "./example-picker";
import {
  buildMessages,
  buildSystemPrompt,
  cacheControl,
  PROMPT_CACHE_TTL,
} from "./prompt";
import { CURATED_EXAMPLES_V1, exampleCandidates } from "./prompt-variants";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const templates = readdirSync(`${root}templates`)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({
    file,
    source: readFileSync(`${root}templates/${file}`, "utf8"),
  }));
const examples = readdirSync(`${root}packages/generator/examples`)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({
    file,
    source: readFileSync(`${root}packages/generator/examples/${file}`, "utf8"),
  }));
const sources = { reference: "r", conventions: "c", templates, examples };
// As pickedExamplesFor picks: a merged template as its one-tool version (packages/generator/examples/).
const pick = (text: string) =>
  pickExamples(
    text,
    exampleCandidates(templates, examples),
    CURATED_EXAMPLES_V1,
  ).map((t) => t.file);

describe("pickExamples", () => {
  it("adds the template a request is plainly about, never a core one", () => {
    expect(pick("polyrhythm 3 against 4 trainer")).toEqual([
      "polyrhythm-trainer.html",
    ]);
    expect(pick("a tuner for my violin")).toEqual(["chromatic-tuner.html"]);
    expect(
      pick("Printable blank staff paper: I choose how many staves per page"),
    ).toEqual(["staff-paper.html"]);
    expect(
      pick(
        "Show me short random phrases on a staff to sight-read on my MIDI keyboard",
      )[0],
    ).toBe("practice-randomizer.html");
    for (const file of pick("a looper, sight reading and a drone"))
      expect(CURATED_EXAMPLES_V1).not.toContain(file);
    expect(
      pick("a metronome chord ear quiz fretboard tuner").length,
    ).toBeLessThanOrEqual(MAX_PICKED);
  });

  it("adds nothing for a vague request or common words", () => {
    expect(pick("Make me something to practise what we did today.")).toEqual(
      [],
    );
    expect(pick("play some notes")).toEqual([]);
    expect(pick("")).toEqual([]);
  });

  it("trims plurals so chords meets chord", () => {
    expect([...words("Chords, scales and grooves")]).toEqual([
      "chord",
      "scale",
      "groove",
    ]);
  });
});

describe("curated-v1-picked messages", () => {
  const create = {
    mode: "create" as const,
    prompt: "polyrhythm 3 against 4 trainer",
  };

  it("keeps curated-v1's cached core byte for byte and adds the picks after it", () => {
    const [system] = buildMessages(sources, create, "curated-v1-picked");
    const parts = system!.content as {
      text: string;
      cache_control?: unknown;
    }[];
    expect(parts[0]!.text).toBe(buildSystemPrompt(sources, "curated-v1"));
    expect(parts[0]!.cache_control).toEqual(cacheControl(PROMPT_CACHE_TTL));
    expect(parts[1]!.text).toContain(
      '<template file="polyrhythm-trainer.html">',
    );
    // OpenRouter's documented 5-minute breakpoint has no ttl field.
    expect(parts[1]!.cache_control).toEqual({ type: "ephemeral" });
  });

  it("adds nothing to a refine, a vague request or another variant", () => {
    const base = {
      manifest: { id: "x" },
      html: "<p>x</p>",
    } as never;
    for (const [request, variant] of [
      [
        { mode: "refine", prompt: "polyrhythm trainer", base },
        "curated-v1-picked",
      ],
      [{ mode: "create", prompt: "something for today" }, "curated-v1-picked"],
      [create, "curated-v1"],
    ] as const) {
      const [system] = buildMessages(sources, request as never, variant);
      expect((system!.content as unknown[]).length).toBe(1);
    }
  });
});
