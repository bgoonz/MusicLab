import { expect, it } from "vitest";
import { matchesQuery } from "./search";
import { searchWords } from "./templates/template-match";

it("finds a word typed without its accent, or in the plural", () => {
  expect(matchesQuery("teoria", "Teoría")).toBe(true);
  expect(matchesQuery("Métronome", "A metronome")).toBe(true);
  expect(matchesQuery("chord changes", "Chord-Change Minute")).toBe(true);
  expect(matchesQuery("bass", "Bas")).toBe(false);
  expect(matchesQuery("か", "が")).toBe(false);
});

it("knows the words people use for a template", () => {
  const found = (query: string, file: string) =>
    matchesQuery(query, searchWords(file));
  expect(found("ukulele tuner", "chromatic-tuner")).toBe(true);
  expect(found("backing tracks", "chord-play-along")).toBe(true);
  expect(found("guitar chords", "chord-play-along")).toBe(true);
  expect(found("ukulele tuner", "chord-play-along")).toBe(false);
  expect(searchWords("no-such-template")).toBe("");
});
