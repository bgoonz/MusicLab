import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../sign-in/app-check", () => ({ appCheckHeaders: async () => ({}) }));
const { postStream } = await import("./builds/generation");
const { ConnectionLost } = await import("./builds/run-recovery");

/** What reading a streamed answer with this body gives. */
const read = (body: string) => {
  vi.stubGlobal("fetch", async () => new Response(body));
  return postStream<{ type: string }, string>(
    "/free/generate",
    {},
    new AbortController().signal,
    () => {},
    (event) => (event.type === "tool" ? "the tool" : undefined),
  );
};

describe("a streamed answer that stops early (10-18)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is a lost connection when it closes in the middle of a line, so the run is looked up", async () => {
    await expect(
      read('{"type":"status","message":"Writing"}\n{"type":"tool","to'),
    ).rejects.toBeInstanceOf(ConnectionLost);
  });

  it("still reads a last line with no line break, and still says a broken line before it", async () => {
    await expect(read('{"type":"tool"}')).resolves.toBe("the tool");
    await expect(read('oops\n{"type":"tool"}\n')).rejects.toBeInstanceOf(
      SyntaxError,
    );
  });
});
