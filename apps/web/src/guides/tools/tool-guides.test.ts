import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseToolFile } from "@practice-lab/protocol";
import { parseInline, type Inline } from "../../app/text/rich-text";
import { PRACTICE_PAGES, SITE_NAME } from "../../library/practice-pages/seo";
import { UNLISTED_TEMPLATES } from "../../../../../templates/catalog-status";
import { isTemplateAvailable } from "../../../../../templates/feature-flags";
import { GUIDES } from "../guides";
import { TOOL_GUIDES, toolGuideAt, toolGuidePath } from "./tool-guides";
import type { ToolGuide } from "./types";

/** The words each guide had on its `updated` day. */
const WORDS: Record<string, string> = {
  "standard-metronome": "c67c92e0",
  "chord-play-along": "06588d5a",
  "chromatic-tuner": "256ed000",
  "vocal-warm-ups": "435f0b4f",
  "trade-fours": "f66becc2",
  looper: "8ef3c86e",
  "note-reader": "ad4b3c68",
  "key-signature-reader": "2a70fab2",
  "fretboard-shapes": "2b3cf616",
  "interval-ear": "07ec0bf4",
  "groove-pads": "55172a8f",
  "polyrhythm-trainer": "4a29ec34",
  "rhythm-reading": "3bda1a5f",
  "sight-reading-listen": "81d323e9",
  "score-player": "6b3993bf",
  "song-studio": "0e9a457b",
  "tab-riff-trainer": "304fc2da",
  "staff-paper": "8fa5f0f3",
  "theory-calculator": "95f35727",
};

const repo = new URL("../../../../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, repo), "utf8");
const filesIn = (folder: string) =>
  readdirSync(new URL(folder, repo), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
    .map((file) => read(`${folder}/${file}`));

const guides = import.meta.glob<ToolGuide>("./words/*.ts", {
  eager: true,
  import: "default",
});
const wordsOf = (file: string) => guides[`./words/${file}.ts`];
const written = TOOL_GUIDES.filter(({ file }) => wordsOf(file));

/** Text as it can be compared: no tags, no line breaks, one kind of quote. */
const plain = (source: string) =>
  source
    .replace(/<\/?(?:em|strong|span|br|b|i|small)[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&minus;/g, "−")
    .replace(/&times;/g, "×")
    .replace(/[‘’]|\\'|&#39;/g, "'")
    .replace(/\s+/g, " ");

/** What every tool can show: the SDK's controls, and the bar the app puts over a tool. */
const shared = plain(
  [
    ...filesIn("packages/sdk/src/ui"),
    ...filesIn("apps/web/src/sandbox"),
    ...filesIn("apps/web/src/excerpts"),
  ].join("\n"),
);

/** Every string of a guide. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  return value && typeof value === "object"
    ? Object.values(value).flatMap(strings)
    : [];
}
const parts = (guide: ToolGuide): Inline[] =>
  strings(guide)
    .flatMap((text) => parseInline(text))
    .flatMap((part) => ("children" in part ? [part, ...part.children] : part));
const textOf = (part: Inline): string =>
  "children" in part ? part.children.map(textOf).join("") : part.text;

describe("tool guides", () => {
  it("cover every tool on the templates list", () => {
    const files = readdirSync(new URL("templates", repo))
      .filter((file) => file.endsWith(".html"))
      .map((file) => file.slice(0, -5))
      .filter(
        (file) => isTemplateAvailable(file) && !UNLISTED_TEMPLATES.has(file),
      );
    // A new tool needs a guide: an entry in tool-guides.ts and its words in words/{file}.ts.
    expect(TOOL_GUIDES.map(({ file }) => file).sort()).toEqual(files.sort());
    expect(Object.keys(guides).sort()).toEqual(
      files.map((file) => `./words/${file}.ts`).sort(),
    );
  });

  it("have a title and a summary of their own, short enough for search results", () => {
    const pages = [
      ...PRACTICE_PAGES.map((page) => page.title),
      ...GUIDES.map((guide) => guide.title),
    ];
    const titles = TOOL_GUIDES.map((guide) => guide.searchTitle ?? guide.title);
    expect(new Set([...titles, ...pages]).size).toBe(
      titles.length + new Set(pages).size,
    );
    const summaries = TOOL_GUIDES.map((guide) => guide.summary);
    expect(new Set(summaries).size).toBe(summaries.length);
    for (const { file, title, searchTitle, summary } of TOOL_GUIDES) {
      expect(title.length, `${file} title`).toBeLessThanOrEqual(40);
      expect(
        `${searchTitle ?? title} · ${SITE_NAME}`.length,
        `${file} search title`,
      ).toBeLessThanOrEqual(62);
      expect(summary.length, `${file} summary`).toBeLessThanOrEqual(160);
      expect(summary.length, `${file} summary`).toBeGreaterThan(90);
      // The first heading in the text says something the page's heading above it doesn't.
      expect(wordsOf(file)?.start.title).not.toBe(title);
    }
  });

  it.each(written)("$file: explains every setting it has", ({ file }) => {
    const { manifest } = parseToolFile(read(`templates/${file}.html`));
    const explained = wordsOf(file)!.controls.flatMap((group) =>
      group.items.flatMap((item) => item.settings ?? []),
    );
    expect([...new Set(explained)].sort()).toEqual(
      (manifest.settings ?? []).map((setting) => setting.key).sort(),
    );
  });

  // In a guide, bold is only for what the musician can read on the screen, so a renamed or removed control fails here.
  it.each(written)("$file: names only what the tool shows", ({ file }) => {
    const guide = wordsOf(file)!;
    const screen = plain(read(`templates/${file}.html`)) + shared;
    const names = [
      ...guide.controls.flatMap((group) =>
        group.items.filter((item) => !item.unnamed).map((item) => item.name),
      ),
      ...parts(guide)
        .filter((part) => part.kind === "strong")
        .map(textOf),
    ];
    const missing = names.filter((name) => !screen.includes(plain(name)));
    expect([...new Set(missing)]).toEqual([]);
  });

  it.each(written)("$file: links to pages that exist", ({ file }) => {
    const pages = new Set([
      ...GUIDES.map((guide) => `/guides/${guide.slug}`),
      ...TOOL_GUIDES.map(toolGuidePath),
      ...PRACTICE_PAGES.map((page) => `/practice/${page.slug}`),
      "/accuracy",
      "/pricing",
      "/privacy",
    ]);
    for (const part of parts(wordsOf(file)!))
      if (part.kind === "link")
        expect(pages.has(part.href), part.href).toBe(true);
  });

  // A changed guide needs its day in tool-guides.ts and its new words here. For a comma or a spelling, only the words.
  it.each(TOOL_GUIDES)("$file: says when its words last changed", (entry) => {
    const words = createHash("sha256")
      .update(JSON.stringify([entry.title, entry.summary, wordsOf(entry.file)]))
      .digest("hex")
      .slice(0, 8);
    expect(words, "Set `updated` in tool-guides.ts, then WORDS here").toBe(
      WORDS[entry.file],
    );
    for (const day of [entry.published, entry.updated])
      expect(new Date(day).toISOString().slice(0, 10)).toBe(day);
    expect(entry.published <= entry.updated).toBe(true);
  });

  it("are found by their address", () => {
    for (const guide of TOOL_GUIDES)
      expect(toolGuideAt(toolGuidePath(guide).split("/").pop()!)).toBe(guide);
    expect(toolGuideAt("practice-with-a-gap-click")).toBeUndefined();
  });
});
