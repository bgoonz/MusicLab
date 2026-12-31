import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { CommunityRepository } from "../services/community/community";
import {
  PUBLISHED_IDS_FOR_MS,
  forgetPublishedIds,
  publishedIds,
} from "./published-ids";

function community(ids: string[], fail = false) {
  const listBy = vi.fn(async () => {
    if (fail) throw new Error("offline");
    return ids.map((id) => ({ id, drawing: `drawing of ${id}` }));
  });
  return { repo: { listBy } as unknown as CommunityRepository, listBy };
}

describe("publishedIds (S-9)", () => {
  it("reads once for every card on the page, and again after a while", async () => {
    const { repo, listBy } = community(["u1-a", "u1-b"]);
    const [first, second] = await Promise.all([
      publishedIds(repo, "u1", 1000),
      publishedIds(repo, "u1", 1500),
    ]);
    expect(listBy).toHaveBeenCalledTimes(1);
    expect(listBy).toHaveBeenCalledWith("u1");
    expect(first.get("u1-a")).toBe("drawing of u1-a");
    expect(second.has("u1-c")).toBe(false);
    await publishedIds(repo, "u1", 1000 + PUBLISHED_IDS_FOR_MS);
    expect(listBy).toHaveBeenCalledTimes(2);
  });

  it("reads again after a publish, and after a failed read", async () => {
    const { repo, listBy } = community(["u2-a"]);
    await publishedIds(repo, "u2", 0);
    forgetPublishedIds(repo, "u2");
    await publishedIds(repo, "u2", 1);
    expect(listBy).toHaveBeenCalledTimes(2);
    const failing = community([], true);
    await expect(publishedIds(failing.repo, "u3", 0)).rejects.toThrow();
    await expect(publishedIds(failing.repo, "u3", 1)).rejects.toThrow();
    expect(failing.listBy).toHaveBeenCalledTimes(2);
  });

  it("is asked again after every Unpublish button", () => {
    for (const page of [
      "community/CommunityPage.tsx",
      "community/CommunityToolPage.tsx",
      "community/PublishPanel.tsx",
      "tool/useDeleteTool.tsx",
    ]) {
      const source = readFileSync(
        new URL(`../${page}`, import.meta.url),
        "utf8",
      );
      const presses = source.split(
        /await (?:community\.unpublish|unpublishTool)\([^)]*\);/,
      );
      expect(presses.length, page).toBeGreaterThan(1);
      for (const after of presses.slice(1))
        expect(after.trimStart(), page).toMatch(/^forgetPublishedIds\(/);
    }
  });
});
