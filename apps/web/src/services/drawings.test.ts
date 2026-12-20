import { describe, expect, it, vi } from "vitest";
import type { AppUser } from "./auth";
import type { CommunityRepository, PublishedTool } from "./community";
import { drawTool, requestDrawing, type DrawingAnswer } from "./drawings";
import type { ToolRecord, ToolRepository } from "./tools";

const DRAWING = "data:image/jpeg;base64,/9j/DRAWN";
const user = { id: "me", isGuest: false } as AppUser;

function setup(
  answer: DrawingAnswer,
  entry: Partial<PublishedTool> | null = null,
) {
  const request = vi.fn(async () => answer);
  const tools = { setDrawing: vi.fn(async () => {}) };
  const community = {
    canWrite: () => true,
    get: async () => entry,
    setDrawing: vi.fn(async () => {}),
  };
  const draw = (record: Partial<ToolRecord>, who = user, run?: string) =>
    drawTool(
      {
        api: "https://api",
        idToken: async () => "token",
        tools: tools as unknown as ToolRepository,
        community: community as unknown as CommunityRepository,
        user: who,
        request,
      },
      { title: "Drill", category: "Rhythm", ...record } as ToolRecord,
      "data:image/jpeg;base64,/9j/SHOT",
      run,
    );
  return { request, tools, community, draw };
}

describe("drawTool", () => {
  it("draws a new tool once, and puts the drawing on its Community entry", async () => {
    const t = setup({ image: DRAWING }, { id: "me-one", ownerId: "me" });
    await t.draw({ id: "one" });
    await t.draw({ id: "one" });
    expect(t.request).toHaveBeenCalledTimes(1);
    expect(t.tools.setDrawing).toHaveBeenCalledWith("one", DRAWING);
    expect(t.community.setDrawing).toHaveBeenCalledWith("me-one", DRAWING);
  });
  it("says which hosted run built the tool, so its payer pays for the picture", async () => {
    const t = setup({ image: DRAWING });
    await t.draw({ id: "run-one" }, user, "run-1234");
    expect(t.request).toHaveBeenCalledWith(
      "https://api",
      "token",
      expect.objectContaining({ run: "run-1234" }),
    );
  });
  it("answers with what the build cost in all", async () => {
    const cost = { paid: true, credits: 31, chargedMicro: 220_000 } as const;
    const t = setup({ image: DRAWING, cost });
    expect(await t.draw({ id: "cost-one" }, user, "run-1234")).toEqual(cost);
  });
  it("never asks signed out, and never draws a tool twice", async () => {
    const t = setup({ image: DRAWING }, { id: "me-two", ownerId: "me" });
    await t.draw({ id: "two" }, { id: "guest", isGuest: true } as AppUser);
    await t.draw({ id: "two", drawing: DRAWING });
    expect(t.request).not.toHaveBeenCalled();
    expect(t.community.setDrawing).toHaveBeenCalledWith("me-two", DRAWING);
  });
  it("leaves everything as it is when there is no drawing", async () => {
    const t = setup({ none: "limit" }, { id: "me-three", ownerId: "me" });
    await t.draw({ id: "three" });
    expect(t.tools.setDrawing).not.toHaveBeenCalled();
    expect(t.community.setDrawing).not.toHaveBeenCalled();
  });
});

describe("requestDrawing", () => {
  const asked = { title: "Drill", category: "Rhythm", description: "" };
  const reply = (body: unknown, status = 200) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(body, { status })),
    );
  it("says why there is none, and takes only a picture", async () => {
    const shrink = async () => DRAWING;
    expect(await requestDrawing("", "t", asked, shrink)).toEqual({
      none: "off",
    });
    reply({ status: "none", reason: "limit" });
    expect(await requestDrawing("https://api", "t", asked, shrink)).toEqual({
      none: "limit",
    });
    reply({ status: "drawn", image: "https://elsewhere/x.jpg" });
    expect(await requestDrawing("https://api", "t", asked, shrink)).toEqual({
      none: "failed",
    });
    reply({ status: "drawn", image: "data:image/png;base64,iVBORw0KGgo=" });
    expect(await requestDrawing("https://api", "t", asked, shrink)).toEqual({
      image: DRAWING,
    });
    vi.unstubAllGlobals();
  });
});
