import { describe, expect, it } from "vitest";
import { firestoreLessonRooms, inActiveLesson } from "./lesson-room";

describe("reading a lesson room as the caller", () => {
  const reply = (response: Response | Error) => {
    const seen: { url: string; auth: string | null }[] = [];
    const send = (async (url: string, init: RequestInit) => {
      seen.push({ url, auth: new Headers(init.headers).get("authorization") });
      if (response instanceof Error) throw response;
      return response;
    }) as unknown as typeof fetch;
    return { seen, read: firestoreLessonRooms("proj", send) };
  };

  it("reads the room from Firestore with the caller's token", async () => {
    const { seen, read } = reply(
      Response.json({
        name: "projects/proj/databases/(default)/documents/liveLessons/r1",
        fields: {
          hostId: { stringValue: "a" },
          guestId: { nullValue: null },
          status: { stringValue: "open" },
          expiresAt: { timestampValue: "2026-12-05T13:00:00Z" },
        },
      }),
    );
    expect(await read("r1", "tok")).toEqual({
      hostId: "a",
      guestId: null,
      status: "open",
      expiresAt: Date.parse("2026-12-05T13:00:00Z"),
    });
    expect(seen).toEqual([
      {
        url: "https://firestore.googleapis.com/v1/projects/proj/databases/(default)/documents/liveLessons/r1",
        auth: "Bearer tok",
      },
    ]);
  });

  it("is null when the rules refuse or there's no room, and unreachable otherwise", async () => {
    expect(
      await reply(new Response("", { status: 403 })).read("r1", "t"),
    ).toBeNull();
    expect(
      await reply(new Response("", { status: 404 })).read("r1", "t"),
    ).toBeNull();
    expect(await reply(new Response("", { status: 500 })).read("r1", "t")).toBe(
      "unreachable",
    );
    expect(await reply(new Error("offline")).read("r1", "t")).toBe(
      "unreachable",
    );
    expect(await reply(Response.json({})).read("r1", "t")).toBe("unreachable");
  });

  it("never sends a room id that isn't one", async () => {
    const { seen, read } = reply(Response.json({}));
    expect(await read("../../secrets", "t")).toBeNull();
    expect(seen).toEqual([]);
  });

  it("counts only a seat in an open, unexpired room", () => {
    const room = { hostId: "a", guestId: "b", status: "open", expiresAt: 2000 };
    expect(inActiveLesson(room, "a", 1000)).toBe(true);
    expect(inActiveLesson(room, "b", 1000)).toBe(true);
    expect(inActiveLesson(room, "c", 1000)).toBe(false);
    expect(inActiveLesson({ ...room, status: "ended" }, "a", 1000)).toBe(false);
    expect(inActiveLesson(room, "a", 3000)).toBe(false);
    expect(inActiveLesson(null, "a", 1000)).toBe(false);
  });
});
