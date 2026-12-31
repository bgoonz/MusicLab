import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HostToSandboxSchema,
  OutputSchema,
  GenerateRequestSchema,
  LIMITS,
  PROMPT_IMAGE_LIMITS,
  SandboxToHostSchema,
  ToolFileError,
  embedToolSource,
  YouTubeRequestSchema,
  jsonByteLength,
  parseToolFile,
  serializeToolFile,
  youtubeVideoId,
} from "./index";

const manifest = {
  id: "demo-tool",
  version: 1,
  sdkVersion: "0",
  title: "Demo",
  description: "A demo tool.",
  category: "Metronome",
};

const file = (
  json: unknown,
  body = "<p>Hello</p>\n<script>lab.clock.bpm = 90;</script>",
) =>
  `<script type="application/lab-manifest">${JSON.stringify(json)}</script>\n${body}`;

describe("tool files", () => {
  it("parses the manifest and keeps the rest as html", () => {
    const tool = parseToolFile(file(manifest));
    expect(tool.manifest).toMatchObject({
      id: "demo-tool",
      title: "Demo",
      permissions: [],
    });
    expect(tool.html).toBe(
      "<p>Hello</p>\n<script>lab.clock.bpm = 90;</script>",
    );
  });

  it("round-trips through serialize", () => {
    const tool = parseToolFile(file(manifest));
    expect(parseToolFile(serializeToolFile(tool))).toEqual(tool);
  });

  it("escapes < in the manifest so it cannot close the script tag", () => {
    const base = parseToolFile(file(manifest));
    const text = serializeToolFile({
      ...base,
      manifest: { ...base.manifest, description: "a </script> b" },
    });
    expect(text.match(/<\/script>/g)).toHaveLength(2);
    expect(parseToolFile(text).manifest.description).toBe("a </script> b");
  });

  it("rejects a missing manifest", () => {
    expect(() => parseToolFile("<p>no manifest</p>")).toThrow(ToolFileError);
  });

  it("rejects invalid JSON", () => {
    expect(() =>
      parseToolFile('<script type="application/lab-manifest">{oops</script>'),
    ).toThrow(/not valid JSON/);
  });

  it("reports which manifest fields are wrong", () => {
    expect(() =>
      parseToolFile(file({ ...manifest, id: "Bad ID", category: "Polka" })),
    ).toThrow(/id:.*category:/s);
  });

  it("rejects unknown permissions and wrong sdk versions", () => {
    expect(() =>
      parseToolFile(file({ ...manifest, permissions: ["camera"] })),
    ).toThrow(ToolFileError);
    expect(() => parseToolFile(file({ ...manifest, sdkVersion: "9" }))).toThrow(
      ToolFileError,
    );
  });

  it("rejects oversized tools", () => {
    expect(() =>
      parseToolFile(file(manifest, "x".repeat(LIMITS.toolHtmlBytes + 1))),
    ).toThrow(ToolFileError);
  });

  it("reads the original tool out of an export wrapper", () => {
    const tool = parseToolFile(
      file(manifest, "<p>Hi</p>\n<script>lab.clock.bpm = 90;</script>"),
    );
    const wrapped = `<!DOCTYPE html><style>.page{}</style><script type="application/lab-tool">\n${embedToolSource(serializeToolFile(tool))}\n</script><script>player()</script>`;
    expect(wrapped).not.toContain("</script>\n</script>");
    expect(parseToolFile(wrapped)).toEqual(tool);
  });

  it("keeps a closing tag the tool's own code writes with a backslash", () => {
    const tool = parseToolFile(
      file(
        manifest,
        String.raw`<script>const page = "<script>1<\/script>";</script>`,
      ),
    );
    const embedded = embedToolSource(serializeToolFile(tool));
    // Nothing inside the wrapper may end it early.
    expect(embedded).not.toMatch(/<\/script/i);
    expect(
      parseToolFile(
        `<script type="application/lab-tool">\n${embedded}\n</script>`,
      ),
    ).toEqual(tool);
  });
});

