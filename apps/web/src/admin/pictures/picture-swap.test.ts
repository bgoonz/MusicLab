import { describe, expect, it, vi } from "vitest";
import type { ToolRecord } from "../../services/tools/tools";
import {
  readPictureFile,
  swapPictures,
  swapReport,
  swapStep,
  type SwapDeps,
} from "./picture-swap";

const OLD = "data:image/jpeg;base64,AAAA";
const NEW = "engraving1;640 400;iM0 0L10 0L10 10Z";
const OTHER = "data:image/jpeg;base64,BBBB";
const picture = (id: string) => ({
  id,
  title: `Tool ${id}`,
  original: OLD,
  replacement: NEW,
});

/** Community cards and the signed-in account's private copies, in memory. */
function world(
  cards: Record<string, { drawing: string; ownerId: string }>,
  copies: Record<string, string | undefined> = {},
) {
  const deps: SwapDeps = {
    userId: "me",
    swapCard: async (id, from, to) => {
      const card = cards[id];
      if (!card) return { card: "gone" };
      const step = swapStep(card.drawing, from, to);
      if (step === "swap") card.drawing = to;
      return {
        card: step === "swap" ? "done" : step,
        ownerId: card.ownerId,
        toolId: id,
      };
    },
    tools: {
      get: async (id) =>
        id in copies ? ({ id, drawing: copies[id] } as ToolRecord) : null,
      setDrawing: async (id, drawing) => {
        copies[id] = drawing;
      },
    },
  };
  return { deps, cards, copies };
}

describe("a pictures file", () => {
  const file = (pictures: unknown) =>
    JSON.stringify({ format: "practice-lab-pictures-1", pictures });

  it("gives its pictures", () => {
    expect(readPictureFile(file([picture("a")]))).toEqual([picture("a")]);
  });

  it("is refused when anything in it is wrong", () => {
    expect(readPictureFile("not json")).toBeNull();
    expect(readPictureFile(file([]))).toBeNull();
    expect(readPictureFile(file([picture("a"), picture("a")]))).toBeNull();
    expect(readPictureFile(file([picture("a/b")]))).toBeNull();
    expect(
      readPictureFile(file([{ ...picture("a"), replacement: "<svg/>" }])),
    ).toBeNull();
  });
});

describe("swapping pictures", () => {
  it("changes the card and your private copy, and puts both back", async () => {
    const { deps, cards, copies } = world(
      { a: { drawing: OLD, ownerId: "me" } },
      { a: OLD },
    );
    expect(await swapPictures(deps, [picture("a")], "replace")).toEqual([
      { title: "Tool a", card: "done", copy: "done" },
    ]);
    expect([cards.a!.drawing, copies.a]).toEqual([NEW, NEW]);
    await swapPictures(deps, [picture("a")], "putBack");
    expect([cards.a!.drawing, copies.a]).toEqual([OLD, OLD]);
  });

  it("leaves a picture that changed since, on the card and in the copy", async () => {
    const { deps, cards, copies } = world(
      {
        a: { drawing: OTHER, ownerId: "me" },
        b: { drawing: "", ownerId: "me" },
        c: { drawing: OLD, ownerId: "me" },
      },
      { a: OLD, b: "", c: OTHER },
    );
    const results = await swapPictures(
      deps,
      ["a", "b", "c"].map(picture),
      "replace",
    );
    expect(results.map((r) => [r.card, r.copy])).toEqual([
      ["changed", undefined],
      ["changed", undefined],
      ["done", "changed"],
    ]);
    expect(cards.a!.drawing).toBe(OTHER);
    expect(cards.b!.drawing).toBe("");
    expect(copies).toEqual({ a: OLD, b: "", c: OTHER });
  });

  it("touches only the tools it is given, and names another account's copies", async () => {
    const { deps, cards } = world({
      a: { drawing: OLD, ownerId: "them" },
      b: { drawing: OLD, ownerId: "me" },
    });
    const results = await swapPictures(deps, [picture("a")], "replace");
    expect(results).toEqual([
      { title: "Tool a", card: "done", copy: "theirs" },
    ]);
    expect(cards.b!.drawing).toBe(OLD);
    expect(swapReport(results).join("\n")).toMatch(
      /Changed \(1\): Tool a[\s\S]*another account's.*Tool a/,
    );
  });

  it("carries on after a failure, and finishes the copy on the next press", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { deps, copies } = world(
      {
        a: { drawing: OLD, ownerId: "me" },
        b: { drawing: OLD, ownerId: "me" },
      },
      { a: OLD, b: OLD },
    );
    const { swapCard } = deps;
    const { setDrawing } = deps.tools;
    deps.swapCard = async (id, from, to) => {
      if (id === "a") throw new Error("offline");
      return swapCard(id, from, to);
    };
    deps.tools.setDrawing = async () => {
      throw new Error("offline");
    };
    const both = [picture("a"), picture("b")];
    const first = await swapPictures(deps, both, "replace");
    expect(first.map((r) => [r.card, r.copy])).toEqual([
      ["failed", undefined],
      ["done", "failed"],
    ]);
    expect(swapReport(first)).toContain(
      "Failed, press again (2): Tool a, Tool b",
    );
    deps.swapCard = swapCard;
    deps.tools.setDrawing = setDrawing;
    const second = await swapPictures(deps, both, "replace");
    expect(second.map((r) => [r.card, r.copy])).toEqual([
      ["done", "done"],
      ["already", "done"],
    ]);
    expect(copies).toEqual({ a: NEW, b: NEW });
  });

  it("says when a tool is gone, and gives a copy with no picture of its own the card's", async () => {
    const { deps, copies } = world(
      { b: { drawing: OLD, ownerId: "me" } },
      { b: undefined },
    );
    const results = await swapPictures(
      deps,
      [picture("a"), picture("b")],
      "replace",
    );
    expect(results.map((r) => [r.card, r.copy])).toEqual([
      ["gone", undefined],
      ["done", "done"],
    ]);
    expect(copies.b).toBe(NEW);
  });
});
