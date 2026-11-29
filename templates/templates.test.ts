import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES, parseToolFile } from "../packages/protocol/src/index";

const files = readdirSync(import.meta.dirname).filter((file) => file.endsWith(".html"));
const templates = files.map((file) => ({ file, source: readFileSync(join(import.meta.dirname, file), "utf8") }));

// Templates are what the AI learns from, so they must only use what the sandbox allows.
const FORBIDDEN = [
  { pattern: /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/, reason: "tools have no network" },
  { pattern: /localStorage|sessionStorage|indexedDB|document\.cookie/, reason: "use lab.save / lab.load" },
  { pattern: /\b(alert|confirm|prompt)\s*\(/, reason: "dialogs are blocked; show messages in the page" },
  { pattern: /\beval\s*\(|new Function\s*\(/, reason: "eval is blocked" },
  { pattern: /<script[^>]+src=|<link[^>]+href=|@import\s/, reason: "external files cannot load" },
  { pattern: /new (AudioContext|webkitAudioContext)/, reason: "use lab.sound / lab.clock" },
];

describe("templates", () => {
  it("exist", () => {
    expect(files.length).toBeGreaterThanOrEqual(11);
  });

  it("have unique ids that match their file names", () => {
    const ids = templates.map(({ file, source }) => {
      const id = parseToolFile(source).manifest.id;
      expect(`${id}.html`).toBe(file);
      return id;
    });
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cover every category", () => {
    const used = new Set(templates.map(({ source }) => parseToolFile(source).manifest.category));
    expect([...CATEGORIES].filter((category) => !used.has(category))).toEqual([]);
  });

  for (const { file, source } of templates) {
    it(`${file} is a valid tool that follows the sandbox rules`, () => {
      const tool = parseToolFile(source);
      expect(tool.manifest.description.length).toBeGreaterThan(20);
      expect(tool.manifest.instructions?.length ?? 0).toBeGreaterThan(20);
      for (const { pattern, reason } of FORBIDDEN) {
        expect(tool.html, `${file}: ${reason}`).not.toMatch(pattern);
      }
    });
  }
});
