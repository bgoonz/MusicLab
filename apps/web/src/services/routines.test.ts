import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { resolveSettings } from "@practice-lab/protocol";
import { TEMPLATES } from "../library/templates";
import { newLesson } from "./lessons";
import { IndexedDbRecords, moveRecords } from "./records";
import { routineFromLesson, starterRoutine, suggestPickUp, totalMinutes, type RoutineRecord } from "./routines";

describe("routines", () => {
  it("the starter warm-up is 10 minutes of real templates with settings they accept as given", () => {
    const routine = starterRoutine("guest");
    expect(totalMinutes(routine)).toBe(10);
    for (const drill of routine.drills) {
      const template = TEMPLATES.find((t) => drill.source.kind === "template" && t.file === drill.source.file);
      const fields = template?.tool?.manifest.settings;
      expect(fields, drill.title).toBeTruthy();
      expect(resolveSettings(fields!, drill.settings)).toEqual(drill.settings);
    }
  });

  it("makes drills from the lesson plan items that have a tool or template", () => {
    const lesson = newLesson({ ownerId: "g", transcript: "x", lessonDate: "2026-11-20", digest: {
      title: "Lesson", summary: "", topics: [], notes: "",
      plan: [
        { title: "Fifths", details: "Ten a day", minutes: 4, toolIdea: "", template: "interval-ear" },
        { title: "Listen", details: "", minutes: null, toolIdea: "", template: null },
        { title: "Changes", details: "", minutes: null, toolIdea: "x", template: null },
      ],
    } });
    lesson.plan[2]!.toolId = "my-changes-tool";
    const routine = routineFromLesson("g", lesson);
    expect(routine).toMatchObject({ title: "Practice: Lesson", lessonId: lesson.id });
    expect(routine.drills.map((d) => [d.source, d.minutes, d.goal])).toEqual([
      [{ kind: "template", file: "interval-ear" }, 4, "Fifths. Ten a day"],
      [{ kind: "tool", id: "my-changes-tool" }, 5, "Changes"],
    ]);
  });

  it("suggests what to pick up from missed and skipped drills", () => {
    const base = { source: { kind: "template" as const, file: "x" }, plannedMinutes: 2, seconds: 60 };
    expect(suggestPickUp([
      { ...base, drillId: "a", title: "Intervals", skipped: false, result: { missed: ["minor 6th ascending"] } },
      { ...base, drillId: "b", title: "Rhythm", skipped: true, result: null },
    ])).toBe("Review: minor 6th ascending (Intervals). Skipped: Rhythm.");
  });

  it("stores routines per owner and moves them into an account", async () => {
    const device = new IndexedDbRecords<RoutineRecord>("guest", "routines", "routines-test-1");
    const account = new IndexedDbRecords<RoutineRecord>("uid", "routines", "routines-test-2");
    const routine = await device.save(starterRoutine("guest"));
    expect((await device.list()).map((r) => r.id)).toEqual([routine.id]);
    expect(await moveRecords(device, account)).toBe(1);
    expect(await account.get(routine.id)).toMatchObject({ ownerId: "uid", title: "10-minute warm-up" });
    expect(await device.list()).toEqual([]);
  });
});
