import { describe, expect, it, vi } from "vitest";
import type { GeneratorSources } from "@practice-lab/generator";
import { listedSources, type TemplateStatusCache } from "./template-status";

const sources: GeneratorSources = {
  reference: "ref",
  conventions: "conv",
  templates: [
    { file: "looper.html", source: "a" },
    { file: "staff-paper.html", source: "b" },
    { file: "note-reader.html", source: "c" },
  ],
};

const answer = (hidden: string[], deleted: string[]) =>
  vi.fn(async () =>
    Response.json({
      fields: {
        hidden: {
          arrayValue: {
            values: hidden.map((stringValue) => ({ stringValue })),
          },
        },
        deleted: {
          arrayValue: {
            values: deleted.map((stringValue) => ({ stringValue })),
          },
        },
      },
    }),
  );

describe("listedSources", () => {
  it("leaves hidden and deleted templates out of the AI builder's examples", async () => {
    const cache: TemplateStatusCache = { status: null, at: 0 };
    const send = answer(["looper"], ["staff-paper"]);
    const result = await listedSources(sources, {
      projectId: "demo",
      fetch: send as unknown as typeof fetch,
      now: 1_000_000,
      cache,
    });
    expect(result.templates.map((t) => t.file)).toEqual(["note-reader.html"]);
    expect(result.reference).toBe("ref");
  });

  it("reads Firestore at most once a minute, and keeps the last copy when a read fails", async () => {
    const cache: TemplateStatusCache = { status: null, at: 0 };
    const send = answer(["looper"], []);
    const options = {
      projectId: "demo",
      fetch: send as unknown as typeof fetch,
      cache,
    };
    await listedSources(sources, { ...options, now: 1_000_000 });
    await listedSources(sources, { ...options, now: 1_030_000 });
    expect(send).toHaveBeenCalledTimes(1);

    const down = vi.fn(async () => new Response("", { status: 503 }));
    const later = await listedSources(sources, {
      ...options,
      fetch: down as unknown as typeof fetch,
      now: 1_070_000,
    });
    expect(down).toHaveBeenCalledTimes(1);
    expect(later.templates.map((t) => t.file)).toEqual([
      "staff-paper.html",
      "note-reader.html",
    ]);
  });

  it("answers other requests while one request's read never settles", async () => {
    const cache: TemplateStatusCache = { status: null, at: 0 };
    const options = { projectId: "demo", cache, now: 1_000_000 };
    // Its visitor left: Cloudflare never settles what that request was waiting for.
    const never = vi.fn(() => new Promise<Response>(() => {}));
    void listedSources(sources, { ...options, fetch: never });
    expect(never).toHaveBeenCalledTimes(1);

    const next = listedSources(sources, {
      ...options,
      fetch: answer(["looper"], []) as unknown as typeof fetch,
    });
    const late = new Promise((resolve) => setTimeout(resolve, 500, "stuck"));
    expect(await Promise.race([next, late])).toMatchObject({
      templates: [{ file: "staff-paper.html" }, { file: "note-reader.html" }],
    });
    // A later one that can't read it either still has the last copy.
    const failing = vi.fn(() => Promise.reject(new Error("offline")));
    const later = await listedSources(sources, {
      ...options,
      now: 1_070_000,
      fetch: failing,
    });
    expect(later.templates).toHaveLength(2);
  });

  it("doesn't let a slow, older read undo a newer one", async () => {
    const cache: TemplateStatusCache = { status: null, at: 0 };
    let settle = (_: Response) => {};
    const slow = vi.fn(
      () => new Promise<Response>((resolve) => (settle = resolve)),
    );
    const first = listedSources(sources, {
      projectId: "demo",
      cache,
      now: 1_000_000,
      fetch: slow,
    });
    const send = answer(["looper"], []) as unknown as typeof fetch;
    await listedSources(sources, {
      projectId: "demo",
      cache,
      now: 1_001_000,
      fetch: send,
    });
    settle(Response.json({}));
    await first;
    expect(cache.status?.hidden).toEqual(["looper"]);
    expect(cache.at).toBe(1_001_000);
  });

  it("keeps every template when the status has never been read", async () => {
    const cache: TemplateStatusCache = { status: null, at: 0 };
    const offline = vi.fn(async () => {
      throw new Error("offline");
    });
    const result = await listedSources(sources, {
      projectId: "demo",
      fetch: offline as unknown as typeof fetch,
      now: 1_000_000,
      cache,
    });
    expect(result).toBe(sources);
  });
});
