import { describe, expect, it } from "vitest";
import { hasTypedCode, versionToReview } from "./useToolVersions";

describe("versionToReview", () => {
  const shown = { id: "shown", createdAt: 100 };
  const waiting = { id: "before-the-change" };

  it("a change waits beside the version shown, and later saves join it", () => {
    expect(versionToReview({ shown, waiting: null, review: true })).toBe(
      "shown",
    );
    expect(versionToReview({ shown, waiting })).toBe("before-the-change");
    expect(versionToReview({ shown, waiting: null })).toBeUndefined();
  });

  it("an AI result never replaces an edit saved after it was asked for (10-7)", () => {
    const late = { shown, startedAt: 99 };
    expect(versionToReview({ ...late, waiting: null })).toBe("shown");
    expect(versionToReview({ ...late, waiting })).toBe("shown");
    // Asked for after the version shown was saved: an automatic fix replaces it, as before.
    expect(
      versionToReview({ shown, waiting: null, startedAt: 101 }),
    ).toBeUndefined();
  });
});

it("typed code is anything not run yet, but not an emptied editor", () => {
  expect(hasTypedCode("<p>mine</p>", "<p>saved</p>")).toBe(true);
  expect(hasTypedCode("<p>saved</p>", "<p>saved</p>")).toBe(false);
  expect(hasTypedCode(" \n", "<p>saved</p>")).toBe(false);
});
