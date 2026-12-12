import { describe, expect, it } from "vitest";
import {
  currentRating,
  flagsFor,
  groupLoudness,
  matchesFilter,
  nextUnrated,
  ratingsText,
  tally,
  type Clip,
  type Manifest,
  type Ratings,
} from "./sound-review";

function clip(id: string, extra: Partial<Clip> = {}): Clip {
  return {
    id,
    group: "style",
    name: id,
    detail: "",
    file: `${id}.mp3`,
    hash: `hash-${id}`,
    measures: {
      seconds: 10,
      lufs: -18,
      peak: 0.5,
      hot: 0,
      flat: 0,
      gap: 0,
    },
    tone: null,
    checkThin: false,
    ...extra,
  };
}
const measures = (extra: Partial<Clip["measures"]>) => ({
  measures: { ...clip("x").measures, ...extra },
});
const kinds = (clips: Clip[], id: string) =>
  flagsFor(clips)
    .get(id)!
    .map((f) => f.kind);

describe("flags", () => {
  const usual = [clip("a"), clip("b"), clip("c")];

  it("says nothing about an ordinary clip", () => {
    expect(kinds(usual, "a")).toEqual([]);
  });

  it("flags a clip far from its group's middle loudness, either way", () => {
    const clips = [
      ...usual,
      clip("loud", measures({ lufs: -14.5 })),
      clip("quiet", measures({ lufs: -22 })),
      clip("near", measures({ lufs: -20.5 })),
    ];
    expect(kinds(clips, "loud")).toEqual(["loud"]);
    expect(kinds(clips, "quiet")).toEqual(["quiet"]);
    expect(kinds(clips, "near")).toEqual([]);
  });

  it("compares loudness only within a group", () => {
    const clips = [
      ...usual,
      clip("tick", { group: "click", ...measures({ lufs: -28 }) }),
    ];
    expect(kinds(clips, "tick")).toEqual([]);
    expect(groupLoudness(clips, "click")).toEqual({ median: -28, spread: 0 });
    expect(groupLoudness(clips, "drone")).toBeNull();
  });

  it("flags silence, clipping and a very hot signal", () => {
    const clips = [
      ...usual,
      clip("silent", measures({ lufs: null, peak: 0 })),
      clip("clipped", measures({ peak: 1, flat: 40, hot: 0.02 })),
      clip("hot", measures({ peak: 0.95, hot: 0.02 })),
    ];
    expect(kinds(clips, "silent")).toEqual(["silent"]);
    expect(kinds(clips, "clipped")).toEqual(["clips"]);
    expect(kinds(clips, "hot")).toEqual(["hot"]);
  });

  it("flags a clip that drops out, not a rest", () => {
    const clips = [
      ...usual,
      clip("hole", measures({ gap: 8 })),
      clip("rest", measures({ gap: 0.6 })),
    ];
    expect(kinds(clips, "hole")).toEqual(["gap"]);
    expect(kinds(clips, "rest")).toEqual([]);
  });

  it("flags a thin tone only where the measure applies", () => {
    const tone = { share: 0.6, movement: 0.8, midi: [48] };
    const clips = [
      clip("thin", { tone, checkThin: true }),
      clip("wave", { tone, checkThin: false }),
      clip("moving", { tone: { ...tone, movement: 2 }, checkThin: true }),
      clip("rich", { tone: { ...tone, share: 0.3 }, checkThin: true }),
    ];
    expect(kinds(clips, "thin")).toEqual(["thin"]);
    for (const id of ["wave", "moving", "rich"])
      expect(kinds(clips, id)).toEqual([]);
  });
});

describe("ratings", () => {
  const clips = [clip("a"), clip("b"), clip("c"), clip("d")];
  const rated = (id: string, verdict: "keep" | "fix" | "cut") => ({
    [id]: { verdict, hash: `hash-${id}`, at: 1 },
  });
  const ratings: Ratings = {
    ...rated("a", "keep"),
    ...rated("c", "cut"),
    // Rated before the sound changed: it doesn't count.
    d: { verdict: "keep", hash: "older", at: 1 },
  };

  it("counts only ratings of the sound as it is now", () => {
    expect(currentRating(clips[3]!, ratings)).toBeUndefined();
    expect(tally(clips, ratings)).toEqual({
      keep: 1,
      fix: 0,
      cut: 1,
      rated: 2,
      total: 4,
    });
  });

  it("goes to the next one not rated, wrapping round", () => {
    expect(nextUnrated(clips, ratings)?.id).toBe("b");
    expect(nextUnrated(clips, ratings, "b")?.id).toBe("d");
    expect(nextUnrated(clips, ratings, "d")?.id).toBe("b");
    expect(
      nextUnrated(clips, { ...ratings, ...rated("b", "fix") }, "d"),
    ).toBeNull();
  });

  it("filters the list", () => {
    const flags = flagsFor([...clips]);
    flags.set("b", [{ kind: "hot", label: "Very hot", why: "" }]);
    const shown = (filter: Parameters<typeof matchesFilter>[1]) =>
      clips
        .filter((c) => matchesFilter(c, filter, ratings, flags))
        .map((c) => c.id);
    expect(shown("all")).toEqual(["a", "b", "c", "d"]);
    expect(shown("unrated")).toEqual(["b", "d"]);
    // d was rated before it was re-rendered: round 2 plays it again.
    expect(shown("changed")).toEqual(["d"]);
    expect(shown("flagged")).toEqual(["b"]);
    expect(shown("cut")).toEqual(["c"]);
    expect(shown("fix")).toEqual([]);
  });

  it("writes the ratings and notes out to paste into a chat", () => {
    const manifest: Manifest = {
      renderedAt: "2026-12-11T00:00:00Z",
      commit: "abc1234",
      clips,
    };
    const text = ratingsText(manifest, {
      ...ratings,
      b: { note: "bass too loud", hash: "hash-b", at: 1 },
    });
    expect(text.split("\n")).toEqual([
      "Sound review ratings, clips rendered at abc1234: 2 of 4 rated (1 keep, 0 fix, 1 cut)",
      "a (a): keep",
      "b (b): not rated; note: bass too loud",
      "c (c): cut",
    ]);
  });
});
