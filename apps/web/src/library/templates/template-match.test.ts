import { describe, expect, it } from "vitest";
import {
  EMPTY_TEMPLATE_STATUS,
  templateListed,
  UNLISTED_TEMPLATES,
} from "../../../../../templates/catalog-status";
import { TEMPLATES } from "./templates";
import { closestTemplate, matchTemplate } from "./template-match";

// What a visitor is offered: the listed templates, as LibraryPage passes them.
const LISTED = TEMPLATES.filter((t) =>
  templateListed(EMPTY_TEMPLATE_STATUS, t.file),
);
const match = (request: string) => matchTemplate(LISTED, request)?.file ?? null;

describe("matchTemplate", () => {
  it("finds the template a request describes", () => {
    expect(
      match(
        "A metronome that drops out every four bars so I can check my timing",
      ),
    ).toBe("standard-metronome");
    expect(
      match(
        "Ear training for hearing the difference between major 7 and dominant 7 chords",
      ),
    ).toBe("interval-ear");
    expect(match("a tuner with long tones for my trumpet")).toBe(
      "chromatic-tuner",
    );
    expect(match("a chromatic tuner for my guitar")).toBe("chromatic-tuner");
    expect(
      match("hear the doo-wop progression versus other pop four chord loops"),
    ).toBe("interval-ear");
    expect(match("sight reading flashcards in bass clef")).toBe("note-reader");
    expect(match("make a twelve-tone matrix for my tone row")).toBeNull();
  });

  it("never offers a tool that has left the list", () => {
    for (const request of [
      "loop a tiktok video and slow down the hard bit",
      "sing back intervals and match pitch",
      "roll a random chord progression with a chord randomizer",
    ])
      expect([...UNLISTED_TEMPLATES]).not.toContain(match(request));
  });

  it("leaves requests no template covers alone", () => {
    expect(
      match("Practice switching between G, C and D chords with a countdown"),
    ).toBeNull();
    expect(
      match(
        "A random ii-V-I chart in a new key every minute for comping on piano",
      ),
    ).toBeNull();
    expect(
      match(
        "A random ii–V–I in a new key every minute, with the chord tones shown on a piano",
      ),
    ).toBeNull();
    expect(
      match(
        "Strumming patterns that get busier each round, with a four-beat count-in",
      ),
    ).toBeNull();
    expect(match("a game")).toBeNull();
    expect(
      match("a quiz on which year each famous composer was born"),
    ).toBeNull();
    expect(match("")).toBeNull();
  });
});

describe("closestTemplate (to play while a tool is built)", () => {
  const closest = (request: string) =>
    closestTemplate(LISTED, request)?.file ?? null;

  it("finds a near template even without a clear winner, but not just anything", () => {
    expect(
      closest("a metronome that goes silent so I can check my timing"),
    ).toBe("standard-metronome");
    expect(closest("a tuner for my violin")).toBe("chromatic-tuner");
    expect(closest("help me")).toBeNull();
    expect(
      closest("something completely unrelated to music at all"),
    ).toBeNull();
  });
});
