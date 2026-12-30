import { describe, expect, it } from "vitest";
import { openableHref, parseInline } from "./rich-text";
import { GUIDES } from "../../guides/messages";
import { PRIVACY, TERMS } from "../../legal/messages";

describe("parseInline", () => {
  it("leaves plain text alone", () => {
    expect(parseInline("Settings › Plan & billing")).toEqual([
      { kind: "text", text: "Settings › Plan & billing" },
    ]);
  });

  it("reads bold, emphasis, code and links", () => {
    expect(
      parseInline(
        "Press **Build tool**, answer *why*, open `a.txt` or [Plan & billing](/settings#billing).",
      ),
    ).toEqual([
      { kind: "text", text: "Press " },
      { kind: "strong", children: [{ kind: "text", text: "Build tool" }] },
      { kind: "text", text: ", answer " },
      { kind: "em", children: [{ kind: "text", text: "why" }] },
      { kind: "text", text: ", open " },
      { kind: "code", text: "a.txt" },
      { kind: "text", text: " or " },
      {
        kind: "link",
        href: "/settings#billing",
        children: [{ kind: "text", text: "Plan & billing" }],
      },
      { kind: "text", text: "." },
    ]);
  });

  it("keeps braces inside code", () => {
    expect(parseInline("`users/{uid}`")).toEqual([
      { kind: "code", text: "users/{uid}" },
    ]);
  });

  it("opens only in-app paths and ordinary web links", () => {
    expect(openableHref("/settings#billing")).toBe("app");
    expect(openableHref("https://example.com/a")).toBe("web");
    expect(openableHref("javascript:alert(1)")).toBeNull();
    expect(openableHref("//evil.example")).toBeNull();
  });
});

describe("page text", () => {
  // A stray * or ` would show up on the page as a literal character.
  const strings = [
    ...[TERMS, PRIVACY].flatMap((doc) => [
      doc.footer,
      ...doc.sections.flatMap((s) => [s.heading, ...s.body.flatMap(flatten)]),
    ]),
    ...GUIDES.flatMap((g) => g.body.flatMap(flatten)),
  ];
  function flatten(
    block:
      | string
      | { h2: string }
      | { ul: readonly string[] }
      | { ol: readonly string[] },
  ): string[] {
    if (typeof block === "string") return [block];
    if ("h2" in block) return [block.h2];
    return [...("ul" in block ? block.ul : block.ol)];
  }

  it("has no unmatched markup", () => {
    for (const text of strings) {
      const leftover = parseInline(text)
        .filter((n) => n.kind === "text")
        .map((n) => ("text" in n ? n.text : ""))
        .join("");
      expect(leftover, text).not.toMatch(/[*`]|\]\(/);
    }
  });

  it("links only to app pages", () => {
    const hrefs = strings.flatMap((t) =>
      [...t.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]),
    );
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(href).toMatch(/^\//);
  });
});
