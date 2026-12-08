import { describe, expect, it } from "vitest";
import { dayKey, landingKind, referrerKind } from "./analytics";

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
