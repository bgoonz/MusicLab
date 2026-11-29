import { describe, expect, it } from "vitest";
import {
  LIMITS,
  SandboxToHostSchema,
  ToolFileError,
  jsonByteLength,
  parseToolFile,
  serializeToolFile,
} from "./index";

const manifest = {
  id: "demo-tool",
  version: 1,
  sdkVersion: "0",
  title: "Demo",
  description: "A demo tool.",
  category: "Metronome",
};

const file = (json: unknown, body = "<p>Hello</p>\n<script>lab.clock.bpm = 90;</script>") =>
  `<script type="application/lab-manifest">${JSON.stringify(json)}</script>\n${body}`;

describe("tool files", () => {
  it("parses the manifest and keeps the rest as html", () => {
    const tool = parseToolFile(file(manifest));
    expect(tool.manifest).toMatchObject({ id: "demo-tool", title: "Demo", permissions: [] });
    expect(tool.html).toBe("<p>Hello</p>\n<script>lab.clock.bpm = 90;</script>");
  });

  it("round-trips through serialize", () => {
    const tool = parseToolFile(file(manifest));
    expect(parseToolFile(serializeToolFile(tool))).toEqual(tool);
  });

  it("escapes < in the manifest so it cannot close the script tag", () => {
    const base = parseToolFile(file(manifest));
    const text = serializeToolFile({ ...base, manifest: { ...base.manifest, description: "a </script> b" } });
    expect(text.match(/<\/script>/g)).toHaveLength(2);
    expect(parseToolFile(text).manifest.description).toBe("a </script> b");
  });

  it("rejects a missing manifest", () => {
    expect(() => parseToolFile("<p>no manifest</p>")).toThrow(ToolFileError);
  });

  it("rejects invalid JSON", () => {
    expect(() => parseToolFile('<script type="application/lab-manifest">{oops</script>')).toThrow(/not valid JSON/);
  });

  it("reports which manifest fields are wrong", () => {
    expect(() => parseToolFile(file({ ...manifest, id: "Bad ID", category: "Polka" }))).toThrow(/id:.*category:/s);
  });

  it("rejects unknown permissions and wrong sdk versions", () => {
    expect(() => parseToolFile(file({ ...manifest, permissions: ["camera"] }))).toThrow(ToolFileError);
    expect(() => parseToolFile(file({ ...manifest, sdkVersion: "9" }))).toThrow(ToolFileError);
  });

  it("rejects oversized tools", () => {
    expect(() => parseToolFile(file(manifest, "x".repeat(LIMITS.toolHtmlBytes + 1)))).toThrow(ToolFileError);
  });
});

describe("sandbox messages", () => {
  it("accepts well-formed messages", () => {
    expect(SandboxToHostSchema.safeParse({ type: "ready", sdkVersion: "0" }).success).toBe(true);
    expect(SandboxToHostSchema.safeParse({ type: "request", id: 1, method: "storage.save", params: { a: 1 } }).success).toBe(true);
  });

  it("rejects unknown types, methods and oversized text", () => {
    expect(SandboxToHostSchema.safeParse({ type: "navigate", url: "https://example.com" }).success).toBe(false);
    expect(SandboxToHostSchema.safeParse({ type: "request", id: 1, method: "auth.token" }).success).toBe(false);
    expect(SandboxToHostSchema.safeParse({ type: "console", level: "log", message: "x".repeat(LIMITS.logChars + 1) }).success).toBe(false);
  });

  it("measures JSON size and flags unserializable values", () => {
    expect(jsonByteLength({ a: "é" })).toBe(10);
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(jsonByteLength(circular)).toBe(Infinity);
    expect(jsonByteLength(undefined)).toBe(Infinity);
  });
});
