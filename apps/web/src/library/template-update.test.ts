import { describe, expect, it } from "vitest";
import type { ToolManifest } from "@practice-lab/protocol";
import { isBehind, templateVersionOf, updateOffer } from "./template-update";
import type { Template } from "./templates";

const template = (id: string, version: number): Template => ({
  file: id,
  tool: {
    manifest: { id, version, title: `T ${id}` } as unknown as ToolManifest,
  },
});
const catalog = [template("polyrhythm-trainer", 3), template("metronome", 1)];

describe("isBehind", () => {
  it("is behind when the template's version is higher", () => {
    expect(isBehind(2, 3)).toBe(true);
  });
  it("is not behind on the same or a newer version", () => {
    expect(isBehind(3, 3)).toBe(false);
    expect(isBehind(4, 3)).toBe(false);
  });
  it("counts a copy that doesn't say its version as behind, unless the template never changed", () => {
    expect(isBehind(undefined, 2)).toBe(true);
    expect(isBehind(undefined, 1)).toBe(false);
  });
  it("ignores nonsense numbers", () => {
    expect(isBehind(Number.NaN, 3)).toBe(true);
    expect(isBehind(2, Number.NaN)).toBe(false);
  });
});

describe("updateOffer", () => {
  it("offers the newer template for an older copy", () => {
    expect(
      updateOffer(
        { basedOn: "polyrhythm-trainer", basedOnVersion: 2 },
        catalog,
      ),
    ).toEqual({
      file: "polyrhythm-trainer",
      title: "T polyrhythm-trainer",
      latest: 3,
    });
  });
  it("offers nothing for a current copy", () => {
    expect(
      updateOffer(
        { basedOn: "polyrhythm-trainer", basedOnVersion: 3 },
        catalog,
      ),
    ).toBeNull();
  });
  it("offers an update to copies saved before versions were recorded", () => {
    expect(
      updateOffer({ basedOn: "polyrhythm-trainer" }, catalog)?.latest,
    ).toBe(3);
    // Metronome is still at version 1: it never changed, so nothing to offer.
    expect(updateOffer({ basedOn: "metronome" }, catalog)).toBeNull();
  });
  it("offers nothing for your own tools or community copies", () => {
    expect(updateOffer({}, catalog)).toBeNull();
    expect(updateOffer({ basedOn: "someone-elses-tool" }, catalog)).toBeNull();
  });
});

describe("templateVersionOf", () => {
  it("is the template's version, or undefined for anything else", () => {
    expect(templateVersionOf("polyrhythm-trainer", catalog)).toBe(3);
    expect(templateVersionOf("community-thing", catalog)).toBeUndefined();
    expect(templateVersionOf(undefined, catalog)).toBeUndefined();
  });
});
