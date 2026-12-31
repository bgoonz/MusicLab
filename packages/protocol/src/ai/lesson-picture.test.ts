import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  LESSON_PICTURE_LIMITS,
  LessonBlockSchema,
  LessonReadingSchema,
} from "./lesson-picture";

const base = { picture: 1, at: [80, 120, 700, 60], sure: true };
const one = (block: object) =>
  LessonBlockSchema.safeParse({ ...base, ...block }).success;

describe("lesson notes from a picture: the shape", () => {
  it("takes one block of every kind", () => {
    const blocks = [
      { kind: "heading", text: "Lesson 4" },
      { kind: "text", text: "Play it slowly" },
      { kind: "list", items: ["60 bpm, then 80"] },
      { kind: "chords", bars: ["Cm7", "F7", "B♭maj7", "%"] },
      { kind: "grid", name: "Aø7", frets: [5, null, 5, 5, 4, null] },
      { kind: "tab", label: null, notes: "5@3h 7@3", rhythm: false },
      { kind: "scale", name: "A minor pentatonic", notes: "5@6 8@6" },
      { kind: "crop", label: "Two bars of staff notation" },
    ];
    for (const block of blocks) expect(one(block), block.kind).toBe(true);
  });

  it("takes a page with nothing readable on it", () => {
    const empty = { title: null, lessonDate: null, blocks: [] };
    expect(LessonReadingSchema.parse(empty)).toEqual(empty);
  });

  it("writes a missing doubt as null, so Firestore never meets an undefined", () => {
    const block = LessonBlockSchema.parse({
      ...base,
      kind: "crop",
      label: null,
    });
    expect(block.doubt).toBeNull();
  });

  it("refuses what can't be a block", () => {
    expect(one({ kind: "poem", text: "x" })).toBe(false);
    expect(one({ kind: "text", text: " " })).toBe(false);
    expect(one({ kind: "grid", name: "D7", frets: [1, 2, 3] })).toBe(false);
    expect(one({ kind: "grid", name: "D7", frets: [25, 0, 0, 0] })).toBe(false);
    expect(one({ kind: "crop", label: null, at: [0, 0, 1200, 10] })).toBe(
      false,
    );
    const many = Array(LESSON_PICTURE_LIMITS.blocks + 1).fill({
      ...base,
      kind: "crop",
      label: null,
    });
    const page = { title: null, lessonDate: null, blocks: many };
    expect(LessonReadingSchema.safeParse(page).success).toBe(false);
  });

  it("can be sent to a model as a fixed answer shape", () => {
    const shape = JSON.stringify(z.toJSONSchema(LessonReadingSchema));
    for (const kind of ["chords", "grid", "tab", "scale", "crop"])
      expect(shape).toContain(`"${kind}"`);
  });
});
