import { describe, expect, it, vi } from "vitest";
import { hasTypedCode, saveApart, versionToReview } from "./useToolVersions";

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

it("a change collected on another tool's page waits for Keep or Undo on its own", async () => {
  const tool = { manifest: { id: "a" } } as Parameters<typeof saveApart>[1];
  const v1 = { id: "v1", number: 1, createdAt: 1, tool };
  const tools = {
    get: async () => ({ id: "a", currentVersionId: "v1" }),
    versions: async () => [v1],
    addVersion: vi.fn(async () => ({
      record: { id: "a" },
      version: { id: "v2", tool },
    })),
    keepOnly: vi.fn(),
  };
  const save = (review: boolean) =>
    saveApart(
      tools as unknown as Parameters<typeof saveApart>[0],
      tool,
      { label: "Slower", kind: "changed" },
      review,
    );
  await save(true);
  expect(tools.addVersion).toHaveBeenLastCalledWith(
    expect.objectContaining({ replaces: "v1" }),
  );
  expect(tools.keepOnly).not.toHaveBeenCalled();
  await save(false);
  expect(tools.keepOnly).toHaveBeenCalledWith("a", "v2");
});
