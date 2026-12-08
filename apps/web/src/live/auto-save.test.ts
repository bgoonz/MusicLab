import { describe, expect, it } from "vitest";
import { shouldAutoSave } from "./auto-save";

describe("shouldAutoSave (bug hunt F)", () => {
  const base = {
    ended: true,
    saving: false,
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

  it("waits while a Save with AI runs, so a failed AI save still leaves the transcript saved after", () => {
    // save() returns early while another save runs: marking the auto-save done then would lose it.
    expect(shouldAutoSave({ ...base, saving: true })).toBe(false);
    // The AI save failed (no lesson): the auto-save runs once saving ends.
    expect(shouldAutoSave({ ...base, saving: false })).toBe(true);
  });
});
