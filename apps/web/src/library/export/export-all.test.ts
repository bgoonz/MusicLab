import { readFileSync } from "node:fs";
import { parseToolFile, type Tool } from "@practice-lab/protocol";
import { BASE_CSS } from "@practice-lab/sdk/styles";
import { describe, expect, it } from "vitest";
import { buildToolsZip, exportFileName } from "./files";
import { standaloneToolDocument } from "./standalone-document";
import { crc32 } from "./zip";

const pageCss = readFileSync(new URL("../../global.css", import.meta.url), "utf8");

function readZip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = new Map<string, Uint8Array>();
  let offset = 0;
  const decoder = new TextDecoder();
  while (
    offset + 4 <= bytes.length &&
    view.getUint32(offset, true) === 0x04034b50
  ) {
    const method = view.getUint16(offset + 8, true);
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const name = decoder.decode(
      bytes.subarray(offset + 30, offset + 30 + nameLength),
    );
    const start = offset + 30 + nameLength + extraLength;
    expect(method).toBe(0);
    files.set(name, bytes.slice(start, start + size));
    offset = start + size;
  }
  expect(files.size).toBeGreaterThan(0);
  return files;
}

const tool = (title: string): Tool => ({ manifest: { title } }) as Tool;

describe("export file names", () => {
  it("keeps a readable title and numbers copies", () => {
    const used = new Set<string>();
    expect(exportFileName("Fretboard Intervals", used)).toBe(
      "Fretboard Intervals.html",
    );
    expect(exportFileName("Fretboard Intervals", used)).toBe(
      "Fretboard Intervals (2).html",
    );
    expect(exportFileName("a/b:c?", used)).toBe("a b c.html");
    expect(exportFileName("  ", used)).toBe("Tool.html");
    expect(exportFileName("CON", used)).toBe("CON file.html");
  });
});

describe("tools zip", () => {
  it("stores each tool under its title and leaves the HTML unchanged", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const zip = buildToolsZip(
      [
        { title: "Bulk One", tool: tool("Bulk One") },
        { title: "Bulk One", tool: tool("Bulk Two") },
      ],
      (item) => `<html>${item.manifest.title}</html>`,
      new Date(2026, 11, 5, 12, 0, 0),
    );
    const files = readZip(zip);
    expect([...files.keys()]).toEqual(["Bulk One.html", "Bulk One (2).html"]);
    expect(new TextDecoder().decode(files.get("Bulk One.html"))).toBe(
      "<html>Bulk One</html>",
    );
    expect(new TextDecoder().decode(files.get("Bulk One (2).html"))).toBe(
      "<html>Bulk Two</html>",
    );
  });

  it("refuses an empty library", () => {
    expect(() => buildToolsZip([], () => "")).toThrow(/no tools/);
  });

  it("packs a file that imports back as the original tool", () => {
    const original = parseToolFile(
      `<script type="application/lab-manifest">{"id":"bulk-demo","version":1,"sdkVersion":"0","title":"Bulk Demo","description":"","category":"Theory"}</script><p>Hi</p>`,
    );
    const zip = buildToolsZip(
      [{ title: original.manifest.title, tool: original }],
      (item) =>
        standaloneToolDocument(item, "window.__player = true;", {
          page: pageCss,
          sdk: BASE_CSS,
        }),
    );
    const html = new TextDecoder().decode(readZip(zip).get("Bulk Demo.html"));
    expect(parseToolFile(html)).toEqual(original);
  });
});
