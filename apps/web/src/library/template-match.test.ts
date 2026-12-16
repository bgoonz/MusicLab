import { describe, expect, it } from "vitest";
import { TEMPLATES } from "./templates";
import { closestTemplate, matchTemplate } from "./template-match";

const match = (request: string) =>
  matchTemplate(TEMPLATES, request)?.file ?? null;

describe("matchTemplate", () => {
  it("finds the template a request describes", () => {
    expect(
      match(
        "A metronome that drops out every four bars so I can check my timing",
      ),
    ).toBe("gap-click-ramp");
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
      match("Roll a random chord progression I can practice in any key"),
    ).toBe("practice-randomizer");
    expect(
      match("hear the doo-wop progression versus other pop four chord loops"),
    ).toBe("interval-ear");
    expect(match("sight reading flashcards in bass clef")).toBe("note-reader");
    expect(match("make a twelve-tone matrix for my tone row")).toBeNull();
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
    closestTemplate(TEMPLATES, request)?.file ?? null;

  it("finds a near template even without a clear winner, but not just anything", () => {
    expect(
      closest("a metronome that goes silent so I can check my timing"),
    ).toBe("gap-click-ramp");
    expect(closest("a tuner for my violin")).toBe("chromatic-tuner");
    expect(closest("help me")).toBeNull();
    expect(
      closest("something completely unrelated to music at all"),
    ).toBeNull();
  });
});
