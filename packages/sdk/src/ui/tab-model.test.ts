import { describe, expect, it } from "vitest";
import {
  bendLabel,
  formatTab,
  nextOnString,
  parseTab,
  speakPosition,
  tabTuning,
} from "./tab-model";

describe("tab model", () => {
  it("takes fret@string pairs, numbering strings from the top", () => {
    expect(formatTab(parseTab("3@6 0@5 2@5:2 | z:1/2"))).toBe(
      "3@6 0@5 2@5:2 | z:1/2",
    );
    const [low] = parseTab("3@6");
    expect(low).toEqual({
      kind: "note",
      positions: [{ string: 6, fret: 3, midi: 43 }],
      beats: 1,
    });
  });

  it("puts a plain pitch on the highest string that can play it, as abcjs does", () => {
    expect(formatTab(parseTab("E2 A2 C4 E4 G4 B4"))).toBe(
      "0@6 0@5 1@2 0@1 3@1 7@1",
    );
  });

  it("takes a pitch on a chosen string", () => {
    expect(formatTab(parseTab("G3@4 G3@6 E4@2"))).toBe("5@4 15@6 5@2");
  });

  it("spreads a chord across strings, keeping chosen ones", () => {
    // C major: C3 on string 5 is chosen; the rest find the highest free strings.
    expect(formatTab(parseTab("C3@5+E3+G3+C4+E4"))).toBe("0@1+1@2+0@3+2@4+3@5");
    expect(formatTab(parseTab("E4+E4"))).toBe("0@1+5@2");
  });

  it("skips what can't be played: below the lowest string, off the neck, two notes on one string, a bare fret", () => {
    expect(formatTab(parseTab("D2 C6@6 3@7 3@2+5@2 5 E4@1:0 Q4"))).toBe("");
  });

  it("counts frets from the capo", () => {
    // With a capo on 2, the open high string sounds F#4.
    expect(parseTab("0@1", { capo: 2 })[0]).toMatchObject({
      positions: [{ string: 1, fret: 0, midi: 66 }],
    });
    expect(formatTab(parseTab("A4", { capo: 2 }))).toBe("3@1");
  });

  it("reads written pitch an octave above sounding, as <lab-staff tab> does", () => {
    expect(formatTab(parseTab("E3 E5", { written: true }))).toBe("0@6 0@1");
  });

  it("takes bass, a named tuning, or one spelled out", () => {
    expect(tabTuning("bass")).toEqual([28, 33, 38, 43]);
    expect(formatTab(parseTab("E1 G2", { tuning: "bass" }))).toBe("0@4 0@1");
    expect(formatTab(parseTab("D2", { tuning: "D2 A2 D3 G3 B3 E4" }))).toBe(
      "0@6",
    );
    expect(() => tabTuning("E2 X9")).toThrow(/Unknown note/);
  });

  it("says a position aloud", () => {
    expect(speakPosition({ string: 6, fret: 3, midi: 43 })).toBe(
      "string 6 fret 3",
    );
    expect(speakPosition({ string: 3, fret: 0, midi: 55 })).toBe(
      "string 3 open",
    );
  });

  it("reads bends, hammer-ons, pull-offs and slides after the string", () => {
    expect(
      formatTab(parseTab("7@3b 7@3b1 7@2b3 5@3h 7@3p 5@3s 7@3 G3@4bs 9@1b0.5")),
    ).toBe("7@3b 7@3b1 7@2b3 5@3h 7@3p 5@3s 7@3 5@4bs 9@1b0.5");
    expect(parseTab("5@3h")[0]).toEqual({
      kind: "note",
      positions: [{ string: 3, fret: 5, midi: 60, hammer: true }],
      beats: 1,
    });
    expect(parseTab("7@2b1:2")[0]).toMatchObject({
      positions: [{ bend: 1 }],
      beats: 2,
    });
    // A chord can carry one per string.
    expect(formatTab(parseTab("5@3h+5@2"))).toBe("5@2+5@3h");
    // Unknown letters, a bend too far, or two bends are skipped like other words it can't read.
    expect(formatTab(parseTab("5@3q 5@3b9 5@3bb 5@3h2 5@ 5@h x x@9"))).toBe("");
  });

  it("finds where a hammer-on, pull-off or slide lands, across a bar line but not a rest", () => {
    const tokens = parseTab("5@3h | 7@3p+5@2 5@3s z 9@3");
    expect(nextOnString(tokens, 0, 3)).toEqual({
      index: 2,
      position: { string: 3, fret: 7, midi: 62, pull: true },
    });
    expect(nextOnString(tokens, 2, 3)).toMatchObject({
      index: 3,
      position: { fret: 5 },
    });
    expect(nextOnString(tokens, 3, 3)).toBeNull(); // a rest
    expect(nextOnString(tokens, 2, 2)).toBeNull(); // the next note isn't on string 2
  });

  it("says each technique aloud, and labels bends as guitarists write them", () => {
    expect(speakPosition({ string: 2, fret: 7, midi: 66, bend: 2 })).toBe(
      "string 2 fret 7, bent up a whole step",
    );
    expect(speakPosition({ string: 2, fret: 7, midi: 66, bend: 1 })).toBe(
      "string 2 fret 7, bent up a half step",
    );
    expect(
      speakPosition(
        { string: 3, fret: 5, midi: 60, hammer: true },
        { string: 3, fret: 7, midi: 62 },
      ),
    ).toBe("string 3 fret 5, hammer-on to fret 7");
    expect(
      speakPosition(
        { string: 3, fret: 2, midi: 57, pull: true },
        { string: 3, fret: 0, midi: 55 },
      ),
    ).toBe("string 3 fret 2, pull-off to the open string");
    expect(
      speakPosition(
        { string: 3, fret: 7, midi: 62, slide: true },
        { string: 3, fret: 5, midi: 60 },
      ),
    ).toBe("string 3 fret 7, slide down to fret 5");
    expect(
      speakPosition(
        { string: 3, fret: 5, midi: 60, slide: true },
        { string: 3, fret: 9, midi: 64 },
      ),
    ).toBe("string 3 fret 5, slide up to fret 9");
    expect(speakPosition({ string: 3, fret: 5, midi: 60, slide: true })).toBe(
      "string 3 fret 5, slide",
    );
    expect([2, 1, 3, 0.5, 4].map(bendLabel)).toEqual([
      "full",
      "½",
      "1½",
      "¼",
      "2",
    ]);
  });

  it("reads vibrato, dead notes, palm mutes and harmonics, and says them", () => {
    expect(formatTab(parseTab("7@2v x@4 5@4x 3@6m 12@3n 7@2bv"))).toBe(
      "7@2v 0@4x 5@4x 3@6m 12@3n 7@2bv",
    );
    expect(parseTab("x@4")[0]).toMatchObject({
      positions: [{ string: 4, fret: 0, mute: true }],
    });
    expect(speakPosition({ string: 2, fret: 7, midi: 66, vibrato: true })).toBe(
      "string 2 fret 7, vibrato",
    );
    expect(speakPosition({ string: 4, fret: 0, midi: 50, mute: true })).toBe(
      "string 4 dead note",
    );
    expect(
      speakPosition({ string: 6, fret: 3, midi: 43, palmMute: true }),
    ).toBe("string 6 fret 3, palm muted");
    expect(
      speakPosition({ string: 3, fret: 12, midi: 67, harmonic: true }),
    ).toBe("string 3 harmonic at fret 12");
  });
});
