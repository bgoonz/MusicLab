import { readFileSync } from "node:fs";
import { MediaOfferSchema } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { UNLISTED_TEMPLATES } from "../../../../../templates/catalog-status";
import { isTemplateAvailable } from "../../../../../templates/feature-flags";
import { TEMPLATES } from "../../library/templates/templates";
import { handToTool, takeHanded } from "./handed";
import { DEFAULT_TOOLS, defaultToolFor } from "./open-in";

const source = (file: string) =>
  readFileSync(
    new URL(`../../../../../templates/${file}.html`, import.meta.url),
    "utf8",
  );
const manifest = (file: string) =>
  JSON.parse(
    /<script type="application\/lab-manifest">([\s\S]*?)<\/script>/.exec(
      source(file),
    )![1]!,
  ) as { title: string; permissions?: string[]; excerpt?: boolean };

describe("the tool each kind of file opens in", () => {
  it.each(DEFAULT_TOOLS.map((tool) => [tool.title, tool] as const))(
    "%s is one of ours, in the list, and takes them",
    (title, tool) => {
      expect(TEMPLATES.map(({ file }) => file)).toContain(tool.file);
      expect(isTemplateAvailable(tool.file)).toBe(true);
      expect(UNLISTED_TEMPLATES.has(tool.file)).toBe(false);
      expect(manifest(tool.file).title).toBe(title);
      if (tool.by === "player") {
        expect(manifest(tool.file).permissions).toContain("media");
        // The same offer the tool makes when Open is pressed in it.
        const offer = /\.offer\(\{[\s\S]*?\n {6}\}\)/.exec(
          source(tool.file),
        )![0];
        expect(offer).toContain('kind: "any"');
        expect(offer).toContain("stems: true");
        expect(offer).toContain("compact: !playerShown");
        expect(offer).toContain("loop: false");
        expect(MediaOfferSchema.safeParse(tool.offer).success).toBe(true);
      } else {
        const html = source(tool.file);
        // The tool has one file input, so this is the one it opens with.
        const inputs = [...html.matchAll(/<input[^>]*type="file"[^>]*>/g)];
        expect(inputs).toHaveLength(1);
        const [input] = inputs[0]!;
        if (tool.by === "passage")
          expect(manifest(tool.file).excerpt).toBe(true);
        else {
          expect(input).toContain(`id="${tool.input}"`);
          expect(html).toContain(`>${tool.button}</button>`);
        }
        const accept = /accept="([^"]*)"/.exec(input)![1]!;
        for (const ext of tool.extensions)
          expect(accept.split(",")).toContain(`.${ext}`);
      }
    },
  );

  it("names one for each kind, whatever the case, and none for the rest", () => {
    const opens = (name: string) => defaultToolFor(name)?.file ?? null;
    expect(opens("Take 1.WAV")).toBe("song-studio");
    expect(opens("Lesson.mov")).toBe("song-studio");
    expect(opens("Riff.gp5")).toBe("tab-riff-trainer");
    expect(opens("Tune.MusicXML")).toBe("score-player");
    expect(opens("Groove.mid")).toBe("sight-reading-listen");
    for (const name of [
      "Backup.json",
      "Plan.ics",
      "Page.pdf",
      "Photo.png",
      "Notes.txt",
      "Tool.html",
      "Tools.zip",
      "wav",
    ])
      expect(opens(name)).toBeNull();
    // No kind of file has two.
    const all = DEFAULT_TOOLS.flatMap((tool) => tool.extensions);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("handing a file to the tool that opens next", () => {
  const studio = defaultToolFor("a.wav")!;
  const file = new File(["la"], "a.wav");

  it("happens once", () => {
    handToTool(studio, file);
    expect(takeHanded("song-studio")).toMatchObject({ file, tool: studio });
    expect(takeHanded("song-studio")).toBeNull();
  });

  it("is only for that tool, and lets the file go when another opens", () => {
    handToTool(studio, file);
    expect(takeHanded("looper")).toBeNull();
    expect(takeHanded("song-studio")).toBeNull();
  });

  it("keeps the last of two presses", () => {
    const second = new File(["lo"], "b.wav");
    handToTool(studio, file);
    handToTool(studio, second);
    expect(takeHanded("song-studio")!.file).toBe(second);
    expect(takeHanded("song-studio")).toBeNull();
  });

  it("isn't kept for a tool opened much later", () => {
    handToTool(studio, file, 0);
    expect(takeHanded("song-studio", 60_000)).toBeNull();
  });
});
