import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicDocs, addToCounters } from "./public-docs";

const NAME = "projects/p/databases/(default)/documents/";
const answer = (rows: unknown) => new Response(JSON.stringify(rows));

describe("the public documents every page follows", () => {
  let page: EventTarget & { visibilityState: string };
  beforeEach(() => {
    vi.useFakeTimers();
    page = Object.assign(new EventTarget(), { visibilityState: "visible" });
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", globalThis);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("asks for them together, and tells each follower what is there", async () => {
    const send = vi.fn(async () =>
      answer([
        {
          found: {
            name: `${NAME}announcements/current`,
            fields: { text: { stringValue: "Hello" } },
          },
        },
        { missing: `${NAME}flags/public` },
      ]),
    );
    const docs = new PublicDocs({ projectId: "p", fetch: send });
    const banner = vi.fn();
    const flags = vi.fn();
    docs.watch("announcements/current", banner);
    docs.watch("flags/public", flags);
    await vi.advanceTimersByTimeAsync(10);
    expect(send).toHaveBeenCalledTimes(1);
    expect(banner).toHaveBeenCalledWith({ text: "Hello" });
    expect(flags).toHaveBeenCalledWith(null);
    // One who comes later has the answer already.
    const late = vi.fn();
    docs.watch("flags/public", late);
    expect(late).toHaveBeenCalledWith(null);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("reads again every few minutes and on coming back, not while hidden", async () => {
    const send = vi.fn(async () => answer([]));
    const docs = new PublicDocs({ projectId: "p", fetch: send });
    const stop = docs.watch("flags/public", () => {});
    await vi.advanceTimersByTimeAsync(5 * 60_000 + 10);
    expect(send).toHaveBeenCalledTimes(2);
    page.visibilityState = "hidden";
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(send).toHaveBeenCalledTimes(2);
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(3);
    // Straight back again: fresh enough.
    page.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(3);
    stop();
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("says nothing when it can't read, so a banner already shown stays", async () => {
    const send = vi.fn(() => Promise.reject(new Error("offline")));
    const docs = new PublicDocs({ projectId: "p", fetch: send });
    const banner = vi.fn();
    docs.watch("announcements/current", banner);
    await vi.advanceTimersByTimeAsync(10);
    expect(send).toHaveBeenCalled();
    expect(banner).not.toHaveBeenCalled();
  });

  it("tries a failed read once more soon, not only at the next one minutes later", async () => {
    const send = vi
      .fn(async () =>
        answer([
          {
            found: {
              name: `${NAME}announcements/current`,
              fields: { text: { stringValue: "Hello" } },
            },
          },
        ]),
      )
      .mockResolvedValueOnce(new Response("", { status: 503 }));
    const docs = new PublicDocs({ projectId: "p", fetch: send });
    const banner = vi.fn();
    docs.watch("announcements/current", banner);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(banner).toHaveBeenCalledWith({ text: "Hello" });
  });

  it("never counts twice", async () => {
    const send = vi.fn(async () => new Response("", { status: 503 }));
    const counted = addToCounters(
      { projectId: "p", fetch: send },
      "analytics/2026-12-29",
      new Map([["visits", 1]]),
    );
    await expect(counted).rejects.toThrow("503");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("adds to counters as an increment that makes the document", async () => {
    const send = vi.fn(async (_url: unknown, _init?: RequestInit) =>
      answer({}),
    );
    await addToCounters(
      { projectId: "p", fetch: send },
      "analytics/2026-12-29",
      new Map([["visits", 1]]),
    );
    const [url, init] = send.mock.calls[0]!;
    expect(String(url)).toMatch(/documents:commit$/);
    expect(init?.keepalive).toBe(true);
    expect(JSON.parse(String(init?.body)).writes).toEqual([
      {
        update: { name: `${NAME}analytics/2026-12-29`, fields: {} },
        updateMask: { fieldPaths: [] },
        updateTransforms: [
          { fieldPath: "visits", increment: { integerValue: "1" } },
        ],
      },
    ]);
  });
});
