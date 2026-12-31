import { describe, expect, it } from "vitest";
import { newLesson } from "../../services/lessons/lessons";
import {
  lessonIdForRoom,
  shouldAutoSave,
  withWholeTranscript,
} from "./auto-save";

describe("withWholeTranscript", () => {
  const early = "Ana: Play it slowly.";
  const whole = `${early}\nBen: Now with the click.`;
  const saved = newLesson({
    ownerId: "u1",
    transcript: early,
    lessonDate: "2026-12-25",
  });

  it("adds what was said after a lesson was saved partway", () => {
    expect(withWholeTranscript(saved, whole)).toEqual({
      ...saved,
      transcript: whole,
      notes: whole,
    });
  });

  it("leaves notes the AI or the musician wrote", () => {
    const cleaned = { ...saved, cleaned: true, notes: "## Slow practice" };
    expect(withWholeTranscript(cleaned, whole)).toMatchObject({
      transcript: whole,
      notes: "## Slow practice",
    });
    const edited = { ...saved, notes: "My own words" };
    expect(withWholeTranscript(edited, whole)?.notes).toBe("My own words");
  });

  it("changes nothing when the lesson has it all, or the room has only loaded part of it", () => {
    expect(withWholeTranscript(saved, early)).toBeNull();
    expect(
      withWholeTranscript({ ...saved, transcript: whole }, early),
    ).toBeNull();
  });
});

describe("shouldAutoSave (bug hunt F)", () => {
  const base = {
    ended: true,
    saving: false,
    here: true,
    done: false,
    lessonId: null,
    text: "We worked on fifths.",
  };

  it("saves an ended lesson's transcript once, and not when it's saved or empty", () => {
    expect(shouldAutoSave(base)).toBe(true);
    expect(shouldAutoSave({ ...base, ended: false })).toBe(false);
    expect(shouldAutoSave({ ...base, done: true })).toBe(false);
    expect(shouldAutoSave({ ...base, lessonId: "l1" })).toBe(false);
    expect(shouldAutoSave({ ...base, text: "  " })).toBe(false);
  });

  it("saves nothing on a device that wasn't in the call, and the room is one lesson everywhere", () => {
    expect(shouldAutoSave({ ...base, here: false })).toBe(false);
    expect(lessonIdForRoom("r1")).toBe(lessonIdForRoom("r1"));
    expect(lessonIdForRoom("r1")).not.toBe(lessonIdForRoom("r2"));
  });

  it("waits while a Save with AI runs, so a failed AI save still leaves the transcript saved after", () => {
    // save() returns early while another save runs: marking the auto-save done then would lose it.
    expect(shouldAutoSave({ ...base, saving: true })).toBe(false);
    // The AI save failed (no lesson): the auto-save runs once saving ends.
    expect(shouldAutoSave({ ...base, saving: false })).toBe(true);
  });
});
