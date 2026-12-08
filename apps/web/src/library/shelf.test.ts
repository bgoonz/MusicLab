import { describe, expect, it } from "vitest";
import { byNewest, type ShelfTool } from "./shelf";

const tool = (
  id: string,
  createdAt: number,
  updatedAt = createdAt,
): ShelfTool => ({ id, createdAt, updatedAt });

describe("byNewest", () => {
  const tools = Array.from({ length: 12 }, (_, i) => tool(`t${i + 1}`, i + 1));
  it("orders the full list newest first", () => {
    expect([...tools].sort(byNewest).map((item) => item.id)).toEqual([
      "t12",
      "t11",
      "t10",
      "t9",
      "t8",
      "t7",
      "t6",
      "t5",
      "t4",
      "t3",
      "t2",
      "t1",
    ]);
  });
  it("puts a tool edited after a newer one was created first", () => {
    // a created, then b created, then a edited: a first.
    expect(
      [tool("b", 2), tool("a", 1, 3)].sort(byNewest).map((item) => item.id),
    ).toEqual(["a", "b"]);
    // a created, then b created, nothing edited: b first.
    expect(
      [tool("a", 1), tool("b", 2)].sort(byNewest).map((item) => item.id),
    ).toEqual(["b", "a"]);
  });
});
