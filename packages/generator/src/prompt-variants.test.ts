// Arm B's example list against the real templates, so it can't quietly rot when templates are
// renamed, removed or gain capabilities no curated example shows.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildSystemPrompt,
  CURATED_EXAMPLES_V1,
  examplesFor,
  promptVersion,
  RETIRED_EXAMPLES,
  selectionCoverage,
  templateCapabilities,
} from "./index";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const templates = readdirSync(`${root}templates`)
  .filter((file) => file.endsWith(".html"))
  .map((file) => ({
    file,
    source: readFileSync(`${root}templates/${file}`, "utf8"),
  }));
const examples = readdirSync(`${root}packages/generator/examples`)
  .filter((f) => f.endsWith(".html"))
  .map((file) => ({
    file,
    source: readFileSync(`${root}packages/generator/examples/${file}`, "utf8"),
  }));
const sources = { reference: "r", conventions: "c", templates, examples };

/**
 * Shown by one template each and left to the reference (prompt-variants.ts says why). lab.voicings
 * joined them on 10 December 2026: the curated template that showed it (functional-ear) was removed.
 * Whether to add one that does is open (docs/plans/template-reduction.md, Notes).
 */
const LEFT_TO_THE_REFERENCE = [
  "lab.randomizer",
  "lab-sheet",
  "lab.pdf",
  "lab.voicings",
  // Checking the output's timing: the app does it by itself, so few tools need them; REFERENCE.md shows both.
  "lab-timing",
  "lab.timing",
  // Built-in templates only (Staff Reader and Writer open each other); not in the reference either.
  "lab.canOpenTool",
  "lab.openTool",
  // A retired built-in tool's saved data, for the template that replaced it (I-9, J-7).
  "lab.carried",
  // Full page: Song Studio only (18 December); REFERENCE.md shows it.
  "lab.view",
  // Song Studio only (20 December): a tap's place in the recording, less the output's delay; REFERENCE.md shows it.
  "lab.timing",
];

describe("curated examples (arm B)", () => {
  it("shows a merged template by the one-tool version kept in packages/generator/examples/", () => {
    const files = new Set(templates.map((t) => t.file));
    for (const example of examples) {
      // Only for a template that a merge made longer (its one-tool version, for the curated arms and the
      // lean prompt's candidates), or one whose template was merged away (RETIRED_EXAMPLES), kept in the
      // archive too.
      if (RETIRED_EXAMPLES.includes(example.file)) {
        expect(files, example.file).not.toContain(example.file);
        expect(
          existsSync(`${root}docs/archive/retired-templates/${example.file}`),
          example.file,
        ).toBe(true);
      } else {
        expect(files, example.file).toContain(example.file);
        expect(
          templates.find((t) => t.file === example.file)!.source.length,
          example.file,
        ).toBeGreaterThan(example.source.length);
      }
      const id = example.file.replace(/\.html$/, "");
      expect(example.source, example.file).toContain(`"id": "${id}"`);
    }
    for (const file of RETIRED_EXAMPLES)
      expect(examples.map((e) => e.file)).toContain(file);
    const shown = examplesFor(templates, "curated-v1", examples);
    for (const example of examples)
      if (CURATED_EXAMPLES_V1.includes(example.file))
        expect(shown.find((t) => t.file === example.file)?.source).toBe(
          example.source,
        );
    // The full arm still shows every template as shipped.
    expect(
      examplesFor(templates, "full", examples).find(
        (t) => t.file === "interval-ear.html",
      )?.source,
    ).toBe(templates.find((t) => t.file === "interval-ear.html")!.source);
  });

  it("names templates that exist, or examples whose template was merged away", () => {
    const files = new Set(templates.map((t) => t.file));
    expect(
      CURATED_EXAMPLES_V1.filter(
        (f) => !files.has(f) && !RETIRED_EXAMPLES.includes(f),
      ),
    ).toEqual([]);
    expect(examplesFor(templates, "curated-v1", examples)).toHaveLength(
      CURATED_EXAMPLES_V1.length,
    );
  });

  it("shows every namespace, element and permission the templates use, but the ones left out", () => {
    const all = new Set(
      templates.flatMap((t) => [...templateCapabilities(t.source)]),
    );
    // Top level only: lab.x, lab-*, perm:* (members like lab.clock.bpm are the reference's job).
    const topLevel = [...all].filter((c) => c.split(".").length <= 2);
    const { missing } = selectionCoverage(
      topLevel,
      examplesFor(templates, "curated-v1", examples),
    );
    expect(missing.sort()).toEqual([...LEFT_TO_THE_REFERENCE].sort());
  });

  it("is a byte-stable prefix much smaller than the full one", async () => {
    const full = buildSystemPrompt(sources, "full");
    const curated = buildSystemPrompt(sources, "curated-v1");
    expect(
      buildSystemPrompt(
        { ...sources, templates: [...templates].reverse() },
        "curated-v1",
      ),
    ).toBe(curated);
    expect(curated.length).toBeLessThan(full.length * 0.4);
    const a = await promptVersion(curated, "curated-v1", CURATED_EXAMPLES_V1);
    const b = await promptVersion(full, "full", []);
    expect(a.sha256).not.toBe(b.sha256);
    expect(a.bytes).toBe(Buffer.byteLength(curated));
  });
});

describe("template capabilities", () => {
  it("reads calls, elements and permissions", () => {
    const caps = templateCapabilities(
      `<script type="application/lab-manifest">{"permissions": ["microphone", "record"]}</script><lab-tuner></lab-tuner><script>lab.mic.start(); lab.takes.record()</script>`,
    );
    expect([...caps].sort()).toEqual(
      [
        "lab-tuner",
        "lab.mic",
        "lab.mic.start",
        "lab.takes",
        "lab.takes.record",
        "perm:microphone",
        "perm:record",
      ].sort(),
    );
  });
});
