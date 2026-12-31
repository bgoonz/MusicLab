import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lessonScores, scoreFromFile, type ScoreRecord } from "./scores";

const file = (name: string, bytes: Uint8Array | string) => {
  const data =
    typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  return {
    name,
    size: data.length,
    arrayBuffer: async () => data.slice().buffer,
  };
};
const fixture = (name: string) =>
  new Uint8Array(
    readFileSync(new URL(`../../excerpts/fixtures/${name}`, import.meta.url)),
  );

describe("scoreFromFile", () => {
  it("keeps MusicXML text, unzipping .mxl, with the piece's title", async () => {
    const plain = await scoreFromFile(
      "me",
      "lesson-1",
      file("melody.musicxml", fixture("melody.musicxml")),
    );
    const zipped = await scoreFromFile(
      "me",
      "lesson-1",
      file("melody.mxl", fixture("melody.mxl")),
    );
    expect(plain.xml).toContain("<score-partwise");
    expect(zipped.xml).toBe(plain.xml);
    expect(plain).toMatchObject({
      ownerId: "me",
      lessonId: "lesson-1",
      fileName: "melody.musicxml",
    });
    expect(plain.title.length).toBeGreaterThan(0);
  });

  it("a score with no title of its own is named after its file", async () => {
    const untitled = new TextDecoder()
      .decode(fixture("melody.musicxml"))
      .replace(/<work>[\s\S]*?<\/work>/, "")
      .replace(/<movement-title>[\s\S]*?<\/movement-title>/, "")
      .replace(/<credit[\s\S]*?<\/credit>/g, "");
    const named = (name: string) =>
      scoreFromFile("me", "lesson-1", file(name, untitled));
    expect((await named("Etude in G.musicxml")).title).toBe("Etude in G");
    expect((await named(".xml")).title).toBe("Untitled");
  });

  it("refuses a file that isn't a score", async () => {
    await expect(
      scoreFromFile(
        "me",
        "l",
        file("page.xml", "<html><body>hi</body></html>"),
      ),
    ).rejects.toThrow("isn't a MusicXML score");
  });
});

describe("lessonScores", () => {
  it("lists one lesson's scores, oldest first", async () => {
    const record = (id: string, lessonId: string, createdAt: number) =>
      ({ id, lessonId, createdAt }) as ScoreRecord;
    const all = [record("b", "x", 2), record("a", "x", 1), record("c", "y", 0)];
    const repo = { list: async () => all } as never;
    expect((await lessonScores(repo, "x")).map((s) => s.id)).toEqual([
      "a",
      "b",
    ]);
  });
});
