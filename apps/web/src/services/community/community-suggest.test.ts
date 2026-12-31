import { describe, expect, it } from "vitest";
import { suggestPublished, type PublishedTool } from "./community";

const tool = (
  id: string,
  title: string,
  description = "",
  category = "Ear training",
) => ({ id, title, description, category }) as unknown as PublishedTool;

describe("suggestPublished", () => {
  const tools = [
    tool(
      "a",
      "Minor 6th Interval Trainer",
      "Hear and name ascending intervals",
    ),
    tool("b", "Swing Metronome", "A click with swing", "Metronome"),
    tool("c", "Bass Clef Flashcards", "Notes on the bass clef"),
  ];
  it("finds tools matching most of the request's words, title matches first", () => {
    expect(
      suggestPublished(tools, "an interval trainer for minor 6ths").map(
        (t) => t.id,
      ),
    ).toEqual(["a"]);
    expect(
      suggestPublished(tools, "bass clef note flashcards").map((t) => t.id),
    ).toEqual(["c"]);
  });
  it("ignores filler words and weak matches, but takes one strong title word", () => {
    expect(suggestPublished(tools, "make me a tool")).toEqual([]);
    expect(suggestPublished(tools, "click")).toEqual([]);
    expect(suggestPublished(tools, "swing").map((t) => t.id)).toEqual(["b"]);
  });
});

it("keeps a request's accented and non-Latin words whole", () => {
  const tools = [
    tool("fr", "Métronome à pédale", "", "Metronome"),
    tool("ja", "音階 練習", "", "Technique"),
    tool("en", "Tronome", "", "Metronome"),
  ];
  const ids = (request: string) =>
    suggestPublished(tools, request).map((t) => t.id);
  expect(ids("métronome")).toEqual(["fr"]);
  expect(ids("音階")).toEqual(["ja"]);
});
