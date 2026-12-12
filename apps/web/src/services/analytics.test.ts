import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  COUNTERS,
  FirestoreAnalytics,
  dayKey,
  landingKind,
  referrerKind,
} from "./analytics";

describe("analytics buckets", () => {
  it("groups where a visit came from without keeping the address", () => {
    expect(referrerKind("", "practice.example")).toBe("direct");
    expect(referrerKind("https://www.google.com/", "practice.example")).toBe(
      "search",
    );
    expect(
      referrerKind("https://duckduckgo.com/?q=x", "practice.example"),
    ).toBe("search");
    expect(
      referrerKind("https://www.reddit.com/r/guitar", "practice.example"),
    ).toBe("social");
    expect(referrerKind("https://t.co/abc", "practice.example")).toBe("social");
    expect(
      referrerKind("https://blog.example.org/post", "practice.example"),
    ).toBe("other");
    expect(
      referrerKind("https://practice.example/today", "practice.example"),
    ).toBeNull();
  });

  it("groups landing pages and names days", () => {
    expect(landingKind("/")).toBe("home");
    expect(landingKind("/practice/interval-ear-training")).toBe("practice");
    expect(landingKind("/community/abc")).toBe("community");
    expect(landingKind("/t/x")).toBe("other");
    expect(dayKey(new Date("2026-12-01T10:00:00Z"))).toBe("2026-12-01");
  });
});

describe("the counters and firestore.rules", () => {
  const rules = readFileSync(
    new URL("../../../../firestore.rules", import.meta.url),
    "utf8",
  );

  it("name the same keys with the same caps: an unknown key refuses the whole write", () => {
    const block = rules.slice(rules.indexOf("match /analytics/{day}"));
    const listed = /hasOnly\(\[([^\]]*)\]\)/.exec(block)![1]!;
    expect([...listed.matchAll(/'(\w+)'/g)].map((m) => m[1])).toEqual(
      Object.keys(COUNTERS),
    );
    const caps = Object.fromEntries(
      [...block.matchAll(/counterOk\('(\w+)', (\d+)/g)].map((m) => [
        m[1],
        Number(m[2]),
      ]),
    );
    expect(caps).toEqual(COUNTERS);
  });
});

describe("counting a real practice", () => {
  afterEach(() => vi.unstubAllGlobals());

  function browser() {
    const items = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    });
    vi.stubGlobal("document", new EventTarget());
    vi.stubGlobal(
      "window",
      Object.assign(new EventTarget(), {
        setTimeout: () => 1,
        clearTimeout: () => {},
      }),
    );
  }

  it("writes a browser's first practice at once, and only once", async () => {
    browser();
    const loadDb = vi.fn(() => Promise.reject(new Error("offline")));
    const analytics = new FirestoreAnalytics(loadDb);
    analytics.practiced();
    await vi.waitFor(() => expect(loadDb).toHaveBeenCalledTimes(1));
    analytics.practiced();
    await Promise.resolve();
    expect(loadDb).toHaveBeenCalledTimes(1);
  });

  it("never throws when the browser keeps nothing", () => {
    browser();
    vi.stubGlobal("localStorage", undefined);
    const loadDb = vi.fn();
    expect(() => new FirestoreAnalytics(loadDb).practiced()).not.toThrow();
    expect(loadDb).not.toHaveBeenCalled();
  });
});
