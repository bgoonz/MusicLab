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
    new URL("../../../../../firestore.rules", import.meta.url),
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
    const send = vi.fn(() => Promise.reject(new Error("offline")));
    const analytics = new FirestoreAnalytics({ projectId: "p", fetch: send });
    analytics.practiced();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    analytics.practiced();
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("never throws when the browser keeps nothing", () => {
    browser();
    vi.stubGlobal("localStorage", undefined);
    const send = vi.fn();
    expect(() =>
      new FirestoreAnalytics({ projectId: "p", fetch: send }).practiced(),
    ).not.toThrow();
    expect(send).not.toHaveBeenCalled();
  });
});

describe("counting a visit", () => {
  afterEach(() => vi.unstubAllGlobals());

  // It runs in an effect of the app's root: an error here took the whole page away.
  it("still counts, and never throws, where the browser blocks storage", () => {
    vi.stubGlobal(
      "document",
      Object.assign(new EventTarget(), {
        referrer: "",
        readyState: "loading",
        visibilityState: "visible",
      }),
    );
    vi.stubGlobal(
      "window",
      Object.assign(new EventTarget(), {
        setTimeout: () => 1,
        clearTimeout: () => {},
      }),
    );
    vi.stubGlobal("location", { hostname: "x.test", pathname: "/" });
    const blocked = () => {
      throw new DOMException("Access is denied", "SecurityError");
    };
    vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked });
    const analytics = new FirestoreAnalytics({
      projectId: "p",
      fetch: vi.fn(),
    });
    const count = vi.spyOn(analytics, "count");
    expect(() => analytics.visit()).not.toThrow();
    expect(count).toHaveBeenCalledWith("visits");
  });
});
