import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CHUNK_BYTES, MAX_BYTES } from "../web/src/native/save-file";

/**
 * The iOS side of package A2 of professionalization pass 3 (M-5, M-6): read from the Swift, which has no
 * test target of its own; the Xcode compile checks it builds. The web halves have their own tests
 * (native/save-file.test.ts).
 */
const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const swift = (name: string) => read(`./ios/App/App/${name}`);

/** The body of `@objc func name(...)` up to the next `@objc func` or the end of the class. */
function method(source: string, name: string): string {
  const start = source.indexOf(`@objc func ${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  const next = source.indexOf("@objc func ", start + 1);
  return source.slice(start, next === -1 ? undefined : next);
}

/** `static let name = a * b * c` as a number. */
function constant(source: string, name: string): number {
  const match = new RegExp(`static let ${name} = ([\\d\\s*]+)\\n`).exec(source);
  expect(match, name).not.toBeNull();
  return match![1]!.split("*").reduce((product, n) => product * Number(n), 1);
}

describe("Sign in with Apple (M-5)", () => {
  const plugin = swift("NativeSignInPlugin.swift");
  const apple = method(plugin, "signInWithApple");

  it("turns a second call away while the first sheet is up, without touching the first", () => {
    const busy = apple.indexOf("if self.appleCall != nil");
    expect(busy).toBeGreaterThan(-1);
    // Rejected with a code the web side says nothing about (app/account/sign-in-error.ts), then nothing else.
    expect(apple.slice(busy, apple.indexOf("return", busy))).toContain(
      'call.reject("Apple sign-in is already open.", "auth/cancelled-popup-request")',
    );
    expect(read("../web/src/app/account/sign-in-error.ts")).toContain(
      'code === "auth/cancelled-popup-request"',
    );
    // The first call is never rejected or replaced by the second.
    expect(apple).not.toContain("self.appleCall?.reject");
    expect(apple.indexOf("self.appleCall = call")).toBeGreaterThan(busy);
  });

  it("answers only the sheet it opened", () => {
    expect(
      plugin.match(
        /guard controller === appleController, let call = appleCall/g,
      ),
    ).toHaveLength(2);
  });
});

describe("saving a file (M-6)", () => {
  const plugin = swift("SaveFilePlugin.swift");

  it("takes the file in pieces the web side's size, and never a whole long take in one message", () => {
    for (const name of ["share", "begin", "append", "finish", "cancel"])
      expect(plugin).toContain(`CAPPluginMethod(name: "${name}"`);
    expect(constant(plugin, "maxChunkBytes")).toBeGreaterThanOrEqual(
      CHUNK_BYTES,
    );
    expect(constant(plugin, "maxChunkBytes")).toBeLessThanOrEqual(
      16 * 1024 * 1024,
    );
    expect(constant(plugin, "maxBytes")).toBe(MAX_BYTES);
    // The old one-message way is capped far below a long take, checked before decoding.
    expect(constant(plugin, "maxShareBytes")).toBeLessThanOrEqual(
      16 * 1024 * 1024,
    );
    const share = method(plugin, "share");
    expect(
      share.indexOf("decodedSize(base64) <= Self.maxShareBytes"),
    ).toBeLessThan(share.indexOf("Data(base64Encoded:"));
  });

  it("writes each piece to the file as it comes, and says when a file is too big", () => {
    const append = method(plugin, "append");
    expect(append).toContain("Self.maxChunkBytes");
    expect(append).toContain("entry.written + data.count <= Self.maxBytes");
    expect(append).toContain(
      '"That file is too big to save from the app.", "save/too-big"',
    );
    expect(append).toContain("handle.write(contentsOf: data)");
    // A half-sent file is deleted.
    expect(method(plugin, "cancel")).toContain("self.discard(id)");
  });
});

describe("the app's copy of the sandbox (M-6)", () => {
  const view = swift("CapacitorView.swift");
  const handler = view.slice(
    view.indexOf("final class OfflineSandboxSchemeHandler"),
  );
  const start = handler.slice(
    handler.indexOf("func webView(_ webView: WKWebView, start"),
    handler.indexOf("func webView(_ webView: WKWebView, stop"),
  );

  it("reads files off the main thread", () => {
    expect(handler).toContain(
      'DispatchQueue(label: "com.practicelabmusic.offline-sandbox"',
    );
    expect(start).not.toContain("Data(contentsOf:");
    expect(start.indexOf("reader.async")).toBeLessThan(
      start.indexOf("Self.read(file"),
    );
    // Answered on the main thread, and never after WebKit stopped the request.
    expect(start).toContain("DispatchQueue.main.async");
    expect(start).toContain("self.active.remove(id) != nil");
    expect(handler).toMatch(
      /stop urlSchemeTask: WKURLSchemeTask\) \{\s*active\.remove\(ObjectIdentifier\(urlSchemeTask\)\)/,
    );
  });

  it("honours Range with a 206, and a range past the end with a 416", () => {
    expect(start).toContain('value(forHTTPHeaderField: "Range")');
    expect(start).toContain('headers["Accept-Ranges"] = "bytes"');
    expect(start).toContain("status: 206");
    expect(start).toContain(
      'headers["Content-Range"] = "bytes \\(range.lowerBound)-\\(range.upperBound)/\\(size)"',
    );
    expect(start).toContain("status: 416");
    expect(handler).toContain("try handle.seek(toOffset:");
  });
});
