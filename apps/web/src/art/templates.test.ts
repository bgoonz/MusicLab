import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@practice-lab/protocol";
import { TEMPLATES } from "../library/templates/templates";
import { categoryArt } from "./categories";
import { TEMPLATE_ART } from "./templates";

const files = import.meta.glob<string>("./engraved/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("the drawings", () => {
  it("has one for every template, and none for a template that's gone", () => {
    expect(Object.keys(TEMPLATE_ART).sort()).toEqual(
      TEMPLATES.map((t) => t.file).sort(),
    );
  });
  it("keeps the engravings plain shapes that follow the theme", () => {
    for (const [path, svg] of Object.entries(files)) {
      // Art.tsx points at #a; the colours come from art.css, so dark mode works.
      expect(svg, path).toContain('<g id="a">');
      expect(svg, path).toContain("var(--art-ink)");
      expect(svg, path).not.toMatch(/<(script|metadata|image|style)|href=/i);
      expect(svg.length, path).toBeLessThan(40_000);
    }
  });
  it("has one for every category, its own", () => {
    const drawings = CATEGORIES.map((category) => categoryArt(category).svg);
    expect(new Set(drawings).size).toBe(CATEGORIES.length);
  });
});
