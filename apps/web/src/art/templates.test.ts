import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@practice-lab/protocol";
import { TEMPLATES } from "../library/templates";
import { categoryArt } from "./categories";
import { TEMPLATE_ART } from "./templates";

describe("the drawings", () => {
  it("has one for every template, and none for a template that's gone", () => {
    expect(Object.keys(TEMPLATE_ART).sort()).toEqual(
      TEMPLATES.map((t) => t.file).sort(),
    );
  });
  it("has one for every category, its own", () => {
    const drawings = CATEGORIES.map((category) => categoryArt(category).svg);
    expect(new Set(drawings).size).toBe(CATEGORIES.length);
  });
});