describe("YouTube player requests", () => {
  const videoId = "M7lc1UVf-VE";
  const offer = (video: unknown) =>
    YouTubeRequestSchema.safeParse({ action: "show", video });

  it("extracts only the video ID from supported links", () => {
    for (const source of [
      videoId,
      `https://www.youtube.com/watch?v=${videoId}&t=12`,
      `https://youtu.be/${videoId}`,
      `https://m.youtube.com/shorts/${videoId}`,
      `https://www.youtube.com/live/${videoId}`,
      `https://www.youtube-nocookie.com/embed/${videoId}`,
    ])
      expect(youtubeVideoId(source)).toBe(videoId);
    expect(
      youtubeVideoId(`https://youtube.com.example/watch?v=${videoId}`),
    ).toBeNull();
    expect(
      youtubeVideoId(`https://youtube.com@evil.example/watch?v=${videoId}`),
    ).toBeNull();
  });

  it("accepts the other link forms people paste, with extra query parameters", () => {
    for (const source of [
      `https://youtu.be/${videoId}?si=AbCdEf12345&t=42`,
      `https://www.youtube.com/shorts/${videoId}?feature=share`,
      `https://youtube.com/shorts/${videoId}/`,
      `https://music.youtube.com/watch?v=${videoId}&list=RDAMVM${videoId}`,
      `https://m.youtube.com/watch?app=desktop&v=${videoId}&feature=youtu.be`,
      `https://www.youtube.com/embed/${videoId}?start=30&autoplay=1`,
      `https://www.youtube.com/v/${videoId}?version=3`,
      `https://www.youtube.com/watch?feature=shared&v=${videoId}#t=1m2s`,
      `  https://www.youtube.com/watch?v=${videoId}  `,
      `http://www.youtube.com/watch?v=${videoId}`,
      `youtu.be/${videoId}`,
      `www.youtube.com/watch?v=${videoId}`,
      `music.youtube.com/watch?v=${videoId}`,
      `HTTPS://WWW.YOUTUBE.COM/watch?v=${videoId}`,
    ])
      expect(youtubeVideoId(source), source).toBe(videoId);
  });

  it("rejects links that only look like YouTube", () => {
    for (const source of [
      `https://www.youtube.com/watch?v=${videoId.slice(1)}`,
      `https://www.youtube.com/watch?v=${videoId}x`,
      `https://www.youtube.com/channel/${videoId}`,
      `https://www.youtube.com/playlist?list=PL${videoId}`,
      `https://notyoutube.com/watch?v=${videoId}`,
      `https://music.youtube.com.evil.example/watch?v=${videoId}`,
      `https://www.youtube.com:8080/watch?v=${videoId}`,
      `ftp://youtu.be/${videoId}`,
      `javascript:alert("${videoId}")`,
      `https://youtu.be/${videoId}/extra`,
      "",
    ])
      expect(youtubeVideoId(source), source).toBeNull();
  });

  it("validates IDs and playback options at the host boundary", () => {
    expect(offer({ videoId, start: 12, end: 28 }).success).toBe(true);
    expect(offer({ videoId, loop: true }).success).toBe(true);
    expect(offer({ videoId: `https://youtu.be/${videoId}` }).success).toBe(
      false,
    );
    expect(offer({ videoId: "M7lc1UVf-V\n" }).success).toBe(false);
    expect(offer({ videoId, start: 28, end: 12 }).success).toBe(false);
    expect(
      offer({ videoId, start: 2.5, end: 12, loop: true, rate: 1.22 }).success,
    ).toBe(true);
    expect(offer({ videoId, rate: 0 }).success).toBe(false);
  });
});

describe("build pictures", () => {
  it("accepts a few JPEG pictures on a build and rejects anything else", () => {
    const jpeg = "data:image/jpeg;base64,/9j/4AAQ";
    expect(
      GenerateRequestSchema.safeParse({
        mode: "create",
        prompt: "like this",
        images: [jpeg],
      }).success,
    ).toBe(true);
    expect(
      GenerateRequestSchema.safeParse({ mode: "create", prompt: "x" }).success,
    ).toBe(true);
    expect(
      GenerateRequestSchema.safeParse({
        mode: "create",
        prompt: "x",
        images: Array(PROMPT_IMAGE_LIMITS.maxCount + 1).fill(jpeg),
      }).success,
    ).toBe(false);
    expect(
      GenerateRequestSchema.safeParse({
        mode: "create",
        prompt: "x",
        images: ["data:image/svg+xml;base64,PHN2Zy8+"],
      }).success,
    ).toBe(false);
    expect(
      GenerateRequestSchema.safeParse({
        mode: "create",
        prompt: "x",
        images: ["x".repeat(PROMPT_IMAGE_LIMITS.maxDataUrlChars + 1)],
      }).success,
    ).toBe(false);
  });
});

