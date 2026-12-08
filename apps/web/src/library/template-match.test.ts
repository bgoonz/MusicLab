import { describe, expect, it } from "vitest";
import { TEMPLATES } from "./templates";
import { matchTemplate } from "./template-match";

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
    ).toBe("chord-quality-ear");
    expect(match("a tuner with long tones for my trumpet")).toBe(
      "chromatic-tuner",
    );
    expect(match("a chromatic tuner for my guitar")).toBe("chromatic-tuner");
    expect(
      match("Roll a random chord progression I can practice in any key"),
    ).toBe("practice-randomizer");
    expect(
      match("hear the doo-wop progression versus other pop four chord loops"),
    ).toBe("pop-schema-ear");
    expect(match("sight reading flashcards in bass clef")).toBe("note-reader");
    expect(match("make a twelve-tone matrix for my tone row")).toBe("tone-row-matrix");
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
    expect(match("a quiz on which year each famous composer was born")).toBeNull();
    expect(match("")).toBeNull();
  });
});
