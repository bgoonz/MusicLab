import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppUser } from "../sign-in/auth";
import type { CommunityRepository, PublishedTool } from "../community/community";
import {
  drawTool,
  redrawTool,
  replaceDrawing,
  requestDrawing,
  type DrawingAnswer,
} from "./drawings";
import type { ToolRecord, ToolRepository } from "./tools";

const DRAWING = "engraving1;640 328;iM8 8L632 8L632 320Z";
const OLD = "data:image/jpeg;base64,/9j/DRAWN";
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
  const deps = {
    api: "https://api",
    idToken: async () => "token",
    tools: tools as unknown as ToolRepository,
    community: community as unknown as CommunityRepository,
    user,
    request,
  };
  const full = (record: Partial<ToolRecord>) =>
    ({ title: "Drill", category: "Rhythm", ...record }) as ToolRecord;
  const draw = (record: Partial<ToolRecord>, who = user, run?: string) =>
    drawTool({ ...deps, user: who }, full(record), run);
  const redraw = (record: Partial<ToolRecord>) =>
    redrawTool(deps, full(record));
  return { request, tools, community, draw, redraw, deps };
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
  it("uses the picture its Community entry has instead of drawing a second", async () => {
    const t = setup(
      { image: DRAWING },
      { id: "me-shared", ownerId: "me", drawing: OLD },
    );
    await t.draw({ id: "shared" });
    expect(t.request).not.toHaveBeenCalled();
    expect(t.tools.setDrawing).toHaveBeenCalledWith("shared", OLD);
    expect(t.community.setDrawing).not.toHaveBeenCalled();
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

describe("a picture that came out wrong", () => {
  it("is drawn again as something else, on the tool and on its Community entry", async () => {
    const t = setup(
      { image: DRAWING },
      { id: "e", ownerId: "me", drawing: OLD },
    );
    await t.redraw({ id: "wrong", drawing: OLD });
    await t.redraw({ id: "wrong", drawing: OLD });
    expect(t.request).toHaveBeenCalledTimes(2);
    expect(t.request).toHaveBeenCalledWith(
      "https://api",
      "token",
      expect.objectContaining({ again: true }),
    );
    expect(t.tools.setDrawing).toHaveBeenCalledWith("wrong", DRAWING);
    expect(t.community.setDrawing).toHaveBeenCalledWith("e", DRAWING);
  });
  it("stays when no other one comes", async () => {
    const t = setup(
      { none: "failed" },
      { id: "e", ownerId: "me", drawing: OLD },
    );
    expect(await t.redraw({ id: "kept", drawing: OLD })).toEqual({
      none: "failed",
    });
    expect(t.tools.setDrawing).not.toHaveBeenCalled();
    expect(t.community.setDrawing).not.toHaveBeenCalled();
  });
  it("is taken off both, and isn't drawn again by itself", async () => {
    const t = setup(
      { image: DRAWING },
      { id: "e", ownerId: "me", drawing: OLD },
    );
    await replaceDrawing(t.deps, "off", "");
    expect(t.tools.setDrawing).toHaveBeenCalledWith("off", "");
    expect(t.community.setDrawing).toHaveBeenCalledWith("e", "");
    const after = setup(
      { image: DRAWING },
      { id: "e", ownerId: "me", drawing: "" },
    );
    await after.draw({ id: "off", drawing: "" });
    expect(after.request).not.toHaveBeenCalled();
    expect(after.community.setDrawing).not.toHaveBeenCalled();
  });
  it("is never changed on someone else's entry", async () => {
    const t = setup({ image: DRAWING }, { id: "e", ownerId: "someone" });
    await t.redraw({ id: "mine" });
    expect(t.community.setDrawing).not.toHaveBeenCalled();
  });
});

describe("requestDrawing", () => {
  const asked = { title: "Drill", category: "Rhythm", description: "" };
  const request = () => requestDrawing("https://api", "t", asked);
  const reply = (body: unknown, status = 200) => {
    const send = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json(body, { status }),
    );
    vi.stubGlobal("fetch", send);
    return send;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("says why there is none, and takes only an engraving or a JPEG", async () => {
    expect(await requestDrawing("", "t", asked)).toEqual({ none: "off" });
    for (const reason of ["off", "limit", "blocked"]) {
      reply({ status: "none", reason });
      expect(await request()).toEqual({ none: reason });
    }
    for (const image of [
      "https://elsewhere/x.jpg",
      "engraving1;640 328;iM1 1<script>",
      7,
    ]) {
      reply({ status: "drawn", image });
      expect(await request()).toEqual({ none: "failed" });
    }
    const send = reply({ status: "drawn", image: DRAWING });
    expect(await request()).toEqual({ image: DRAWING });
    expect(JSON.parse(String(send.mock.calls[0]![1].body))).toMatchObject({
      style: "engraving",
    });
  });
});