describe("sandbox messages", () => {
  it("accepts well-formed messages", () => {
    expect(
      SandboxToHostSchema.safeParse({ type: "ready", sdkVersion: "0" }).success,
    ).toBe(true);
    expect(
      SandboxToHostSchema.safeParse({
        type: "request",
        id: 1,
        method: "storage.save",
        params: { a: 1 },
      }).success,
    ).toBe(true);
    expect(
      SandboxToHostSchema.safeParse({
        type: "activity",
        source: "clock",
        active: true,
      }).success,
    ).toBe(true);
    expect(
      SandboxToHostSchema.safeParse({
        type: "activity",
        source: "sound",
        active: true,
      }).success,
    ).toBe(true);
  });

  it("only takes activity the SDK reports (the host listens to the mic, MIDI and players itself)", () => {
    expect(
      SandboxToHostSchema.safeParse({
        type: "activity",
        source: "microphone",
        active: true,
      }).success,
    ).toBe(false);
    expect(
      SandboxToHostSchema.safeParse({
        type: "activity",
        source: "clock",
        active: "yes",
      }).success,
    ).toBe(false);
  });

  it("rejects unknown types, methods and oversized text", () => {
    expect(
      SandboxToHostSchema.safeParse({
        type: "navigate",
        url: "https://example.com",
      }).success,
    ).toBe(false);
    expect(
      SandboxToHostSchema.safeParse({
        type: "request",
        id: 1,
        method: "auth.token",
      }).success,
    ).toBe(false);
    expect(
      SandboxToHostSchema.safeParse({
        type: "console",
        level: "log",
        message: "x".repeat(LIMITS.logChars + 1),
      }).success,
    ).toBe(false);
  });

  it("measures JSON size and flags unserializable values", () => {
    expect(jsonByteLength({ a: "é" })).toBe(10);
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(jsonByteLength(circular)).toBe(Infinity);
    expect(jsonByteLength(undefined)).toBe(Infinity);
  });
});

describe("output timing messages (lab.timing)", () => {
  /** A real init message, as the 1.0 app sends it (fixtures/app-1.0.json). */
  const init = (
    JSON.parse(
      readFileSync(new URL("./fixtures/app-1.0.json", import.meta.url), "utf8"),
    ) as { hostToSandbox: { type: string }[] }
  ).hostToSandbox.find((message) => message.type === "init")!;

  it("parses an init with the output, and one without it", () => {
    const output = { kind: "bluetooth", offsetMs: 186, guessMs: 150 };
    const parsed = HostToSandboxSchema.safeParse({ ...init, output });
    expect(parsed.success).toBe(true);
    if (parsed.success && parsed.data.type === "init")
      expect(parsed.data.output).toEqual(output);
    expect(HostToSandboxSchema.safeParse(init).success).toBe(true);
    expect(
      HostToSandboxSchema.safeParse({
        ...init,
        output: { kind: "bluetooth", offsetMs: 900 },
      }).success,
    ).toBe(false);
  });

  it("parses the output and timing-measure input events", () => {
    for (const event of [
      { kind: "output", output: { kind: "speaker" } },
      { kind: "output", output: { kind: "wired", offsetMs: -20 } },
      { kind: "timing-measure" },
    ])
      expect(
        HostToSandboxSchema.safeParse({ type: "input", event }).success,
        JSON.stringify(event),
      ).toBe(true);
    expect(
      HostToSandboxSchema.safeParse({
        type: "input",
        event: { kind: "output", output: { kind: "earbuds" } },
      }).success,
    ).toBe(false);
  });

  it("drops a device name an output carries: tools never get it", () => {
    const parsed = OutputSchema.safeParse({
      kind: "bluetooth",
      offsetMs: 190,
      label: "Sam's AirPods",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ kind: "bluetooth", offsetMs: 190 });
      expect(parsed.data).not.toHaveProperty("label");
    }
    const message = HostToSandboxSchema.safeParse({
      type: "input",
      event: {
        kind: "output",
        output: { kind: "bluetooth", label: "Sam's AirPods" },
      },
    });
    expect(JSON.stringify(message.data)).not.toContain("Sam");
  });

  it("parses the sandbox's output-offset", () => {
    const message = {
      type: "output-offset",
      offsetMs: 186,
      spreadMs: 6.3,
      taps: 8,
      kind: "bluetooth",
    };
    expect(SandboxToHostSchema.safeParse(message).success).toBe(true);
    expect(
      SandboxToHostSchema.safeParse({ ...message, offsetMs: 186.5 }).success,
    ).toBe(false);
    expect(
      SandboxToHostSchema.safeParse({ ...message, offsetMs: 600 }).success,
    ).toBe(false);
  });
});
