import { describe, expect, it } from "vitest";
import { byNewest, shelfPreview, type ShelfTool, type ShelfUse } from "./shelf";

const tool = (id: string, createdAt: number, updatedAt = createdAt): ShelfTool => ({ id, createdAt, updatedAt });

describe("shelfPreview", () => {
  const tools = Array.from({ length: 12 }, (_, i) => tool(`t${i + 1}`, i + 1));
  const use = (opens: Record<string, number>, lastAt: Record<string, number> = {}) =>
    (item: ShelfTool): ShelfUse => ({ opens: opens[item.id] ?? 0, lastAt: lastAt[item.id] ?? 0 });

  it("lists the five you use most, then the five newest that are not already listed", () => {
    const shown = shelfPreview(tools, use({ t1: 5, t2: 3, t12: 9 }));
    expect(shown.map((item) => item.id)).toEqual(["t12", "t1", "t2", "t11", "t10", "t9", "t8", "t7", "t6", "t5"]);
  });

  it("breaks an even open count by the latest practice, then by the latest change", () => {
    const shown = shelfPreview(
      [tool("old", 1, 1), tool("recent", 2, 2), tool("edited", 3, 50)],
      use({ old: 1, recent: 1, edited: 1 }, { old: 10, recent: 40, edited: 10 }),
    );
    expect(shown.map((item) => item.id)).toEqual(["recent", "edited", "old"]);
  });

  it("shows every tool when there are ten or fewer, most used first", () => {
    const few = [tool("a", 1), tool("b", 2), tool("c", 3)];
    expect(shelfPreview(few, use({ a: 4 })).map((item) => item.id)).toEqual(["a", "c", "b"]);
    expect(shelfPreview(tools.slice(0, 6), use({})).map((item) => item.id)).toEqual(["t6", "t5", "t4", "t3", "t2", "t1"]);
  });

  it("orders the full list newest first", () => {
    expect([...tools].sort(byNewest).map((item) => item.id)).toEqual(["t12", "t11", "t10", "t9", "t8", "t7", "t6", "t5", "t4", "t3", "t2", "t1"]);
  });
});
